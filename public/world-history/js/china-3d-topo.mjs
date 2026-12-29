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

export function extractChinaTrajectorySpec(app, colors) {
  if (app.activePerson && Array.isArray(app.activePerson.events)) {
    const events = app.activePerson.events;
    const activeIdx = app.activePersonEventIdx;
    const curEv = activeIdx >= 0 ? events[activeIdx] : null;
    const isMulti = Boolean(app.activePerson.isMulti);
    const rawTracks = Array.isArray(app.activePerson.tracks) && app.activePerson.tracks.length > 0
      ? app.activePerson.tracks
      : [{ personIdx: 0, events }];
    const visSet = isMulti && typeof app._getVisiblePersonTracks === 'function'
      ? new Set(app._getVisiblePersonTracks().map((t) => t.personIdx))
      : null;
    const legs = [];
    rawTracks.forEach((tr, tPos) => {
      const trEvs = (tr.events || []).filter((ev) => Array.isArray(ev.coord));
      const dimmed = Boolean(visSet && activeIdx >= 0 && !visSet.has(tr.personIdx));
      let focusStep = -1;
      if (curEv && !dimmed) {
        if (!isMulti) {
          focusStep = activeIdx;
        } else if (curEv.isSharedEncounter && Array.isArray(curEv.participants)) {
          const matchedPt = curEv.participants.find((pt) => pt.personIdx === tr.personIdx);
          if (matchedPt) focusStep = matchedPt.stepIdx;
        } else if (curEv.personIdx === tr.personIdx) {
          focusStep = curEv.personStepIdx ?? activeIdx;
        }
      } else if (!curEv && tPos === 0 && trEvs.length > 1) {
        focusStep = 1;
      }
      const color = colors[tPos % colors.length];
      for (let i = 0; i < trEvs.length - 1; i += 1) {
        const prevEv = trEvs[i];
        const nextEv = trEvs[i + 1];
        const keepVia = Boolean(nextEv.via || nextEv.fromCoord)
          && Array.isArray(nextEv.prevStopCoord)
          && Math.hypot(prevEv.coord[0] - nextEv.prevStopCoord[0], prevEv.coord[1] - nextEv.prevStopCoord[1]) < 1.2;
        const startC = keepVia && Array.isArray(nextEv.fromCoord) ? nextEv.fromCoord : prevEv.coord;
        const rawVia = keepVia && Array.isArray(nextEv.via) ? nextEv.via : [];
        const viaPts = rawVia.length > 0 && Array.isArray(rawVia[0]) ? rawVia : rawVia.length === 2 && Number.isFinite(rawVia[0]) ? [rawVia] : [];
        legs.push({ chain: [startC, ...viaPts, nextEv.coord], color, isFocus: focusStep === i + 1, isDimmed: dimmed });
      }
    });
    const stops = events
      .map((ev, idx) => (Array.isArray(ev.coord) ? { coord: ev.coord, label: `${idx + 1}. ${ev.siteZh || ev.site || ''}`, idx } : null))
      .filter(Boolean);
    return { legs, stops, activeIdx, kind: 'person-stop', isPerson: true };
  }
  const rawCustom = Array.isArray(app.activeCustomRoute) ? app.activeCustomRoute : app.activeCustomRoute?.stops;
  if (Array.isArray(rawCustom)) {
    const raw = rawCustom.filter((s) => Array.isArray(s.coord));
    const activeIdx = app.customRouteStopIdx ?? -1;
    const trackIds = Array.from(new Set(raw.map((s) => s.trackIdx || 0)));
    const legs = [];
    for (let i = 0; i < raw.length - 1; i += 1) {
      if ((raw[i].trackIdx || 0) !== (raw[i + 1].trackIdx || 0)) continue;
      const tPos = trackIds.indexOf(raw[i].trackIdx || 0);
      const isFocus = activeIdx === i + 1 || (activeIdx < 0 && i === 0);
      legs.push({ chain: [raw[i].coord, raw[i + 1].coord], color: colors[tPos % colors.length], isFocus, isDimmed: false });
    }
    const stops = raw.map((st, idx) => ({
      coord: st.coord,
      label: `${idx + 1}. ${st.query || st.name || st.resolvedName || st.raw || ''}`,
      idx,
    }));
    return { legs, stops, activeIdx, kind: 'route-stop', isPerson: false };
  }
  return null;
}
