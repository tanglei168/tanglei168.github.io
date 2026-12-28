// Jiangshan-mode 5-Card UI Renderer for World Atlas:
// Interactive Legend, 4-Question Era Guide, 61-Snapshot Overview, Contemporaneous Persons/Dinosaurs Strip,
// Synchronous China Drill-Down, 8-Region Comparison, and Multi-Epoch Genealogy Card.

import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261231';
import { getSnapshotOverviewNote } from './world-eras-data.mjs?v=20261231';
import { personsActiveNearYear } from './world-journeys-data.mjs?v=20261231';
import { WORLD_REGIONS } from './world-polity-names.mjs?v=20261231';
import { formatWorldYear, resolveChinaSyncInfo } from './world-data-service.mjs?v=20261231';
import {
  appendWorldLineLegend,
  closeDinosaurMuseumCard,
  closePersonOrDualCard,
  openDinosaurMuseumCard,
  openPersonOrDualCard,
  renderAcademicPolityDossier,
} from './world-panels-cards.mjs?v=20261231';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

export class WorldPanelsRenderer {
  constructor(actions) {
    this.act = actions;
    this.onlyEventEras = false;
    this.compareOpen = false;
  }

  openDinosaurCard(dino) { openDinosaurMuseumCard(dino, this.act); }
  closeDinosaurCard() { closeDinosaurMuseumCard(); }
  openPersonProfileCard(person) { openPersonOrDualCard({ kind: 'person', person }, this.act); }
  openDualComparisonCard(dual) { openPersonOrDualCard({ kind: 'dual', dual }, this.act); }
  closePersonCard() { closePersonOrDualCard(this.act); }

  renderLegend(features, focusedPolity, focusedRegion, year = 1500, layers = {}, hasGhost = false) {
    const host = document.getElementById('w-map-key');
    if (!host) return;
    host.replaceChildren();
    const isPaleo = year <= -1000000;

    const head = el('div', 'wk-head');
    head.append(el('span', 'wk-title', isPaleo ? '当期古大陆板块与恐龙' : '当期主要政体与文明区'));
    if (focusedPolity || focusedRegion) {
      const clearBtn = el('button', 'wk-reset', '全部显示');
      clearBtn.type = 'button';
      clearBtn.onclick = () => this.act.clearFocus();
      head.append(clearBtn);
    }
    host.append(head);

    if (!isPaleo) {
      const regRow = el('div', 'wk-regions');
      for (const r of WORLD_REGIONS) {
        const rb = el('button', `wk-reg-chip${focusedRegion === r.id ? ' is-active' : ''}`, r.name.split('与')[0]);
        rb.type = 'button';
        rb.onclick = () => this.act.toggleRegion(r.id);
        regRow.append(rb);
      }
      host.append(regRow);
      appendWorldLineLegend(host, year, layers, hasGhost, this.act);
    } else {
      const dinoRow = el('div', 'wk-regions');
      for (const d of dinosaursForYear(year)) {
        const db = el('button', 'wk-reg-chip is-dino-chip', d.isChinaTreasure ? `[国宝] ${d.nameZh}` : d.nameZh);
        db.type = 'button';
        db.onclick = () => this.act.openDinosaur(d);
        dinoRow.append(db);
      }
      host.append(dinoRow);
    }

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

    const list = el('div', 'wk-list');
    for (const item of [...agg.values()].sort((a, b) => b.area - a.area).slice(0, 12)) {
      const btn = el('button', `wk-item${focusedPolity === item.raw ? ' is-active' : ''}`);
      btn.type = 'button';
      const swatch = el('span', 'wk-swatch');
      swatch.style.background = item.tint;
      btn.append(swatch, el('span', 'wk-name', item.zh));
      btn.onpointerenter = () => this.act.hoverPolityLegend(item.raw);
      btn.onpointerleave = () => this.act.hoverPolityLegend(null);
      btn.onclick = () => this.act.focusPolity(item.feature);
      list.append(btn);
    }
    host.append(list);
  }

