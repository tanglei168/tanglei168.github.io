// Stage, Panels, Gameplay callback factories and UI/Keyboard/Autoplay helpers for WorldAtlasController.

import { WORLD_ERAS } from './world-eras-data.mjs?v=20261245';
import { findJourneyByKey } from './world-journeys-data.mjs?v=20261245';
import { formatWorldYear } from './world-data-service.mjs?v=20261245';
import { getActiveMacroRange, getWorldPlayStepMs } from './world-scrubber.mjs?v=20261245';
import { adjacentWorldMilestone, shiftStepWorldYear } from './world-timeline-zoom.mjs?v=20261245';
import { isDinoCardFullscreen, setDinoCardFullscreen } from './world-dino-stage-ui.mjs?v=20261245';

let gestureDismissTimer = null;
let gestureDismissed = false;

export function noteWorldUserGesture() {
  if (gestureDismissed || gestureDismissTimer) return;
  gestureDismissTimer = setTimeout(() => {
    gestureDismissed = true;
    document.getElementById('w-gesture-guide')?.classList.add('is-dismissed');
  }, 2000);
}

function buildStageCallbacks(ctrl) {
  const stageCallbacks = {
    onUserGesture: () => noteWorldUserGesture(),
    onSelectPolity: (f) => ctrl.focusPolity(f),
    onHoverPolity: (ev, f) => {
      ctrl._showTooltip(ev, `${f._zhName}（${formatWorldYear(ctrl.year)}）`);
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
    onSelectCity: (c) => ctrl.openGenealogy(c.coord[0], c.coord[1], c.nameZh),
    onSelectPass: (p) => ctrl.openGenealogy(p.coord[0], p.coord[1], p.nameZh),
    onHoverCorridor: (ev, cor) => ctrl._showTooltip(ev, `${cor.title}（点击查看路线详情）`),
    onSelectCorridor: (cor) => ctrl.selectCorridor(cor),
    onSelectDino: (dino) => ctrl.openDinosaur(dino),
    onSelectIsland: (isl) => ctrl.openSovereignIsland(isl),
    onSelectMilestone: (m) => ctrl.selectMilestone(m),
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
      ctrl.focusedPolity = null;
      ctrl.focusedContinent = null;
      ctrl.focusedRegion = null;
      ctrl.hoverLegendPolity = null;
      ctrl.hoverMapPolity = null;
      ctrl.hoverContinent = null;
      ctrl.suppressedHoverPolity = null;
      ctrl.suppressedHoverContinent = null;
      ctrl._refreshStageAndPanels();
    },
    clearPersonPin: () => {
      ctrl.focusedPersonProfile = null;
      ctrl._refreshStageOnly();
    },
    toggleContinent: (contId) => ctrl.toggleContinent(contId),
    toggleRegion: (regId) => {
      ctrl.focusedRegion = ctrl.focusedRegion === regId ? null : regId;
      ctrl.focusedPolity = null;
      ctrl.focusedContinent = null;
      const reg = ctrl.data.regionMap.get(regId);
      if (ctrl.focusedRegion && reg) ctrl.flyTo(reg.center[0], reg.center[1], ctrl.dimension === '3d' ? null : reg.zoom);
      else if (ctrl.dimension === '2d') ctrl.stage2d.resetView();
      ctrl._refreshStageAndPanels();
    },
    hoverPolityLegend: (rawName) => {
      if (rawName === null) {
        ctrl.suppressedHoverPolity = null;
      } else if (ctrl.suppressedHoverPolity) {
        if (rawName === ctrl.suppressedHoverPolity) return;
        ctrl.suppressedHoverPolity = null;
      }
      if (ctrl.hoverLegendPolity === rawName) return;
      ctrl.hoverLegendPolity = rawName;
      ctrl._refreshStageOnly();
    },
    hoverContinentLegend: (contId) => {
      if (contId === null) {
        ctrl.suppressedHoverContinent = null;
      } else if (ctrl.suppressedHoverContinent) {
        if (contId === ctrl.suppressedHoverContinent) return;
        ctrl.suppressedHoverContinent = null;
      }
      if (ctrl.hoverContinent === contId) return;
      ctrl.hoverContinent = contId;
      ctrl._refreshStageOnly();
    },
    focusPolity: (f) => ctrl.focusPolity(f),
    focusRegionCamera: (r) => {
      ctrl.focusedRegion = r.id;
      ctrl.focusedContinent = null;
      ctrl.flyTo(r.center[0], r.center[1], ctrl.dimension === '3d' ? null : r.zoom);
      ctrl._refreshStageAndPanels();
    },
    openDinosaur: (dino) => ctrl.openDinosaur(dino),
    openJourneyPerson: (j) => ctrl.gameplay.openPerson(j),
    focusPersonProfile: (p) => ctrl.focusPersonProfile(p),
    focusDualSide: (eraYear, coord, journeyKey) => {
      const jHit = findJourneyByKey(journeyKey);
      if (jHit) ctrl.gameplay.openPerson(jHit);
      else {
        ctrl.jumpToYear(eraYear).then(() => {
          if (Array.isArray(coord)) ctrl.flyTo(coord[0], coord[1], 2.7, 0.38);
        });
      }
    },
    selectMilestone: (m) => ctrl.selectMilestone(m),
    selectCorridor: (cor) => ctrl.selectCorridor(cor),
    jumpToYear: (yr) => {
      ctrl.activeMilestone = null;
      return ctrl.jumpToYear(yr);
    },
    openGenealogy: (lng, lat, title) => ctrl.openGenealogy(lng, lat, title),
    drillToChina: (cnYear) => ctrl.shellHooks.switchScope('china', { year: cnYear }),
    drillToChinaPlace: (place, coord) =>
      ctrl.shellHooks.switchScope('china', {
        year: Math.max(-403, Math.min(2026, ctrl.year)),
        place,
        coord,
      }),
  };
}

