// Stage, Panels, Gameplay callback factories, hover tooltip formatters, and locale refresh helpers.

import { WORLD_ERAS, findWorldEra } from './world-eras-data.mjs?v=20261247';
import { WORLD_JOURNEYS, findJourneyByKey } from './world-journeys-data.mjs?v=20261247';
import { formatWorldYearI18n, isWorldEn, polityDisplayName, trUi } from './world-i18n.mjs?v=20261247';
import {
  localizeCity, localizeCorridor, localizeDinosaur, localizeEra,
  localizeIsland, localizeJourney, localizePass,
} from './world-i18n-entities.mjs?v=20261247';
import {
  buildWorldEraScrubber, getActiveMacroRange, getWorldPlayStepMs, syncWorldScrubberUi,
} from './world-scrubber.mjs?v=20261247';
import { adjacentWorldMilestone, shiftStepWorldYear } from './world-timeline-zoom.mjs?v=20261247';
import { isDinoCardFullscreen, setDinoCardFullscreen } from './world-dino-stage-ui.mjs?v=20261247';

let gestureDismissTimer = null;
let gestureDismissed = false;

export function noteWorldUserGesture() {
  if (gestureDismissed || gestureDismissTimer) return;
  gestureDismissTimer = setTimeout(() => {
    gestureDismissed = true;
    document.getElementById('w-gesture-guide')?.classList.add('is-dismissed');
  }, 2000);
}

export function formatWorldHoverTooltip(kind, entity, year = 2026) {
  if (!entity) return '';
  const en = isWorldEn();
  const yr = formatWorldYearI18n(year);
  const paren = (a, b) => (en ? `${a} (${b})` : `${a}（${b}）`);
  if (kind === 'polity') return paren(polityDisplayName(entity), yr);
  if (kind === 'city') { const c = localizeCity(entity, year); return `${c.activeName} · ${c.badge}`; }
  if (kind === 'pass') { const p = localizePass(entity); return `${p.nameZh} · ${p.rangeZh}`; }
  if (kind === 'corridor') {
    const c = localizeCorridor(entity);
    return paren(c.title, en ? 'Click for route details' : '点击查看路线详情');
  }
  if (kind === 'island') { const i = localizeIsland(entity); return `${i.nameZh} · ${i.groupZh}`; }
  if (kind === 'dino') {
    const d = localizeDinosaur(entity);
    return en ? `${d.nameEn} (${entity.latinName}) · ${d.period}` : `${d.nameZh}（${entity.latinName}）`;
  }
  if (kind === 'journeyStop') return paren(entity.place || entity.siteZh || '', formatWorldYearI18n(entity.year));
  return '';
}

export function selectWorldCorridor(ctrl, cor, moveCamera = true) {
  if (!cor) return;
  ctrl.activeCorridor = cor;
  ctrl.activeMilestone = null;
  if (moveCamera) {
    const seg = cor.segments?.[0] || [];
    const mid = seg[Math.floor(seg.length * 0.5)] || null;
    if (mid) ctrl.flyTo(mid[0], mid[1], ctrl.dimension === '3d' ? null : 2.1);
  }
  const lc = localizeCorridor(cor);
  const en = isWorldEn();
  const kindStr = cor.kind === 'road'
    ? (en ? 'Overland Historical Trade Corridor' : '陆上历史商道与走廊')
    : (en ? 'Maritime Silk & Oceanic Route' : '海上丝路与跨洋航道');
  const fromStr = en ? formatWorldYearI18n(cor.span[0]) : (cor.span[0] < 0 ? `前${Math.abs(cor.span[0])}年` : `${cor.span[0]}年`);
  const toStr = en ? formatWorldYearI18n(cor.span[1]) : `${cor.span[1]}年`;
  ctrl.panels.showMilestoneBalloon({
    year: ctrl.year,
    site: en ? `${kindStr} (${fromStr} - ${toStr})` : `${kindStr}（${fromStr}—${toStr}）`,
    headline: lc.title,
    note: lc.summary,
  });
}

