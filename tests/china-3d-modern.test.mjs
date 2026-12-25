import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadJiangshanData() {
  const ctx = { window: {}, console };
  ctx.self = ctx.window;
  for (const f of ['china_geo_data.js', 'atlas_boot.js', 'map_data.js', 'lore_data.js', 'atlas_snapshots.js']) {
    vm.runInNewContext(fs.readFileSync(`vendor/jiangshan-map/js/${f}`, 'utf8'), ctx);
  }
  return ctx.window;
}

function createMockCanvas2DContext() {
  const ops = {
    fills: [],
    strokes: [],
    texts: [],
    closePathCount: 0,
  };
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    lineJoin: 'round',
    lineCap: 'round',
    clearRect() {},
    fillRect() {},
    drawImage() {},
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {
      ops.closePathCount += 1;
    },
    setLineDash() {},
    fill() {
      ops.fills.push({ fillStyle: this.fillStyle, alpha: this.globalAlpha });
    },
    stroke() {
      ops.strokes.push({
        strokeStyle: this.strokeStyle,
        lineWidth: this.lineWidth,
        alpha: this.globalAlpha,
      });
    },
    strokeText() {},
    fillText(text, x, y) {
      ops.texts.push({ text: String(text), x, y, font: this.font, fillStyle: this.fillStyle });
    },
  };
  return { ctx, ops };
}

test('classifyProvinceBoundaries separates 34 PRC provinces, outer national border, interior borders, and 100000_JD nine-dash line', async () => {
  const w = loadJiangshanData();
  const { classifyProvinceBoundaries } = await import('../public/world-history/js/china-3d-texture.mjs');

  const topo = classifyProvinceBoundaries(w.PROVINCE_OUTLINES);
  assert.equal(topo.landProvinces.length, 34);
  assert.equal(topo.maritimeDashRings.length > 0, true);
  assert.equal(topo.outerSegments.length > 100, true);
  assert.equal(topo.interiorSegments.length > 100, true);
});

test('sortChinaPolitiesForRender places neighbor polities beneath main/rival/protectorate and never tints neighbors orange', async () => {
  const w = loadJiangshanData();
  const { sortChinaPolitiesForRender, China3DTextureCompositor } = await import(
    '../public/world-history/js/china-3d-texture.mjs'
  );

  const rocSnap = w.ATLAS_SNAPSHOTS.s_roc;
  const sorted = sortChinaPolitiesForRender(rocSnap.polities);
  const firstMainIdx = sorted.findIndex((p) => p.role === 'main');
  const lastNeighborIdx = sorted.map((p) => p.role).lastIndexOf('neighbor');
  assert.equal(lastNeighborIdx < firstMainIdx, true, 'All neighbor polities must render below main polities');

  // Verify ROC (1936) texture draw never fills neighbor countries (tint: null) with #d89c60 orange
  const { ctx, ops } = createMockCanvas2DContext();
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    getElementById: () => ({ checked: true }),
  };
  globalThis.Image = class { set src(_) {} };

  const comp = new China3DTextureCompositor(null);
  const rocDyn = w.DYNASTY_DATA.find((d) => d.key === 'roc');
  comp.renderFromAtlas({
    year: 1936,
    locale: 'zh',
    dynasties: w.DYNASTY_DATA,
    dynastyIdx: w.DYNASTY_DATA.indexOf(rocDyn),
    provinces: w.PROVINCE_OUTLINES,
    snapshots: w.ATLAS_SNAPSHOTS,
    lastRenderedSnap: rocSnap,
    hydroData: { rivers: [], lakes: [] },
  });

  const orangeFills = ops.fills.filter((f) => String(f.fillStyle).toLowerCase() === '#d89c60');
  assert.equal(orangeFills.length, 0, 'Foreign neighbor polities with null tint must never fall back to #d89c60 orange');

  // Verify PRC (2026) texture draw paints crimson PRC national border (#a43535), nine-dash (#9e2a2b), and provincial labels
  const { ctx: prcCtx, ops: prcOps } = createMockCanvas2DContext();
  comp.ctx = prcCtx;
  const prcDyn = w.DYNASTY_DATA.find((d) => d.key === 'prc');
  // Simulate app._hydrateSnapshots populating s_prc.regions
  const prcRegions = w.PROVINCE_OUTLINES
    .filter((p) => !String(p.code).includes('_JD'))
    .map((p) => ({
      title: p.title.replace(/(省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, ''),
      anchor: ['北京市', '天津市', '上海市', '重庆市', '香港特别行政区', '澳门特别行政区'].includes(p.title)
        ? null
        : p.hub,
      shape: { type: 'MultiPolygon', coordinates: p.rings },
    }));
  const prcSnap = { polities: [], prefectures: [], regions: prcRegions };

  comp.renderFromAtlas({
    year: 2026,
    locale: 'zh',
    dynasties: w.DYNASTY_DATA,
    dynastyIdx: w.DYNASTY_DATA.indexOf(prcDyn),
    provinces: w.PROVINCE_OUTLINES,
    snapshots: w.ATLAS_SNAPSHOTS,
    lastRenderedSnap: prcSnap,
    hydroData: { rivers: [], lakes: [] },
  });

  assert.equal(
    prcOps.strokes.some((s) => String(s.strokeStyle).toLowerCase() === '#a43535'),
    true,
    'PRC 3D texture must stroke crimson national outer border #a43535'
  );
  assert.equal(
    prcOps.strokes.some((s) => String(s.strokeStyle).toLowerCase() === '#9e2a2b'),
    true,
    'PRC 3D texture must stroke crimson nine-dash line #9e2a2b'
  );
  const labelTexts = prcOps.texts.map((t) => t.text);
  assert.equal(labelTexts.includes('四川') && labelTexts.includes('台湾'), true, 'PRC 3D texture must draw provincial labels');
});

