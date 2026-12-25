// Stage, Panels, and Gameplay callback factories for WorldAtlasController.

import { findJourneyByKey } from './world-journeys-data.mjs?v=20261225';
import { formatWorldYear } from './world-data-service.mjs?v=20261225';

export function createWorldControllerHooks(ctrl) {
  const stageCallbacks = {
    onSelectPolity: (f) => ctrl.focusPolity(f),
    onHoverPolity: (ev, f, snapYr) =>
      ctrl._showTooltip(ev, `${f._zhName}（${formatWorldYear(ctrl.year === 2026 && snapYr === 2010 ? 2026 : snapYr)}）`),
    onLeavePolity: () => ctrl._hideTooltip(),
    onSelectCity: (c) => ctrl.openGenealogy(c.coord[0], c.coord[1], c.nameZh),
    onSelectPass: (p) => ctrl.openGenealogy(p.coord[0], p.coord[1], p.nameZh),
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

  const panelActions = {
    clearFocus: () => {
      ctrl.focusedPolity = null;
      ctrl.focusedRegion = null;
      ctrl._refreshStageAndPanels();
    },
    clearPersonPin: () => {
      ctrl.focusedPersonProfile = null;
      ctrl._refreshStageOnly();
    },
    toggleRegion: (regId) => {
      ctrl.focusedRegion = ctrl.focusedRegion === regId ? null : regId;
      ctrl.focusedPolity = null;
      const reg = ctrl.data.regionMap.get(regId);
      if (ctrl.focusedRegion && reg) ctrl.flyTo(reg.center[0], reg.center[1], reg.zoom);
      else if (ctrl.dimension === '2d') ctrl.stage2d.resetView();
      ctrl._refreshStageAndPanels();
    },
    hoverPolityLegend: (rawName) => {
      ctrl.hoverLegendPolity = rawName;
      ctrl._refreshStageOnly();
    },
    focusPolity: (f) => ctrl.focusPolity(f),
    focusRegionCamera: (r) => {
      ctrl.focusedRegion = r.id;
      ctrl.flyTo(r.center[0], r.center[1], r.zoom);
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
          if (Array.isArray(coord)) ctrl.flyTo(coord[0], coord[1], 2.7);
        });
      }
    },
    selectMilestone: (m) => ctrl.selectMilestone(m),
    jumpToYear: (yr) => ctrl.jumpToYear(yr),
    openGenealogy: (lng, lat, title) => ctrl.openGenealogy(lng, lat, title),
    drillToChina: (cnYear) => ctrl.shellHooks.switchScope('china', { year: cnYear }),
    drillToChinaPlace: (place, coord) =>
      ctrl.shellHooks.switchScope('china', {
        year: Math.max(-403, Math.min(2026, ctrl.year)),
        place,
        coord,
      }),
  };

  const gameplayHooks = {
    getDimension: () => ctrl.dimension,
    onJumpAndFocus: (yr, coord, zoom) => {
      ctrl.jumpToYear(yr).then(() => {
        if (Array.isArray(coord)) ctrl.flyTo(coord[0], coord[1], zoom || 2.5);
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
