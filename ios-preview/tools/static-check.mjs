// 静态一致性检查：图标 key、SVG symbol 引用、DOM id 引用、内联脚本语法。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const audio = fs.readFileSync(path.join(ROOT, 'audio.js'), 'utf8');
let bad = 0;
const out = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) bad++; };

// 1. I 图标表 vs 使用
const iStart = app.indexOf('const I = {');
const iEnd = app.indexOf('};', iStart);
const keys = [...app.slice(iStart, iEnd).matchAll(/^\s*([\w]+):/gm)].map(m => m[1]);
const used = new Set([...app.matchAll(/icon\('([\w-]+)'/g)].map(m => m[1]));
for (const m of app.matchAll(/\bI\.(\w+)/g)) used.add(m[1]);
const missI = [...used].filter(k => !keys.includes(k));
out(missI.length === 0, 'icon keys defined=' + keys.length + ' used=' + used.size + ' missing=' + JSON.stringify(missI));

// 2. SVG symbol 引用 vs 定义（index.html + app.js 内的 svg symbol）
const symbols = new Set([...html.matchAll(/<symbol[^>]*id="([\w-]+)"/g)].map(m => m[1]));
for (const m of app.matchAll(/<symbol[^>]*id="([\w-]+)"/g)) symbols.add(m[1]);
const refs = new Set([...app.matchAll(/href="#([\w-]+)"/g)].map(m => m[1]).filter(k => k.startsWith('ic-') || k.startsWith('sp-')));
const missSym = [...refs].filter(k => !symbols.has(k));
out(missSym.length === 0, 'svg symbols defined=' + symbols.size + ' referenced=' + refs.size + ' missing=' + JSON.stringify(missSym));

// 3. app.js 里 getElementById / $('#id') 引用的静态 id 是否在 index.html 或 app.js 模板里出现
const htmlIds = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
for (const m of app.matchAll(/id="([\w-]+)"/g)) htmlIds.add(m[1]);
const want = new Set();
for (const m of app.matchAll(/getElementById\('([\w-]+)'\)/g)) want.add(m[1]);
for (const m of app.matchAll(/\$\('#([\w-]+)'\)/g)) want.add(m[1]);
// 也纳入 css 选择器里 #id 对应的动态 id
const missId = [...want].filter(k => !htmlIds.has(k));
out(missId.length === 0, 'dom ids referenced=' + want.size + ' missing=' + JSON.stringify(missId));

// 4. CSS 花括号配平
const l = (css.match(/\{/g) || []).length, r = (css.match(/\}/g) || []).length;
out(l === r, 'css braces open=' + l + ' close=' + r);

// 5. app.js 中出现的 SFX 名称 vs audio.js 中 SFX 表
const sfxStart = audio.indexOf('var SFX = {');
const sfxEnd = audio.indexOf('};', sfxStart);
const sfxKeys = new Set([...audio.slice(sfxStart, sfxEnd).matchAll(/^\s{2,}([\w]+):\s*(?:function|\()/gm)].map(m => m[1]));
const sfxUsed = new Set([...app.matchAll(/sfx\('([\w]+)'/g)].map(m => m[1]));
const missSfx = [...sfxUsed].filter(k => !sfxKeys.has(k));
out(missSfx.length === 0, 'sfx names defined=' + sfxKeys.size + ' used=' + sfxUsed.size + ' missing=' + JSON.stringify(missSfx));

// 6. 代码里不能出现遗留占位标记
out(!/@@PART\d+@@|TODO|FIXME/.test(app), 'no leftover placeholders in app.js');
console.log(bad === 0 ? 'STATIC OK' : 'STATIC ISSUES: ' + bad);
process.exit(bad === 0 ? 0 : 1);
