// Cross-Era Omni-Search & Zero-Coordinate Locator across:
// Deep-time/BCE/CE Year Queries, 15 Unified Eras, 12 Mesozoic Dinosaurs, 72 Primary-Quoted Journeys,
// 20 Dual Comparisons, 170+ CBDB/Pantheon Persons, 8 Statutory Chinese Sovereign Islands,
// 45 Capitals/Prehistoric Sites, 14 Straits, Era Milestones, and 3,054 Historical Polities.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261237';
import { WORLD_DINOSAURS, searchDinosaurs } from './world-dino-catalog.mjs?v=20261237';
import { WORLD_ERAS } from './world-eras-data.mjs?v=20261237';
import {
  WORLD_DUAL_COMPARISONS,
  WORLD_JOURNEYS,
  WORLD_PERSON_PROFILES,
} from './world-journeys-data.mjs?v=20261237';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261237';
import { getPolitySearchIndex } from './world-polity-names.mjs?v=20261237';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261237';
import { formatWorldYear, normalizeWorldYear } from './world-data-service.mjs?v=20261237';

export function parseWorldYearQuery(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  const maMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:亿年前)$/);
  if (maMatch) {
    const yr = -Math.round(Math.abs(Number(maMatch[1])) * 100000000);
    return yr >= -250000000 && yr <= -1000000 ? yr : null;
  }
  const maEn = s.match(/^(\d+(?:\.\d+)?)\s*ma$/i);
  if (maEn) {
    const yr = -Math.round(Number(maEn[1]) * 1000000);
    return yr >= -250000000 && yr <= -1000000 ? yr : null;
  }
  const wanMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:万年前)$/);
  if (wanMatch) {
    const yr = -Math.round(Number(wanMatch[1]) * 10000);
    return yr >= -250000000 && yr <= -3000 ? yr : null;
  }
  const kaEn = s.match(/^(\d+(?:\.\d+)?)\s*ka$/i);
  if (kaEn) {
    const yr = -Math.round(Number(kaEn[1]) * 1000);
    return yr >= -250000000 && yr <= -1000 ? yr : null;
  }

  const bceZh = s.match(/^(?:公元)?前\s*(\d{1,5})\s*年?$/);
  if (bceZh) {
    const n = Number(bceZh[1]);
    return n >= 1 && n <= 70000 ? -n : null;
  }
  const bceEn = s.match(/^(\d{1,5})\s*(?:bce|bc)$/i);
  if (bceEn) {
    const n = Number(bceEn[1]);
    return n >= 1 && n <= 70000 ? -n : null;
  }
  const ceZh = s.match(/^公元\s*(\d{1,4})\s*年?$/);
  if (ceZh) {
    const n = Number(ceZh[1]);
    return n >= 1 && n <= 2026 ? n : null;
  }
  const ceEn = s.match(/^(\d{1,4})\s*(?:ce|ad)$/i);
  if (ceEn) {
    const n = Number(ceEn[1]);
    return n >= 1 && n <= 2026 ? n : null;
  }
  const plain = s.match(/^(-?\d{1,5})\s*年?$/);
  if (plain) {
    const n = Number(plain[1]);
    if (n === 0) return null;
    if (n >= -10000 && n <= 2026) return n;
  }
  return null;
}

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
    if (!hit) return null;
    if (hit.kind === 'dino') return ctrl.openDinosaur(hit.dino);
    if (hit.kind === 'island') return ctrl.openSovereignIsland(hit.island);
    return ctrl.openGenealogy(hit.coord[0], hit.coord[1], hit.nameZh);
  }
  return null;
}

