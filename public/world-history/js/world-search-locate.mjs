// World catalog search and zero-coordinate single/multi-stop place locator for WorldAtlasController.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261223';
import { WORLD_JOURNEYS } from './world-journeys-data.mjs?v=20261223';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261223';
import { formatWorldYear, normalizeWorldYear } from './world-data-service.mjs?v=20261223';

export async function locateOnWorldAtlas(ctrl, { year, place }) {
  const places = String(place || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const years = String(year ?? ctrl.year)
    .split(',')
    .map((s) => normalizeWorldYear(s, ctrl.year));
  await ctrl.jumpToYear(years[0]);
  if (places.length > 1) {
    const stops = places
      .map((p, idx) => {
        const hit = ctrl.data.resolvePlace(p, ctrl.features);
        if (!hit) return null;
        const yr = years[Math.min(idx, years.length - 1)];
        return {
          year: yr,
          siteZh: hit.nameZh,
          modernZh: hit.modernZh,
          coord: hit.coord,
          story: `${hit.nameZh}（${formatWorldYear(yr)}）`,
        };
      })
      .filter(Boolean);
    if (stops.length >= 2) return ctrl.gameplay.openCustomRoute(stops);
  }
  if (places.length === 1) {
    const hit = ctrl.data.resolvePlace(places[0], ctrl.features);
    if (hit) return ctrl.openGenealogy(hit.coord[0], hit.coord[1], hit.nameZh);
  }
  return null;
}

export function queryWorldSearchCatalog(ctrl, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const j of WORLD_JOURNEYS) {
    if (`${j.nameZh} ${j.nameEn} ${j.titleZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'person',
        scope: 'world',
        label: j.titleZh,
        sub: `点人溯事 · ${j.spanZh}`,
        action: () => ctrl.gameplay.openPerson(j),
      });
    }
  }
  for (const c of WORLD_CITIES) {
    if (`${c.nameZh} ${c.nameEn} ${c.aliases.join(' ')}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'city',
        scope: 'world',
        label: c.nameZh,
        sub: `世界古都 · ${c.badge}`,
        action: () => ctrl.openGenealogy(c.coord[0], c.coord[1], c.nameZh),
      });
    }
  }
  for (const p of WORLD_PASSES) {
    if (`${p.nameZh} ${p.nameEn} ${p.rangeZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'pass',
        scope: 'world',
        label: p.nameZh,
        sub: `世界海峡关隘 · ${p.rangeZh}`,
        action: () => ctrl.openGenealogy(p.coord[0], p.coord[1], p.nameZh),
      });
    }
  }
  const seenPol = new Set();
  for (const f of ctrl.features) {
    if (!f._rawName || seenPol.has(f._rawName)) continue;
    if (`${f._zhName} ${f._rawName}`.toLowerCase().includes(q)) {
      seenPol.add(f._rawName);
      out.push({
        kind: 'polity',
        scope: 'world',
        label: f._zhName,
        sub: `当期疆域 · ${f._rawName}`,
        action: () => ctrl.focusPolity(f),
      });
    }
  }
  return out.slice(0, 14);
}
