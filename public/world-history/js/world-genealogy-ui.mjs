// Jiangshan-mode Right-Docked Coordinate Genealogy Card ("点地溯源 · 古今政区与原典沿革")
// & On-Map Milestone Callout Balloon with Clickable Place Chips.

import { formatWorldYear } from './world-data-service.mjs?v=20261242';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

function createPinSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M8 1.6a4.4 4.4 0 0 0-4.4 4.4c0 3.2 4.4 8.2 4.4 8.2s4.4-5 4.4-8.2A4.4 4.4 0 0 0 8 1.6zm0 6a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2z');
  p.setAttribute('fill', 'currentColor');
  svg.appendChild(p);
  return svg;
}

export function renderWorldGenealogyCard(data, customTitle, act, uiState) {
  const card = document.getElementById('w-genealogy-card');
  if (!card || !data) return;
  card.classList.remove('is-hidden');

  const heading = document.getElementById('w-gen-heading');
  const sub = document.getElementById('w-gen-sub');
  const loreBox = document.getElementById('w-gen-lore');
  const listEl = document.getElementById('w-gen-timeline');
  const footEl = document.getElementById('w-gen-foot');

  const isl = data.nearIsland;
  const city = data.nearCity;
  const pass = data.nearPass;
  const regName = data.region?.name || '世界历史坐标';
  const [lng, lat] = data.coord;
  const coordStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;

  heading.textContent = customTitle || isl?.nameZh || pass?.nameZh || city?.nameZh || `${regName} · 历史坐标`;

  // Jiangshan 2D stats strip: modern location + capital count + event count pill
  sub.replaceChildren();
  const locText = isl
    ? `${isl.groupZh} · ${coordStr}`
    : pass
      ? `${pass.modernZh} · ${coordStr}`
      : city
        ? `今 ${city.modernZh}`
        : `${regName} · ${coordStr}`;
  const statsWrap = el('div', 'w-gen-stats');
  statsWrap.append(
    el(
      'span',
      'w-gen-loc',
      data.capitalCount > 0 ? `${locText} · 图中 ${data.capitalCount} 期核心都城` : locText,
    ),
  );
  if (data.eventCount > 0) {
    statsWrap.append(el('span', 'w-gen-ev-pill', `史事纪要 · ${data.eventCount}`));
  }
  sub.append(statsWrap);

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
    let activeLi = null;
    for (const row of data.timeline) {
      if (uiState.onlyEventEras && row.events.length === 0 && !row.isCapital && !row.isActiveEra) continue;
      const li = el('li', `w-gen-row${row.isActiveEra ? ' is-active-era' : ''}`);
      if (row.isActiveEra) activeLi = li;

      const leftCol = el('button', 'w-gen-era-col', row.era.badge || row.era.title);
      leftCol.type = 'button';
      leftCol.title = `穿越至 ${row.era.title}（${formatWorldYear(row.era.focusYear)}）`;
      leftCol.onclick = () => act.jumpToYear(row.era.focusYear);

      const rightCol = el('div', 'w-gen-detail-col');
      const top = el('div', 'w-gen-row-top');
      top.append(el('strong', 'w-gen-regime', row.polityZh));
      if (row.isCapital) top.append(el('span', 'w-cap-badge', '王朝都城'));
      rightCol.append(top);

      const spanSub = el(
        'div',
        'w-gen-era-sub',
        `${row.era.title}${row.subjectTo ? ` · 统属 ${row.subjectTo}` : ''}`,
      );
      rightCol.append(spanSub);

      if (row.events.length > 0) {
        const evList = el('div', 'w-gen-events-wrap');
        for (const ev of row.events) {
          const evBtn = el('button', 'w-gen-event');
          evBtn.type = 'button';
          evBtn.append(
            el('span', 'w-gen-ev-yr', `▸ ${formatWorldYear(ev.year)}`),
            el('span', 'w-gen-ev-txt', ev.sourceZh ? `${ev.headline} 〔${ev.sourceZh}〕` : ev.headline),
          );
          evBtn.onclick = () => act.selectMilestone(ev);
          evList.append(evBtn);
        }
        rightCol.append(evList);
      }

      li.append(leftCol, rightCol);
      listEl.append(li);
    }
    if (activeLi && typeof activeLi.scrollIntoView === 'function') {
      requestAnimationFrame(() => activeLi.scrollIntoView({ block: 'nearest' }));
    }
  };
  drawRows();

  footEl.replaceChildren();
  const filterBtn = el(
    'button',
    `w-gen-filter${uiState.onlyEventEras ? ' is-active' : ''}`,
    uiState.onlyEventEras ? '显示全部时期' : '仅看有纪事/建都时期',
  );
  filterBtn.type = 'button';
  filterBtn.onclick = () => {
    uiState.onlyEventEras = !uiState.onlyEventEras;
    filterBtn.classList.toggle('is-active', uiState.onlyEventEras);
    filterBtn.textContent = uiState.onlyEventEras ? '显示全部时期' : '仅看有纪事/建都时期';
    drawRows();
  };
  footEl.append(filterBtn);

  if (data.inChinaBounds) {
    const cnBtn = el('button', 'w-gen-china-btn', '进入中国十八朝州郡沿革 ↗');
    cnBtn.type = 'button';
    cnBtn.onclick = () => act.drillToChinaPlace(city?.isChinaLink || null, data.coord);
    footEl.append(cnBtn);
  }
}

export function renderWorldMilestoneBalloon(m, act) {
  const box = document.getElementById('w-milestone-balloon');
  if (!box || !m) return;
  box.classList.remove('is-hidden');
  box.replaceChildren();

  const head = el('div', 'w-mb-head');
  const metaWrap = el('div', 'w-mb-meta');
  metaWrap.append(el('span', 'w-mb-yr', formatWorldYear(m.year)));

  if (m.site && Array.isArray(m.coord)) {
    for (const part of String(m.site).split(/[·/、]/).map((s) => s.trim()).filter(Boolean).slice(0, 2)) {
      const chip = el('button', 'w-mb-place-chip');
      chip.type = 'button';
      chip.title = `查看 ${part} 的多时期政权与史事沿革`;
      chip.append(createPinSvg(), el('span', '', `${part} ›`));
      chip.onclick = () => act.openGenealogy(m.coord[0], m.coord[1], part);
      metaWrap.append(chip);
    }
  } else if (m.site) {
    metaWrap.append(el('span', 'w-mb-site-plain', m.site));
  }

  const close = el('button', 'w-mb-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', '关闭事件气泡');
  close.onclick = () => box.classList.add('is-hidden');
  head.append(metaWrap, close);

  box.append(head, el('p', 'w-mb-body', m.headline));
  if (m.note) box.append(el('p', 'w-mb-note', m.note));
}