export function queryWorldSearchCatalog(ctrl, query) {
  const rawTrim = String(query || '').trim();
  const q = rawTrim.toLowerCase();
  if (!q) return [];
  const out = [];

  const parsedYear = parseWorldYearQuery(rawTrim);
  if (parsedYear !== null) {
    out.push({
      kind: 'year',
      badge: '历史纪年',
      scope: 'world',
      timeLabel: formatWorldYear(parsedYear),
      label: `[历史纪年] 穿越至 ${formatWorldYear(parsedYear)}`,
      sub: '直接跳转至该年份对应的全球疆域/古陆快照',
      action: () => ctrl.jumpToYear(parsedYear),
    });
  }

  for (const d of searchDinosaurs(q)) {
    out.push({
      kind: 'dino',
      badge: '3D恐龙',
      scope: 'world',
      timeLabel: d.periodZh,
      label: `[中生代3D恐龙] ${d.nameZh}（${d.latinName}）`,
      sub: `${d.periodZh} · ${d.localityZh}`,
      action: () => ctrl.openDinosaur(d),
    });
  }

  for (const isl of CHINA_SOVEREIGN_ISLANDS) {
    if (`${isl.nameZh} ${isl.groupZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'island',
        badge: '主权岛礁',
        scope: 'world',
        timeLabel: '法定版图',
        label: `[中国主权岛礁] ${isl.nameZh}`,
        sub: `${isl.groupZh} · ${isl.sourceZh}`,
        action: () => ctrl.openSovereignIsland(isl),
      });
    }
  }

  for (const d of WORLD_DUAL_COMPARISONS) {
    const dualMatch =
      `${d.titleZh} ${d.eastNameZh} ${d.westNameZh}`.toLowerCase().includes(q) ||
      (q.includes('×') &&
        q
          .split('×')
          .map((x) => x.trim())
          .every((part) => !part || `${d.titleZh} ${d.eastNameZh} ${d.westNameZh}`.toLowerCase().includes(part)));
    if (dualMatch) {
      out.push({
        kind: 'dual-person',
        badge: '双人对照',
        scope: 'world',
        timeLabel: formatWorldYear(d.eraYear),
        label: `[中外同频] ${d.titleZh}`,
        sub: `${formatWorldYear(d.eraYear)} · ${d.sourceZh}`,
        action: () => ctrl.openDualComparison(d),
      });
    }
  }

  const seenZh = new Set();
  for (const f of ctrl.features || []) {
    if (!f._rawName || seenZh.has(f._zhName)) continue;
    if (`${f._zhName} ${f._rawName}`.toLowerCase().includes(q)) {
      seenZh.add(f._zhName);
      out.push({
        kind: 'polity',
        badge: '历史疆域',
        scope: 'world',
        timeLabel: formatWorldYear(ctrl.year),
        label: `[当期疆域] ${f._zhName}`,
        sub: `${formatWorldYear(ctrl.year)} · ${f._rawName}`,
        action: () => ctrl.focusPolity(f),
      });
    }
  }

  let crossPolityCount = 0;
  const polityIndex = getPolitySearchIndex();
  const exactPolities = polityIndex.filter(
    (rec) => !seenZh.has(rec.zh) && (rec.zh.toLowerCase() === q || rec.raw.toLowerCase() === q),
  );
  const partialPolities = polityIndex.filter(
    (rec) =>
      !seenZh.has(rec.zh) &&
      rec.zh.toLowerCase() !== q &&
      rec.raw.toLowerCase() !== q &&
      (rec.zh.toLowerCase().includes(q) || rec.raw.toLowerCase().includes(q)),
  );
  for (const rec of [...exactPolities, ...partialPolities]) {
    if (crossPolityCount >= 6) break;
    if (seenZh.has(rec.zh)) continue;
    seenZh.add(rec.zh);
    crossPolityCount += 1;
    out.push({
      kind: 'polity',
      badge: '历史疆域',
      scope: 'world',
      timeLabel: `${formatWorldYear(rec.minYear)} — ${formatWorldYear(rec.maxYear)}`,
      label: `[跨期疆域] ${rec.zh}`,
      sub: `${formatWorldYear(rec.minYear)} — ${formatWorldYear(rec.maxYear)}（点击穿越至 ${formatWorldYear(rec.peakYear)}）`,
      action: () => ctrl.jumpAndFocusPolityRecord(rec),
    });
  }

  let journeyCount = 0;
  for (const j of WORLD_JOURNEYS) {
    if (journeyCount >= 5) break;
    const aliases = Array.isArray(j.aliases) ? j.aliases.join(' ') : '';
    if (`${j.nameZh} ${j.nameEn || ''} ${j.titleZh} ${j.role || ''} ${aliases}`.toLowerCase().includes(q)) {
      journeyCount += 1;
      out.push({
        kind: 'person',
        badge: '人物行迹',
        scope: 'world',
        timeLabel: j.spanZh,
        label: `[人物行迹] ${j.titleZh}`,
        sub: `点人溯事 · ${j.spanZh}`,
        action: () => ctrl.gameplay.openPerson(j),
      });
    }
  }

  let profileCount = 0;
  for (const p of WORLD_PERSON_PROFILES) {
    if (profileCount >= 4) break;
    if (`${p.nameZh} ${p.nameEn || ''} ${p.role} ${p.polityZh}`.toLowerCase().includes(q)) {
      profileCount += 1;
      out.push({
        kind: 'profile',
        badge: '人物志',
        scope: 'world',
        timeLabel: formatWorldYear(p.activeYear),
        label: `[人物志] ${p.nameZh}（${p.role}）`,
        sub: `${p.polityZh} · “${p.quoteZh.slice(0, 26)}…”`,
        action: () => ctrl.focusPersonProfile(p),
      });
    }
  }

  for (const era of WORLD_ERAS) {
    const spanText = `${formatWorldYear(era.fromYear)} — ${formatWorldYear(era.toYear)}`;
    if (`${era.title} ${era.badge || ''} ${era.seat || ''}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'era',
        badge: '历史时代',
        scope: 'world',
        timeLabel: spanText,
        label: `[历史时代] ${era.title}`,
        sub: `${spanText} · ${era.seat}`,
        action: () => ctrl.jumpToYear(era.focusYear),
      });
    }
    for (const ms of era.milestones || []) {
      if (`${ms.headline} ${ms.site || ''} ${era.fourQuestions?.turningPointZh || ''}`.toLowerCase().includes(q)) {
        out.push({
          kind: 'milestone',
          badge: '转折事件',
          scope: 'world',
          timeLabel: formatWorldYear(ms.year),
          label: `[转折事件] ${ms.headline}`,
          sub: `${formatWorldYear(ms.year)} · ${ms.site || era.title}`,
          action: () => ctrl.selectMilestone(ms),
        });
      }
    }
  }

  for (const c of WORLD_CITIES) {
    if (`${c.nameZh} ${c.nameEn} ${c.aliases.join(' ')}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'city',
        badge: '名城遗址',
        scope: 'world',
        timeLabel: c.badge,
        label: `[名城遗址] ${c.nameZh}`,
        sub: c.badge,
        action: () => ctrl.openGenealogy(c.coord[0], c.coord[1], c.nameZh),
      });
    }
  }

  for (const p of WORLD_PASSES) {
    if (`${p.nameZh} ${p.nameEn} ${p.rangeZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'pass',
        badge: '海峡关隘',
        scope: 'world',
        timeLabel: p.rangeZh,
        label: `[海峡关隘] ${p.nameZh}`,
        sub: p.rangeZh,
        action: () => ctrl.openGenealogy(p.coord[0], p.coord[1], p.nameZh),
      });
    }
  }

  const scoreHit = (item) => {
    if (item.kind === 'year') return 4;
    const clean = String(item.label || '').replace(/^\[[^\]]+\]\s*/, '').toLowerCase();
    const parts = clean.split(/[\s/（()）·]+/).filter(Boolean);
    if (clean === q || parts.includes(q)) return 3;
    if (clean.startsWith(q) || parts.some((p) => p.startsWith(q))) return 2;
    return 1;
  };
  return out
    .map((item, idx) => ({ item, idx, s: scoreHit(item) }))
    .sort((a, b) => b.s - a.s || a.idx - b.idx)
    .slice(0, 18)
    .map((x) => x.item);
}

