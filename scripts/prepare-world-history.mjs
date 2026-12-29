import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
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

const CHINA_RITUAL_BAND_TINTS = {
  zhanguo: { bandTint: '#8f3529' },
  qin: { bandTint: '#2f2d2b' },
  xihan: { bandTint: '#b88a28' },
  donghan: { bandTint: '#b5452f' },
  sanguo: { bandTint: '#c4932f' },
  xijin: { bandTint: '#ebe6da', isLightBand: true },
  dongjin: { bandTint: '#e2ddd0', isLightBand: true },
  nanbei: { bandTint: '#3a3d42' },
  sui: { bandTint: '#a63a2c' },
  tang: { bandTint: '#c6952b' },
  wudai: { bandTint: '#3f7459' },
  beisong: { bandTint: '#b83d2e' },
  nansong: { bandTint: '#9e3226' },
  yuan: { bandTint: '#ece8de', isLightBand: true },
  ming: { bandTint: '#b23a3a' },
  qing: { bandTint: '#d4a017' },
  roc: { bandTint: '#3b5d85' },
  prc: { bandTint: '#c8322b' },
};

function injectRitualBandTints(mapDataSrc) {
  const lines = mapDataSrc.split('\n');
  const out = [];
  let curKey = null;
  for (const line of lines) {
    const km = line.match(/^    "key": "([a-z]+)",$/);
    if (km && CHINA_RITUAL_BAND_TINTS[km[1]]) curKey = km[1];
    if (/^    "(bandTint|isLightBand)":/.test(line)) continue;
    out.push(line);
    if (curKey && /^    "tint": "#[0-9a-fA-F]{6}",$/.test(line)) {
      const r = CHINA_RITUAL_BAND_TINTS[curKey];
      out.push(`    "bandTint": "${r.bandTint}",`);
      if (r.isLightBand) out.push('    "isLightBand": true,');
      curKey = null;
    }
  }
  return out.join('\n');
}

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
          )
          .replace(
            'cell.style.background = d.tint;',
            "cell.style.background = d.bandTint || d.tint;\n        if (d.isLightBand) cell.classList.add('is-light-band');"
          );
      } else if (entry.name === 'map_data.js') {
        text = injectRitualBandTints(text);
      }
      if (text !== orig) writeFileSync(file, text);
    }
  }
}
patchJiangshanDir(vendorJsDir);

// 2. Verify all 60 pre-built K12-sanitized deep-time, prehistory, and civilization GeoJSON snapshots
// and academic JSON bundles synced from worldCulture (never overwrite with raw upstream snapshots).
const manifest = JSON.parse(
  await readFile(path.join(output, 'data/world/snapshots.json'), 'utf8')
);
const snapshots = Array.isArray(manifest) ? manifest : manifest.snapshots;
if (!Array.isArray(snapshots) || snapshots.length < 60) {
  throw new Error(`Expected >= 60 sanitized snapshots in snapshots.json, got ${snapshots?.length}`);
}
for (const item of snapshots) {
  const target = path.join(snapshotsDir, item.filename);
  if (!existsSync(target)) {
    throw new Error(`Missing sanitized snapshot file: ${target}`);
  }
}
for (const bundle of [
  'modern-countries.geojson',
  'nine-dash.json',
  'polity-lexicon.json',
  'polity-index.json',
  'world-lore.json',
  'world-persons.json',
  'world-i18n-en.json',
]) {
  const bundlePath = path.join(output, 'data/world', bundle);
  if (!existsSync(bundlePath)) {
    throw new Error(`Missing required worldCulture academic bundle: ${bundlePath}`);
  }
}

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

// 3. Vendor pinned D3 7.9.0 and Three.js 0.170.0 (+ patched OrbitControls) if not already copied
if (!existsSync(path.join(output, 'vendor/d3/d3.min.js'))) {
  await writeFile(
    path.join(output, 'vendor/d3/d3.min.js'),
    await fetchBytes('https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js')
  );
  await writeFile(
    path.join(output, 'vendor/d3/LICENSE'),
    await fetchBytes('https://cdn.jsdelivr.net/npm/d3@7.9.0/LICENSE')
  );
}
if (!existsSync(path.join(output, 'vendor/three/three.module.min.js'))) {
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
}

console.log(`Prepared unified World (${snapshots.length} sanitized snapshots) & China 2D/3D Historical Atlas at /world-history/`);
