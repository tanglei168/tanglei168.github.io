// Deep Academic Detail Cards for World Atlas 5-Card Linked UI:
// - 360-degree 3D Dinosaur Museum Turntable Card (with 1.70m human scale figure & PBDB/IVPP citations)
// - 90-Polity Academic Dossier Card (capital chain, institutions, narrative, primary quote & monographs)
// - Tier-2 Person Profile & Tier-3 Contemporaneous East-West Dual Comparison Cards

import { WORLD_DINOSAURS, dinosaursForYear } from './world-dino-catalog.mjs?v=20261245';
import { prewarmDinoAssets } from './world-dino-gltf.mjs?v=20261245';
import { DinoTurntableInspector } from './world-dino-turntable.mjs?v=20261245';
import { createDinoFullscreenBtn, isDinoCardFullscreen, setDinoCardFullscreen } from './world-dino-stage-ui.mjs?v=20261245';
import { evidenceTags } from './world-dino-teaching.mjs?v=20261245';
import { getAcademicPolityProfile } from './world-eras-data.mjs?v=20261245';
import { personsActiveNearYear } from './world-journeys-data.mjs?v=20261245';
import { WORLD_CORRIDORS } from './world-passes-corridors.mjs?v=20261245';
import { translatePolityName } from './world-polity-names.mjs?v=20261245';
import { formatWorldYear } from './world-data-service.mjs?v=20261245';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

let sharedTurntable = null;
function getTurntable() {
  if (!sharedTurntable) sharedTurntable = new DinoTurntableInspector();
  return sharedTurntable;
}

export function renderAcademicPolityDossier(polityBox, hit, snapYear, act) {
  polityBox.replaceChildren();
  if (!hit) {
    polityBox.classList.add('is-hidden');
    return;
  }
  polityBox.classList.remove('is-hidden');

  const prof = getAcademicPolityProfile(hit._zhName) || getAcademicPolityProfile(hit._rawName);

  const head = el('div', 'w-dossier-head');
  head.append(el('strong', '', hit._zhName));
  const closeBtn = el('button', 'w-dossier-close', '返回时期总览');
  closeBtn.type = 'button';
  closeBtn.onclick = () => act.clearFocus();
  head.append(closeBtn);
  polityBox.append(head);

  const subj =
    hit.properties.SUBJECTO && hit.properties.SUBJECTO !== hit._rawName
      ? ` · 统属：${translatePolityName(hit.properties.SUBJECTO)}`
      : '';
  const precNote = hit._borderPrecision <= 1 ? ' · 柔化文化/游牧辐射带' : ' · 实线主权/行政疆域';
  polityBox.append(
    el(
      'p',
      'w-dossier-meta',
      prof
        ? `国祚纪年：${prof.spanZh} · 当前快照：${formatWorldYear(snapYear)}${subj}${precNote}`
        : `当前快照：${formatWorldYear(snapYear)} · 原标注：${hit._rawName}${subj}${precNote}`,
    ),
  );

  if (prof) {
    const kv = el('div', 'w-dossier-kv');
    kv.append(
      el('div', 'w-kv-line', `核心都城：${prof.capitalsZh}`),
      el('div', 'w-kv-line', `制度与技艺：${prof.institutionsZh}`),
    );
    polityBox.append(kv, el('p', 'w-dossier-narrative', prof.narrativeZh));

    if (Array.isArray(prof.jumpYears) && prof.jumpYears.length > 0) {
      const pills = el('div', 'w-jump-pills');
      for (const jy of prof.jumpYears) {
        const jb = el('button', 'w-jump-pill', formatWorldYear(jy));
        jb.type = 'button';
        jb.onclick = () => act.jumpToYear(jy);
        pills.append(jb);
      }
      polityBox.append(pills);
    }

    if (prof.primarySource) {
      polityBox.append(el('blockquote', 'w-primary-quote', prof.primarySource));
    }
    if (Array.isArray(prof.citations) && prof.citations.length > 0) {
      const citeBox = el('div', 'w-cite-list');
      citeBox.append(el('span', 'w-cite-tag', '学术史料出处'));
      for (const c of prof.citations) {
        citeBox.append(el('div', 'w-cite-item', `· ${c}`));
      }
      polityBox.append(citeBox);
    }
  }

  const traceBtn = el('button', 'w-dossier-trace', '查看该核心坐标多时期政权与大事沿革 ›');
  traceBtn.type = 'button';
  traceBtn.onclick = () => act.openGenealogy(hit._center[0], hit._center[1], hit._zhName);
  polityBox.append(traceBtn);
}

