// Jiangshan-mode Four-Zone UI Renderer for World Atlas:
// - Bottom-Left Condensed Stage Progress (阶段 k/N + clickable phase dots + key-node headline + inline swatches)
// - Right-Docked High-Density Chronicle Sidebar (2 quick icons for People/4Q + inline 同年详图 in every time row + Major Events)
// - Delegates right-docked Genealogy Card & Milestone Callout Balloon to world-genealogy-ui.mjs

import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261234';
import { findWorldEra, getSnapshotOverviewNote } from './world-eras-data.mjs?v=20261234';
import { WORLD_REGIONS } from './world-polity-names.mjs?v=20261234';
import { formatWorldYear, resolveChinaSyncInfo } from './world-data-service.mjs?v=20261234';
import { renderWorldGenealogyCard, renderWorldMilestoneBalloon } from './world-genealogy-ui.mjs?v=20261234';
import {
  appendWorldLineLegend,
  closeDinosaurMuseumCard,
  closePersonOrDualCard,
  openDinosaurMuseumCard,
  openPersonOrDualCard,
  renderAcademicPolityDossier,
  renderEraQuickPopover,
} from './world-panels-cards.mjs?v=20261234';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

function createMapFoldSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('class', 'w-ev-map-ico');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M1.8 3.4l4-1.4 4.4 1.6 4-1.4v9.4l-4 1.4-4.4-1.6-4 1.4V3.4zm4-1.4v9.4m4.4-7.8v9.4');
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.25');
  p.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(p);
  return svg;
}

function resolveEraOverviewNote(year, candidateYear, era) {
  if (year >= 1949 && year < 1960) {
    return {
      headlineZh: '中华人民共和国成立与战后亚非民族独立初潮',
      overviewZh: era.summary,
    };
  }
  const direct = getSnapshotOverviewNote(year);
  if (direct) return direct;
  if (candidateYear >= era.fromYear && candidateYear <= era.toYear) {
    return getSnapshotOverviewNote(candidateYear);
  }
  return null;
}

export class WorldPanelsRenderer {
  constructor(actions) {
    this.act = actions;
    this.onlyEventEras = false;
    this.compareOpen = false;
    this.quickTab = null;
  }

  openDinosaurCard(dino) { openDinosaurMuseumCard(dino, this.act); }
  closeDinosaurCard() { closeDinosaurMuseumCard(); }
  openPersonProfileCard(person) { openPersonOrDualCard({ kind: 'person', person }, this.act); }
  openDualComparisonCard(dual) { openPersonOrDualCard({ kind: 'dual', dual }, this.act); }
  closePersonCard() { closePersonOrDualCard(this.act); }

