// 3-Tier Academic Historical Person Runtime (CBDB / MIT Pantheon 1.0 / Jiangshan parity):
// Tier 1: 72 multi-stop primary-quoted WORLD_JOURNEYS (点人溯事)
// Tier 2: 170+ settled thinkers/scientists/reformers WORLD_PERSON_PROFILES across 6 roles
// Tier 3: 20 contemporaneous East-West WORLD_DUAL_COMPARISONS

export const WORLD_PERSON_ROLES = Object.freeze([
  '思想与哲学',
  '科学、数学与医学',
  '制度、改革与国家治理',
  '文学、史学与艺术',
  '航海、地理与考古探索',
  '近代独立、反法西斯与当代科创',
]);

// Live arrays populated synchronously via setWorldPersonsBundle() once world-persons.json loads
export const WORLD_JOURNEYS = [];
export const WORLD_PERSON_PROFILES = [];
export const WORLD_DUAL_COMPARISONS = [];

export function setWorldPersonsBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return;
  if (Array.isArray(bundle.journeys)) {
    WORLD_JOURNEYS.splice(0, WORLD_JOURNEYS.length, ...bundle.journeys);
  }
  if (Array.isArray(bundle.personProfiles)) {
    WORLD_PERSON_PROFILES.splice(0, WORLD_PERSON_PROFILES.length, ...bundle.personProfiles);
  }
  if (Array.isArray(bundle.dualComparisons)) {
    WORLD_DUAL_COMPARISONS.splice(0, WORLD_DUAL_COMPARISONS.length, ...bundle.dualComparisons);
  }
}

export function findJourneyByKey(keyOrName) {
  if (!keyOrName) return null;
  const q = String(keyOrName).trim().toLowerCase();
  return (
    WORLD_JOURNEYS.find(
      (j) =>
        j.key === keyOrName ||
        j.key.toLowerCase() === q ||
        j.nameZh === keyOrName ||
        j.nameZh.toLowerCase().includes(q) ||
        j.nameEn.toLowerCase().includes(q),
    ) || null
  );
}

export function findPersonProfileById(idOrName) {
  if (!idOrName) return null;
  const q = String(idOrName).trim().toLowerCase();
  return (
    WORLD_PERSON_PROFILES.find(
      (p) =>
        p.id === idOrName ||
        p.nameZh === idOrName ||
        p.nameZh.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q)),
    ) || null
  );
}

export function findDualComparisonById(id) {
  return WORLD_DUAL_COMPARISONS.find((d) => d.id === id) || null;
}

export function personsActiveNearYear(year, windowYears = 80) {
  const y = Number(year);
  if (!Number.isFinite(y) || y < -1000000) return { journeys: [], profiles: [], duals: [] };
  const win = y < -3000 ? 15000 : windowYears;

  const journeys = WORLD_JOURNEYS.filter((j) => {
    const firstY = j.stops?.[0]?.year ?? j.birthYear ?? 0;
    const lastY = j.stops?.[j.stops.length - 1]?.year ?? j.deathYear ?? firstY;
    return y >= firstY - win && y <= lastY + win;
  });

  const profiles = WORLD_PERSON_PROFILES.filter((p) => {
    const b = Number.isFinite(p.birthYear) ? p.birthYear : p.activeYear - 30;
    const d = Number.isFinite(p.deathYear) ? p.deathYear : p.activeYear + 30;
    return y >= b - win * 0.6 && y <= d + win * 0.6;
  });

  const duals = WORLD_DUAL_COMPARISONS.filter((d) => Math.abs(d.eraYear - y) <= Math.max(win * 1.5, 120));
  return { journeys, profiles, duals };
}
