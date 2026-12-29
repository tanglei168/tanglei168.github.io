// Jiangshan-mode Four-Zone UI Renderer for World Atlas:
// - Bottom-Left Condensed Stage Progress (Stage k/N + clickable phase dots + key-node headline + inline swatches)
// - Right-Docked High-Density Chronicle Sidebar (2 quick icons for People/4Q + inline China Detail + Major Events)
// - Delegates right-docked Genealogy Card & Milestone Callout Balloon to world-genealogy-ui.mjs

import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261247';
import { findWorldEra } from './world-eras-data.mjs?v=20261247';
import { personsActiveNearYear } from './world-journeys-data.mjs?v=20261247';
import { WORLD_REGIONS } from './world-polity-names.mjs?v=20261247';
import { resolveChinaSyncInfo } from './world-data-service.mjs?v=20261247';
import {
  continentDisplayName, formatChinaSyncI18n, formatWorldYearI18n,
  isWorldEn, polityDisplayName, trUi,
} from './world-i18n.mjs?v=20261247';
import {
  localizeDinosaur, localizeDualComparison, localizeEra,
  localizeJourney, localizePersonProfile, localizeSnapshotNote,
} from './world-i18n-entities.mjs?v=20261247';
import { renderWorldGenealogyCard, renderWorldMilestoneBalloon } from './world-genealogy-ui.mjs?v=20261247';
import {
  renderWorldLegendCard, resolveLegendOverviewNote, syncLegendMapHoverHighlight,
} from './world-legend-card.mjs?v=20261247';
import {
  closeDinosaurMuseumCard, closePersonOrDualCard, openDinosaurMuseumCard,
  openPersonOrDualCard, refreshOpenDetailCards, renderAcademicPolityDossier,
} from './world-panels-cards.mjs?v=20261247';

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

export function renderEraQuickPopover(panels, year, rawEra) {
  const era = localizeEra(rawEra);
  const pop = document.getElementById('w-quick-popover');
  const btnPeople = document.getElementById('w-btn-ico-people');
  const btnFourq = document.getElementById('w-btn-ico-fourq');
  const countEl = document.getElementById('w-ico-people-count');
  const isMesozoic = year <= -65000000;
  const dinos = isMesozoic ? dinosaursForYear(year) : [];
  const active = isMesozoic ? { journeys: [], duals: [], profiles: [] } : personsActiveNearYear(year);
  const total = isMesozoic ? dinos.length : active.journeys.length + active.duals.length + active.profiles.length;
  const peopleHeading = trUi(isMesozoic ? 'quickDinosHeading' : 'quickPeopleHeading', { count: total });

  if (countEl) countEl.textContent = String(total);
  if (btnPeople) {
    btnPeople.title = peopleHeading;
    btnPeople.classList.toggle('is-active', panels.quickTab === 'people');
    btnPeople.setAttribute('aria-expanded', panels.quickTab === 'people' ? 'true' : 'false');
  }
  if (btnFourq) {
    btnFourq.title = trUi('fourqHeading');
    btnFourq.classList.toggle('is-active', panels.quickTab === 'fourq');
    btnFourq.setAttribute('aria-expanded', panels.quickTab === 'fourq' ? 'true' : 'false');
  }
  if (!pop) return;
  if (!panels.quickTab) {
    pop.classList.add('is-hidden');
    pop.replaceChildren();
    return;
  }

  pop.classList.remove('is-hidden');
  pop.replaceChildren();
  const head = el('div', 'w-qp-head');
  const closeBtn = el('button', 'w-qp-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', isWorldEn() ? 'Close panel' : '收起面板');
  closeBtn.onclick = () => { panels.quickTab = null; renderEraQuickPopover(panels, year, era); };
  head.append(el('span', '', panels.quickTab === 'people' ? peopleHeading : trUi('fourqHeading')), closeBtn);
  pop.append(head);

  if (panels.quickTab === 'people') {
    const chips = el('div', 'w-jump-pills');
    if (isMesozoic) {
      for (const rawD of dinos) {
        const d = localizeDinosaur(rawD);
        const b = el('button', 'w-jump-pill', rawD.isChinaTreasure ? `◆ ${d.nameZh}` : d.nameZh);
        b.type = 'button';
        b.onclick = () => panels.act.openDinosaur(rawD);
        chips.append(b);
      }
    } else if (total === 0) {
      chips.append(el('span', 'w-cmp-empty', trUi('noNamedPersons')));
    } else {
      for (const rawJ of active.journeys.slice(0, 6)) {
        const b = el('button', 'w-jump-pill is-journey-pill', trUi('journeyPrefix', { name: localizeJourney(rawJ).nameZh }));
        b.type = 'button';
        b.onclick = () => panels.act.openJourneyPerson(rawJ);
        chips.append(b);
      }
      for (const rawDual of active.duals.slice(0, 2)) {
        const shortDual = localizeDualComparison(rawDual).titleZh.split(/[：:]/)[0].trim();
        const b = el('button', 'w-jump-pill is-dual-pill', trUi('dualPrefix', { name: shortDual }));
        b.type = 'button';
        b.onclick = () => panels.openDualComparisonCard(rawDual);
        chips.append(b);
      }
      for (const rawP of active.profiles.slice(0, 6)) {
        const b = el('button', 'w-jump-pill', localizePersonProfile(rawP).nameZh);
        b.type = 'button';
        b.onclick = () => panels.act.focusPersonProfile(rawP);
        chips.append(b);
      }
    }
    pop.append(chips);
  } else if (era.fourQuestions) {
    const grid = el('div', 'w-fourq-grid');
    for (const [k, v] of [
      [trUi('fourqSpatial'), era.fourQuestions.spatialZh], [trUi('fourqLegacy'), era.fourQuestions.legacyZh],
      [trUi('fourqTurning'), era.fourQuestions.turningPointZh], [trUi('fourqMirror'), era.fourQuestions.chinaMirrorZh],
    ]) {
      const row = el('div', 'w-fourq-item');
      row.append(el('strong', 'w-fourq-k', k), el('span', 'w-fourq-v', v));
      grid.append(row);
    }
    pop.append(grid);
  }
}

