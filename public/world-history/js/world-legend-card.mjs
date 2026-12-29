// Canonical Jiangshan-Style Bottom-Left Stage & Seven-Continent Legend Card Renderer (#w-map-key):
// - Zero internal scrollbar: adaptive horizontal expansion + inline +N / mini-page toggles
// - Seven Continents (七大洲) classification & bidirectional hover/locate highlighting
// - Second-click deselection on active polity or continent (zero `全部显示` button)

import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261240';
import { findWorldEra, getSnapshotOverviewNote } from './world-eras-data.mjs?v=20261240';
import { POLITY_CONTINENT_OVERRIDES, WORLD_CONTINENTS } from './world-polity-names.mjs?v=20261240';
import { continentForFeature, formatWorldYear } from './world-geo-utils.mjs?v=20261240';
import { appendWorldLineLegend } from './world-panels-cards.mjs?v=20261240';

const FORAGING_ZONE_RE = /(?:群体|采集|渔猎|狩猎|文化复合体|原住民|科伊桑人|萨米人|霍普韦尔文化)$/;
const POTTERY_CULTURE_RE = /文化$/;

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

export function resolveLegendOverviewNote(year, candidateYear, era) {
  if (year >= 1949 && year < 1960) {
    return { headlineZh: '中华人民共和国成立与战后亚非民族独立初潮', overviewZh: era.summary };
  }
  const direct = getSnapshotOverviewNote(year);
  if (direct) return direct;
  if (candidateYear >= era.fromYear && candidateYear <= era.toYear) {
    return getSnapshotOverviewNote(candidateYear);
  }
  return null;
}

function polityProminenceRank(item, year) {
  if (FORAGING_ZONE_RE.test(item.zh)) return 0;
  if (year >= -1000 && POTTERY_CULTURE_RE.test(item.zh)) return 0;
  return (item.feature._borderPrecision || 3) >= 2 ? 2 : 1;
}

function rankContinentItems(items, year, isPaleo) {
  return items.slice().sort((a, b) => {
    if (!isPaleo && year >= 1949) {
      const isPrcA = a.zh === '中华人民共和国' ? 1 : 0;
      const isPrcB = b.zh === '中华人民共和国' ? 1 : 0;
      if (isPrcB !== isPrcA) return isPrcB - isPrcA;
    }
    if (!isPaleo && year >= -3500) {
      const rankA = polityProminenceRank(a, year);
      const rankB = polityProminenceRank(b, year);
      if (rankB !== rankA) return rankB - rankA;
    }
    return b.area - a.area;
  });
}

function aggregatePolitiesByName(features, isPaleo) {
  const agg = new Map();
  for (const f of features || []) {
    if (!f || !f._rawName) continue;
    const contId = isPaleo ? 'paleo' : f._continent || continentForFeature(f, POLITY_CONTINENT_OVERRIDES);
    const hit = agg.get(f._rawName);
    if (!hit) {
      agg.set(f._rawName, {
        raw: f._rawName,
        zh: f._zhName || f._rawName,
        tint: f._tint,
        area: f._area || 0,
        bestPieceArea: f._area || 0,
        continentId: contId,
        feature: f,
      });
    } else {
      hit.area += f._area || 0;
      if ((f._area || 0) > hit.bestPieceArea) {
        hit.bestPieceArea = f._area || 0;
        hit.feature = f;
        hit.continentId = contId;
      }
    }
  }
  return agg;
}

export function groupPolitiesByContinent(features, opts = {}) {
  const {
    year = 1500,
    isPaleo = false,
    focusedPolity = null,
    expandedContinents = new Set(),
    pageByContinent = new Map(),
    pageSize = 15,
  } = opts;

  const agg = aggregatePolitiesByName(features, isPaleo);
  if (isPaleo) {
    const ranked = rankContinentItems([...agg.values()], year, true);
    return {
      isPaleo: true,
      totalPolities: ranked.length,
      isExpandedLayout: false,
      groups: [
        {
          continent: { id: 'paleo', name: '古大陆', shortName: '古陆', center: [0, 10], zoom: 1.4 },
          items: ranked,
          visibleItems: ranked,
          hiddenCount: 0,
          isExpanded: false,
          page: 0,
          totalPages: 1,
        },
      ],
    };
  }

  const buckets = new Map(WORLD_CONTINENTS.map((c) => [c.id, []]));
  for (const item of agg.values()) {
    const cid = buckets.has(item.continentId) ? item.continentId : 'asia';
    buckets.get(cid).push(item);
  }

  const activeContinents = WORLD_CONTINENTS.filter((c) => (buckets.get(c.id)?.length || 0) > 0);
  const foldedCap = activeContinents.length >= 6 ? 3 : activeContinents.length >= 5 ? 4 : 5;
  let isExpandedLayout = agg.size >= 16 || activeContinents.length >= 5;
  const groups = [];

  for (const cont of activeContinents) {
    const sorted = rankContinentItems(buckets.get(cont.id), year, false);
    const isExpanded = expandedContinents.has(cont.id) && sorted.length > foldedCap;
    if (isExpanded) isExpandedLayout = true;
    const totalPages = isExpanded ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
    const page = Math.max(0, Math.min(totalPages - 1, pageByContinent.get(cont.id) || 0));
    const start = page * pageSize;
    let visibleItems = isExpanded ? sorted.slice(start, start + pageSize) : sorted.slice(0, foldedCap);

    if (focusedPolity && !visibleItems.some((it) => it.raw === focusedPolity)) {
      const focusedItem = sorted.find((it) => it.raw === focusedPolity);
      if (focusedItem) visibleItems = [...visibleItems, focusedItem];
    }
    const hiddenCount = isExpanded ? 0 : Math.max(0, sorted.length - visibleItems.length);
    groups.push({ continent: cont, items: sorted, visibleItems, hiddenCount, isExpanded, page, totalPages });
  }

  return { isPaleo: false, totalPolities: agg.size, isExpandedLayout, groups };
}

