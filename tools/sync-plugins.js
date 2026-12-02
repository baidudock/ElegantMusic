#!/usr/bin/env node
/**
 * 把仓库里的 plugins/ 单向分发到各目标目录。
 *
 *   node tools/sync-plugins.js                    # 分发
 *   node tools/sync-plugins.js --check            # 只比对差异，不写入
 *   node tools/sync-plugins.js --target 入库副本   # 只分发到指定目标
 *
 * 单一真源：本仓库 plugins/。所有插件改动必须先落在这里，
 * 再经本脚本分发，不得直接改目标目录（否则下次分发会被覆盖）。
 *
 * 插件目录是扁平扫描的（readdir + .js，不递归子目录），
 * 所以 plugins/third-party/ 下的插件会被拍平到目标目录根部。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(REPO_ROOT, 'plugins');

/**
 * 分发目标。
 *
 * 1. 入库副本：MusicFreeDesktop 仓库的 deploy/plugins，Dockerfile 与 CI 校验依赖它。
 *    它是下游，不是第二个真源；直接改这里会在下次分发时被覆盖。
 * 2. 开发版实例：%APPDATA%/MusicFree 下应用实际读取的插件目录。
 *
 * 注意：便携版 release/portable/.../musicfree-plugins 里的插件已被应用内安装机制
 * 改名为随机哈希文件名，内容由应用自行管理；按原名分发会制造重复插件，
 * 因此不列入目标。需要更新便携版时走应用内安装或 npm run deploy:portable。
 */
const TARGETS = [
    {
        name: '入库副本',
        dir: 'D:/work/projects/MusicFreeDesktop/deploy/plugins',
    },
    {
        name: '开发版实例',
        dir: 'C:/Users/Lenovo/AppData/Roaming/MusicFree/musicfree-plugins',
    },
];

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const onlyTarget = args.includes('--target') ? args[args.indexOf('--target') + 1] : null;

function sha256(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/** 收集要分发的插件：plugins/ 下所有 .js（含 third-party/ 子目录），拍平后按文件名合并 */
function collectPlugins() {
    const files = [];
    const walk = (dir) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
        }
    };
    walk(SOURCE_DIR);

    const byName = new Map();
    for (const file of files) {
        const name = path.basename(file);
        if (byName.has(name)) {
            console.error(`❌ 插件重名：${name}，无法确定分发哪一个`);
            process.exit(1);
        }
        byName.set(name, file);
    }
    return Array.from(byName, ([name, file]) => ({ name, file, hash: sha256(file) }));
}

const plugins = collectPlugins();
if (!plugins.length) {
    console.error('❌ plugins/ 里没有找到任何 .js 插件');
    process.exit(1);
}

console.log(`仓库插件 ${plugins.length} 个：${plugins.map((p) => p.name).join(', ')}\n`);

let changed = 0;
let unchanged = 0;
let missing = 0;

for (const target of TARGETS) {
    if (onlyTarget && target.name !== onlyTarget) continue;

    console.log(`── ${target.name} ──`);
    console.log(`   ${target.dir}`);

    if (!fs.existsSync(target.dir)) {
        console.log('   ⚠️  目录不存在，跳过\n');
        continue;
    }

    for (const plugin of plugins) {
        const dest = path.join(target.dir, plugin.name);

        if (!fs.existsSync(dest)) {
            missing++;
            console.log(`   + 新增  ${plugin.name}`);
            if (!checkOnly) fs.copyFileSync(plugin.file, dest);
            continue;
        }

        if (sha256(dest) === plugin.hash) {
            unchanged++;
            continue;
        }

        changed++;
        console.log(`   ~ 更新  ${plugin.name}`);
        if (!checkOnly) fs.copyFileSync(plugin.file, dest);
    }

    if (checkOnly) console.log('   （--check 模式，未写入）');
    console.log('');
}

const selectedCount = TARGETS.filter((t) => !onlyTarget || t.name === onlyTarget).length;
console.log(`共 ${plugins.length} 个插件 × ${selectedCount} 个目标`);
console.log(`更新 ${changed}，新增 ${missing}，已是最新 ${unchanged}`);

if (checkOnly && (changed || missing)) {
    console.log('\n存在差异，跑一次 node tools/sync-plugins.js 即可同步。');
    process.exitCode = 1;
}