test('selectVisible3DSettlementsAndPasses hides ancient passes in PRC, honors exact vanish year, and labels provincial capitals in PRC/ROC', async () => {
  const w = loadJiangshanData();
  globalThis.window = w;
  const { selectVisible3DSettlementsAndPasses } = await import(
    '../public/world-history/js/china-3d-overlays.mjs'
  );

  const prcDyn = w.DYNASTY_DATA.find((d) => d.key === 'prc');
  const prcApp = {
    year: 2026,
    locale: 'zh',
    activeTrace: null,
    _isSettlementCapital: (s) => Boolean(s.isCapital),
    _settlementAncient: (s) => s.ancient,
  };
  const prcSel = selectVisible3DSettlementsAndPasses(prcApp, prcDyn);

  assert.equal(prcSel.passes.length, 0, 'PRC modern era must not render 20 ancient strategic mountain passes');
  assert.equal(
    prcSel.settlements.length < 120 && prcSel.settlements.length >= 25,
    true,
    `PRC 3D should render capital + tier-1 provincial hubs cleanly without 357 tier-2 cylinder clutter (got ${prcSel.settlements.length})`
  );
  const labeledNames = prcSel.settlements.filter((s) => s.showLabel).map((s) => s.label);
  assert.equal(labeledNames.includes('北京'), true);
  assert.equal(labeledNames.length >= 20, true, 'Provincial capitals in PRC must retain 3D labels even when total settlements > 48');

  // Verify exact vanish year cutoff (year >= vanish is hidden, matching 2D Jiangshan)
  const customDyn = {
    key: 'tang',
    settlements: [
      { ancient: '长安', coord: [108.94, 34.26], isCapital: true },
      { ancient: '旧城', coord: [110.0, 35.0], appear: 618, vanish: 741 },
    ],
  };
  const tangSel = selectVisible3DSettlementsAndPasses({ ...prcApp, year: 741 }, customDyn);
  assert.equal(
    tangSel.settlements.some((s) => s.label === '旧城'),
    false,
    'Settlement with vanish === 741 must be hidden at year 741'
  );
  assert.equal(tangSel.passes.length > 0, true, 'Historical dynasties like Tang should still render strategic passes');
});