function appendDinoDossierDetails(card, dino) {
  const meta = el('div', 'w-dino-meta');
  meta.append(
    el('div', 'w-kv-line', `地质年代：${dino.periodZh} ｜ 食性类群：${dino.dietZh}`),
    el('div', 'w-kv-line', `出土层位：${dino.localityZh}（${dino.formationZh}）`),
    el('div', 'w-kv-line', `科学命名：${dino.discovererZh}`),
    el(
      'div',
      'w-kv-line',
      `古大陆坐标：${dino.paleoCoord[1].toFixed(1)}°, ${dino.paleoCoord[0].toFixed(1)}° ｜ 今发掘坐标：${dino.modernCoord[1].toFixed(2)}°, ${dino.modernCoord[0].toFixed(2)}°`,
    ),
  );
  card.append(meta, el('p', 'w-dossier-narrative', dino.summaryZh));
  const ul = el('ul', 'w-dino-points');
  for (const pt of dino.anatomyHighlights || []) ul.append(el('li', '', pt));
  card.append(ul);
  if (dino.primarySource) card.append(el('blockquote', 'w-primary-quote', dino.primarySource));
  if (Array.isArray(dino.citations)) {
    const cBox = el('div', 'w-cite-list');
    for (const c of dino.citations) cBox.append(el('div', 'w-cite-item', `· ${c}`));
    card.append(cBox);
  }
}

export function openDinosaurMuseumCard(dino, act) {
  const card = document.getElementById('w-dino-card');
  if (!card || !dino) return;
  card.classList.remove('is-hidden');
  card.replaceChildren();

  const head = el('div', 'w-gen-head');
  const titleWrap = el('div', '');
  titleWrap.append(
    el(
      'span',
      'w-kicker',
      dino.isChinaTreasure ? '中国国宝恐龙 · 3D 等比例古生物检视台' : '全球代表性恐龙 · 3D 等比例古生物检视台',
    ),
    el('div', 'w-dino-title', `${dino.nameZh}（${dino.latinName}）`),
  );
  const actionsWrap = el('div', 'w-head-actions');
  const fsBtn = createDinoFullscreenBtn(() => getTurntable().toggleFullscreen());
  const closeBtn = el('button', 'wj-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', '关闭恐龙3D检视台');
  closeBtn.onclick = () => closeDinosaurMuseumCard();
  actionsWrap.append(fsBtn, closeBtn);
  head.append(titleWrap, actionsWrap);
  card.append(head);

  const stageHost = el('div', 'w-dino-turntable-host');
  card.append(stageHost);

  const tags = evidenceTags(dino);
  if (tags.length > 0) {
    const evRow = el('div', 'w-dino-evidence');
    evRow.append(el('span', 'w-dino-ev-label', '复原依据：'));
    for (const tag of tags) {
      const badge = el('span', `w-ev-chip is-${tag.kind}`, `${tag.subjectZh} · ${tag.labelZh}`);
      if (tag.titleZh) {
        badge.title = tag.titleZh;
        badge.setAttribute('aria-label', `${tag.subjectZh}：${tag.labelZh}（${tag.titleZh}）`);
      }
      evRow.append(badge);
    }
    card.append(evRow);
  }

  const strip = el('div', 'w-dino-strip');
  for (const item of WORLD_DINOSAURS) {
    const chip = el(
      'button',
      `w-jump-pill${item.id === dino.id ? ' is-active' : ''}`,
      item.isChinaTreasure ? `[中国] ${item.nameZh}` : item.nameZh,
    );
    chip.type = 'button';
    chip.onpointerenter = () => prewarmDinoAssets([item], { includeFossil: true });
    chip.onclick = () => act.openDinosaur(item);
    strip.append(chip);
  }
  card.append(strip);
  appendDinoDossierDetails(card, dino);

  const tt = getTurntable();
  tt.mount(stageHost, dino);
  if (isDinoCardFullscreen()) setDinoCardFullscreen(true, { onResize: () => tt.resizeAndReframe() });
  else requestAnimationFrame(() => tt.resize());
}