export class WorldPanelsRenderer {
  constructor(actions) {
    this.act = actions;
    this.onlyEventEras = false;
    this.compareOpen = false;
    this.quickTab = null;
    this.expandedContinents = new Set();
    this.continentPages = new Map();
    this.lastEraKey = null;
    this.lastGenealogyTitle = '';
  }

  openDinosaurCard(dino) { openDinosaurMuseumCard(dino, this.act); }
  closeDinosaurCard() { closeDinosaurMuseumCard(); }
  openPersonProfileCard(person) { openPersonOrDualCard({ kind: 'person', person }, this.act); }
  openDualComparisonCard(dual) { openPersonOrDualCard({ kind: 'dual', dual }, this.act); }
  closePersonCard() { closePersonOrDualCard(this.act); }
  refreshOpenCards() { refreshOpenDetailCards(); }

  renderLegend(features, focusedPolity, focusedContinent, year = 1500, layers = {}, hasGhost = false, snapshots = []) {
    const host = document.getElementById('w-map-key');
    if (!host) return;
    const era = findWorldEra(year);
    if (this.lastEraKey !== era.key) {
      this.lastEraKey = era.key;
      this.continentPages.clear();
    }
    const rerender = () =>
      this.renderLegend(features, focusedPolity, focusedContinent, year, layers, hasGhost, snapshots);

    renderWorldLegendCard(
      host,
      {
        features, focusedPolity, focusedContinent, year, layers, hasGhost, snapshots,
        expandedContinents: this.expandedContinents,
        pageByContinent: this.continentPages,
        onToggleExpandContinent: (cid) => {
          const wasOpen = this.expandedContinents.has(cid);
          this.expandedContinents.clear();
          if (!wasOpen) this.expandedContinents.add(cid);
          this.continentPages.set(cid, 0);
          rerender();
        },
        onStepContinentPage: (cid, delta, totalPages) => {
          this.continentPages.set(cid, ((this.continentPages.get(cid) || 0) + delta + totalPages) % totalPages);
          rerender();
        },
      },
      this.act,
    );
  }

  syncMapHover(rawName, continentId) {
    syncLegendMapHoverHighlight(document.getElementById('w-map-key'), rawName, continentId);
  }

  _renderQuickPopover(year, era) { renderEraQuickPopover(this, year, era); }