function renderStageHeaderAndDots(host, year, isPaleo, era, snapshots, act) {
  const eraSnaps = (snapshots || []).filter((s) => s.year >= era.fromYear && s.year <= era.toYear);
  const phases =
    eraSnaps.length > 0
      ? eraSnaps[0].year > era.fromYear
        ? [{ year: era.key === 'contemporary' ? 1949 : era.fromYear, spanFrom: era.fromYear }, ...eraSnaps]
        : eraSnaps.map((s, idx) => (idx === 0 ? { ...s, spanFrom: era.fromYear } : s))
      : [{ year: era.focusYear, spanFrom: era.fromYear }];
  let pIdx = 0;
  for (let i = 0; i < phases.length; i += 1) {
    if ((phases[i].spanFrom ?? phases[i].year) <= year) pIdx = i;
  }
  const phaseFrom = phases[pIdx].spanFrom ?? phases[pIdx].year;
  const nextStart = pIdx + 1 < phases.length ? (phases[pIdx + 1].spanFrom ?? phases[pIdx + 1].year) : null;
  const phaseTo =
    nextStart !== null ? (!isPaleo && nextStart - phaseFrom > 1 ? nextStart - 1 : nextStart) : era.toYear;

  const head = el('div', 'wk-stage-head');
  head.append(
    el(
      'span',
      'wk-stage-title',
      `${era.badge} · 阶段 ${pIdx + 1}/${phases.length} (${formatWorldYear(phaseFrom)}—${formatWorldYear(phaseTo)})`,
    ),
  );
  if (phases.length > 1) {
    const dots = el('div', 'wk-phase-dots');
    phases.forEach((ph, idx) => {
      const dot = el('button', `wk-phase-dot${idx === pIdx ? ' is-active' : ''}`);
      dot.type = 'button';
      const note = resolveLegendOverviewNote(ph.year, ph.year, era);
      dot.title = `${formatWorldYear(ph.year)}${note ? ` · ${note.headlineZh}` : ''}`;
      dot.onclick = () => act.jumpToYear(ph.year);
      dots.append(dot);
    });
    head.append(dots);
  }
  host.append(head);

  const snapNote = resolveLegendOverviewNote(year, phases[pIdx].year, era);
  host.append(el('p', 'wk-node-summary', snapNote ? snapNote.headlineZh : era.title));
}

function appendPolityButton(container, item, focusedPolity, act) {
  const isActive = focusedPolity === item.raw;
  const btn = el('button', `wk-item${isActive ? ' is-active' : ''}`);
  btn.type = 'button';
  btn.dataset.polityRaw = item.raw;
  btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  btn.title = isActive ? '点击取消聚焦' : '悬停高亮疆域 · 点击聚焦定位（再次点击取消）';
  const sw = el('span', 'wk-swatch');
  sw.style.background = item.tint;
  btn.append(sw, el('span', 'wk-name', item.zh));
  btn.onpointerenter = (e) => {
    if (e.pointerType !== 'touch') act.hoverPolityLegend?.(item.raw);
  };
  btn.onpointerleave = (e) => {
    if (e.pointerType !== 'touch') act.hoverPolityLegend?.(null);
  };
  btn.onclick = () => act.focusPolity?.(item.feature);
  container.append(btn);
}