export function closeDinosaurMuseumCard() {
  setDinoCardFullscreen(false);
  const card = document.getElementById('w-dino-card');
  if (card) card.classList.add('is-hidden');
  if (sharedTurntable) sharedTurntable.unmount();
}

export function openPersonOrDualCard(payload, act) {
  const card = document.getElementById('w-person-card');
  if (!card || !payload) return;
  card.classList.remove('is-hidden');
  card.replaceChildren();

  const isDual = payload.kind === 'dual';
  const head = el('div', 'w-gen-head');
  const titleWrap = el('div', '');

  if (isDual) {
    const d = payload.dual;
    titleWrap.append(
      el('span', 'w-kicker', `中外同频人物镜鉴 · ${formatWorldYear(d.eraYear)}`),
      el('div', 'w-dino-title', d.titleZh),
    );
    const closeBtn = el('button', 'wj-close', '×');
    closeBtn.type = 'button';
    closeBtn.onclick = () => closePersonOrDualCard();
    head.append(titleWrap, closeBtn);
    card.append(head);

    const row = el('div', 'w-dual-pair');
    const eastBtn = el('button', 'w-jump-pill', `东方：${d.eastNameZh} ↗`);
    eastBtn.type = 'button';
    eastBtn.onclick = () => act.focusDualSide(d.eraYear, d.eastCoord, d.eastKey);
    const westBtn = el('button', 'w-jump-pill', `西方：${d.westNameZh} ↗`);
    westBtn.type = 'button';
    westBtn.onclick = () => act.focusDualSide(d.eraYear, d.westCoord, d.westKey);
    row.append(eastBtn, westBtn);
    card.append(row, el('p', 'w-dossier-narrative', d.synthesisZh), el('blockquote', 'w-primary-quote', `史源参照：${d.sourceZh}`));
    return;
  }

  const p = payload.person;
  const span =
    Number.isFinite(p.birthYear) && Number.isFinite(p.deathYear)
      ? `${formatWorldYear(p.birthYear)} — ${formatWorldYear(p.deathYear)}`
      : formatWorldYear(p.activeYear);

  titleWrap.append(
    el('span', 'w-kicker', `世界历史人物志 · ${p.role}`),
    el('div', 'w-dino-title', `${p.nameZh}${p.nameEn ? `（${p.nameEn}）` : ''}`),
  );
  const closeBtn = el('button', 'wj-close', '×');
  closeBtn.type = 'button';
  closeBtn.onclick = () => closePersonOrDualCard(act);
  head.append(titleWrap, closeBtn);
  card.append(head);

  const quoteLine = p.quoteIsSummary
    ? `史料与实证提要：${p.quoteZh} — ${p.primarySource}`
    : `“${p.quoteZh}” — ${p.primarySource}`;
  card.append(
    el('div', 'w-kv-line', `生卒活跃：${span} ｜ 所属文明/政体：${p.polityZh}`),
    el('p', 'w-dossier-narrative', p.summaryZh),
    el('blockquote', 'w-primary-quote', quoteLine),
  );

  if (Array.isArray(p.citations) && p.citations.length > 0) {
    const cBox = el('div', 'w-cite-list');
    for (const c of p.citations) cBox.append(el('div', 'w-cite-item', `· ${c}`));
    card.append(cBox);
  }
}

export function closePersonOrDualCard(act = null) {
  const card = document.getElementById('w-person-card');
  if (card) card.classList.add('is-hidden');
  if (act?.clearPersonPin) act.clearPersonPin();
}

export function appendWorldLineLegend(host, year, layers = {}, hasGhost = false, act = null) {
  if (!host || year <= -1000000) return;
  const activeCors = layers.corridors !== false
    ? WORLD_CORRIDORS.filter((c) => year >= c.span[0] && year <= c.span[1])
    : [];
  const hasRoad = activeCors.some((c) => c.kind === 'road');
  const hasSea = activeCors.some((c) => c.kind !== 'road');
  const showRed = Boolean((year >= 1945 && layers.polities !== false) || layers.modernBorders);
  if (!hasRoad && !hasSea && !showRed && !hasGhost) return;

  const box = el('div', 'wk-lines');
  const addRow = (cls, label) => {
    const row = el('div', 'wk-line-row');
    row.append(el('span', `wk-line-sample ${cls}`.trim()), el('span', '', label));
    box.append(row);
  };
  if (hasRoad) addRow('', '琥珀线：陆上丝路与历史商道');
  if (hasSea) addRow('is-sea', '靛青线：海上丝路与跨洋航道');
  if (showRed) addRow('is-red', '朱红线：中国法定国界与十段线');
  if (hasGhost) addRow('is-ghost', '棕灰虚线：上期政权疆域对比');

  if (activeCors.length > 0 && act?.selectCorridor) {
    const chips = el('div', 'wk-cor-chips');
    for (const cor of activeCors) {
      const btn = el('button', `wk-cor-chip is-${cor.kind === 'road' ? 'road' : 'sea'}`, cor.title);
      btn.type = 'button';
      btn.title = cor.summary;
      btn.onclick = () => act.selectCorridor(cor);
      chips.append(btn);
    }
    box.append(chips);
  }
  host.append(box);
}