  renderChroniclePane(state) {
    const { year, snapYear, era, features, focusedPolity, activeMilestone } = state;
    const titleEl = document.getElementById('w-era-title');
    if (!titleEl || !era) return;
    const en = isWorldEn();
    const locEra = localizeEra(era);
    titleEl.textContent = locEra.title;
    const fmtBrief = (y) => (en ? formatWorldYearI18n(y) : (y <= -10000 ? formatWorldYearI18n(y) : y < 0 ? formatWorldYearI18n(y, true) : `${y}`));
    document.getElementById('w-era-span').textContent = en
      ? `${fmtBrief(locEra.fromYear)} – ${fmtBrief(locEra.toYear)}`
      : `${fmtBrief(locEra.fromYear)}—${fmtBrief(locEra.toYear)}`;
    document.getElementById('w-era-seat').textContent = locEra.seat;

    const sync = resolveChinaSyncInfo(year);
    const chinaBriefEl = document.getElementById('w-era-china-brief');
    const chinaBtnEl = document.getElementById('w-era-china-btn');
    if (chinaBriefEl) chinaBriefEl.textContent = `· ${formatChinaSyncI18n({ ...sync, year })}`;
    if (chinaBtnEl) {
      chinaBtnEl.textContent = trUi(sync.canDrill ? 'chinaSameYearBtn' : 'chinaDynastiesBtn');
      chinaBtnEl.onclick = () => this.act.drillToChina(sync.chinaYear);
    }

    const descEl = document.getElementById('w-era-summary');
    const snapNote = localizeSnapshotNote(snapYear, resolveLegendOverviewNote(year, snapYear, locEra), locEra.summary);
    descEl.textContent = snapNote ? snapNote.overviewZh : locEra.summary;
    descEl.onclick = () => descEl.classList.toggle('is-expanded');

    const btnPeople = document.getElementById('w-btn-ico-people');
    const btnFourq = document.getElementById('w-btn-ico-fourq');
    if (btnPeople) btnPeople.onclick = () => { this.quickTab = this.quickTab === 'people' ? null : 'people'; this._renderQuickPopover(year, locEra); };
    if (btnFourq) btnFourq.onclick = () => { this.quickTab = this.quickTab === 'fourq' ? null : 'fourq'; this._renderQuickPopover(year, locEra); };
    this._renderQuickPopover(year, locEra);

    const focusedHit = focusedPolity ? features.find((f) => f._rawName === focusedPolity) : null;
    renderAcademicPolityDossier(document.getElementById('w-polity-dossier'), focusedHit, year, this.act);

    const msList = document.getElementById('w-milestone-list');
    msList.replaceChildren();
    const defaultCite = en ? '' : (era.citations?.[0] || '');
    for (const m of locEra.milestones) {
      const li = el('li', (activeMilestone && activeMilestone.year === m.year) || m.year === year ? 'is-active' : '');
      const timeBar = el('div', 'w-ev-time-bar');
      const yrText = formatWorldYearI18n(m.year);
      timeBar.append(el('span', 'w-ev-yr', yrText));
      if (m.year >= -403) {
        const cnBtn = el('button', 'w-ev-china-btn', trUi('chinaSameYearBtn'));
        cnBtn.type = 'button';
        cnBtn.title = trUi('chinaDrillTitle', { year: yrText });
        cnBtn.onclick = (e) => { e.stopPropagation(); this.act.drillToChina(m.year); };
        timeBar.append(cnBtn);
      }
      timeBar.append(createMapFoldSvg());
      li.append(timeBar, el('span', 'w-ev-txt', m.headline));
      const src = m.sourceZh || defaultCite;
      if (src) li.append(el('div', 'w-ev-cite', trUi('citePrefix', { src })));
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
    const en = isWorldEn();
    for (const r of WORLD_REGIONS) {
      const card = el('article', 'w-cmp-card');
      const h = el('div', 'w-cmp-head');
      const dot = el('span', 'w-cmp-dot');
      dot.style.background = r.color;
      const focusBtn = el('button', 'w-cmp-focus', trUi('focusRegionBtn'));
      focusBtn.type = 'button';
      focusBtn.onclick = () => { this.toggleCompare(false); this.act.focusRegionCamera(r); };
      h.append(dot, el('strong', '', en ? continentDisplayName(r.id, false) : r.name), focusBtn);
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
        chips.append(el('span', 'w-cmp-empty', trUi('noPolityAtYear', { year: formatWorldYearI18n(displayYear) })));
      } else {
        for (const item of list) {
          const b = el('button', 'w-cmp-pill', polityDisplayName(item.f));
          b.type = 'button';
          b.onclick = () => { this.toggleCompare(false); this.act.focusPolity(item.f); };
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
    this.lastGenealogyTitle = customTitle;
    renderWorldGenealogyCard(data, customTitle, this.act, this);
  }

  closeGenealogyCard() {
    this.lastGenealogyTitle = '';
    document.getElementById('w-genealogy-card')?.classList.add('is-hidden');
  }

  showMilestoneBalloon(m) { renderWorldMilestoneBalloon(m, this.act); }
  hideMilestoneBalloon() { document.getElementById('w-milestone-balloon')?.classList.add('is-hidden'); }
}