  renderLegend(features, focusedPolity, focusedRegion, year = 1500, layers = {}, hasGhost = false, snapshots = []) {
    const host = document.getElementById('w-map-key');
    if (!host) return;
    host.replaceChildren();
    const isPaleo = year <= -1000000;
    const era = findWorldEra(year);

    // 1. Jiangshan Stage Header: `{时代} · 阶段 k/N (起止年)` + clickable phase dots
    const eraSnaps = (snapshots || []).filter((s) => s.year >= era.fromYear && s.year <= era.toYear);
    const phases =
      eraSnaps.length > 0
        ? eraSnaps[0].year > era.fromYear
          ? [{ year: era.key === 'contemporary' ? 1949 : era.fromYear, spanFrom: era.fromYear }, ...eraSnaps]
          : eraSnaps.map((s, idx) => (idx === 0 ? { ...s, spanFrom: era.fromYear } : s))
        : [{ year: era.focusYear, spanFrom: era.fromYear }];
    let pIdx = 0;
    for (let i = 0; i < phases.length; i += 1) {
      const bound = phases[i].spanFrom ?? phases[i].year;
      if (bound <= year) pIdx = i;
    }
    const phaseFrom = phases[pIdx].spanFrom ?? phases[pIdx].year;
    const nextStart = pIdx + 1 < phases.length ? (phases[pIdx + 1].spanFrom ?? phases[pIdx + 1].year) : null;
    const phaseTo =
      nextStart !== null
        ? !isPaleo && nextStart - phaseFrom > 1
          ? nextStart - 1
          : nextStart
        : era.toYear;

    const head = el('div', 'wk-stage-head');
    head.append(
      el(
        'span',
        'wk-stage-title',
        `${era.badge} · 阶段 ${pIdx + 1}/${phases.length} (${formatWorldYear(phaseFrom)}—${formatWorldYear(phaseTo)})`,
      ),
    );
    if (focusedPolity || focusedRegion) {
      const clearBtn = el('button', 'wk-reset', '全部显示');
      clearBtn.type = 'button';
      clearBtn.onclick = () => this.act.clearFocus();
      head.append(clearBtn);
    }
    host.append(head);

    if (phases.length > 1) {
      const dots = el('div', 'wk-phase-dots');
      phases.forEach((ph, idx) => {
        const dot = el('button', `wk-phase-dot${idx === pIdx ? ' is-active' : ''}`);
        dot.type = 'button';
        const note = resolveEraOverviewNote(ph.year, ph.year, era);
        dot.title = `${formatWorldYear(ph.year)}${note ? ` · ${note.headlineZh}` : ''}`;
        dot.onclick = () => this.act.jumpToYear(ph.year);
        dots.append(dot);
      });
      host.append(dots);
    }

    // 2. Key-node one-line headline summary
    const snapNote = resolveEraOverviewNote(year, phases[pIdx].year, era);
    host.append(el('p', 'wk-node-summary', snapNote ? snapNote.headlineZh : era.title));

    if (isPaleo) {
      const dinoRow = el('div', 'wk-regions');
      for (const d of dinosaursForYear(year)) {
        const db = el('button', 'wk-reg-chip is-dino-chip', d.isChinaTreasure ? `[国宝] ${d.nameZh}` : d.nameZh);
        db.type = 'button';
        db.onclick = () => this.act.openDinosaur(d);
        dinoRow.append(db);
      }
      host.append(dinoRow);
    }

    // 3. Compact inline color-swatch polity chips
    const agg = new Map();
    for (const f of features) {
      if (!f._rawName) continue;
      if (!isPaleo && focusedRegion && f._region !== focusedRegion) continue;
      if (!agg.has(f._rawName)) {
        agg.set(f._rawName, { raw: f._rawName, zh: f._zhName, tint: f._tint, area: f._area, feature: f });
      } else {
        agg.get(f._rawName).area += f._area;
      }
    }
    const isForagingZone = (zh) => /(?:群体|采集|渔猎|狩猎|文化复合体|原住民|科伊桑人|萨米人|霍普韦尔文化)$/.test(zh);
    const rankedPolities = [...agg.values()].sort((a, b) => {
      if (!isPaleo && year >= -3500) {
        const rankA = isForagingZone(a.zh) ? 0 : a.feature._borderPrecision >= 2 ? 2 : 1;
        const rankB = isForagingZone(b.zh) ? 0 : b.feature._borderPrecision >= 2 ? 2 : 1;
        if (rankB !== rankA) return rankB - rankA;
      }
      return b.area - a.area;
    });
    const swatches = el('div', 'wk-swatches');
    for (const item of rankedPolities.slice(0, 12)) {
      const btn = el('button', `wk-item${focusedPolity === item.raw ? ' is-active' : ''}`);
      btn.type = 'button';
      const sw = el('span', 'wk-swatch');
      sw.style.background = item.tint;
      btn.append(sw, el('span', 'wk-name', item.zh));
      btn.onpointerenter = () => this.act.hoverPolityLegend(item.raw);
      btn.onpointerleave = () => this.act.hoverPolityLegend(null);
      btn.onclick = () => this.act.focusPolity(item.feature);
      swatches.append(btn);
    }
    host.append(swatches);

    // 4. Compact line & corridor legend footer
    if (!isPaleo) appendWorldLineLegend(host, year, layers, hasGhost, this.act);
  }

  _renderQuickPopover(year, era) {
    renderEraQuickPopover(this, year, era);
  }

