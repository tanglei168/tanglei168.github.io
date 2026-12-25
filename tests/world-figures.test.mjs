import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('3-tier academic person system (world-persons.json) provides 72+ primary-quoted journeys, 168+ 6-role profiles, and 20+ dual comparisons', async () => {
  const bundle = JSON.parse(
    fs.readFileSync('public/world-history/data/world/world-persons.json', 'utf8')
  );
  const {
    WORLD_PERSON_ROLES,
    WORLD_JOURNEYS,
    WORLD_PERSON_PROFILES,
    WORLD_DUAL_COMPARISONS,
    setWorldPersonsBundle,
    findJourneyByKey,
    findPersonProfileById,
    personsActiveNearYear,
  } = await import('../public/world-history/js/world-journeys-data.mjs');

  setWorldPersonsBundle(bundle);

  assert.ok(WORLD_JOURNEYS.length >= 72, `Expected >= 72 journeys, got ${WORLD_JOURNEYS.length}`);
  assert.ok(
    WORLD_PERSON_PROFILES.length >= 168,
    `Expected >= 168 person profiles, got ${WORLD_PERSON_PROFILES.length}`
  );
  assert.ok(
    WORLD_DUAL_COMPARISONS.length >= 20,
    `Expected >= 20 East-West dual comparisons, got ${WORLD_DUAL_COMPARISONS.length}`
  );

  for (const fig of WORLD_JOURNEYS) {
    assert.ok(fig.key && fig.nameZh && fig.titleZh, `Missing identity fields on ${fig.key}`);
    assert.ok(fig.quoteZh && fig.primarySource, `Missing verbatim quoteZh or primarySource on ${fig.key}`);
    assert.ok(Array.isArray(fig.stops) && fig.stops.length >= 3, `Expected >= 3 stops on ${fig.key}`);
    for (let i = 0; i < fig.stops.length; i += 1) {
      const st = fig.stops[i];
      assert.equal(typeof st.year === 'number' && st.year !== 0, true, `Invalid stop year on ${fig.key}`);
      assert.equal(Array.isArray(st.coord) && st.coord.length === 2, true, `Invalid coord on ${fig.key}`);
      if (i > 0) {
        assert.equal(
          st.year >= fig.stops[i - 1].year,
          true,
          `Stops out of chronological order on ${fig.key}: ${fig.stops[i - 1].year} -> ${st.year}`
        );
      }
    }
  }

  const roleCounts = new Map();
  for (const p of WORLD_PERSON_PROFILES) {
    assert.ok(WORLD_PERSON_ROLES.includes(p.role), `Unexpected role ${p.role} on ${p.id}`);
    assert.ok(p.quoteZh && p.primarySource, `Missing quoteZh/primarySource on profile ${p.id}`);
    roleCounts.set(p.role, (roleCounts.get(p.role) || 0) + 1);
  }
  assert.equal(roleCounts.size, 6, 'All 6 academic biographical roles must be populated');
  for (const role of WORLD_PERSON_ROLES) {
    assert.ok((roleCounts.get(role) || 0) >= 20, `Expected >= 20 profiles in role ${role}`);
  }

  const journeyKeys = new Set(WORLD_JOURNEYS.map((j) => j.key));
  for (const dual of WORLD_DUAL_COMPARISONS) {
    assert.ok(journeyKeys.has(dual.eastKey), `Dual ${dual.id} eastKey ${dual.eastKey} missing from journeys`);
    assert.ok(journeyKeys.has(dual.westKey), `Dual ${dual.id} westKey ${dual.westKey} missing from journeys`);
    assert.ok(dual.synthesisZh && dual.sourceZh, `Dual ${dual.id} missing synthesisZh/sourceZh`);
  }

  assert.ok(findJourneyByKey('郑成功'), 'Zheng Chenggong recovery of Taiwan journey must be searchable');
  assert.ok(findJourneyByKey('杨钟健'), 'Yang Zhongjian paleontology journey must be searchable');
  assert.ok(findJourneyByKey('钱学森'), 'Qian Xuesen return journey must be searchable');
  assert.ok(findPersonProfileById('屠呦呦'), 'Tu Youyou profile must be searchable');

  const active1415 = personsActiveNearYear(1415);
  assert.ok(active1415.journeys.length >= 1, 'Expected active journeys near 1415 CE');
  const activePrehistory = personsActiveNearYear(-65000);
  assert.ok(activePrehistory.journeys.length >= 1, 'Expected Out-of-Africa journey near -65000');
});
