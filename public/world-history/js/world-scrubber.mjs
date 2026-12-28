// 15-Era Piecewise Nonlinear Scrubber Dock with 4 Macro-Epoch Quick Lenses
// (全时空 2.3亿年 / 恐龙中生代 / 人类史前7万年 / 世界文明5000年), RAF-throttled scrubbing, and Transport Bindings.

import { WORLD_ERAS, findWorldEra } from './world-eras-data.mjs?v=20261231';
import {
  formatWorldYear,
  normalizeWorldYear,
  resolveChinaSyncInfo,
} from './world-data-service.mjs?v=20261231';

const PLAY_SPEEDS = [1, 2, 0.5, 0.25];

export const MACRO_EPOCHS = Object.freeze([
  { id: 'all', label: '全时空（2.3亿年—2026）', filter: () => true, jumpYear: 2026 },
  { id: 'mesozoic', label: '恐龙中生代（2.3亿—6600万年前）', filter: (e) => e.key.startsWith('mesozoic_'), jumpYear: -160000000 },
  { id: 'prehistory', label: '人类史前（7万—5000年前）', filter: (e) => e.key.startsWith('prehistory_'), jumpYear: -45000 },
  { id: 'civilization', label: '世界文明五千年（前3000—2026）', filter: (e) => e.fromYear >= -3000, jumpYear: 1500 },
]);

let activeMacroId = 'all';

function activeErasList() {
  const macro = MACRO_EPOCHS.find((m) => m.id === activeMacroId) || MACRO_EPOCHS[0];
  const list = WORLD_ERAS.filter(macro.filter);
  return list.length > 0 ? list : WORLD_ERAS;
}

export function getActiveMacroRange() {
  const eras = activeErasList();
  return {
    id: activeMacroId,
    minYear: eras[0].fromYear,
    maxYear: eras[eras.length - 1].toYear,
  };
}

export function setMacroEpochLens(macroId, ctrl = null) {
  if (!MACRO_EPOCHS.some((m) => m.id === macroId)) return;
  activeMacroId = macroId;
  if (ctrl) buildWorldEraScrubber(ctrl);
}

export function yearToScrubberFrac(y) {
  const eras = activeErasList();
  if (y < eras[0].fromYear) return 0;
  if (y > eras[eras.length - 1].toYear) return 1;
  const idx = eras.findIndex((e) => y >= e.fromYear && y <= e.toYear);
  const i = idx === -1 ? eras.length - 1 : idx;
  const e = eras[i];
  const local = (y - e.fromYear) / Math.max(1, e.toYear - e.fromYear);
  return (i + Math.max(0, Math.min(1, local))) / eras.length;
}

export function scrubberFracToYear(frac) {
  const eras = activeErasList();
  const clamped = Math.max(0, Math.min(0.9999, frac));
  const scaled = clamped * eras.length;
  const i = Math.floor(scaled);
  const local = scaled - i;
  const e = eras[i];
  return normalizeWorldYear(e.fromYear + local * (e.toYear - e.fromYear));
}

export function buildWorldEraScrubber(ctrl) {
  const macroHost = document.getElementById('w-macro-epochs');
  if (macroHost) {
    macroHost.replaceChildren();
    for (const m of MACRO_EPOCHS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-macro-pill${m.id === activeMacroId ? ' is-active' : ''}`;
      btn.dataset.macro = m.id;
      btn.textContent = m.label;
      btn.onclick = () => {
        ctrl.stopAutoplay();
        activeMacroId = m.id;
        buildWorldEraScrubber(ctrl);
        const eras = activeErasList();
        if (ctrl.year < eras[0].fromYear || ctrl.year > eras[eras.length - 1].toYear) {
          ctrl.jumpToYear(m.jumpYear);
        } else {
          syncWorldScrubberUi(ctrl.year, ctrl.snapshot);
        }
      };
      macroHost.appendChild(btn);
    }
  }

  const bandsEl = document.getElementById('w-era-bands');
  if (!bandsEl) return;
  bandsEl.replaceChildren();
  for (const era of activeErasList()) {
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
  const eras = activeErasList();
  if (year < eras[0].fromYear || year > eras[eras.length - 1].toYear) {
    activeMacroId = 'all';
    document.querySelectorAll('#w-macro-epochs .w-macro-pill').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.macro === 'all');
    });
  }
  const frac = yearToScrubberFrac(year);
  const handle = document.getElementById('w-scrubber-handle');
  const bubble = document.getElementById('w-bubble-text');
  const inp = document.getElementById('w-inp-year');
  const track = document.getElementById('w-scrubber-track');
  const era = findWorldEra(year);
  const cnSync = resolveChinaSyncInfo(year);
  if (handle) handle.style.left = `${(frac * 100).toFixed(2)}%`;
  if (inp) inp.value = String(year);
  if (track) track.setAttribute('aria-valuenow', String(year));
  if (bubble) {
    const snapNote =
      snapMeta && snapMeta.year !== year && !(year === 2026 && snapMeta.year === 2010)
        ? `（快照 ${formatWorldYear(snapMeta.year)}）`
        : '';
    bubble.textContent = `${formatWorldYear(year)}${snapNote} · ${era.title} ｜ 同期中国：${cnSync.label}`;
  }
  document.querySelectorAll('#w-era-bands .w-era-band').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.era === era.key);
  });
}

export function bindWorldDomControls(ctrl) {
  const track = document.getElementById('w-scrubber-track');
  let dragging = false;
  let dragRaf = 0;
  let pendingClientX = 0;

  const scrubAt = (clientX) => {
    const r = track.getBoundingClientRect();
    const frac = (clientX - r.left) / Math.max(1, r.width);
    ctrl.jumpToYear(scrubberFracToYear(frac), false);
  };

  track.addEventListener('pointerdown', (e) => {
    ctrl.stopAutoplay();
    dragging = true;
    track.setPointerCapture(e.pointerId);
    scrubAt(e.clientX);
  });
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    pendingClientX = e.clientX;
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      if (dragging) scrubAt(pendingClientX);
    });
  });
  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (dragRaf) {
      cancelAnimationFrame(dragRaf);
      dragRaf = 0;
      scrubAt(pendingClientX);
    }
    ctrl._syncUrl();
  };
  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);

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
    if (ctrl.playing) ctrl.rescheduleAutoplay();
  };

  document.getElementById('w-act-reset').onclick = () => {
    ctrl.focusedPolity = null;
    ctrl.focusedRegion = null;
    ctrl.focusedPersonProfile = null;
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
      ctrl.panels.renderMeanwhileModal(ctrl.features, ctrl.snapshot ? ctrl.snapshot.year : ctrl.year);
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
        ctrl._refreshStageAndPanels();
      };
    }
  }
}

export function getWorldPlayStepMs(speedIdx) {
  return Math.round(1650 / PLAY_SPEEDS[speedIdx % PLAY_SPEEDS.length]);
}