export function installGameplayLocaleBridge(gameplay) {
  if (!gameplay || gameplay._localeBridged) return gameplay;
  gameplay._localeBridged = true;
  const origFind = gameplay.findPerson.bind(gameplay);
  const origOpen = gameplay.openPerson.bind(gameplay);
  const origRender = gameplay._renderJourneyCard.bind(gameplay);

  gameplay.findPerson = (query) => {
    const hit = origFind(query);
    if (hit) return hit;
    const q = String(query || '').trim().toLowerCase();
    return !q ? null : WORLD_JOURNEYS.find((j) => {
      const lj = localizeJourney(j);
      return `${lj.nameEn || ''} ${lj.title || ''}`.toLowerCase().includes(q);
    }) || null;
  };
  gameplay.openPerson = (personOrKey, stopIdx = 0) => {
    const raw = typeof personOrKey === 'string'
      ? gameplay.findPerson(personOrKey)
      : (WORLD_JOURNEYS.find((j) => j.key === personOrKey?.key) || personOrKey);
    if (!raw) return null;
    gameplay._rawJourneyProfile = raw;
    return origOpen(isWorldEn() ? localizeJourney(raw) : raw, stopIdx);
  };
  gameplay._renderJourneyCard = () => {
    origRender();
    const card = typeof document !== 'undefined' ? document.getElementById('w-journey-card') : null;
    if (!card || !gameplay.journey || card.classList.contains('is-hidden') || !isWorldEn()) return;
    const j = gameplay.journey;
    const st = j.stops[j.activeIdx];
    const kicker = card.querySelector('.wj-kicker');
    if (kicker) kicker.textContent = trUi('journeyKicker', { role: j.role ? `${j.role} · ` : '', km: j.totalKm.toLocaleString() });
    card.querySelector('.wj-close')?.setAttribute('aria-label', 'Close route');
    const stopMeta = card.querySelector('.wj-stop-meta');
    if (stopMeta && st) stopMeta.textContent = `${formatWorldYearI18n(st.year)} · ${st.siteZh} (${trUi('modernLoc', { name: st.modernZh || st.siteZh })})`;
    const cite = card.querySelector('.w-cite-item');
    if (cite && j.quoteZh && j.primarySource) {
      cite.textContent = trUi(j.quoteIsSummary ? 'quoteSummaryPrefix' : 'quotePrimaryPrefix', { quote: j.quoteZh, src: j.primarySource });
    }
    const navBtns = card.querySelector?.('.wj-nav')?.childNodes || [];
    if (navBtns[0]) navBtns[0].textContent = trUi('prevStop');
    if (navBtns[1]) navBtns[1].textContent = trUi(j.playing ? 'pauseTour' : 'autoTour');
    if (navBtns[2]) navBtns[2].textContent = trUi('nextStop');
    if (navBtns[3]) navBtns[3].textContent = trUi('chinaRouteBtn');
  };
  gameplay.refreshLocale = () => {
    if (!gameplay.journey || gameplay.journey.kind !== 'person' || !gameplay._rawJourneyProfile) return;
    const src = isWorldEn() ? localizeJourney(gameplay._rawJourneyProfile) : gameplay._rawJourneyProfile;
    Object.assign(gameplay.journey, {
      role: src.role || '', titleZh: src.titleZh, nameZh: src.nameZh, spanZh: src.spanZh,
      bio: src.bio, quoteZh: src.quoteZh || '', primarySource: src.primarySource || '', stops: src.stops,
    });
    gameplay._renderJourneyCard();
  };
  return gameplay;
}

export async function refreshWorldControllerLocale(ctrl) {
  if (!ctrl) return;
  buildWorldEraScrubber(ctrl);
  syncWorldScrubberUi(ctrl.year, ctrl.snapshot || ctrl.data?.snapshotFor?.(ctrl.year));
  syncAutoplayBtnUi(ctrl.playing);
  ctrl.gameplay?.refreshLocale?.();
  ctrl.gameplay?.quizRunner?._renderCard?.();
  ctrl._refreshStageAndPanels({ skipGlobeTexture: false });
  ctrl.panels?.refreshOpenCards?.();

  const balloonOpen = typeof document !== 'undefined' && !document.getElementById('w-milestone-balloon')?.classList.contains('is-hidden');
  if (balloonOpen && ctrl.activeCorridor) selectWorldCorridor(ctrl, ctrl.activeCorridor, false);
  else if (balloonOpen && ctrl.activeMilestone) {
    const locEra = localizeEra(findWorldEra(ctrl.activeMilestone.year));
    ctrl.panels.showMilestoneBalloon(locEra?.milestones?.find((m) => m.year === ctrl.activeMilestone.year) || ctrl.activeMilestone);
  }
  const genOpen = typeof document !== 'undefined' && !document.getElementById('w-genealogy-card')?.classList.contains('is-hidden');
  if (genOpen && Array.isArray(ctrl.activeTrace)) {
    const data = await ctrl.data.buildCoordinateGenealogy(ctrl.activeTrace[0], ctrl.activeTrace[1], ctrl.year);
    ctrl.panels.openGenealogyCard(data, ctrl.panels.lastGenealogyTitle || '');
  }
}

