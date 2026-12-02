# ElegantMusic（清雅音乐）

MusicFree 桌面版插件的开发仓库。本仓库 `plugins/` 是**插件的唯一真源**：
所有改动先落在这里，测试通过后再经 `tools/sync-plugins.js` 单向分发到下游目标。

> **2026-12-03 目录统一**：原 MusicFreeDesktop 仓库的 `deploy/plugins/` 已降级为
> 本仓库的下游入库副本（Dockerfile / CI 仍从那里取插件），不再是第二个真源。
> 禁止直接改 `deploy/plugins/`，否则下次分发会被本仓库的文件覆盖。
> 本次已将主项目截至 2026-12-02 的 11 个插件全量回填到本仓库，两处字节一致。

## 目录结构

```
plugins/          插件真身（自研 10 个 + third-party/ 1 个，共 11 个）
scripts/          调试与测试脚本（198 个），全部指向 ../plugins
tools/            sync-plugins.js 分发脚本
playlists/        歌单存档：从应用导出的歌单 JSON 快照
docs/             文档
```

`plugins/third-party/` 存放第三方插件（当前为 PlaylistOut），分发时会被拍平到
目标目录根部——应用的插件扫描是扁平的（`readdir` + `.js` 后缀，不递归子目录）。

## 插件清单（2026-12-03）

| 插件 | 版本 | 来源 |
|---|---|---|
| `bilibili-music.js` | 1.2.0 | 自研 |
| `bilibili-mv.js` | 1.3.0 | 自研 |
| `free-music.js` | 1.0.0 | 自研 |
| `full-track.js` | 1.11.0 | 自研 |
| `hot-sheets.js` | 1.3.0 | 自研 |
| `kugou-music.js` | 1.5.0 | 自研 |
| `kuwo-music.js` | 1.0.0 | 自研（2026-12-01 新增） |
| `lyric-source.js` | 1.3.0 | 自研 |
| `music-chart.js` | 1.7.0 | 自研 |
| `qq-music.js` | 1.2.0 | 自研 |
| `JlrC9ftRUeRZrd3TfiRkq.js` | 2.2.0 | `third-party/`，PlaylistOut |

## 工作流

```bash
# 1. 只改本仓库 plugins/ 下的插件（不要改 deploy/plugins）

# 2. 跑测试（脚本已指向仓库内的 plugins/）
node scripts/test-netease-fallback.js
node scripts/test-lyric-source.js

# 3. 看分发差异（有差异时退出码 1，可用于 CI 卡口）
node tools/sync-plugins.js --check

# 4. 单向分发到下游目标
node tools/sync-plugins.js

# 5. 在 MusicFreeDesktop 仓库提交 deploy/plugins 的变更

# 6. 重启 MusicFree（打包版无插件热重载，必须重启）
```

应用内调试用 CDP：

```bash
node scripts/cdp.js scripts/_ui_full.js      # 在渲染进程里执行一段 JS
```

## 分发目标与实例位置

| 目标（脚本中的 name） | 路径 | 说明 |
|---|---|---|
| 入库副本 | `D:\work\projects\MusicFreeDesktop\deploy\plugins` | Dockerfile 与 CI 依赖；**下游，不可直接改** |
| 开发版实例 | `C:\Users\Lenovo\AppData\Roaming\MusicFree\musicfree-plugins` | 应用实际读取的插件目录 |

原 `D:\work\OneDrive\Desktop\MusicFree-0.0.8-win32-x64-portable\...` 便携版路径
已不存在。**当前便携版**（`D:\work\projects\MusicFreeDesktop\release\portable\
portable\userData\musicfree-plugins`）的插件由应用内安装机制管理，文件名是随机哈希
且内容已是最新；按原名分发会制造重复插件，故不列入脚本目标。更新便携版走应用内
安装或 `npm run deploy:portable`。

`%APPDATA%` 与便携版是两套互不相通的 userData，改一处不会影响另一处。

## 个人数据在哪（不入库）

个人数据全在各自的 `userData` 里，落在两个后端：

| 数据 | 位置 |
|---|---|
| 播放队列 `playList`、搜索历史 `searchHistory`、已下载 `downloadedList`、收藏歌单 `starredMusicSheets` | `IndexedDB/file__0.indexeddb.leveldb/` |
| 界面偏好与设置 | `Local Storage/leveldb/` |
| 应用配置（含 `private.*` 窗口位置、`download.path`） | `config.json` |
| 插件私有 KV（插件一旦调用 `musicfree/storage` 就会产生，可能含 token） | `appData/musicfree-plugin-storage/chunk.json` |