  renderChroniclePane(state) {
    const { year, snapYear, era, features, focusedPolity } = state;
    const titleEl = document.getElementById('w-era-title');
    const spanEl = document.getElementById('w-era-span');
    const seatEl = document.getElementById('w-era-seat');
    const descEl = document.getElementById('w-era-summary');
    const chinaBox = document.getElementById('w-china-sync-box');
    const fourQBox = document.getElementById('w-era-fourq');
    const peopleBox = document.getElementById('w-era-people');
    const polityBox = document.getElementById('w-polity-dossier');
    const msList = document.getElementById('w-milestone-list');
    if (!titleEl || !era) return;

    titleEl.textContent = era.title;
    spanEl.textContent = `${formatWorldYear(era.fromYear)} — ${formatWorldYear(era.toYear)}`;
    seatEl.textContent = era.seat;

    const noteKey = year === 2026 ? 2026 : snapYear;
    const snapNote = getSnapshotOverviewNote(noteKey) || getSnapshotOverviewNote(snapYear);
    descEl.textContent = snapNote ? `【${snapNote.headlineZh}】${snapNote.overviewZh}` : era.summary;

    const sync = resolveChinaSyncInfo(year);
    chinaBox.replaceChildren();
    const syncTop = el('div', 'w-sync-row');
    syncTop.append(
      el('span', 'w-sync-tag', '同期中国'),
      el('strong', 'w-sync-val', snapNote?.chinaSyncZh || sync.label),
    );
    chinaBox.append(syncTop);
    const drillBtn = el(
      'button',
      'w-drill-china-btn',
      sync.canDrill
        ? `进入同年中国详图（${formatWorldYear(sync.chinaYear)}） ↗`
        : '进入中国十八朝详图（自前403年战国起） ↗',
    );
    drillBtn.type = 'button';
    drillBtn.onclick = () => this.act.drillToChina(sync.chinaYear);
    chinaBox.append(drillBtn);

    // 4-Question Academic Guide
    if (fourQBox && era.fourQuestions) {
      fourQBox.replaceChildren();
      const qItems = [
        ['空间大势', era.fourQuestions.spatialZh],
        ['制度与科技遗产', era.fourQuestions.legacyZh],
        ['决定性转折现场', era.fourQuestions.turningPointZh],
        ['中外同频镜鉴', era.fourQuestions.chinaMirrorZh],
      ];
      for (const [k, v] of qItems) {
        const row = el('div', 'w-fourq-item');
        row.append(el('strong', 'w-fourq-k', k), el('span', 'w-fourq-v', v));
        fourQBox.append(row);
      }
    }

    // Active Dinosaurs OR Contemporaneous 3-Tier Academic Persons Strip
    if (peopleBox) {
      peopleBox.replaceChildren();
      if (year <= -65000000) {
        const dinos = dinosaursForYear(year);
        peopleBox.append(el('div', 'w-sub-sec-head', '当期代表恐龙（点击开启 3D 360° 检视台）'));
        const chips = el('div', 'w-jump-pills');
        for (const d of dinos) {
          const b = el('button', 'w-jump-pill', d.isChinaTreasure ? `◆ ${d.nameZh}` : d.nameZh);
          b.type = 'button';
          b.onclick = () => this.act.openDinosaur(d);
          chips.append(b);
        }
        peopleBox.append(chips);
      } else {
        const active = personsActiveNearYear(year);
        if (active.journeys.length > 0 || active.profiles.length > 0 || active.duals.length > 0) {
          peopleBox.append(el('div', 'w-sub-sec-head', '当期原典人物行迹与中外同频群像'));
          const chips = el('div', 'w-jump-pills');
          for (const j of active.journeys.slice(0, 6)) {
            const b = el('button', 'w-jump-pill is-journey-pill', `行迹 · ${j.nameZh}`);
            b.type = 'button';
            b.onclick = () => this.act.openJourneyPerson(j);
            chips.append(b);
          }
          for (const d of active.duals.slice(0, 2)) {
            const b = el('button', 'w-jump-pill is-dual-pill', `同频 · ${d.titleZh.split('：')[0]}`);
            b.type = 'button';
            b.onclick = () => this.openDualComparisonCard(d);
            chips.append(b);
          }
          for (const p of active.profiles.slice(0, 6)) {
            const b = el('button', 'w-jump-pill', p.nameZh);
            b.type = 'button';
            b.onclick = () => this.act.focusPersonProfile(p);
            chips.append(b);
          }
          peopleBox.append(chips);
        }
      }
    }

    const focusedHit = focusedPolity ? features.find((f) => f._rawName === focusedPolity) : null;
    renderAcademicPolityDossier(polityBox, focusedHit, snapYear, this.act);

    msList.replaceChildren();
    for (const m of era.milestones) {
      const li = el('li', m.year === year ? 'is-active' : '');
      li.append(el('span', 'ev-yr', formatWorldYear(m.year)), el('span', 'ev-txt', m.headline));
      li.onclick = () => this.act.selectMilestone(m);
      msList.append(li);
    }

    if (this.compareOpen) this.renderMeanwhileModal(features, snapYear);
  }

