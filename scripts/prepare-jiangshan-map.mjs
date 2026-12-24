import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'vendor/jiangshan-map');
const output = path.join(root, 'public/china-map');

execFileSync('git', ['submodule', 'update', '--init', '--', 'vendor/jiangshan-map'], {
  cwd: root,
  stdio: 'inherit',
});
if (!existsSync(path.join(source, 'index.html'))) throw new Error('Jiangshan Atlas is missing');

mkdirSync(output, { recursive: true });
for (const entry of ['topics', 'LICENSE', 'README.md', 'README_ZH.md', 'llms.txt']) {
  if (existsSync(path.join(source, entry))) {
    cpSync(path.join(source, entry), path.join(output, entry), { recursive: true });
  }
}

function localize(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) localize(file);
    else if (/\.(html|js|css|webmanifest|txt)$/.test(entry.name)) {
      const original = readFileSync(file, 'utf8');
      const updated = original.replaceAll(
        'https://deanchen.me/jiangshan-map',
        'https://tanglei168.github.io/china-map'
      );
      if (updated !== original) writeFileSync(file, updated);
    }
  }
}
localize(output);

const forwardToUnifiedChinaHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>江山时序 · 中国历史详图与 3D 山河沙盘</title>
  <script>
    (function () {
      var q = new URLSearchParams(location.search);
      if (!q.has('scope')) q.set('scope', 'china');
      location.replace('/world-history/?' + q.toString() + location.hash);
    })();
  </script>
</head>
<body>
  <a href="/world-history/?scope=china">进入中国历史详图（支持 2D 舆图与 3D 山河地形沙盘）</a>
</body>
</html>`;

writeFileSync(path.join(output, 'index.html'), forwardToUnifiedChinaHtml);

const legacy = path.join(root, 'public/jiangshan-map');
mkdirSync(legacy, { recursive: true });
writeFileSync(path.join(legacy, 'index.html'), forwardToUnifiedChinaHtml);

console.log('Prepared /china-map/ and /jiangshan-map/ forwarding to unified 2D/3D China Atlas');
