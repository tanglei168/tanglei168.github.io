// Stage camera, right chronicle pane collapse, compare/quiz modals, and 8-layer toggle bindings
// extracted from world-scrubber.mjs to keep timeline scrubber and stage controls modular (<400 lines).

export function bindWorldStageAndLayerButtons(ctrl) {
  document.getElementById('w-act-reset').onclick = () => {
    ctrl.focusedPolity = null;
    ctrl.focusedContinent = null;
    ctrl.focusedRegion = null;
    ctrl.focusedPersonProfile = null;
    ctrl.activeTrace = null;
    ctrl.panels.closeGenealogyCard();
    if (ctrl.dimension === '2d') ctrl.stage2d.resetView();
    else if (ctrl.globe3d.resetView) ctrl.globe3d.resetView();
    else ctrl.globe3d.flyToGeo(78, 24, null);
    ctrl._refreshStageAndPanels();
  };
  document.getElementById('w-act-zoom-in').onclick = () => {
    if (ctrl.dimension === '2d') ctrl.stage2d.zoomBy(1.45);
    else ctrl.globe3d.zoomBy(1.32);
  };
  document.getElementById('w-act-zoom-out').onclick = () => {
    if (ctrl.dimension === '2d') ctrl.stage2d.zoomBy(1 / 1.45);
    else ctrl.globe3d.zoomBy(1 / 1.32);
  };
  document.getElementById('w-act-compare').onclick = () => {
    ctrl.panels.toggleCompare();
    if (ctrl.panels.compareOpen) ctrl.panels.renderMeanwhileModal(ctrl.features, ctrl.year);
  };
  document.getElementById('w-compare-close').onclick = () => ctrl.panels.toggleCompare(false);
  document.getElementById('w-gen-close').onclick = () => {
    ctrl.activeTrace = null;
    ctrl.panels.closeGenealogyCard();
    ctrl._refreshStageOnly();
  };
  document.getElementById('w-act-quiz').onclick = () => {
    if (ctrl.gameplay.quiz) ctrl.gameplay.stopQuiz();
    else ctrl.gameplay.startQuiz();
  };
  document.getElementById('w-act-toggle-pane').onclick = () => {
    document.getElementById('world-workspace').classList.toggle('is-pane-collapsed');
    ctrl.resize();
  };

  const layerMap = [
    ['w-chk-polities', 'polities'],
    ['w-chk-labels', 'labels'],
    ['w-chk-cities', 'cities'],
    ['w-chk-corridors', 'corridors'],
    ['w-chk-milestones', 'milestones'],
    ['w-chk-terrain', 'terrain'],
    ['w-chk-modern', 'modernBorders'],
    ['w-chk-modern-names', 'modernNames'],
  ];
  for (const [id, key] of layerMap) {
    const box = document.getElementById(id);
    if (box) {
      box.onchange = () => {
        ctrl.layers[key] = box.checked;
        ctrl._refreshStageAndPanels();
      };
    }
  }
}
