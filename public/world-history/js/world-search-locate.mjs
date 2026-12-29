// Cross-Era Omni-Search & Zero-Coordinate Locator across:
// Deep-time/BCE/CE Year Queries, 15 Unified Eras, 17 Mesozoic Dinosaurs, 72 Primary-Quoted Journeys,
// 20 Dual Comparisons, 179 CBDB/Pantheon Persons, 8 Statutory Chinese Sovereign Islands,
// 45 Capitals/Prehistoric Sites, 14 Straits, 8 Trade Corridors, Era Milestones, and 3,054 Polities.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261247';
import { WORLD_DINOSAURS, searchDinosaurs } from './world-dino-catalog.mjs?v=20261247';
import { WORLD_ERAS } from './world-eras-data.mjs?v=20261247';
import { formatWorldYearI18n, isWorldEn, polityDisplayName } from './world-i18n.mjs?v=20261247';
import {
  localizeCity, localizeCorridor, localizeDinosaur, localizeDualComparison,
  localizeEra, localizeIsland, localizeJourney, localizePass, localizePersonProfile,
} from './world-i18n-entities.mjs?v=20261247';
import { WORLD_DUAL_COMPARISONS, WORLD_JOURNEYS, WORLD_PERSON_PROFILES } from './world-journeys-data.mjs?v=20261247';
import { WORLD_CORRIDORS, WORLD_PASSES } from './world-passes-corridors.mjs?v=20261247';
import { getPolitySearchIndex } from './world-polity-names.mjs?v=20261247';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261247';
import { normalizeWorldYear } from './world-data-service.mjs?v=20261247';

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
  const bce = s.match(/^(?:公元)?前\s*(\d{1,5})\s*年?$/) || s.match(/^(\d{1,5})\s*(?:bce|bc)$/i);
  if (bce) { const n = Number(bce[1]); return n >= 1 && n <= 70000 ? -n : null; }
  const ce = s.match(/^公元\s*(\d{1,4})\s*年?$/) || s.match(/^(\d{1,4})\s*(?:ce|ad)$/i);
  if (ce) { const n = Number(ce[1]); return n >= 1 && n <= 2026 ? n : null; }
  const plain = s.match(/^(-?\d{1,5})\s*年?$/);
  if (plain) {
    const n = Number(plain[1]);
    if (n !== 0 && n >= -10000 && n <= 2026) return n;
  }
  return null;
}