  renderMeanwhileModal(features, snapYear) {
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
        chips.append(el('span', 'w-cmp-empty', `${formatWorldYear(snapYear)} 快照无单列政权`));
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
    const card = document.getElementById('w-genealogy-card');
    if (!card) return;
    card.classList.remove('is-hidden');

    const heading = document.getElementById('w-gen-heading');
    const sub = document.getElementById('w-gen-sub');
    const loreBox = document.getElementById('w-gen-lore');
    const listEl = document.getElementById('w-gen-timeline');
    const footEl = document.getElementById('w-gen-foot');

    const isl = data.nearIsland;
    const city = data.nearCity;
    const pass = data.nearPass;
    const [lng, lat] = data.coord;
    const coordStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;

    heading.textContent = customTitle || isl?.nameZh || pass?.nameZh || city?.nameZh || `${data.region.name} · 历史坐标`;
    sub.textContent = isl
      ? `${isl.groupZh} · ${coordStr}`
      : pass
        ? `${pass.modernZh} · ${coordStr}`
        : city
          ? `今 ${city.modernZh} · ${coordStr}`
          : `${data.region.name} · ${coordStr}`;

    loreBox.replaceChildren();
    if (isl) {
      loreBox.classList.remove('is-hidden');
      loreBox.append(
        el('div', 'w-lore-badge', `中国法定领土主权岛礁 · ${isl.groupZh}`),
        el('p', 'w-lore-desc', isl.noteZh),
        el('p', 'w-lore-epitaph', `规范依据：${isl.sourceZh}`),
      );
    } else if (pass) {
      loreBox.classList.remove('is-hidden');
      loreBox.append(el('div', 'w-lore-badge', `战略咽喉 · ${pass.rangeZh}`), el('p', 'w-lore-desc', pass.chokepointZh));
    } else if (city) {
      loreBox.classList.remove('is-hidden');
      loreBox.append(
        el('div', 'w-lore-badge', city.badge),
        el('p', 'w-lore-epitaph', city.epitaph),
        el('p', 'w-lore-desc', city.lore),
      );
    } else {
      loreBox.classList.add('is-hidden');
    }

    const drawRows = () => {
      listEl.replaceChildren();
      for (const row of data.timeline) {
        if (this.onlyEventEras && row.events.length === 0 && !row.isCapital) continue;
        const li = el('li', 'w-gen-row');
        const top = el('div', 'w-gen-row-top');
        const eraBtn = el('button', 'w-gen-era-btn', row.era.title);
        eraBtn.type = 'button';
        eraBtn.onclick = () => this.act.jumpToYear(row.snapYear);
        top.append(eraBtn);
        if (row.isCapital) top.append(el('span', 'w-cap-badge', '核心都城'));
        top.append(el('span', 'w-gen-regime', row.subjectTo ? `${row.polityZh}（属 ${row.subjectTo}）` : row.polityZh));
        li.append(top);

        for (const ev of row.events) {
          const srcSuffix = ev.sourceZh ? ` 〔${ev.sourceZh}〕` : '';
          const evBtn = el('button', 'w-gen-event', `${formatWorldYear(ev.year)} · ${ev.headline}${srcSuffix}`);
          evBtn.type = 'button';
          evBtn.onclick = () => this.act.selectMilestone(ev);
          li.append(evBtn);
        }
        listEl.append(li);
      }
    };
    drawRows();

    footEl.replaceChildren();
    const filterBtn = el(
      'button',
      `w-gen-filter${this.onlyEventEras ? ' is-active' : ''}`,
      this.onlyEventEras ? '显示全部历史时期' : '仅看有纪事/建都时期',
    );
    filterBtn.type = 'button';
    filterBtn.onclick = () => {
      this.onlyEventEras = !this.onlyEventEras;
      filterBtn.classList.toggle('is-active', this.onlyEventEras);
      filterBtn.textContent = this.onlyEventEras ? '显示全部历史时期' : '仅看有纪事/建都时期';
      drawRows();
    };
    footEl.append(filterBtn);

    if (data.inChinaBounds || city?.isChinaLink) {
      const cnBtn = el('button', 'w-gen-china-btn', '在中国详图中查十八朝州郡沿革 ↗');
      cnBtn.type = 'button';
      cnBtn.onclick = () => this.act.drillToChinaPlace(city?.isChinaLink || null, data.coord);
      footEl.append(cnBtn);
    }
  }

  closeGenealogyCard() {
    document.getElementById('w-genealogy-card')?.classList.add('is-hidden');
  }

  showMilestoneBalloon(m) {
    const box = document.getElementById('w-milestone-balloon');
    if (!box) return;
    box.classList.remove('is-hidden');
    box.replaceChildren();
    const head = el('div', 'w-mb-head');
    head.append(el('span', 'w-mb-yr', `${formatWorldYear(m.year)} · ${m.site || '历史坐标'}`));
    const close = el('button', 'w-mb-close', '×');
    close.type = 'button';
    close.onclick = () => box.classList.add('is-hidden');
    head.append(close);
    box.append(head, el('p', 'w-mb-body', m.headline));
  }

  hideMilestoneBalloon() {
    document.getElementById('w-milestone-balloon')?.classList.add('is-hidden');
  }
}