function buildStageCallbacks(ctrl) {
  const stageCallbacks = {
    onUserGesture: () => noteWorldUserGesture(),
    onSelectPolity: (f) => ctrl.focusPolity(f),
    onHoverPolity: (ev, f) => {
      ctrl._showTooltip(ev, formatWorldHoverTooltip('polity', f, ctrl.year));
      if (ctrl.suppressedHoverPolity) {
        if (f._rawName === ctrl.suppressedHoverPolity) return;
        ctrl.suppressedHoverPolity = null;
      }
      if (ctrl.hoverMapPolity !== f._rawName) {
        ctrl.hoverMapPolity = f._rawName;
        ctrl._refreshStageOnly();
        ctrl.panels.syncMapHover(f._rawName, f._continent);
      }
    },
    onHoverGlobeGeo: ([lng, lat], ev) => {
      const hit = ctrl.data.findFeatureAt(ctrl.features, lng, lat);
      if (hit && hit._rawName) stageCallbacks.onHoverPolity(ev, hit);
      else stageCallbacks.onLeavePolity();
    },
    onLeavePolity: () => {
      ctrl._hideTooltip();
      ctrl.suppressedHoverPolity = null;
      if (ctrl.hoverMapPolity !== null) {
        ctrl.hoverMapPolity = null;
        ctrl._refreshStageOnly();
        ctrl.panels.syncMapHover(null, null);
      }
    },
    onHoverCity: (ev, c) => ctrl._showTooltip(ev, formatWorldHoverTooltip('city', c, ctrl.year)),
    onSelectCity: (c) => ctrl.openGenealogy(c.coord[0], c.coord[1], localizeCity(c, ctrl.year).nameZh),
    onHoverPass: (ev, p) => ctrl._showTooltip(ev, formatWorldHoverTooltip('pass', p, ctrl.year)),
    onSelectPass: (p) => ctrl.openGenealogy(p.coord[0], p.coord[1], localizePass(p).nameZh),
    onHoverCorridor: (ev, cor) => ctrl._showTooltip(ev, formatWorldHoverTooltip('corridor', cor, ctrl.year)),
    onSelectCorridor: (cor) => ctrl.selectCorridor(cor),
    onHoverDino: (ev, dino) => ctrl._showTooltip(ev, formatWorldHoverTooltip('dino', dino, ctrl.year)),
    onSelectDino: (dino) => ctrl.openDinosaur(dino),
    onHoverIsland: (ev, isl) => ctrl._showTooltip(ev, formatWorldHoverTooltip('island', isl, ctrl.year)),
    onSelectIsland: (isl) => ctrl.openSovereignIsland(isl),
    onSelectMilestone: (m) => ctrl.selectMilestone(m),
    onHoverJourneyStop: (ev, st) => ctrl._showTooltip(ev, formatWorldHoverTooltip('journeyStop', st, ctrl.year)),
    onSelectJourneyStop: (idx) => ctrl.gameplay.selectStop(idx, true),
    onDoubleClickGeo: ([lng, lat]) => ctrl.openGenealogy(lng, lat),
    onGlobePointClick: ([lng, lat]) => {
      const hit = ctrl.data.findFeatureAt(ctrl.features, lng, lat);
      if (hit) ctrl.focusPolity(hit);
    },
    onQuizGuess: (coord) => ctrl.gameplay.previewQuizGuess(coord),
    onBackgroundClick: () => ctrl.panels.hideMilestoneBalloon(),
  };
  return stageCallbacks;
}

