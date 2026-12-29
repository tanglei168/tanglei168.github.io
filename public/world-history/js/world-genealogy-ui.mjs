// Jiangshan-mode Right-Docked Coordinate Genealogy Card ("点地溯源 · 古今政区与原典沿革")
// & On-Map Milestone Callout Balloon with Clickable Place Chips.

import {
  continentDisplayName,
  formatWorldYearI18n,
  isWorldEn,
  polityDisplayName,
  trUi,
} from './world-i18n.mjs?v=20261247';
import { localizeCity, localizeEra, localizeIsland, localizePass } from './world-i18n-entities.mjs?v=20261247';

const CJK_RE = /[\u4e00-\u9fff]/;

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

  const en = isWorldEn();
  const isl = data.nearIsland ? localizeIsland(data.nearIsland) : null;
  const city = data.nearCity ? localizeCity(data.nearCity, data.currentYear) : null;
  const pass = data.nearPass ? localizePass(data.nearPass) : null;
  const regName = data.region?.id
    ? (en ? continentDisplayName(data.region.id, false) : data.region.name)
    : (data.region?.name || trUi('worldCoordFallback'));
  const [lng, lat] = data.coord;
  const coordStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;

  let cleanCustom = customTitle;
  if (en && cleanCustom && CJK_RE.test(cleanCustom)) {
    cleanCustom = isl?.nameZh || pass?.nameZh || city?.nameZh || polityDisplayName(cleanCustom);
  }
  const fallbackCoordTitle = en ? `${regName} · Historical Coordinate` : `${regName} · 历史坐标`;
  heading.textContent = cleanCustom || isl?.nameZh || pass?.nameZh || city?.nameZh || fallbackCoordTitle;

  sub.replaceChildren();
  const locText = isl
    ? `${isl.groupZh} · ${coordStr}`
    : pass
      ? `${pass.modernZh} · ${coordStr}`
      : city
        ? trUi('modernLoc', { name: city.modernZh })
        : `${regName} · ${coordStr}`;
  const statsWrap = el('div', 'w-gen-stats');
  statsWrap.append(
    el(
      'span',
      'w-gen-loc',
      data.capitalCount > 0 ? trUi('capitalErasCount', { loc: locText, count: data.capitalCount }) : locText,
    ),
  );
  if (data.eventCount > 0) {
    statsWrap.append(el('span', 'w-gen-ev-pill', trUi('eventsCountPill', { count: data.eventCount })));
  }
  sub.append(statsWrap);

  loreBox.replaceChildren();
  if (isl) {
    loreBox.classList.remove('is-hidden');
    loreBox.append(
      el('div', 'w-lore-badge', trUi('sovereignIslandBadge', { group: isl.groupZh })),
      el('p', 'w-lore-desc', isl.noteZh),
      el('p', 'w-lore-epitaph', trUi('statutoryBasis', { src: isl.sourceZh })),
    );
  } else if (pass) {
    loreBox.classList.remove('is-hidden');
    loreBox.append(el('div', 'w-lore-badge', trUi('chokepointBadge', { range: pass.rangeZh })), el('p', 'w-lore-desc', pass.chokepointZh));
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

      const rowEra = localizeEra(row.era);
      const focusYr = formatWorldYearI18n(rowEra.focusYear);
      const leftCol = el('button', 'w-gen-era-col', rowEra.badge || rowEra.title);
      leftCol.type = 'button';
      leftCol.title = en ? `Jump to ${rowEra.title} (${focusYr})` : `穿越至 ${rowEra.title}（${focusYr}）`;
      leftCol.onclick = () => act.jumpToYear(rowEra.focusYear);

      const regimeText = en && CJK_RE.test(row.polityZh || '')
        ? (String(row.polityZh).includes('未建制域') ? trUi('unincorporatedRealm') : polityDisplayName({ _rawName: row.rawRegime, _zhName: row.polityZh }))
        : row.polityZh;
      const rightCol = el('div', 'w-gen-detail-col');
      const top = el('div', 'w-gen-row-top');
      top.append(el('strong', 'w-gen-regime', regimeText));
      if (row.isCapital) top.append(el('span', 'w-cap-badge', trUi('dynasticCapitalBadge')));
      rightCol.append(top);

      const subjName = row.subjectTo
        ? (en && CJK_RE.test(row.subjectTo) ? polityDisplayName(row.subjectTo) : row.subjectTo)
        : '';
      rightCol.append(
        el('div', 'w-gen-era-sub', `${rowEra.title}${subjName ? trUi('suzerainShort', { name: subjName }) : ''}`),
      );

      if (row.events.length > 0) {
        const evList = el('div', 'w-gen-events-wrap');
        for (const ev of row.events) {
          const evBtn = el('button', 'w-gen-event');
          evBtn.type = 'button';
          const evTxt = ev.sourceZh
            ? (en ? `${ev.headline} [${ev.sourceZh}]` : `${ev.headline} 〔${ev.sourceZh}〕`)
            : ev.headline;
          evBtn.append(
            el('span', 'w-gen-ev-yr', `▸ ${formatWorldYearI18n(ev.year)}`),
            el('span', 'w-gen-ev-txt', evTxt),
          );
          evBtn.onclick = () => act.selectMilestone(ev);
          evList.append(evBtn);
        }
        rightCol.append(evList);
      }

      li.append(leftCol, rightCol);
      listEl.append(li);
    }
    if (activeLi && typeof activeLi.scrollIntoView === 'function' && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => activeLi.scrollIntoView({ block: 'nearest' }));
    }
  };
  drawRows();

  footEl.replaceChildren();
  const filterBtn = el(
    'button',
    `w-gen-filter${uiState.onlyEventEras ? ' is-active' : ''}`,
    trUi(uiState.onlyEventEras ? 'showAllEras' : 'onlyEventEras'),
  );
  filterBtn.type = 'button';
  filterBtn.onclick = () => {
    uiState.onlyEventEras = !uiState.onlyEventEras;
    filterBtn.classList.toggle('is-active', uiState.onlyEventEras);
    filterBtn.textContent = trUi(uiState.onlyEventEras ? 'showAllEras' : 'onlyEventEras');
    drawRows();
  };
  footEl.append(filterBtn);

  if (data.inChinaBounds) {
    const cnBtn = el('button', 'w-gen-china-btn', trUi('drillChinaGenealogy'));
    cnBtn.type = 'button';
    cnBtn.onclick = () => act.drillToChinaPlace(data.nearCity?.isChinaLink || null, data.coord);
    footEl.append(cnBtn);
  }
}