`.gitignore` 已排除 `userData/`、`appData/`、`musicfree-plugin-storage/`。
`appData` 下的插件存储默认创建在 `%APPDATA%\` 根部而非 `MusicFree` 文件夹里，
很容易漏掉，注意别把它拷进仓库。

上表说的是**运行时数据**，不入库；但从应用里**导出的歌单快照**是刻意入库的，
见下面「歌单存档」。

## 我的歌单导出（改源码加的功能）

便携版 0.0.8 原版只能在「设置 → 备份」里把歌单导成一份备份 JSON，
没有「导出某个歌单」这种面向用户的入口。这个功能是直接改 MusicFreeDesktop
源码（`D:\work\projects\MusicFreeDesktop`）加的，插件沙箱读不到应用的 IndexedDB，做不了。

两个入口：

- 侧边栏「我的歌单」标题栏的 **导出全部歌单** 按钮 → 导出所有本地歌单
- 侧边栏某个歌单**右键 → 导出歌单** → 导出单个（「我喜欢」也能导出）

导出的是 JSON，文件名形如 `MusicFree-我喜欢-2026-11-04.json`：

- 歌单名里的 Windows 非法字符（`\ / : * ? " < > |`）会被替换成 `_`
- 文件内容是 `{ "musicSheets": [...] }`，与「设置 → 备份」产出的格式同构

### 导出的文件怎么导回来

「设置 → 备份 → 恢复歌单」选这个文件即可，两种模式的区别：

| 模式 | 已有歌单 | 默认歌单「我喜欢」 |
|---|---|---|
| 追加到已有歌单末尾 | 保留原歌单，另建一份同名副本 | **并入原「我喜欢」**，不建副本 |
| 覆盖已有歌单 | 先删掉全部本地歌单再导入 | 先清空再导入，不建副本 |

默认歌单在任何模式下都不会产生同名副本，这是本次改动顺带修掉的行为
（原先追加模式下会多出一个「我喜欢」）。

### 导出前会做的清洗

`musicList` 里被删除过的歌曲在数据库中查不到，导出时会是 `null`；
回导时 `addMusicToSheet` 遇到 `null` 会抛错并被静默吞掉，
结果是**整张歌单的歌曲无声丢失**。导出侧已过滤这些空项，
回导侧也做了一道过滤，所以脏文件不会把歌单清空。

另外歌曲引用计数用的 `$ref` 字段会破坏回导时的计数，导出时已剥离。

### 重新部署到便携版

改动只存在于源码树里，要生效必须重新打包并替换便携版两处：

```bash
cd D:/work/projects/MusicFreeDesktop && npm run package
```

- `resources/app/.webpack/` —— main + renderer bundle
- `resources/res/lang/*.json` —— i18n 文案是主进程运行时读盘的，不在 bundle 里

流程：关掉便携版 `MusicFree.exe`（否则文件被占用）→ 复制产物 → 重新启动。

## 歌单存档（playlists/）

`playlists/` 存的是从应用导出的歌单快照，给收藏的歌单留一份 Git 备份。
用的是上面「我的歌单导出」的产物，格式与「设置 → 备份」同构，
所以每个文件都能直接用「设置 → 备份 → 恢复歌单」导回应用。

文件名带导出日期（`MusicFree-我的歌单-YYYY-MM-DD.json`），
每次重新导出新增一份，历史快照全部保留。

当前存档：

| 文件 | 歌单 | 歌曲数 |
|---|---|---|
| `MusicFree-我的歌单-2026-11-04.json` | 我喜欢 / 古典音乐 / 开车 / 音乐风 / 欧美经典 / 婚礼 | 1836 |

### 怎么更新

1. 在应用里点侧边栏「我的歌单」标题栏的**导出全部歌单**按钮，
   存成 `MusicFree-我的歌单-<今天日期>.json`
2. 把文件复制进 `playlists/`
3. 提交并推送

```bash
cp "<导出路径>/MusicFree-我的歌单-2026-11-04.json" "D:/work/projects/ElegantMusic（清雅音乐）/playlists/"
git add playlists && git commit -m "歌单存档：2026-11-04 快照" && git push
```

### 隐私

文件里 `$` 字段带已下载歌曲的本地绝对路径（`C:\Users\<用户名>\Downloads\...`）。
本仓库是私有的，所以原样保留——回导到你自己的机器时「已下载」状态和文件位置
依然有效，不会让上千首歌重新变回未下载。要分享给别人之前得先自己脱敏。
