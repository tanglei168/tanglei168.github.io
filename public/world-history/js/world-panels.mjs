// Jiangshan-mode UI panels for World Atlas: Interactive Empire Legend, Chronicle Sidebar,
// Synchronous China Dynasty Drill-Down, Meanwhile Comparison, and 5,000-year Place Genealogy Card.

import { WORLD_REGIONS, translatePolityName } from './world-polity-names.mjs?v=20261223';
import { formatWorldYear, resolveChinaSyncInfo } from './world-data-service.mjs?v=20261223';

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

  renderLegend(features, focusedPolity, focusedRegion) {
    const host = document.getElementById('w-map-key');
    if (!host) return;
    host.replaceChildren();

    const head = el('div', 'wk-head');
    head.append(el('span', 'wk-title', '当期主要政体与文明'));
    if (focusedPolity || focusedRegion) {
      const clearBtn = el('button', 'wk-reset', '全部显示');
      clearBtn.type = 'button';
      clearBtn.onclick = () => this.act.clearFocus();
      head.append(clearBtn);
    }
    host.append(head);

    // Region filter strip
    const regRow = el('div', 'wk-regions');
    for (const r of WORLD_REGIONS) {
      const rb = el('button', `wk-reg-chip${focusedRegion === r.id ? ' is-active' : ''}`, r.name.split('与')[0]);
      rb.type = 'button';
      rb.onclick = () => this.act.toggleRegion(r.id);
      regRow.append(rb);
    }
    host.append(regRow);

    // Aggregate top polities by total spherical area
    const agg = new Map();
    for (const f of features) {
      if (!f._rawName) continue;
      if (focusedRegion && f._region !== focusedRegion) continue;
      if (!agg.has(f._rawName)) {
        agg.set(f._rawName, {
          raw: f._rawName,
          zh: f._zhName,
          tint: f._tint,
          area: f._area,
          feature: f,
        });
      } else {
        agg.get(f._rawName).area += f._area;
      }
    }

    const top = [...agg.values()].sort((a, b) => b.area - a.area).slice(0, 12);
    const list = el('div', 'wk-list');
    for (const item of top) {
      const btn = el(
        'button',
        `wk-item${focusedPolity === item.raw ? ' is-active' : ''}`
      );
      btn.type = 'button';
      const swatch = el('span', 'wk-swatch');
      swatch.style.background = item.tint;
      const lbl = el('span', 'wk-name', item.zh);
      btn.append(swatch, lbl);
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
    const polityBox = document.getElementById('w-polity-dossier');
    const msList = document.getElementById('w-milestone-list');
    if (!titleEl || !era) return;

    titleEl.textContent = era.title;
    spanEl.textContent = `${formatWorldYear(era.fromYear)} — ${formatWorldYear(era.toYear)}`;
    seatEl.textContent = era.seat;
    descEl.textContent = era.summary;

    // Synchronous China Dynasty & Reign Drill-Down Card
    const sync = resolveChinaSyncInfo(year);
    chinaBox.replaceChildren();
    const syncTop = el('div', 'w-sync-row');
    const tag = el('span', 'w-sync-tag', '同期中国');
    const val = el('strong', 'w-sync-val', sync.label);
    syncTop.append(tag, val);
    chinaBox.append(syncTop);

    const drillBtn = el(
      'button',
      'w-drill-china-btn',
      sync.canDrill
        ? `进入同年中国详图（${formatWorldYear(sync.chinaYear)}） ↗`
        : '进入中国详图（自前403年三家分晋起） ↗'
    );
    drillBtn.type = 'button';
    drillBtn.onclick = () => this.act.drillToChina(sync.chinaYear);
    chinaBox.append(drillBtn);

    // Focused Empire Dossier (matches China's polity profile card)
    polityBox.replaceChildren();
    if (focusedPolity) {
      const hit = features.find((f) => f._rawName === focusedPolity);
      if (hit) {
        polityBox.classList.remove('is-hidden');
        const head = el('div', 'w-dossier-head');
        head.append(el('strong', '', hit._zhName));
        const closeBtn = el('button', 'w-dossier-close', '返回时期总览');
        closeBtn.type = 'button';
        closeBtn.onclick = () => this.act.clearFocus();
        head.append(closeBtn);
        polityBox.append(head);

        const meta = el('p', 'w-dossier-meta');
        const subj =
          hit.properties.SUBJECTO && hit.properties.SUBJECTO !== hit._rawName
            ? ` · 关联统属：${translatePolityName(hit.properties.SUBJECTO)}`
            : '';
        meta.textContent = `快照年份：${formatWorldYear(snapYear)} · 英文原名：${hit._rawName}${subj}`;
        polityBox.append(meta);

        const traceBtn = el('button', 'w-dossier-trace', '查看该核心区五千年政权沿革 ›');
        traceBtn.type = 'button';
        traceBtn.onclick = () => this.act.openGenealogy(hit._center[0], hit._center[1], hit._zhName);
        polityBox.append(traceBtn);
      } else {
        polityBox.classList.add('is-hidden');
      }
    } else {
      polityBox.classList.add('is-hidden');
    }

    // Chronicle Milestones
    msList.replaceChildren();
    for (const m of era.milestones) {
      const li = el('li', m.year === year ? 'is-active' : '');
      const yr = el('span', 'ev-yr', formatWorldYear(m.year));
      const txt = el('span', 'ev-txt', m.headline);
      li.append(yr, txt);
      li.onclick = () => this.act.selectMilestone(m);
      msList.append(li);
    }

    if (this.compareOpen) {
      this.renderMeanwhileModal(features, snapYear);
    }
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
      const name = el('strong', '', r.name);
      const focusBtn = el('button', 'w-cmp-focus', '聚焦 ↗');
      focusBtn.type = 'button';
      focusBtn.onclick = () => {
        this.toggleCompare(false);
        this.act.focusRegionCamera(r);
      };
      h.append(dot, name, focusBtn);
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
        chips.append(el('span', 'w-cmp-empty', `${formatWorldYear(snapYear)} 快照未单独标注政权`));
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
    const btn = document.getElementById('w-act-compare');
    if (btn) btn.classList.toggle('is-active', this.compareOpen);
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

    const city = data.nearCity;
    const pass = data.nearPass;
    const [lng, lat] = data.coord;
    const coordStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(1)}°${lng >= 0 ? 'E' : 'W'}`;

    heading.textContent =
      customTitle ||
      (pass ? pass.nameZh : city ? city.nameZh : `${data.region.name} · 历史坐标`);
    sub.textContent = pass
      ? `${pass.modernZh} · ${coordStr}`
      : city
        ? `今 ${city.modernZh} · ${coordStr}`
        : `${data.region.name} · ${coordStr}`;

    loreBox.replaceChildren();
    if (pass) {
      loreBox.classList.remove('is-hidden');
      loreBox.append(
        el('div', 'w-lore-badge', `世界咽喉 · ${pass.rangeZh}`),
        el('p', 'w-lore-desc', pass.chokepointZh)
      );
    } else if (city) {
      loreBox.classList.remove('is-hidden');
      loreBox.append(
        el('div', 'w-lore-badge', city.badge),
        el('p', 'w-lore-epitaph', city.epitaph),
        el('p', 'w-lore-desc', city.lore)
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
        if (row.isCapital) {
          top.append(el('span', 'w-cap-badge', '核心都城'));
        }
        const regime = el(
          'span',
          'w-gen-regime',
          row.subjectTo ? `${row.polityZh}（属 ${row.subjectTo}）` : row.polityZh
        );
        top.append(regime);
        li.append(top);

        for (const ev of row.events) {
          const evBtn = el('button', 'w-gen-event', `${formatWorldYear(ev.year)} · ${ev.headline}`);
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
      this.onlyEventEras ? '显示全部十个时期' : '仅看有大事/建都时期'
    );
    filterBtn.type = 'button';
    filterBtn.onclick = () => {
      this.onlyEventEras = !this.onlyEventEras;
      filterBtn.classList.toggle('is-active', this.onlyEventEras);
      filterBtn.textContent = this.onlyEventEras ? '显示全部十个时期' : '仅看有大事/建都时期';
      drawRows();
    };
    footEl.append(filterBtn);

    if (data.inChinaBounds || (city && city.isChinaLink)) {
      const cnBtn = el('button', 'w-gen-china-btn', '在中国详图中查十八朝州郡沿革 ↗');
      cnBtn.type = 'button';
      cnBtn.onclick = () =>
        this.act.drillToChinaPlace(city && city.isChinaLink ? city.isChinaLink : null, data.coord);
      footEl.append(cnBtn);
    }
  }

  closeGenealogyCard() {
    const card = document.getElementById('w-genealogy-card');
    if (card) card.classList.add('is-hidden');
  }

  showMilestoneBalloon(m) {
    const box = document.getElementById('w-milestone-balloon');
    if (!box) return;
    box.classList.remove('is-hidden');
    box.replaceChildren();
    const head = el('div', 'w-mb-head');
    head.append(el('span', 'w-mb-yr', `${formatWorldYear(m.year)} · ${m.site || '历史节点'}`));
    const close = el('button', 'w-mb-close', '×');
    close.type = 'button';
    close.onclick = () => box.classList.add('is-hidden');
    head.append(close);
    box.append(head, el('p', 'w-mb-body', m.headline));
  }

  hideMilestoneBalloon() {
    const box = document.getElementById('w-milestone-balloon');
    if (box) box.classList.add('is-hidden');
  }
}
