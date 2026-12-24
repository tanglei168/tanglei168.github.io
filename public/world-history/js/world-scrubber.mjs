// 10-Era Band Scrubber Dock, Transport Playback, and Toolbar Event Bindings for WorldAtlasController.

import { WORLD_ERAS, findWorldEra } from './world-eras-data.mjs?v=20261223';
import {
  formatWorldYear,
  normalizeWorldYear,
  resolveChinaSyncInfo,
} from './world-data-service.mjs?v=20261223';

const PLAY_SPEEDS = [1, 2, 0.5, 0.25];

export function yearToScrubberFrac(y) {
  const idx = WORLD_ERAS.findIndex((e) => y >= e.fromYear && y <= e.toYear);
  const i = idx === -1 ? WORLD_ERAS.length - 1 : idx;
  const e = WORLD_ERAS[i];
  const local = (y - e.fromYear) / Math.max(1, e.toYear - e.fromYear);
  return (i + Math.max(0, Math.min(1, local))) / WORLD_ERAS.length;
}

export function scrubberFracToYear(frac) {
  const clamped = Math.max(0, Math.min(0.9999, frac));
  const scaled = clamped * WORLD_ERAS.length;
  const i = Math.floor(scaled);
  const local = scaled - i;
  const e = WORLD_ERAS[i];
  return normalizeWorldYear(e.fromYear + local * (e.toYear - e.fromYear));
}

export function buildWorldEraScrubber(ctrl) {
  const bandsEl = document.getElementById('w-era-bands');
  if (!bandsEl) return;
  bandsEl.replaceChildren();
  for (const era of WORLD_ERAS) {
    const seg = document.createElement('button');
    seg.type = 'button';
    seg.className = 'w-era-band';
    seg.dataset.era = era.key;
    seg.style.setProperty('--band-color', era.tint);
    seg.textContent = era.badge;
    seg.title = `${era.title}（${formatWorldYear(era.fromYear)} — ${formatWorldYear(era.toYear)}）`;
    seg.onclick = () => {
      ctrl.stopAutoplay();
      ctrl.jumpToYear(era.focusYear);
    };
    bandsEl.appendChild(seg);
  }
}

export function syncWorldScrubberUi(year, snapMeta) {
  const frac = yearToScrubberFrac(year);
  const handle = document.getElementById('w-scrubber-handle');
  const bubble = document.getElementById('w-bubble-text');
  const inp = document.getElementById('w-inp-year');
  const era = findWorldEra(year);
  const cnSync = resolveChinaSyncInfo(year);
  if (handle) handle.style.left = `${(frac * 100).toFixed(2)}%`;
  if (inp) inp.value = String(year);
  if (bubble) {
    const snapNote =
      snapMeta && snapMeta.year !== year ? `（快照 ${formatWorldYear(snapMeta.year)}）` : '';
    bubble.textContent = `${formatWorldYear(year)}${snapNote} · ${era.title} ｜ 同期中国：${cnSync.label}`;
  }
  document.querySelectorAll('#w-era-bands .w-era-band').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.era === era.key);
  });
}

export function bindWorldDomControls(ctrl) {
  const track = document.getElementById('w-scrubber-track');
  let dragging = false;
  const scrubAt = (clientX) => {
    const r = track.getBoundingClientRect();
    const frac = (clientX - r.left) / Math.max(1, r.width);
    ctrl.jumpToYear(scrubberFracToYear(frac));
  };
  track.addEventListener('pointerdown', (e) => {
    ctrl.stopAutoplay();
    dragging = true;
    track.setPointerCapture(e.pointerId);
    scrubAt(e.clientX);
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) scrubAt(e.clientX);
  });
  track.addEventListener('pointerup', () => {
    dragging = false;
  });

  document.getElementById('w-act-prev').onclick = () => {
    ctrl.stopAutoplay();
    ctrl.jumpToYear(ctrl.data.adjacentSnapshotYear(ctrl.year, -1));
  };
  document.getElementById('w-act-next').onclick = () => {
    ctrl.stopAutoplay();
    ctrl.jumpToYear(ctrl.data.adjacentSnapshotYear(ctrl.year, 1));
  };
  document.getElementById('w-inp-year').onchange = (e) => {
    ctrl.stopAutoplay();
    ctrl.jumpToYear(e.target.value);
  };
  document.getElementById('w-act-autoplay').onclick = () => ctrl.toggleAutoplay();
  document.getElementById('w-act-speed').onclick = () => {
    ctrl.playSpeedIdx = (ctrl.playSpeedIdx + 1) % PLAY_SPEEDS.length;
    document.getElementById('w-lbl-speed').textContent = `${PLAY_SPEEDS[ctrl.playSpeedIdx]}×`;
    if (ctrl.playing) {
      ctrl.stopAutoplay();
      ctrl.toggleAutoplay();
    }
  };

  document.getElementById('w-act-reset').onclick = () => {
    ctrl.focusedPolity = null;
    ctrl.focusedRegion = null;
    if (ctrl.dimension === '2d') ctrl.stage2d.resetView();
    else ctrl.globe3d.flyToGeo(25, 24, 1.2);
    ctrl._refreshStageAndPanels();
  };
  document.getElementById('w-act-zoom-in').onclick = () => {
    if (ctrl.dimension === '2d') ctrl.stage2d.zoomBy(1.45);
  };
  document.getElementById('w-act-zoom-out').onclick = () => {
    if (ctrl.dimension === '2d') ctrl.stage2d.zoomBy(1 / 1.45);
  };
  document.getElementById('w-act-compare').onclick = () => {
    ctrl.panels.toggleCompare();
    if (ctrl.panels.compareOpen) {
      ctrl.panels.renderMeanwhileModal(
        ctrl.features,
        ctrl.snapshot ? ctrl.snapshot.year : ctrl.year
      );
    }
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
        ctrl._refreshStageOnly();
      };
    }
  }
}

export function getWorldPlayStepMs(speedIdx) {
  return Math.round(2200 / PLAY_SPEEDS[speedIdx % PLAY_SPEEDS.length]);
}
