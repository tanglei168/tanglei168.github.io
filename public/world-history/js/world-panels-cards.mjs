// Deep Academic Detail Cards for World Atlas 5-Card Linked UI:
// - 360-degree 3D Dinosaur Museum Turntable Card (with 1.70m human scale figure & PBDB/IVPP citations)
// - 105-Polity Academic Dossier Card (capital chain, institutions, narrative, primary quote & monographs)
// - Tier-2 Person Profile & Tier-3 Contemporaneous East-West Dual Comparison Cards

import { WORLD_DINOSAURS } from './world-dino-catalog.mjs?v=20261246';
import { prewarmDinoAssets } from './world-dino-gltf.mjs?v=20261246';
import { DinoTurntableInspector } from './world-dino-turntable.mjs?v=20261246';
import { createDinoFullscreenBtn, isDinoCardFullscreen, setDinoCardFullscreen } from './world-dino-stage-ui.mjs?v=20261246';
import { evidenceTags } from './world-dino-teaching.mjs?v=20261246';
import { getAcademicPolityProfile } from './world-eras-data.mjs?v=20261246';
import { WORLD_CORRIDORS } from './world-passes-corridors.mjs?v=20261246';
import { translatePolityName } from './world-polity-names.mjs?v=20261246';
import { formatWorldYearI18n, isWorldEn, polityDisplayName, trUi } from './world-i18n.mjs?v=20261246';
import {
  localizeCorridor, localizeDinosaur, localizeDualComparison,
  localizePersonProfile, localizePolityProfile,
} from './world-i18n-entities.mjs?v=20261246';
export { renderEraQuickPopover } from './world-panels.mjs?v=20261246';

function el(tag, className = '', text = '') {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== '') n.textContent = text;
  return n;
}

let sharedTurntable = null;
let lastDinoState = null;
let lastPersonState = null;

function getTurntable() {
  if (!sharedTurntable) sharedTurntable = new DinoTurntableInspector();
  return sharedTurntable;
}

export function refreshOpenDetailCards() {
  const dinoCard = document.getElementById('w-dino-card');
  if (lastDinoState && dinoCard && !dinoCard.classList.contains('is-hidden')) {
    openDinosaurMuseumCard(lastDinoState.dino, lastDinoState.act);
  }
  const personCard = document.getElementById('w-person-card');
  if (lastPersonState && personCard && !personCard.classList.contains('is-hidden')) {
    openPersonOrDualCard(lastPersonState.payload, lastPersonState.act);
  }
}

export function renderAcademicPolityDossier(polityBox, hit, snapYear, act) {
  if (!polityBox) return;
  polityBox.replaceChildren();
  if (!hit) {
    polityBox.classList.add('is-hidden');
    return;
  }
  polityBox.classList.remove('is-hidden');

  const rawProf = getAcademicPolityProfile(hit._zhName) || getAcademicPolityProfile(hit._rawName);
  const prof = localizePolityProfile(hit._zhName, rawProf);
  const dispName = prof?.displayName || polityDisplayName(hit);

  const head = el('div', 'w-dossier-head');
  head.append(el('strong', '', dispName));
  const closeBtn = el('button', 'w-dossier-close', trUi('backToEraOverview'));
  closeBtn.type = 'button';
  closeBtn.onclick = () => act.clearFocus();
  head.append(closeBtn);
  polityBox.append(head);

  const rawSub = hit.properties?.SUBJECTO;
  const subName = rawSub && rawSub !== hit._rawName
    ? (isWorldEn() ? polityDisplayName(rawSub) : translatePolityName(rawSub))
    : '';
  const subj = subName ? trUi('suzerainPart', { name: subName }) : '';
  const precNote = trUi(hit._borderPrecision <= 1 ? 'borderSoft' : 'borderFirm');
  const yrStr = formatWorldYearI18n(snapYear);
  polityBox.append(
    el(
      'p',
      'w-dossier-meta',
      prof
        ? trUi('dossierMetaProf', { span: prof.spanZh, year: yrStr, subj, prec: precNote })
        : trUi('dossierMetaRaw', { year: yrStr, raw: hit._rawName, subj, prec: precNote }),
    ),
  );

  if (prof) {
    const kv = el('div', 'w-dossier-kv');
    kv.append(
      el('div', 'w-kv-line', trUi('coreCapitals', { val: prof.capitalsZh })),
      el('div', 'w-kv-line', trUi('institutionsTech', { val: prof.institutionsZh })),
    );
    polityBox.append(kv, el('p', 'w-dossier-narrative', prof.narrativeZh));

    if (Array.isArray(prof.jumpYears) && prof.jumpYears.length > 0) {
      const pills = el('div', 'w-jump-pills');
      for (const jy of prof.jumpYears) {
        const jb = el('button', 'w-jump-pill', formatWorldYearI18n(jy));
        jb.type = 'button';
        jb.onclick = () => act.jumpToYear(jy);
        pills.append(jb);
      }
      polityBox.append(pills);
    }

    if (prof.primarySource) polityBox.append(el('blockquote', 'w-primary-quote', prof.primarySource));
    if (Array.isArray(prof.citations) && prof.citations.length > 0) {
      const citeBox = el('div', 'w-cite-list');
      citeBox.append(el('span', 'w-cite-tag', trUi('primaryHistoriography')));
      for (const c of prof.citations) citeBox.append(el('div', 'w-cite-item', `· ${c}`));
      polityBox.append(citeBox);
    }
  }

  const traceBtn = el('button', 'w-dossier-trace', trUi('viewCoordinateGenealogy'));
  traceBtn.type = 'button';
  traceBtn.onclick = () => act.openGenealogy(hit._center[0], hit._center[1], dispName);
  polityBox.append(traceBtn);
}