function renderContinentRow(grp, focusedPolity, focusedContinent, callbacks, act) {
  const cont = grp.continent;
  const isContActive = focusedContinent === cont.id;
  const row = el('div', `wk-continent-row${grp.isExpanded ? ' is-row-expanded' : ''}`);
  row.dataset.continentId = cont.id;

  const tag = el('button', `wk-cont-tag${isContActive ? ' is-active' : ''}`, cont.shortName);
  tag.type = 'button';
  tag.dataset.continentId = cont.id;
  tag.setAttribute('aria-pressed', isContActive ? 'true' : 'false');
  tag.title = isContActive
    ? `点击取消${cont.name}聚焦`
    : `悬停高亮${cont.name}区域 · 点击定位聚焦${cont.name}（共 ${grp.items.length} 项）`;
  tag.onpointerenter = (e) => {
    if (e.pointerType !== 'touch') act.hoverContinentLegend?.(cont.id);
  };
  tag.onpointerleave = (e) => {
    if (e.pointerType !== 'touch') act.hoverContinentLegend?.(null);
  };
  tag.onclick = () => act.toggleContinent?.(cont.id);

  const swatches = el('div', 'wk-swatches');
  for (const item of grp.visibleItems) {
    appendPolityButton(swatches, item, focusedPolity, act);
  }

  if (grp.hiddenCount > 0) {
    const moreBtn = el('button', 'wk-more-btn', `+${grp.hiddenCount}`);
    moreBtn.type = 'button';
    moreBtn.dataset.moreContinent = cont.id;
    moreBtn.title = `展开${cont.name}其余 ${grp.hiddenCount} 个政权与文化区`;
    moreBtn.onclick = () => callbacks.onToggleExpandContinent?.(cont.id);
    swatches.append(moreBtn);
  } else if (grp.isExpanded) {
    if (grp.totalPages > 1) {
      const prevBtn = el('button', 'wk-pager-btn', '‹');
      prevBtn.type = 'button';
      prevBtn.title = '上一页';
      prevBtn.onclick = () => callbacks.onStepContinentPage?.(cont.id, -1, grp.totalPages);
      const pageLabel = el('span', 'wk-pager-info', `${grp.page + 1}/${grp.totalPages}`);
      const nextBtn = el('button', 'wk-pager-btn', '›');
      nextBtn.type = 'button';
      nextBtn.title = '下一页';
      nextBtn.onclick = () => callbacks.onStepContinentPage?.(cont.id, 1, grp.totalPages);
      swatches.append(prevBtn, pageLabel, nextBtn);
    }
    const foldBtn = el('button', 'wk-more-btn is-fold', '收起');
    foldBtn.type = 'button';
    foldBtn.onclick = () => callbacks.onToggleExpandContinent?.(cont.id);
    swatches.append(foldBtn);
  }

  row.append(tag, swatches);
  return row;
}

export function renderWorldLegendCard(host, params, act) {
  if (!host) return;
  const {
    features = [],
    focusedPolity = null,
    focusedContinent = null,
    year = 1500,
    layers = {},
    hasGhost = false,
    snapshots = [],
    expandedContinents = new Set(),
    pageByContinent = new Map(),
    onToggleExpandContinent = null,
    onStepContinentPage = null,
  } = params;

  host.replaceChildren();
  const isPaleo = year <= -1000000;
  const era = findWorldEra(year);
  renderStageHeaderAndDots(host, year, isPaleo, era, snapshots, act);

  if (isPaleo) {
    const dinoRow = el('div', 'wk-regions');
    for (const d of dinosaursForYear(year)) {
      const db = el('button', 'wk-reg-chip is-dino-chip', d.isChinaTreasure ? `[国宝] ${d.nameZh}` : d.nameZh);
      db.type = 'button';
      db.onclick = () => act.openDinosaur?.(d);
      dinoRow.append(db);
    }
    host.append(dinoRow);
  }

  const grouped = groupPolitiesByContinent(features, {
    year,
    isPaleo,
    focusedPolity,
    expandedContinents,
    pageByContinent,
  });
  host.classList.toggle('is-expanded', grouped.isExpandedLayout);

  if (grouped.isPaleo) {
    const swatches = el('div', 'wk-swatches');
    for (const item of grouped.groups[0]?.visibleItems || []) {
      appendPolityButton(swatches, item, focusedPolity, act);
    }
    host.append(swatches);
    return;
  }

  const list = el('div', 'wk-continent-list');
  const callbacks = { onToggleExpandContinent, onStepContinentPage };
  for (const grp of grouped.groups) {
    list.append(renderContinentRow(grp, focusedPolity, focusedContinent, callbacks, act));
  }
  host.append(list);

  appendWorldLineLegend(host, year, layers, hasGhost, act);
}

export function syncLegendMapHoverHighlight(host, hoveredRawName = null, hoveredContinentId = null) {
  if (!host || typeof host.querySelectorAll !== 'function') return;
  let hasDirectChip = false;
  for (const node of host.querySelectorAll('.wk-item')) {
    const isHit = Boolean(hoveredRawName && node.dataset?.polityRaw === hoveredRawName);
    if (isHit) hasDirectChip = true;
    node.classList.toggle('is-hover-linked', isHit);
  }
  for (const tag of host.querySelectorAll('.wk-cont-tag')) {
    const isContHit = Boolean(hoveredContinentId && tag.dataset?.continentId === hoveredContinentId);
    tag.classList.toggle('is-hover-linked', isContHit);
  }
  for (const more of host.querySelectorAll('.wk-more-btn[data-more-continent]')) {
    const isFoldedHit = Boolean(
      hoveredRawName && !hasDirectChip && hoveredContinentId && more.dataset?.moreContinent === hoveredContinentId,
    );
    more.classList.toggle('is-hover-linked', isFoldedHit);
  }
}
