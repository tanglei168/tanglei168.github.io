import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadD3() {
  const ctx = { globalThis: {}, window: {}, self: {}, console };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync('public/world-history/vendor/d3/d3.min.js', 'utf8'), ctx);
  return ctx.d3;
}

test('60 deep-time & historical snapshots (-220Ma to 2026) translate 100% of global polities into pure Chinese', async () => {
  const { normalizeWorldYear } = await import('../public/world-history/js/world-data-service.mjs');
  const { WORLD_ERAS, findWorldEra } = await import('../public/world-history/js/world-eras-data.mjs');
  const { setPolityLexicon, translatePolityName } = await import(
    '../public/world-history/js/world-polity-names.mjs'
  );

  const lexicon = JSON.parse(
    fs.readFileSync('public/world-history/data/world/polity-lexicon.json', 'utf8')
  );
  setPolityLexicon(lexicon);

  assert.equal(normalizeWorldYear(-220000000), -220000000);
  assert.equal(normalizeWorldYear(-70000), -70000);
  assert.equal(normalizeWorldYear(2026), 2026);
  assert.equal(WORLD_ERAS.length, 15);
  assert.equal(findWorldEra(-160000000).key, 'mesozoic_jurassic');
  assert.equal(findWorldEra(-70000).key, 'prehistory_migration');
  assert.equal(findWorldEra(2026).key, 'contemporary');

  const manifest = JSON.parse(
    fs.readFileSync('public/world-history/data/world/snapshots.json', 'utf8')
  );
  assert.equal(manifest.snapshots.length, 60);

  const untranslated = [];
  for (const snap of manifest.snapshots) {
    const geo = JSON.parse(
      fs.readFileSync(`public/world-history/data/world/snapshots/${snap.filename}`, 'utf8')
    );
    for (const f of geo.features || []) {
      const raw = String(f.properties?.NAME || '').trim();
      if (!raw || /^unclaimed$/i.test(raw)) continue;
      const zh = translatePolityName(raw);
      if (!/[\u4e00-\u9fff]/.test(zh) || /[A-Za-z]{2,}/.test(zh)) {
        untranslated.push(`${snap.year}:${raw}->${zh}`);
      }
    }
  }
  assert.deepEqual(untranslated, [], `Expected 100% pure Chinese polity names, failed: ${untranslated.slice(0, 10)}`);
});

test('K12 domestic China territorial compliance across modern snapshots, modern-countries.geojson, 10-dash line, and 8 sovereign islands', async () => {
  const d3 = loadD3();
  const { WorldDataService } = await import('../public/world-history/js/world-data-service.mjs');
  const { setPolityLexicon } = await import('../public/world-history/js/world-polity-names.mjs');
  const { CHINA_SOVEREIGN_ISLANDS } = await import(
    '../public/world-history/js/world-sovereign-islands.mjs'
  );
  const { WORLD_CITIES } = await import('../public/world-history/js/world-cities-data.mjs');

  setPolityLexicon(
    JSON.parse(fs.readFileSync('public/world-history/data/world/polity-lexicon.json', 'utf8'))
  );
  const svc = new WorldDataService(d3);

  const geo2010 = JSON.parse(
    fs.readFileSync('public/world-history/data/world/snapshots/world_2010.geojson', 'utf8')
  );
  const feats2026 = svc._prepareFeatures(geo2010, false);
  for (const [label, pt] of [
    ['北京', [116.4, 39.9]],
    ['拉萨', [91.1, 29.65]],
    ['藏南达旺', [91.86, 27.59]],
    ['阿克赛钦', [79.1, 35.1]],
    ['乌鲁木齐', [87.6, 43.8]],
    ['台北', [121.5, 25.04]],
    ['香港', [114.17, 22.3]],
  ]) {
    const hit = svc.findFeatureAt(feats2026, pt[0], pt[1]);
    assert.ok(hit, `Expected sovereign China hit at ${label}`);
    assert.equal(hit._zhName, '中华人民共和国', `Expected ${label} in 2026 to belong to 中华人民共和国`);
  }

  const modern = JSON.parse(
    fs.readFileSync('public/world-history/data/world/modern-countries.geojson', 'utf8')
  );
  assert.equal(
    modern.features.some((f) => String(f.id) === '158' || f.properties?.name === 'Taiwan'),
    false,
    'Modern borders must never include separate Taiwan country 158'
  );
  assert.equal(
    modern.features.some((f) => String(f.id) === '156' || f.properties?.name === 'China'),
    true,
    'Modern borders must include unified China outline 156'
  );

  const dash = JSON.parse(fs.readFileSync('public/world-history/data/world/nine-dash.json', 'utf8'));
  assert.equal(dash.geometry.coordinates.length, 10, 'Expected statutory 10-segment DataV 100000_JD line');
  assert.equal(CHINA_SOVEREIGN_ISLANDS.length, 8, 'Expected 8 Chinese sovereign island anchors');
  const taipei = WORLD_CITIES.find((c) => c.key === 'taipei');
  assert.ok(taipei && taipei.capitals.length === 0, 'Taipei must never be marked as a national capital');
});

test('3D Globe spherical projection invertibility and 12 Mesozoic Three.js 3D dinosaur anatomical meshes', async () => {
  const THREE = await import('../public/world-history/vendor/three/three.module.min.js');
  const { GLOBE_R, lngLatToVec3, vec3ToLngLat } = await import(
    '../public/world-history/js/world-3d-painter.mjs'
  );
  const { WORLD_DINOSAURS } = await import('../public/world-history/js/world-dino-catalog.mjs');
  const { buildDinosaurMesh, buildHumanScaleMesh } = await import(
    '../public/world-history/js/world-dino-meshes.mjs'
  );

  const v = lngLatToVec3(91.1, 29.65, GLOBE_R + 0.16);
  const [rtLng, rtLat] = vec3ToLngLat(v);
  assert.ok(Math.abs(rtLng - 91.1) < 1e-4 && Math.abs(rtLat - 29.65) < 1e-4);

  assert.equal(WORLD_DINOSAURS.length, 12);
  assert.equal(WORLD_DINOSAURS.filter((d) => d.isChinaTreasure).length, 5);
  for (const dino of WORLD_DINOSAURS) {
    const group = buildDinosaurMesh(THREE, dino);
    assert.ok(group && group.isGroup);
    group.userData.animateIdle(0.75);
  }
  const human = buildHumanScaleMesh(THREE);
  assert.ok(human && human.isGroup);
});
