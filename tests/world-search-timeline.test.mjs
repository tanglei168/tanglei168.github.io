import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function createMockWorldCtrl(initialYear = 1500) {
  const calls = [];
  const ctrl = {
    year: initialYear,
    features: [
      {
        _rawName: 'Ming Chinese Empire',
        _zhName: '明朝',
        _center: [114.2, 32.5],
        _area: 0.25,
      },
    ],
    focusedPolity: null,
    calls,
    gameplay: {
      journey: null,
      openPerson(person) {
        calls.push({ type: 'openPerson', person });
      },
    },
    async jumpToYear(yr) {
      ctrl.year = yr;
      calls.push({ type: 'jumpToYear', year: yr });
      return true;
    },
    async jumpAndFocusPolityRecord(rec) {
      ctrl.year = rec.peakYear;
      ctrl.focusedPolity = rec.raw;
      calls.push({ type: 'jumpAndFocusPolityRecord', rec });
    },
    focusPolity(f) {
      ctrl.focusedPolity = f._rawName;
      calls.push({ type: 'focusPolity', rawName: f._rawName });
    },
    openDinosaur(dino) {
      calls.push({ type: 'openDinosaur', id: dino.id });
    },
    openSovereignIsland(isl) {
      calls.push({ type: 'openSovereignIsland', id: isl.id });
    },
    openDualComparison(dual) {
      calls.push({ type: 'openDualComparison', id: dual.id });
    },
    focusPersonProfile(prof) {
      calls.push({ type: 'focusPersonProfile', id: prof.id });
    },
    selectMilestone(m) {
      calls.push({ type: 'selectMilestone', year: m.year, headline: m.headline });
    },
    openGenealogy(lng, lat, title) {
      calls.push({ type: 'openGenealogy', lng, lat, title });
    },
  };
  return ctrl;
}

test('parseWorldYearQuery parses deep-time Ma/ka, BCE/CE Chinese & English year queries while rejecting invalid years', async () => {
  const { parseWorldYearQuery } = await import(
    '../public/world-history/js/world-search-locate.mjs'
  );

  assert.equal(parseWorldYearQuery('1.6亿年前'), -160000000);
  assert.equal(parseWorldYearQuery('125 Ma'), -125000000);
  assert.equal(parseWorldYearQuery('7万年前'), -70000);
  assert.equal(parseWorldYearQuery('45 ka'), -45000);
  assert.equal(parseWorldYearQuery('前221'), -221);
  assert.equal(parseWorldYearQuery('公元前 331 年'), -331);
  assert.equal(parseWorldYearQuery('-480'), -480);
  assert.equal(parseWorldYearQuery('331 BCE'), -331);
  assert.equal(parseWorldYearQuery('751'), 751);
  assert.equal(parseWorldYearQuery('1453年'), 1453);
  assert.equal(parseWorldYearQuery('公元1949年'), 1949);
  assert.equal(parseWorldYearQuery('2026'), 2026);
  assert.equal(parseWorldYearQuery('0'), null);
  assert.equal(parseWorldYearQuery('99999'), null);
  assert.equal(parseWorldYearQuery('罗马帝国'), null);
});

test('queryWorldSearchCatalog searches 3D dinosaurs, sovereign islands, 3,054 cross-era polities, journeys, duals, profiles, eras & milestones', async () => {
  const { setPolityLexicon, setPolitySearchIndex } = await import(
    '../public/world-history/js/world-polity-names.mjs?v=20261247'
  );
  const { setWorldPersonsBundle } = await import(
    '../public/world-history/js/world-journeys-data.mjs?v=20261247'
  );
  const { queryWorldSearchCatalog, getCuratedWorldSearchSuggestions } = await import(
    '../public/world-history/js/world-search-locate.mjs?v=20261247'
  );

  setPolityLexicon(
    JSON.parse(fs.readFileSync('public/world-history/data/world/polity-lexicon.json', 'utf8'))
  );
  setPolitySearchIndex(
    JSON.parse(fs.readFileSync('public/world-history/data/world/polity-index.json', 'utf8'))
  );
  setWorldPersonsBundle(
    JSON.parse(fs.readFileSync('public/world-history/data/world/world-persons.json', 'utf8'))
  );

  const ctrl = createMockWorldCtrl(1500);

  // 1. 3D Dinosaur search
  const dinoHits = queryWorldSearchCatalog(ctrl, '马门溪龙');
  assert.ok(dinoHits.some((h) => h.kind === 'dino'));
  dinoHits[0].action();
  assert.ok(ctrl.calls.some((c) => c.type === 'openDinosaur' && c.id === 'mamenchisaurus'));
  assert.ok(queryWorldSearchCatalog(ctrl, '东亚恐龙').filter((h) => h.kind === 'dino').length >= 6);

  // 2. Statutory Chinese sovereign island search
  const islandHits = queryWorldSearchCatalog(ctrl, '钓鱼岛');
  assert.ok(islandHits.some((h) => h.kind === 'island'));

  // 3. Cross-era polity search from 1500 -> Roman Empire
  const romanHits = queryWorldSearchCatalog(ctrl, '罗马帝国');
  const topRoman = romanHits.find((h) => h.kind === 'polity');
  assert.ok(topRoman, 'Expected cross-era polity hit for 罗马帝国');
  await topRoman.action();
  assert.equal(ctrl.focusedPolity, 'Roman Empire');

  // 4. Dual-person & journey search
  const dualHits = queryWorldSearchCatalog(ctrl, '孔子 × 苏格拉底');
  assert.ok(dualHits.some((h) => h.kind === 'dual-person'));

  const journeyHits = queryWorldSearchCatalog(ctrl, '郑成功');
  assert.ok(journeyHits.some((h) => h.kind === 'person'));

  // 5. Milestone & Era search
  assert.ok(queryWorldSearchCatalog(ctrl, '怛罗斯').some((h) => h.kind === 'milestone'));
  assert.ok(queryWorldSearchCatalog(ctrl, '大航海').some((h) => h.kind === 'era'));

  // 6. Empty-focus curated discovery groups
  const groups = getCuratedWorldSearchSuggestions(ctrl);
  assert.ok(Array.isArray(groups) && groups.length >= 3);
});

test('15-era piecewise nonlinear scrubber & 4 macro-epoch lenses maintain strict monotonicity from -250Ma to 2026', async () => {
  const {
    MACRO_EPOCHS,
    setMacroEpochLens,
    yearToScrubberFrac,
    scrubberFracToYear,
  } = await import('../public/world-history/js/world-scrubber.mjs');

  assert.equal(MACRO_EPOCHS.length, 4);
  setMacroEpochLens('all');

  let prevFrac = -1;
  const sampleYears = [
    -220000000, -160000000, -125000000, -68000000, -70000, -45000, -10000, -3000, -500, -221, 1,
    700, 1400, 1789, 1914, 1945, 1949, 2010, 2026,
  ];
  for (const y of sampleYears) {
    const f = yearToScrubberFrac(y);
    assert.ok(f > prevFrac, `Non-monotonic scrubber fraction at ${y}: ${f} <= ${prevFrac}`);
    prevFrac = f;
    const back = scrubberFracToYear(f);
    assert.notEqual(back, 0, 'Year 0 must never be emitted');
  }

  setMacroEpochLens('civilization');
  assert.equal(yearToScrubberFrac(-3000), 0);
  assert.ok(Math.abs(yearToScrubberFrac(2026) - 1) < 1e-6);
  setMacroEpochLens('all');
});