function buildPanelActions(ctrl) {
  return {
    clearFocus: () => {
      ctrl.focusedPolity = null; ctrl.focusedContinent = null; ctrl.focusedRegion = null;
      ctrl.hoverLegendPolity = null; ctrl.hoverMapPolity = null; ctrl.hoverContinent = null;
      ctrl.suppressedHoverPolity = null; ctrl.suppressedHoverContinent = null;
      ctrl._refreshStageAndPanels();
    },
    clearPersonPin: () => { ctrl.focusedPersonProfile = null; ctrl._refreshStageOnly(); },
    toggleContinent: (contId) => ctrl.toggleContinent(contId),
    toggleRegion: (regId) => {
      ctrl.focusedRegion = ctrl.focusedRegion === regId ? null : regId;
      ctrl.focusedPolity = null; ctrl.focusedContinent = null;
      const reg = ctrl.data.regionMap.get(regId);
      if (ctrl.focusedRegion && reg) ctrl.flyTo(reg.center[0], reg.center[1], ctrl.dimension === '3d' ? null : reg.zoom);
      else if (ctrl.dimension === '2d') ctrl.stage2d.resetView();
      ctrl._refreshStageAndPanels();
    },
    hoverPolityLegend: (rawName) => {
      if (rawName !== null && ctrl.suppressedHoverPolity === rawName) return;
      ctrl.suppressedHoverPolity = null;
      if (ctrl.hoverLegendPolity === rawName) return;
      ctrl.hoverLegendPolity = rawName;
      ctrl._refreshStageOnly();
    },
    hoverContinentLegend: (contId) => {
      if (contId !== null && ctrl.suppressedHoverContinent === contId) return;
      ctrl.suppressedHoverContinent = null;
      if (ctrl.hoverContinent === contId) return;
      ctrl.hoverContinent = contId;
      ctrl._refreshStageOnly();
    },
    focusPolity: (f) => ctrl.focusPolity(f),
    focusRegionCamera: (r) => {
      ctrl.focusedRegion = r.id; ctrl.focusedContinent = null;
      ctrl.flyTo(r.center[0], r.center[1], ctrl.dimension === '3d' ? null : r.zoom);
      ctrl._refreshStageAndPanels();
    },
    openDinosaur: (dino) => ctrl.openDinosaur(dino),
    openJourneyPerson: (j) => ctrl.gameplay.openPerson(j),
    focusPersonProfile: (p) => ctrl.focusPersonProfile(p),
    focusDualSide: (eraYear, coord, journeyKey) => {
      const jHit = findJourneyByKey(journeyKey);
      if (jHit) ctrl.gameplay.openPerson(jHit);
      else ctrl.jumpToYear(eraYear).then(() => { if (Array.isArray(coord)) ctrl.flyTo(coord[0], coord[1], 2.7, 0.38); });
    },
    selectMilestone: (m) => ctrl.selectMilestone(m),
    selectCorridor: (cor) => ctrl.selectCorridor(cor),
    jumpToYear: (yr) => { ctrl.activeMilestone = null; return ctrl.jumpToYear(yr); },
    openGenealogy: (lng, lat, title) => ctrl.openGenealogy(lng, lat, title),
    drillToChina: (cnYear) => ctrl.shellHooks.switchScope('china', { year: cnYear }),
    drillToChinaPlace: (place, coord) =>
      ctrl.shellHooks.switchScope('china', { year: Math.max(-403, Math.min(2026, ctrl.year)), place, coord }),
  };
}

export function createWorldControllerHooks(ctrl) {
  return {
    stageCallbacks: buildStageCallbacks(ctrl),
    panelActions: buildPanelActions(ctrl),
    gameplayHooks: {
      getDimension: () => ctrl.dimension,
      onJumpAndFocus: (yr, coord, zoom, opts = {}) => {
        ctrl.jumpToYear(yr).then(() => {
          if (Array.isArray(coord)) {
            ctrl.flyTo(coord[0], coord[1], opts.preserve3DZoom && ctrl.dimension === '3d' ? null : zoom || 2.5, 0.38);
          }
        });
      },
      onCloseGenealogy: () => {
        ctrl.activeTrace = null; ctrl.activeMilestone = null; ctrl.activeCorridor = null; ctrl.focusedPersonProfile = null;
        ctrl.panels.hideMilestoneBalloon();
        ctrl.panels.closeGenealogyCard();
        ctrl.panels.closeDinosaurCard();
        ctrl.panels.closePersonCard();
      },
      onOpenChinaPerson: (cnKey) => ctrl.shellHooks.switchScope('china', { person: cnKey }),
      onStateChanged: () => ctrl._refreshStageAndPanels(),
    },
  };
}

export function stepWorldMilestone(ctrl, dir) {
  const range = getActiveMacroRange();
  const scopedEras = WORLD_ERAS.filter((e) => e.toYear >= range.minYear && e.fromYear <= range.maxYear);
  const eras = (scopedEras.length > 0 ? scopedEras : WORLD_ERAS).map((e) => localizeEra(e));
  const next = adjacentWorldMilestone(eras, ctrl.year, dir, ctrl.activeMilestone);
  if (next) ctrl.selectMilestone(next);
}