export async function locateOnWorldAtlas(ctrl, { year, place }) {
  const places = String(place || '').split(',').map((s) => s.trim()).filter(Boolean);
  const years = String(year ?? ctrl.year).split(',').map((s) => normalizeWorldYear(s, ctrl.year));
  await ctrl.jumpToYear(years[0]);

  if (places.length > 1) {
    const stops = places.map((p, idx) => {
      const hit = ctrl.data.resolvePlace(p, ctrl.features);
      if (!hit) return null;
      const yr = years[Math.min(idx, years.length - 1)];
      const yrStr = formatWorldYearI18n(yr);
      return {
        year: yr, siteZh: hit.nameZh, modernZh: hit.modernZh, coord: hit.coord,
        story: isWorldEn() ? `${hit.nameZh} (${yrStr})` : `${hit.nameZh}（${yrStr}）`,
      };
    }).filter(Boolean);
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

function collectYearDinoIslandDualHits(rawTrim, q, en, ctrl, out) {
  const parsedYear = parseWorldYearQuery(rawTrim);
  if (parsedYear !== null) {
    const yrStr = formatWorldYearI18n(parsedYear);
    const title = en ? `Jump to ${yrStr}` : `穿越至 ${yrStr}`;
    out.push({
      kind: 'year', year: parsedYear, badge: en ? 'Chronology' : '历史纪年', scope: 'world', timeLabel: yrStr,
      title, label: en ? `[Chronology] ${title}` : `[历史纪年] ${title}`,
      sub: en ? 'Jump directly to the global territory / paleocontinent snapshot for this year' : '直接跳转至该年份对应的全球疆域/古陆快照',
      action: () => ctrl.jumpToYear(parsedYear),
    });
  }

  const matchedDinos = new Set(searchDinosaurs(q));
  for (const d of WORLD_DINOSAURS) {
    const ld = localizeDinosaur(d);
    if (`${ld.nameEn} ${ld.period} ${ld.locality}`.toLowerCase().includes(q)) matchedDinos.add(d);
  }
  for (const rawD of matchedDinos) {
    const d = localizeDinosaur(rawD);
    const title = en ? (d.nameZh === rawD.latinName ? rawD.latinName : `${d.nameZh} (${rawD.latinName})`) : `${d.nameZh}（${rawD.latinName}）`;
    out.push({
      kind: 'dino', dino: rawD.id, year: rawD.snapshotYear, badge: en ? '3D Dino' : '3D恐龙', scope: 'world', timeLabel: d.periodZh,
      title, label: en ? `[Mesozoic 3D Dino] ${title}` : `[中生代3D恐龙] ${title}`, sub: `${d.periodZh} · ${d.localityZh}`,
      action: () => ctrl.openDinosaur(rawD),
    });
  }

  for (const rawIsl of CHINA_SOVEREIGN_ISLANDS) {
    const isl = localizeIsland(rawIsl);
    if (`${rawIsl.key} ${rawIsl.nameZh} ${rawIsl.groupZh} ${isl.nameZh} ${isl.groupZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'island', place: rawIsl.key, year: 2026, badge: en ? 'Sovereign Island' : '主权岛礁', scope: 'world',
        timeLabel: en ? 'Statutory Territory' : '法定版图', title: isl.nameZh,
        label: en ? `[Chinese Sovereign Island] ${isl.nameZh}` : `[中国主权岛礁] ${isl.nameZh}`,
        sub: `${isl.groupZh} · ${isl.sourceZh}`, action: () => ctrl.openSovereignIsland(rawIsl),
      });
    }
  }

  for (const rawDual of WORLD_DUAL_COMPARISONS) {
    const d = localizeDualComparison(rawDual);
    const hay = `${rawDual.titleZh} ${rawDual.eastNameZh} ${rawDual.westNameZh} ${d.titleZh} ${d.eastNameZh} ${d.westNameZh}`.toLowerCase();
    if (hay.includes(q) || (q.includes('×') && q.split('×').map((x) => x.trim()).every((part) => !part || hay.includes(part)))) {
      const yrStr = formatWorldYearI18n(rawDual.eraYear);
      out.push({
        kind: 'dual-person', person: rawDual.eastKey || rawDual.id, year: rawDual.eraYear,
        badge: en ? 'East-West Parallel' : '双人对照', scope: 'world', timeLabel: yrStr, title: d.titleZh,
        label: en ? `[East-West Parallel] ${d.titleZh}` : `[中外同频] ${d.titleZh}`, sub: `${yrStr} · ${d.sourceZh}`,
        action: () => ctrl.openDualComparison(rawDual),
      });
    }
  }
}

function collectPolityAndPersonHits(q, en, ctrl, out) {
  const seenZh = new Set();
  for (const f of ctrl.features || []) {
    if (!f._rawName || seenZh.has(f._zhName)) continue;
    const disp = polityDisplayName(f);
    if (`${f._zhName} ${f._rawName} ${disp}`.toLowerCase().includes(q)) {
      seenZh.add(f._zhName);
      const yrStr = formatWorldYearI18n(ctrl.year);
      out.push({
        kind: 'polity', place: f._rawName, year: ctrl.year, badge: en ? 'Historical Realm' : '历史疆域',
        scope: 'world', timeLabel: yrStr, title: disp, label: en ? `[Active Realm] ${disp}` : `[当期疆域] ${disp}`,
        sub: `${yrStr} · ${f._rawName}`, action: () => ctrl.focusPolity(f),
      });
    }
  }

  const exactPols = [];
  const partPols = [];
  for (const rec of getPolitySearchIndex()) {
    if (seenZh.has(rec.zh)) continue;
    const disp = polityDisplayName({ _rawName: rec.raw, _zhName: rec.zh });
    if (rec.zh.toLowerCase() === q || rec.raw.toLowerCase() === q || disp.toLowerCase() === q) exactPols.push([rec, disp]);
    else if (`${rec.zh} ${rec.raw} ${disp}`.toLowerCase().includes(q)) partPols.push([rec, disp]);
  }
  let crossCount = 0;
  for (const [rec, disp] of [...exactPols, ...partPols]) {
    if (crossCount >= 6 || seenZh.has(rec.zh)) break;
    seenZh.add(rec.zh);
    crossCount += 1;
    const span = `${formatWorldYearI18n(rec.minYear)} – ${formatWorldYearI18n(rec.maxYear)}`;
    const peak = formatWorldYearI18n(rec.peakYear);
    out.push({
      kind: 'polity', place: rec.raw, year: rec.peakYear, badge: en ? 'Historical Realm' : '历史疆域',
      scope: 'world', timeLabel: span, title: disp, label: en ? `[Cross-Era Realm] ${disp}` : `[跨期疆域] ${disp}`,
      sub: en ? `${span} (Click to jump to ${peak})` : `${span}（点击穿越至 ${peak}）`,
      action: () => ctrl.jumpAndFocusPolityRecord(rec),
    });
  }

  let journeyCount = 0;
  for (const rawJ of WORLD_JOURNEYS) {
    if (journeyCount >= 5) break;
    const j = localizeJourney(rawJ);
    const aliases = Array.isArray(rawJ.aliases) ? rawJ.aliases.join(' ') : '';
    if (`${rawJ.key} ${rawJ.nameZh} ${rawJ.nameEn || ''} ${rawJ.titleZh} ${j.nameZh} ${j.titleZh} ${j.role || ''} ${aliases}`.toLowerCase().includes(q)) {
      journeyCount += 1;
      out.push({
        kind: 'person', person: rawJ.key, year: rawJ.stops?.[0]?.year ?? 0, badge: en ? 'Journey' : '人物行迹',
        scope: 'world', timeLabel: j.spanZh, title: j.titleZh,
        label: en ? `[Historical Route] ${j.titleZh}` : `[人物行迹] ${j.titleZh}`,
        sub: en ? `Multi-Stop Route · ${j.spanZh}` : `点人溯事 · ${j.spanZh}`,
        action: () => ctrl.gameplay.openPerson(rawJ),
      });
    }
  }

  let profileCount = 0;
  for (const rawP of WORLD_PERSON_PROFILES) {
    if (profileCount >= 4) break;
    const p = localizePersonProfile(rawP);
    if (`${rawP.nameZh} ${rawP.nameEn || ''} ${p.nameEn} ${p.role} ${p.polityZh}`.toLowerCase().includes(q)) {
      profileCount += 1;
      const title = en ? `${p.nameEn} (${p.role})` : `${p.nameZh}（${p.role}）`;
      const snip = String(p.quoteZh || '').replace(/^["“]+|["”]+$/g, '').slice(0, en ? 44 : 26);
      out.push({
        kind: 'profile', person: rawP.id, year: rawP.activeYear, badge: en ? 'Biography' : '人物志',
        scope: 'world', timeLabel: formatWorldYearI18n(rawP.activeYear), title,
        label: en ? `[Biography] ${title}` : `[人物志] ${title}`,
        sub: en ? `${p.polityZh} · "${snip}…"` : `${p.polityZh} · “${snip}…”`,
        action: () => ctrl.focusPersonProfile(rawP),
      });
    }
  }
}

function collectCorridorEraAndGeoHits(q, en, ctrl, out) {
  for (const rawCor of WORLD_CORRIDORS) {
    const cor = localizeCorridor(rawCor);
    if (`${rawCor.key} ${rawCor.title} ${rawCor.summary} ${cor.title} ${cor.summary}`.toLowerCase().includes(q)) {
      const span = `${formatWorldYearI18n(rawCor.span[0])} – ${formatWorldYearI18n(rawCor.span[1])}`;
      out.push({
        kind: 'corridor', place: rawCor.key, year: Math.max(rawCor.span[0], Math.min(rawCor.span[1], ctrl.year)),
        badge: en ? 'Trade Corridor' : '丝路商道', scope: 'world', timeLabel: span, title: cor.title,
        label: en ? `[Trade Corridor] ${cor.title}` : `[丝路商道] ${cor.title}`, sub: cor.summary,
        action: () => ctrl.selectCorridor(rawCor),
      });
    }
  }

  for (const rawEra of WORLD_ERAS) {
    const era = localizeEra(rawEra);
    const spanText = `${formatWorldYearI18n(era.fromYear)} – ${formatWorldYearI18n(era.toYear)}`;
    if (`${rawEra.title} ${era.title} ${era.badge || ''} ${era.seat || ''}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'era', year: era.focusYear, badge: en ? 'Historical Era' : '历史时代', scope: 'world',
        timeLabel: spanText, title: era.title, label: en ? `[Historical Era] ${era.title}` : `[历史时代] ${era.title}`,
        sub: `${spanText} · ${era.seat}`, action: () => ctrl.jumpToYear(era.focusYear),
      });
    }
    for (let i = 0; i < (era.milestones || []).length; i += 1) {
      const ms = era.milestones[i];
      const rawMs = rawEra.milestones?.[i] || ms;
      if (`${rawMs.headline} ${ms.headline} ${ms.site || ''} ${era.fourQuestions?.turningPointZh || ''}`.toLowerCase().includes(q)) {
        const yrStr = formatWorldYearI18n(ms.year);
        out.push({
          kind: 'milestone', year: ms.year, badge: en ? 'Milestone' : '转折事件', scope: 'world', timeLabel: yrStr,
          title: ms.headline, label: en ? `[Milestone] ${ms.headline}` : `[转折事件] ${ms.headline}`,
          sub: `${yrStr} · ${ms.site || era.title}`, action: () => ctrl.selectMilestone(ms),
        });
      }
    }
  }

  for (const rawC of WORLD_CITIES) {
    const c = localizeCity(rawC, ctrl.year);
    if (`${rawC.key} ${rawC.nameZh} ${rawC.nameEn} ${c.nameZh} ${c.badge} ${rawC.aliases.join(' ')}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'city', place: rawC.key, year: ctrl.year, badge: en ? 'Ancient City' : '名城遗址',
        scope: 'world', timeLabel: c.badge, title: c.nameZh,
        label: en ? `[Ancient City] ${c.nameZh}` : `[名城遗址] ${c.nameZh}`, sub: c.badge,
        action: () => ctrl.openGenealogy(rawC.coord[0], rawC.coord[1], c.nameZh),
      });
    }
  }

  for (const rawP of WORLD_PASSES) {
    const p = localizePass(rawP);
    if (`${rawP.key} ${rawP.nameZh} ${rawP.nameEn} ${p.nameZh} ${p.rangeZh}`.toLowerCase().includes(q)) {
      out.push({
        kind: 'pass', place: rawP.key, year: ctrl.year, badge: en ? 'Strait / Pass' : '海峡关隘',
        scope: 'world', timeLabel: p.rangeZh, title: p.nameZh,
        label: en ? `[Strait / Pass] ${p.nameZh}` : `[海峡关隘] ${p.nameZh}`, sub: p.rangeZh,
        action: () => ctrl.openGenealogy(rawP.coord[0], rawP.coord[1], p.nameZh),
      });
    }
  }
}

export function queryWorldSearchCatalog(ctrl, query) {
  const rawTrim = String(query || '').trim();
  const q = rawTrim.toLowerCase();
  if (!q) return [];
  const en = isWorldEn();
  const out = [];
  collectYearDinoIslandDualHits(rawTrim, q, en, ctrl, out);
  collectPolityAndPersonHits(q, en, ctrl, out);
  collectCorridorEraAndGeoHits(q, en, ctrl, out);

  const scoreHit = (item) => {
    if (item.kind === 'year') return 4;
    const clean = String(item.title || item.label || '').replace(/^\[[^\]]+\]\s*/, '').toLowerCase();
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
  const en = isWorldEn();
  const rawMamen = WORLD_DINOSAURS.find((d) => d.id === 'mamenchisaurus') || WORLD_DINOSAURS[0];
  const rawSino = WORLD_DINOSAURS.find((d) => d.id === 'sinosauropteryx') || WORLD_DINOSAURS[1];
  const mamen = localizeDinosaur(rawMamen);
  const sino = localizeDinosaur(rawSino);
  const rawDiaoyu = CHINA_SOVEREIGN_ISLANDS[0];
  const rawHuangyan = CHINA_SOVEREIGN_ISLANDS.find((x) => x.key === 'huangyan_island') || CHINA_SOVEREIGN_ISLANDS[5];
  const diaoyu = localizeIsland(rawDiaoyu);
  const huangyan = localizeIsland(rawHuangyan);
  return [
    {
      title: en ? 'Mesozoic 3D Dinosaurs & 70 ka Human Migration' : '中生代 3D 恐龙与 7 万年史前迁徙',
      items: [
        { label: mamen.nameZh, sub: en ? 'Late Jurassic Chinese National Treasure · 360° 3D Inspector' : '晚侏罗世中国国宝 · 360° 3D 检视台', action: () => ctrl.openDinosaur(rawMamen) },
        { label: sino.nameZh, sub: en ? 'Early Cretaceous Jehol Feathered Dinosaur · 3D Inspector' : '早白垩世辽西热河带羽恐龙 · 3D 检视台', action: () => ctrl.openDinosaur(rawSino) },
        { label: en ? '70 ka · Out of Africa Dispersal' : '7万年前 · 智人走出非洲', sub: en ? 'Jump to 70,000-year paleocoastline snapshot' : '穿越至距今 7 万年古海岸快照', action: () => ctrl.jumpToYear(-70000) },
      ],
    },
    {
      title: en ? 'Statutory Chinese Sovereign Islands & Golden-Age Realms' : '中国法定主权岛礁与盛世版图',
      items: [
        { label: diaoyu.nameZh, sub: diaoyu.groupZh, action: () => ctrl.openSovereignIsland(rawDiaoyu) },
        { label: huangyan.nameZh, sub: huangyan.groupZh, action: () => ctrl.openSovereignIsland(rawHuangyan) },
        { label: en ? 'High Tang & Silk Road Network' : '唐朝极盛与丝路网络', sub: en ? 'Jump to 700 CE Eurasian world order' : '穿越至公元 700 年世界格局', action: () => ctrl.jumpToYear(700) },
      ],
    },
    {
      title: en ? '5000-Year World Civilization Hubs' : '五千年全球文明枢纽',
      items: [
        { label: en ? "Chang'an / Xi'an" : '长安 / 西安', sub: en ? 'Imperial Capital of Zhou, Qin, Han & Tang · Genealogy' : '周秦汉唐古都 · 点地溯源', action: () => ctrl.openGenealogy(108.94, 34.26, en ? "Chang'an / Xi'an" : '长安 / 西安') },
        { label: en ? 'Baghdad House of Wisdom' : '巴格达智慧宫', sub: en ? 'Abbasid Scientific Hub · Coordinate Genealogy' : '阿拔斯学术中心 · 点地溯源', action: () => ctrl.openGenealogy(44.36, 33.31, en ? 'Baghdad' : '巴格达') },
      ],
    },
  ];
}