export function createWorldControllerHooks(ctrl) {
  const stageCallbacks = buildStageCallbacks(ctrl);
  const panelActions = buildPanelActions(ctrl);
  const gameplayHooks = {
    getDimension: () => ctrl.dimension,
    onJumpAndFocus: (yr, coord, zoom, opts = {}) => {
      ctrl.jumpToYear(yr).then(() => {
        if (Array.isArray(coord)) {
          const effZoom = opts.preserve3DZoom && ctrl.dimension === '3d' ? null : zoom || 2.5;
          ctrl.flyTo(coord[0], coord[1], effZoom, 0.38);
        }
      });
    },
    onCloseGenealogy: () => {
      ctrl.activeTrace = null;
      ctrl.panels.closeGenealogyCard();
      ctrl.panels.closeDinosaurCard();
      ctrl.panels.closePersonCard();
    },
    onOpenChinaPerson: (cnKey) => ctrl.shellHooks.switchScope('china', { person: cnKey }),
    onStateChanged: () => ctrl._refreshStageAndPanels(),
  };
  return { stageCallbacks, panelActions, gameplayHooks };
}

export function stepWorldMilestone(ctrl, dir) {
  const range = getActiveMacroRange();
  const scopedEras = WORLD_ERAS.filter((e) => e.toYear >= range.minYear && e.fromYear <= range.maxYear);
  const next = adjacentWorldMilestone(scopedEras.length > 0 ? scopedEras : WORLD_ERAS, ctrl.year, dir, ctrl.activeMilestone);
  if (next) ctrl.selectMilestone(next);
}

export function syncAutoplayBtnUi(playing) {
  const btn = document.getElementById('w-act-autoplay');
  if (!btn) return;
  btn.classList.toggle('is-playing', playing);
  btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  btn.setAttribute('aria-label', playing ? '暂停自动播放' : '自动播放');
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
    if (ctrl.year >= curRange.maxYear) {
      ctrl.stopAutoplay();
      return;
    }
    const target = Math.min(ctrl.data.adjacentSnapshotYear(ctrl.year, 1), curRange.maxYear);
    await ctrl.jumpToYear(target);
    if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
    if (ctrl.year >= curRange.maxYear) {
      ctrl.stopAutoplay();
      return;
    }
    scheduleNextWorldPlayStep(ctrl, sessionId);
  }, getWorldPlayStepMs(ctrl.playSpeedIdx));
}

export async function runToggleWorldAutoplay(ctrl) {
  if (ctrl.playing) {
    ctrl.stopAutoplay();
    return;
  }
  ctrl.playing = true;
  const sessionId = ++ctrl.playSessionId;
  syncAutoplayBtnUi(true);

  const range = getActiveMacroRange();
  const firstYr =
    ctrl.year >= range.maxYear
      ? ctrl.data.firstSnapshotAtOrAfter(range.minYear)
      : Math.min(ctrl.data.adjacentSnapshotYear(ctrl.year, 1), range.maxYear);

  await ctrl.jumpToYear(firstYr);
  if (!ctrl.playing || sessionId !== ctrl.playSessionId) return;
  if (ctrl.year >= range.maxYear) {
    ctrl.stopAutoplay();
    return;
  }
  scheduleNextWorldPlayStep(ctrl, sessionId);
}

export function handleWorldKeydown(ctrl, e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (isDinoCardFullscreen()) {
    if (e.key === 'Escape') setDinoCardFullscreen(false);
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    noteWorldUserGesture();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    if (ctrl.gameplay.journey) {
      ctrl.gameplay.stepStop(dir);
    } else if (e.shiftKey) {
      ctrl.stopAutoplay();
      ctrl.activeMilestone = null;
      ctrl.jumpToYear(shiftStepWorldYear(ctrl.year, dir));
    } else {
      ctrl.stopAutoplay();
      ctrl.stepMilestone(dir);
    }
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