function appendDinoDossierDetails(card, dino) {
  const meta = el('div', 'w-dino-meta');
  meta.append(
    el('div', 'w-kv-line', trUi('dinoPeriodDiet', { period: dino.periodZh, diet: dino.dietZh })),
    el('div', 'w-kv-line', trUi('dinoHorizon', { loc: dino.localityZh, form: dino.formationZh })),
    el('div', 'w-kv-line', trUi('dinoDiscoverer', { who: dino.discovererZh })),
    el('div', 'w-kv-line', trUi('dinoCoords', {
      plat: dino.paleoCoord[1].toFixed(1), plon: dino.paleoCoord[0].toFixed(1),
      mlat: dino.modernCoord[1].toFixed(2), mlon: dino.modernCoord[0].toFixed(2),
    })),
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

export function openDinosaurMuseumCard(rawDino, act) {
  const card = document.getElementById('w-dino-card');
  if (!card || !rawDino) return;
  lastDinoState = { dino: rawDino, act };
  card.classList.remove('is-hidden');
  card.replaceChildren();

  const en = isWorldEn();
  const dino = localizeDinosaur(rawDino);
  const head = el('div', 'w-gen-head');
  const titleWrap = el('div', '');
  const titleStr = en
    ? (dino.nameZh === dino.latinName ? dino.latinName : `${dino.nameZh} (${dino.latinName})`)
    : `${dino.nameZh}（${dino.latinName}）`;
  titleWrap.append(
    el('span', 'w-kicker', trUi(dino.isChinaTreasure ? 'dinoKickerChina' : 'dinoKickerGlobal')),
    el('div', 'w-dino-title', titleStr),
  );
  const actionsWrap = el('div', 'w-head-actions');
  const fsBtn = createDinoFullscreenBtn(() => getTurntable().toggleFullscreen());
  const closeBtn = el('button', 'wj-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', en ? 'Close 3D dinosaur inspector' : '关闭恐龙3D检视台');
  closeBtn.onclick = () => closeDinosaurMuseumCard();
  actionsWrap.append(fsBtn, closeBtn);
  head.append(titleWrap, actionsWrap);
  card.append(head);

  const stageHost = el('div', 'w-dino-turntable-host');
  card.append(stageHost);

  const tags = en && Array.isArray(dino.evidenceTags) ? dino.evidenceTags : evidenceTags(rawDino);
  if (tags.length > 0) {
    const evRow = el('div', 'w-dino-evidence');
    evRow.append(el('span', 'w-dino-ev-label', trUi('evidenceBasisLabel')));
    for (const tag of tags) {
      const badge = el('span', `w-ev-chip is-${tag.kind}`, `${tag.subjectZh} · ${tag.labelZh}`);
      if (tag.titleZh) {
        badge.title = tag.titleZh;
        badge.setAttribute('aria-label', en ? `${tag.subjectZh}: ${tag.labelZh} (${tag.titleZh})` : `${tag.subjectZh}：${tag.labelZh}（${tag.titleZh}）`);
      }
      evRow.append(badge);
    }
    card.append(evRow);
  }

  const strip = el('div', 'w-dino-strip');
  for (const rawItem of WORLD_DINOSAURS) {
    const item = localizeDinosaur(rawItem);
    const chip = el(
      'button',
      `w-jump-pill${rawItem.id === rawDino.id ? ' is-active' : ''}`,
      rawItem.isChinaTreasure ? trUi('chinaTag', { name: item.nameZh }) : item.nameZh,
    );
    chip.type = 'button';
    chip.onpointerenter = () => prewarmDinoAssets([rawItem], { includeFossil: true });
    chip.onclick = () => act.openDinosaur(rawItem);
    strip.append(chip);
  }
  card.append(strip);
  appendDinoDossierDetails(card, dino);

  const tt = getTurntable();
  tt.mount(stageHost, dino);
  if (isDinoCardFullscreen()) setDinoCardFullscreen(true, { onResize: () => tt.resizeAndReframe() });
  else if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => tt.resize());
}

export function closeDinosaurMuseumCard() {
  lastDinoState = null;
  setDinoCardFullscreen(false);
  document.getElementById('w-dino-card')?.classList.add('is-hidden');
  if (sharedTurntable) sharedTurntable.unmount();
}

export function openPersonOrDualCard(payload, act) {
  const card = document.getElementById('w-person-card');
  if (!card || !payload) return;
  lastPersonState = { payload, act };
  card.classList.remove('is-hidden');
  card.replaceChildren();

  const en = isWorldEn();
  const head = el('div', 'w-gen-head');
  const titleWrap = el('div', '');

  if (payload.kind === 'dual') {
    const d = localizeDualComparison(payload.dual);
    titleWrap.append(
      el('span', 'w-kicker', trUi('dualKicker', { year: formatWorldYearI18n(d.eraYear) })),
      el('div', 'w-dino-title', d.titleZh),
    );
    const closeBtn = el('button', 'wj-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', en ? 'Close' : '关闭');
    closeBtn.onclick = () => closePersonOrDualCard();
    head.append(titleWrap, closeBtn);
    card.append(head);

    const row = el('div', 'w-dual-pair');
    const eastBtn = el('button', 'w-jump-pill', trUi('eastBtn', { name: d.eastNameZh }));
    eastBtn.type = 'button';
    eastBtn.onclick = () => act.focusDualSide(d.eraYear, d.eastCoord, d.eastKey);
    const westBtn = el('button', 'w-jump-pill', trUi('westBtn', { name: d.westNameZh }));
    westBtn.type = 'button';
    westBtn.onclick = () => act.focusDualSide(d.eraYear, d.westCoord, d.westKey);
    row.append(eastBtn, westBtn);
    card.append(
      row,
      el('p', 'w-dossier-narrative', d.synthesisZh),
      el('blockquote', 'w-primary-quote', trUi('sourceRef', { src: d.sourceZh })),
    );
    return;
  }

  const p = localizePersonProfile(payload.person);
  const span = Number.isFinite(p.birthYear) && Number.isFinite(p.deathYear)
    ? `${formatWorldYearI18n(p.birthYear)} – ${formatWorldYearI18n(p.deathYear)}`
    : formatWorldYearI18n(p.activeYear);

  const dispTitle = en ? p.nameEn : `${p.nameZh}${p.nameEn ? `（${p.nameEn}）` : ''}`;
  titleWrap.append(
    el('span', 'w-kicker', trUi('personKicker', { role: p.role })),
    el('div', 'w-dino-title', dispTitle),
  );
  const closeBtn = el('button', 'wj-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', en ? 'Close' : '关闭');
  closeBtn.onclick = () => closePersonOrDualCard(act);
  head.append(titleWrap, closeBtn);
  card.append(head);

  const cleanQuote = String(p.quoteZh || '').replace(/^["“]+|["”]+$/g, '');
  const quoteLine = trUi(p.quoteIsSummary ? 'quoteSummaryPrefix' : 'quotePrimaryPrefix', {
    quote: cleanQuote, src: p.primarySource,
  });
  card.append(
    el('div', 'w-kv-line', trUi('personMeta', { span, polity: p.polityZh })),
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
  lastPersonState = null;
  document.getElementById('w-person-card')?.classList.add('is-hidden');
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
  if (hasRoad) addRow('', trUi('lineRoad'));
  if (hasSea) addRow('is-sea', trUi('lineSea'));
  if (showRed) addRow('is-red', trUi('lineRed'));
  if (hasGhost) addRow('is-ghost', trUi('lineGhost'));

  if (activeCors.length > 0 && act?.selectCorridor) {
    const chips = el('div', 'wk-cor-chips');
    for (const rawCor of activeCors) {
      const cor = localizeCorridor(rawCor);
      const btn = el('button', `wk-cor-chip is-${rawCor.kind === 'road' ? 'road' : 'sea'}`, cor.title);
      btn.type = 'button';
      btn.title = cor.summary;
      btn.onclick = () => act.selectCorridor(rawCor);
      chips.append(btn);
    }
    box.append(chips);
  }
  host.append(box);
}