export function renderEraQuickPopover(panels, year, era) {
  const pop = document.getElementById('w-quick-popover');
  const btnPeople = document.getElementById('w-btn-ico-people');
  const btnFourq = document.getElementById('w-btn-ico-fourq');
  const countEl = document.getElementById('w-ico-people-count');
  const isMesozoic = year <= -65000000;
  const dinos = isMesozoic ? dinosaursForYear(year) : [];
  const active = isMesozoic ? { journeys: [], duals: [], profiles: [] } : personsActiveNearYear(year);
  const total = isMesozoic ? dinos.length : active.journeys.length + active.duals.length + active.profiles.length;

  if (countEl) countEl.textContent = String(total);
  if (btnPeople) {
    btnPeople.title = isMesozoic ? `当期 3D 古生物模型（${total} 种）` : `时代人物行迹与同频群像（${total} 位）`;
    btnPeople.classList.toggle('is-active', panels.quickTab === 'people');
    btnPeople.setAttribute('aria-expanded', panels.quickTab === 'people' ? 'true' : 'false');
  }
  if (btnFourq) {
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
  const heading = panels.quickTab === 'people'
    ? (isMesozoic ? `当期 3D 古生物模型 · ${total} 种` : `时代人物行迹与同频群像 · ${total} 位`)
    : '时代四问精讲导读';
  const closeBtn = el('button', 'w-qp-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', '收起面板');
  closeBtn.onclick = () => { panels.quickTab = null; renderEraQuickPopover(panels, year, era); };
  head.append(el('span', '', heading), closeBtn);
  pop.append(head);

  if (panels.quickTab === 'people') {
    const chips = el('div', 'w-jump-pills');
    if (isMesozoic) {
      for (const d of dinos) {
        const b = el('button', 'w-jump-pill', d.isChinaTreasure ? `◆ ${d.nameZh}` : d.nameZh);
        b.type = 'button';
        b.onclick = () => panels.act.openDinosaur(d);
        chips.append(b);
      }
    } else if (total === 0) {
      chips.append(el('span', 'w-cmp-empty', '当前深时阶段暂无具名历史人物'));
    } else {
      for (const j of active.journeys.slice(0, 6)) {
        const b = el('button', 'w-jump-pill is-journey-pill', `行迹 · ${j.nameZh}`);
        b.type = 'button';
        b.onclick = () => panels.act.openJourneyPerson(j);
        chips.append(b);
      }
      for (const d of active.duals.slice(0, 2)) {
        const b = el('button', 'w-jump-pill is-dual-pill', `同频 · ${d.titleZh.split('：')[0]}`);
        b.type = 'button';
        b.onclick = () => panels.openDualComparisonCard(d);
        chips.append(b);
      }
      for (const p of active.profiles.slice(0, 6)) {
        const b = el('button', 'w-jump-pill', p.nameZh);
        b.type = 'button';
        b.onclick = () => panels.act.focusPersonProfile(p);
        chips.append(b);
      }
    }
    pop.append(chips);
  } else if (era.fourQuestions) {
    const grid = el('div', 'w-fourq-grid');
    for (const [k, v] of [
      ['空间大势', era.fourQuestions.spatialZh], ['制度科技', era.fourQuestions.legacyZh],
      ['转折现场', era.fourQuestions.turningPointZh], ['中外镜鉴', era.fourQuestions.chinaMirrorZh],
    ]) {
      const row = el('div', 'w-fourq-item');
      row.append(el('strong', 'w-fourq-k', k), el('span', 'w-fourq-v', v));
      grid.append(row);
    }
    pop.append(grid);
  }
}