export function getCuratedWorldSearchSuggestions(ctrl) {
  const mamen = WORLD_DINOSAURS.find((d) => d.id === 'mamenchisaurus') || WORLD_DINOSAURS[0];
  const yutyr = WORLD_DINOSAURS.find((d) => d.id === 'sinosauropteryx_yutyrannus') || WORLD_DINOSAURS[1];
  const diaoyu = CHINA_SOVEREIGN_ISLANDS[0];
  const huangyan = CHINA_SOVEREIGN_ISLANDS.find((x) => x.id === 'huangyan_dao') || CHINA_SOVEREIGN_ISLANDS[5];
  return [
    {
      title: '中生代 3D 恐龙与 7 万年史前迁徙',
      items: [
        { label: mamen.nameZh, sub: '晚侏罗世中国国宝 · 360° 3D 检视台', action: () => ctrl.openDinosaur(mamen) },
        { label: yutyr.nameZh, sub: '早白垩世辽西热河带羽恐龙 · 3D 检视台', action: () => ctrl.openDinosaur(yutyr) },
        { label: '7万年前 · 智人走出非洲', sub: '穿越至距今 7 万年古海岸快照', action: () => ctrl.jumpToYear(-70000) },
      ],
    },
    {
      title: '中国法定主权岛礁与盛世版图',
      items: [
        { label: diaoyu.nameZh, sub: diaoyu.groupZh, action: () => ctrl.openSovereignIsland(diaoyu) },
        { label: huangyan.nameZh, sub: huangyan.groupZh, action: () => ctrl.openSovereignIsland(huangyan) },
        { label: '唐朝极盛与丝路网络', sub: '穿越至公元 700 年世界格局', action: () => ctrl.jumpToYear(700) },
      ],
    },
    {
      title: '五千年全球文明枢纽',
      items: [
        { label: '长安 / 西安', sub: '周秦汉唐古都 · 点地溯源', action: () => ctrl.openGenealogy(108.94, 34.26, '长安 / 西安') },
        { label: '巴格达智慧宫', sub: '阿拔斯学术中心 · 点地溯源', action: () => ctrl.openGenealogy(44.36, 33.31, '巴格达') },
      ],
    },
  ];
}