  renderChroniclePane(state) {
    const { year, snapYear, era, features, focusedPolity, activeMilestone } = state;
    const titleEl = document.getElementById('w-era-title');
    const spanEl = document.getElementById('w-era-span');
    const chinaBriefEl = document.getElementById('w-era-china-brief');
    const chinaBtnEl = document.getElementById('w-era-china-btn');
    const seatEl = document.getElementById('w-era-seat');
    const descEl = document.getElementById('w-era-summary');
    const polityBox = document.getElementById('w-polity-dossier');
    const msList = document.getElementById('w-milestone-list');
    if (!titleEl || !era) return;

    titleEl.textContent = era.title;
    const fmtBrief = (y) => (y <= -10000 ? formatWorldYear(y) : y < 0 ? `前${Math.abs(y)}` : `${y}`);
    spanEl.textContent = `${fmtBrief(era.fromYear)}—${fmtBrief(era.toYear)}`;
    seatEl.textContent = era.seat;

    const sync = resolveChinaSyncInfo(year);
    if (chinaBriefEl) chinaBriefEl.textContent = `· 同期中国：${sync.label}`;
    if (chinaBtnEl) {
      chinaBtnEl.textContent = sync.canDrill ? '同年详图 ↗' : '十八朝详图 ↗';
      chinaBtnEl.onclick = () => this.act.drillToChina(sync.chinaYear);
    }

    const snapNote = resolveEraOverviewNote(year, snapYear, era);
    descEl.textContent = snapNote ? snapNote.overviewZh : era.summary;
    descEl.onclick = () => descEl.classList.toggle('is-expanded');

    const btnPeople = document.getElementById('w-btn-ico-people');
    const btnFourq = document.getElementById('w-btn-ico-fourq');
    if (btnPeople) {
      btnPeople.onclick = () => {
        this.quickTab = this.quickTab === 'people' ? null : 'people';
        this._renderQuickPopover(year, era);
      };
    }
    if (btnFourq) {
      btnFourq.onclick = () => {
        this.quickTab = this.quickTab === 'fourq' ? null : 'fourq';
        this._renderQuickPopover(year, era);
      };
    }
    this._renderQuickPopover(year, era);

    const focusedHit = focusedPolity ? features.find((f) => f._rawName === focusedPolity) : null;
    renderAcademicPolityDossier(polityBox, focusedHit, year, this.act);

    // Above-the-fold Major Events list with inline `同年详图 ↗` in every time bar
    msList.replaceChildren();
    const defaultCite = era.citations?.[0] || '';
    for (const m of era.milestones) {
      const isHit = (activeMilestone && activeMilestone.year === m.year && activeMilestone.headline === m.headline) || m.year === year;
      const li = el('li', isHit ? 'is-active' : '');
      const timeBar = el('div', 'w-ev-time-bar');
      timeBar.append(el('span', 'w-ev-yr', formatWorldYear(m.year)));
      if (m.year >= -403) {
        const cnBtn = el('button', 'w-ev-china-btn', '同年详图 ↗');
        cnBtn.type = 'button';
        cnBtn.title = `进入 ${formatWorldYear(m.year)} 中国历史详图`;
        cnBtn.onclick = (e) => {
          e.stopPropagation();
          this.act.drillToChina(m.year);
        };
        timeBar.append(cnBtn);
      }
      timeBar.append(createMapFoldSvg());
      li.append(timeBar, el('span', 'w-ev-txt', m.headline));
      const src = m.sourceZh || defaultCite;
      if (src) li.append(el('div', 'w-ev-cite', `据 ${src}`));
      li.onclick = () => this.act.selectMilestone(m);
      msList.append(li);
    }

    if (this.compareOpen) this.renderMeanwhileModal(features, year);
  }

  renderMeanwhileModal(features, displayYear) {
    const modal = document.getElementById('w-compare-drawer');
    const grid = document.getElementById('w-compare-grid');
    if (!modal || !grid) return;
    grid.replaceChildren();
    for (const r of WORLD_REGIONS) {
      const card = el('article', 'w-cmp-card');
      const h = el('div', 'w-cmp-head');
      const dot = el('span', 'w-cmp-dot');
      dot.style.background = r.color;
      const focusBtn = el('button', 'w-cmp-focus', '聚焦 ↗');
      focusBtn.type = 'button';
      focusBtn.onclick = () => {
        this.toggleCompare(false);
        this.act.focusRegionCamera(r);
      };
      h.append(dot, el('strong', '', r.name), focusBtn);
      card.append(h);

      const uniq = new Map();
      for (const f of features) {
        if (!f._rawName || f._region !== r.id) continue;
        if (!uniq.has(f._rawName)) uniq.set(f._rawName, { f, area: f._area });
        else uniq.get(f._rawName).area += f._area;
      }
      const list = [...uniq.values()].sort((a, b) => b.area - a.area).slice(0, 5);
      const chips = el('div', 'w-cmp-chips');
      if (list.length === 0) {
        chips.append(el('span', 'w-cmp-empty', `${formatWorldYear(displayYear)} 无单列政权`));
      } else {
        for (const item of list) {
          const b = el('button', 'w-cmp-pill', item.f._zhName);
          b.type = 'button';
          b.onclick = () => {
            this.toggleCompare(false);
            this.act.focusPolity(item.f);
          };
          chips.append(b);
        }
      }
      card.append(chips);
      grid.append(card);
    }
  }

  toggleCompare(force) {
    const modal = document.getElementById('w-compare-drawer');
    if (!modal) return;
    this.compareOpen = typeof force === 'boolean' ? force : modal.classList.contains('is-hidden');
    modal.classList.toggle('is-hidden', !this.compareOpen);
    document.getElementById('w-act-compare')?.classList.toggle('is-active', this.compareOpen);
  }

  openGenealogyCard(data, customTitle = '') {
    renderWorldGenealogyCard(data, customTitle, this.act, this);
  }

  closeGenealogyCard() {
    document.getElementById('w-genealogy-card')?.classList.add('is-hidden');
  }

  showMilestoneBalloon(m) {
    renderWorldMilestoneBalloon(m, this.act);
  }

  hideMilestoneBalloon() {
    document.getElementById('w-milestone-balloon')?.classList.add('is-hidden');
  }
}