export function syncAutoplayBtnUi(playing) {
  const btn = document.getElementById('w-act-autoplay');
  if (!btn) return;
  btn.classList.toggle('is-playing', playing);
  btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  btn.setAttribute('aria-label', isWorldEn() ? (playing ? 'Pause autoplay' : 'Autoplay') : (playing ? '暂停自动播放' : '自动播放'));
}

export function scheduleNextWorldPlayStep(ctrl, sessionId) {
  if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
  if (ctrl.playTimer) clearTimeout(ctrl.playTimer);
  const range = getActiveMacroRange();
  const upcoming = ctrl.data.adjacentSnapshotYear(ctrl.year, 1);
  if (upcoming <= range.maxYear) ctrl.data.prefetchAround(upcoming, 2);

  ctrl.playTimer = setTimeout(async () => {
    if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
    const curRange = getActiveMacroRange();
    if (ctrl.year >= curRange.maxYear) { ctrl.stopAutoplay(); return; }
    await ctrl.jumpToYear(Math.min(ctrl.data.adjacentSnapshotYear(ctrl.year, 1), curRange.maxYear));
    if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
    if (ctrl.year >= curRange.maxYear) { ctrl.stopAutoplay(); return; }
    scheduleNextWorldPlayStep(ctrl, sessionId);
  }, getWorldPlayStepMs(ctrl.playSpeedIdx));
}

export async function runToggleWorldAutoplay(ctrl) {
  if (ctrl.playing) { ctrl.stopAutoplay(); return; }
  ctrl.playing = true;
  const sessionId = ++ctrl.playSessionId;
  syncAutoplayBtnUi(true);
  const range = getActiveMacroRange();
  const firstYr = ctrl.year >= range.maxYear
    ? ctrl.data.firstSnapshotAtOrAfter(range.minYear)
    : Math.min(ctrl.data.adjacentSnapshotYear(ctrl.year, 1), range.maxYear);
  await ctrl.jumpToYear(firstYr);
  if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
  if (ctrl.year >= range.maxYear) { ctrl.stopAutoplay(); return; }
  scheduleNextWorldPlayStep(ctrl, sessionId);
}

export function handleWorldKeydown(ctrl, e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (isDinoCardFullscreen()) { if (e.key === 'Escape') setDinoCardFullscreen(false); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    noteWorldUserGesture();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    if (ctrl.gameplay.journey) ctrl.gameplay.stepStop(dir);
    else if (e.shiftKey) { ctrl.stopAutoplay(); ctrl.activeMilestone = null; ctrl.jumpToYear(shiftStepWorldYear(ctrl.year, dir)); }
    else { ctrl.stopAutoplay(); ctrl.stepMilestone(dir); }
  } else if (e.key === ' ') {
    e.preventDefault();
    if (ctrl.gameplay.journey) ctrl.gameplay.toggleJourneyAutoplay();
    else ctrl.toggleAutoplay();
  } else if (e.key === 'Escape') {
    ctrl.panels.hideMilestoneBalloon();
    ctrl.panels.toggleCompare(false);
    ctrl.panels.closeGenealogyCard();
    ctrl.panels.closeDinosaurCard();
    ctrl.panels.closePersonCard();
    ctrl.activeTrace = null;
    ctrl.focusedPersonProfile = null;
    ctrl._refreshStageOnly();
  }
}

export function showWorldTooltip(ev, text) {
  const tip = document.getElementById('w-hover-tip');
  const stage = document.getElementById('w-viewport-frame');
  if (!tip || !stage) return;
  const r = stage.getBoundingClientRect();
  tip.textContent = text;
  tip.classList.remove('is-hidden');
  tip.style.left = `${Math.min(r.width - 230, Math.max(10, ev.clientX - r.left + 14))}px`;
  tip.style.top = `${Math.max(10, ev.clientY - r.top - 36)}px`;
}

export function hideWorldTooltip() {
  document.getElementById('w-hover-tip')?.classList.add('is-hidden');
}

export function syncWorldUrlState(ctrl) {
  if (window.__WORLD_CULTURE_SCOPE !== 'world') return;
  const curLang = new URLSearchParams(location.search).get('lang');
  const p = new URLSearchParams();
  p.set('scope', 'world');
  p.set('dim', ctrl.dimension);
  p.set('year', String(ctrl.year));
  if (curLang && curLang !== 'zh') p.set('lang', curLang);
  if (ctrl.gameplay.journey && ctrl.gameplay.journey.kind === 'person') {
    p.set('person', ctrl.gameplay.journey.key);
    p.set('stop', String(ctrl.gameplay.journey.activeIdx));
  }
  history.replaceState(null, '', `${location.pathname}?${p.toString()}`);
}