export function renderWorldMilestoneBalloon(m, act) {
  const box = document.getElementById('w-milestone-balloon');
  if (!box || !m) return;
  box.classList.remove('is-hidden');
  box.replaceChildren();

  const en = isWorldEn();
  const head = el('div', 'w-mb-head');
  const metaWrap = el('div', 'w-mb-meta');
  metaWrap.append(el('span', 'w-mb-yr', formatWorldYearI18n(m.year)));

  if (m.site && Array.isArray(m.coord)) {
    for (const part of String(m.site).split(/[·/、]/).map((s) => s.trim()).filter(Boolean).slice(0, 2)) {
      const chip = el('button', 'w-mb-place-chip');
      chip.type = 'button';
      chip.title = en ? `View multi-era genealogy of ${part}` : `查看 ${part} 的多时期政权与史事沿革`;
      chip.append(createPinSvg(), el('span', '', `${part} ›`));
      chip.onclick = () => act.openGenealogy(m.coord[0], m.coord[1], part);
      metaWrap.append(chip);
    }
  } else if (m.site) {
    metaWrap.append(el('span', 'w-mb-site-plain', m.site));
  }

  const close = el('button', 'w-mb-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', en ? 'Close event callout' : '关闭事件气泡');
  close.onclick = () => box.classList.add('is-hidden');
  head.append(metaWrap, close);

  box.append(head, el('p', 'w-mb-body', m.headline));
  if (m.note) box.append(el('p', 'w-mb-note', m.note));
}
