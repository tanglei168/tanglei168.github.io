import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const jiangshanSrc = path.join(root, 'vendor/jiangshan-map');
const output = path.join(root, 'public/world-history');
const snapshotsDir = path.join(output, 'data/world/snapshots');

// 1. Initialize pinned Jiangshan Atlas submodule and vendor into unified atlas shell
execFileSync('git', ['submodule', 'update', '--init', '--', 'vendor/jiangshan-map'], {
  cwd: root,
  stdio: 'inherit',
});
if (!existsSync(path.join(jiangshanSrc, 'js/app.js'))) {
  throw new Error('vendor/jiangshan-map submodule is missing js/app.js');
}

const vendorJsDir = path.join(output, 'vendor/jiangshan');
mkdirSync(vendorJsDir, { recursive: true });
mkdirSync(path.join(output, 'assets'), { recursive: true });

for (const entry of ['css', 'js', 'LICENSE', 'README_ZH.md']) {
  cpSync(path.join(jiangshanSrc, entry), path.join(vendorJsDir, entry), { recursive: true });
}
cpSync(
  path.join(jiangshanSrc, 'assets/terrain_relief.webp'),
  path.join(output, 'assets/terrain_relief.webp')
);

function patchJiangshanDir(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      patchJiangshanDir(file);
    } else if (/\.(js|css|md)$/.test(entry.name)) {
      let text = readFileSync(file, 'utf8');
      const orig = text;
      text = text
        .replaceAll('https://deanchen.me/jiangshan-map/', './?scope=china')
        .replaceAll('https://deanchen.me/jiangshan-map', 'https://tanglei168.github.io/china-map')
        .replaceAll('\u2713', '·')
        .replaceAll('\u2726', '◆');
      if (entry.name === 'app.js') {
        text = text
          .replace(
            "this._lazyAssetUrl('js/atlas_snapshots.js', 'vSnapshots')",
            "this._lazyAssetUrl('./vendor/jiangshan/js/atlas_snapshots.js', 'vSnapshots')"
          )
          .replace(
            "this._lazyAssetUrl('js/i18n_dict.js', 'vI18n')",
            "this._lazyAssetUrl('./vendor/jiangshan/js/i18n_dict.js', 'vI18n')"
          )
          .replace(
            "window.addEventListener('keydown', (e) => {",
            "window.addEventListener('keydown', (e) => {\n        if (window.__WORLD_CULTURE_SCOPE && window.__WORLD_CULTURE_SCOPE !== 'china') return;"
          );
      }
      if (text !== orig) writeFileSync(file, text);
    }
  }
}
patchJiangshanDir(vendorJsDir);

// 2. Download & SHA-1 verify 49 Historical Basemaps GeoJSON snapshots
const manifest = JSON.parse(
  await readFile(path.join(output, 'data/world/snapshots.json'), 'utf8')
);
const base = 'https://raw.githubusercontent.com/aourednik/historical-basemaps/' + manifest.commit + '/';
await mkdir(snapshotsDir, { recursive: true });
await mkdir(path.join(output, 'vendor/d3'), { recursive: true });
await mkdir(path.join(output, 'vendor/three'), { recursive: true });

async function fetchBytes(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(response.status + ' ' + url);
      return Buffer.from(await response.arrayBuffer());
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }
}

async function downloadSnapshot(url, destPath, sha) {
  let bytes = await fetchBytes(url);
  if (sha) {
    const hash = createHash('sha1')
      .update('blob ' + bytes.length)
      .update(Buffer.from([0]))
      .update(bytes)
      .digest('hex');
    if (hash !== sha) throw new Error('Upstream integrity mismatch: ' + destPath);
  }
  if (destPath.endsWith('.geojson')) {
    const geo = JSON.parse(bytes.toString('utf8'));
    if (geo.type !== 'FeatureCollection' || !geo.features?.length) {
      throw new Error('Invalid GeoJSON FeatureCollection: ' + destPath);
    }
    bytes = Buffer.from(JSON.stringify(geo));
  }
  await writeFile(destPath, bytes);
}

const queue = [...manifest.snapshots];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const item = queue.shift();
      const target = path.join(snapshotsDir, item.filename);
      if (!existsSync(target)) {
        await downloadSnapshot(base + 'geojson/' + item.filename, target, item.sha);
        console.log('World snapshot: ' + item.year);
      }
    }
  })
);

await writeFile(path.join(output, 'DATA-LICENSE.txt'), await fetchBytes(base + 'LICENSE'));
await writeFile(path.join(output, 'DATA-README.md'), await fetchBytes(base + 'README.md'));

// 3. Vendor pinned D3 7.9.0 and Three.js 0.170.0 (+ patched OrbitControls)
await writeFile(
  path.join(output, 'vendor/d3/d3.min.js'),
  await fetchBytes('https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js')
);
await writeFile(
  path.join(output, 'vendor/d3/LICENSE'),
  await fetchBytes('https://cdn.jsdelivr.net/npm/d3@7.9.0/LICENSE')
);
await writeFile(
  path.join(output, 'vendor/three/three.module.min.js'),
  await fetchBytes('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js')
);
await writeFile(
  path.join(output, 'vendor/three/LICENSE'),
  await fetchBytes('https://cdn.jsdelivr.net/npm/three@0.170.0/LICENSE')
);
const orbitRaw = (
  await fetchBytes('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js')
).toString('utf8');
await writeFile(
  path.join(output, 'vendor/three/orbit-controls.js'),
  orbitRaw.replace("from 'three'", "from './three.module.min.js'")
);

console.log('Prepared unified World & China 2D/3D Historical Atlas at /world-history/');
