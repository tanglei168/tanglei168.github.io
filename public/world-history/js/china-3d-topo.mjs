// Topological & settlement filtering helpers for China 3D Terrain Sandbox,
// strictly aligned with Jiangshan Atlas (江山时序) 2D modern PRC & historical dynasty rules.

const DEG_TO_RAD = Math.PI / 180;

const POLITY_Z_ORDER = Object.freeze({
  neighbor: 0,
  main: 1,
  rival: 2,
  protectorate: 3,
});

const PROVINCE_TOPO_CACHE = new WeakMap();

function approxKm(a, b) {
  const dLat = (b[1] - a[1]) * DEG_TO_RAD;
  const dLng = (b[0] - a[0]) * DEG_TO_RAD;
  const h =
    Math.sin(dLat * 0.5) ** 2 +
    Math.cos(a[1] * DEG_TO_RAD) * Math.cos(b[1] * DEG_TO_RAD) * Math.sin(dLng * 0.5) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function sortChinaPolitiesForRender(polities) {
  if (!Array.isArray(polities)) return [];
  return polities
    .slice()
    .sort((a, b) => (POLITY_Z_ORDER[a?.role] ?? 1) - (POLITY_Z_ORDER[b?.role] ?? 1));
}

export function classifyProvinceBoundaries(provinces) {
  if (!Array.isArray(provinces) || provinces.length === 0) {
    return { landProvinces: [], maritimeDashRings: [], outerSegments: [], interiorSegments: [] };
  }
  const cached = PROVINCE_TOPO_CACHE.get(provinces);
  if (cached) return cached;

  const ptKey = (pt) => `${Math.round(pt[0] * 100)},${Math.round(pt[1] * 100)}`;
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const landProvinces = [];
  const maritimeDashRings = [];
  const edgeCounts = new Map();
  const dedupRings = [];

  for (const prov of provinces) {
    if (!prov || !Array.isArray(prov.rings)) continue;
    if (String(prov.code).includes('_JD')) {
      for (const poly of prov.rings) {
        if (!Array.isArray(poly)) continue;
        for (const ring of poly) {
          if (Array.isArray(ring) && ring.length >= 2) maritimeDashRings.push(ring);
        }
      }
      continue;
    }

    landProvinces.push(prov);
    for (let polyIdx = 0; polyIdx < prov.rings.length; polyIdx += 1) {
      const poly = prov.rings[polyIdx];
      if (!Array.isArray(poly)) continue;
      for (let ringIdx = 0; ringIdx < poly.length; ringIdx += 1) {
        const ring = poly[ringIdx];
        if (!Array.isArray(ring) || ring.length < 3) continue;
        const pts = [];
        const keys = [];
        for (let i = 0; i < ring.length; i += 1) {
          const pt = ring[i];
          if (!Array.isArray(pt) || pt.length < 2) continue;
          const k = ptKey(pt);
          if (keys.length > 0 && keys[keys.length - 1] === k) continue;
          pts.push(pt);
          keys.push(k);
        }
        while (keys.length > 1 && keys[keys.length - 1] === keys[0]) {
          keys.pop();
          pts.pop();
        }
        if (keys.length < 3) continue;
        for (let i = 0; i < keys.length; i += 1) {
          const ek = edgeKey(keys[i], keys[(i + 1) % keys.length]);
          edgeCounts.set(ek, (edgeCounts.get(ek) || 0) + 1);
        }
        dedupRings.push({ pts, keys });
      }
    }
  }

  const seenEdges = new Set();
  const outerSegments = [];
  const interiorSegments = [];
  for (const rec of dedupRings) {
    const n = rec.keys.length;
    for (let i = 0; i < n; i += 1) {
      const next = (i + 1) % n;
      const ek = edgeKey(rec.keys[i], rec.keys[next]);
      if (seenEdges.has(ek)) continue;
      seenEdges.add(ek);
      const seg = [rec.pts[i], rec.pts[next]];
      if ((edgeCounts.get(ek) || 0) >= 2) interiorSegments.push(seg);
      else outerSegments.push(seg);
    }
  }

  const result = { landProvinces, maritimeDashRings, outerSegments, interiorSegments };
  PROVINCE_TOPO_CACHE.set(provinces, result);
  return result;
}

export function selectVisible3DSettlementsAndPasses(app, dynasty) {
  const year = app ? app.year : 2026;
  const rawSettlements = (dynasty && dynasty.settlements) || [];
  const activeAll = rawSettlements.filter(
    (s) =>
      Array.isArray(s?.coord) &&
      (s.appear === undefined || year >= s.appear) &&
      (s.vanish === undefined || year < s.vanish),
  );

  const isDenseEra = activeAll.length > 56;
  const isModDyn = Boolean(dynasty && (dynasty.key === 'roc' || dynasty.key === 'prc'));
  const settlements = [];

  for (const s of activeAll) {
    const isCap =
      app && typeof app._isSettlementCapital === 'function'
        ? app._isSettlementCapital(s, year)
        : Boolean(s.isCapital);
    const isTier2 = s.tier === 2 && !isCap;
    const isTraced =
      Array.isArray(app?.activeTrace) &&
      app.activeTrace.length === 2 &&
      approxKm(app.activeTrace, s.coord) <= 32;

    if (isDenseEra && isTier2 && !isTraced) continue;

    const rawName =
      app && typeof app._settlementAncient === 'function'
        ? app._settlementAncient(s, year)
        : s.ancient;
    const label =
      app && app.locale === 'en'
        ? isModDyn && typeof app.trModernCity === 'function'
          ? app.trModernCity(rawName)
          : typeof app.trTerm === 'function'
            ? app.trTerm(rawName)
            : rawName
        : rawName;

    settlements.push({
      raw: s,
      coord: s.coord,
      isCap,
      isTier2,
      label,
      showLabel: isCap || !isTier2 || !isDenseEra || isTraced,
    });
  }

  settlements.sort((a, b) => Number(b.isCap) - Number(a.isCap));

  const passes = [];
  if (!dynasty || dynasty.key !== 'prc') {
    const loreSource = globalThis.window?.ATLAS_LORE_DATA?.STRATEGIC_PASSES || [];
    for (const p of loreSource) {
      if (!Array.isArray(p?.coord)) continue;
      if (p.appear !== undefined && year < p.appear) continue;
      if (p.vanish !== undefined && year >= p.vanish) continue;
      const pName =
        app && typeof app._passName === 'function'
          ? app._passName(p, year, app.locale)
          : p.ancientZh;
      passes.push({ raw: p, coord: p.coord, label: pName });
    }
  }

  return { settlements, passes };
}
