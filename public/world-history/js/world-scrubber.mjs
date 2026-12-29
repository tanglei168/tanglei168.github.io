// 15-Era Piecewise Nonlinear Scrubber Dock with Mouse-Wheel Timeline Zoom (1x..12x),
// Jiangshan 34px Solid Mineral Era Bands, Snapshot Phase Ticks, Event Dots & Floating Caret Bubble.

import { WORLD_ERAS, findWorldEra, getLandmarkEvents } from './world-eras-data.mjs?v=20261246';
import { normalizeWorldYear, resolveChinaSyncInfo } from './world-data-service.mjs?v=20261246';
import { formatChinaSyncI18n, formatWorldYearI18n, isWorldEn, trUi } from './world-i18n.mjs?v=20261246';
import { localizeEra, localizeMacroEpoch } from './world-i18n-entities.mjs?v=20261246';
import {
  computeEraBandDecorations,
  computeFloatingBubbleLayout,
  computeTimelineRulerTicks,
  createTimelineZoomState,
  ensureFracVisible,
  globalToViewFrac,
  panTimelineWindow,
  viewToGlobalFrac,
  zoomTimelineWindow,
} from './world-timeline-zoom.mjs?v=20261246';
import { bindWorldStageAndLayerButtons } from './world-stage-controls.mjs?v=20261246';

const PLAY_SPEEDS = [1, 2, 0.5, 0.25];

export const MACRO_EPOCHS = Object.freeze([
  { id: 'all', label: '全时空（2.3亿年—2026）', shortLabel: '全时空', filter: () => true, jumpYear: 2026 },
  { id: 'mesozoic', label: '恐龙中生代（2.3亿—6600万年前）', shortLabel: '恐龙纪元', filter: (e) => e.key.startsWith('mesozoic_'), jumpYear: -160000000 },
  { id: 'prehistory', label: '人类史前（7万—5000年前）', shortLabel: '人类史前', filter: (e) => e.key.startsWith('prehistory_'), jumpYear: -45000 },
  { id: 'civilization', label: '世界文明五千年（前3000—2026）', shortLabel: '文明五千年', filter: (e) => e.fromYear >= -3000, jumpYear: 1500 },
]);

let activeMacroId = 'all';
let boundCtrl = null;
let zoomWin = createTimelineZoomState();
let isDraggingTrack = false;
let hasHydratedBandTicks = false;

function activeMacroMeta() {
  return MACRO_EPOCHS.find((m) => m.id === activeMacroId) || MACRO_EPOCHS[0];
}

function activeErasList() {
  const list = WORLD_ERAS.filter(activeMacroMeta().filter);
  return list.length > 0 ? list : WORLD_ERAS;
}

export function getActiveMacroRange() {
  const eras = activeErasList();
  return { id: activeMacroId, minYear: eras[0].fromYear, maxYear: eras[eras.length - 1].toYear };
}

export function setMacroEpochLens(macroId, ctrl = null) {
  if (!MACRO_EPOCHS.some((m) => m.id === macroId)) return;
  activeMacroId = macroId;
  zoomWin = createTimelineZoomState();
  if (ctrl || boundCtrl) buildWorldEraScrubber(ctrl || boundCtrl);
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

function fitWorldBandLabels() {
  const bandsEl = document.getElementById('w-era-bands');
  if (!bandsEl) return;
  for (const seg of bandsEl.children) {
    if (seg.style.display === 'none') continue;
    seg.classList.remove('is-narrow');
    const lbl = seg.querySelector?.('.w-band-label') || null;
    const isNarrow = lbl ? lbl.scrollWidth > seg.clientWidth - 4 : false;
    seg.classList.toggle('is-narrow', isNarrow);
  }
}

function syncMacroTriggerLabel() {
  const trig = document.getElementById('w-macro-trigger');
  if (!trig) return;
  const loc = localizeMacroEpoch(activeMacroMeta()) || activeMacroMeta();
  trig.textContent = `${loc.shortLabel || loc.label} ▾`;
}

function positionFloatingWorldBubble(rawViewFrac, year, rawEra) {
  const clampedFrac = Math.max(0, Math.min(1, rawViewFrac));
  const handle = document.getElementById('w-scrubber-handle');
  if (handle) {
    handle.style.display = rawViewFrac < -0.002 || rawViewFrac > 1.002 ? 'none' : '';
    handle.style.left = `${(clampedFrac * 100).toFixed(2)}%`;
  }
  const bubbleBox = document.getElementById('w-scrubber-Bubble');
  const bubbleText = document.getElementById('w-bubble-text');
  const banner = document.getElementById('w-status-banner');
  const track = document.getElementById('w-scrubber-track');
  const era = localizeEra(rawEra) || rawEra;
  const cnSync = resolveChinaSyncInfo(year);
  const sep = isWorldEn() ? ' | ' : ' ｜ ';
  const fullStatus = `${formatWorldYearI18n(year)} · ${era.title}${sep}${formatChinaSyncI18n({ ...cnSync, year }, true)}`;
  if (bubbleText) bubbleText.textContent = fullStatus;
  if (banner && banner !== bubbleText) banner.textContent = fullStatus;
  if (!bubbleBox) return;
  bubbleBox.title = fullStatus;
  const railW = track?.clientWidth || 600;
  const bW = bubbleBox.offsetWidth || Math.max(120, fullStatus.length * 10 + 20);
  const { leftPx, arrowLeftPx } = computeFloatingBubbleLayout(clampedFrac, railW, bW);
  bubbleBox.style.left = `${leftPx}px`;
  bubbleBox.style.setProperty('--arrow-left', `${arrowLeftPx}px`);
}

function renderZoomedBandsAndRuler(activeEraKey = '') {
  const eras = activeErasList();
  const n = eras.length;
  const winSpan = Math.max(1e-5, zoomWin.end - zoomWin.start);
  const bandsEl = document.getElementById('w-era-bands');
  if (bandsEl) {
    const children = bandsEl.children;
    for (let i = 0; i < children.length && i < n; i += 1) {
      const seg = children[i];
      const g0 = i / n;
      const g1 = (i + 1) / n;
      const ov = Math.max(0, Math.min(g1, zoomWin.end) - Math.max(g0, zoomWin.start));
      const grow = (ov / winSpan) * 100;
      seg.style.flex = `${grow.toFixed(3)} 0 0px`;
      seg.style.display = ov <= 1e-5 ? 'none' : '';
      if (activeEraKey) seg.classList.toggle('is-active', seg.dataset.era === activeEraKey);
    }
    fitWorldBandLabels();
  }

  const ticksEl = document.getElementById('w-scrubber-ticks');
  if (ticksEl) {
    ticksEl.replaceChildren();
    const ticks = computeTimelineRulerTicks(zoomWin, scrubberFracToYear, 8);
    for (const t of ticks) {
      const sp = document.createElement('span');
      sp.className = 'w-ruler-tick';
      sp.style.left = `${t.viewPct}%`;
      sp.textContent = formatWorldYearI18n(t.year, true);
      sp.title = formatWorldYearI18n(t.year, false);
      ticksEl.appendChild(sp);
    }
  }

  const resetBtn = document.getElementById('w-zoom-reset');
  if (resetBtn) {
    const span = zoomWin.end - zoomWin.start;
    const isZoomed = span < 0.96;
    resetBtn.classList.toggle('is-hidden', !isZoomed);
    if (isZoomed) resetBtn.textContent = trUi('zoomWindowReset', { zoom: (1 / span).toFixed(1) });
  }
}

function renderEraBandsDom(ctrl) {
  const bandsEl = document.getElementById('w-era-bands');
  if (!bandsEl) return;
  bandsEl.replaceChildren();
  const snapYears = (ctrl?.data?.manifest?.snapshots || []).map((s) => s.year);
  const landmarkYears = (getLandmarkEvents() || []).map((ev) => ev.year);
  if (snapYears.length > 0) hasHydratedBandTicks = true;
  const en = isWorldEn();

  for (const rawEra of activeErasList()) {
    const era = localizeEra(rawEra) || rawEra;
    const seg = document.createElement('button');
    seg.type = 'button';
    seg.className = 'w-era-band';
    seg.dataset.era = rawEra.key;
    seg.style.background = rawEra.tint;
    const fromStr = formatWorldYearI18n(rawEra.fromYear);
    const toStr = formatWorldYearI18n(rawEra.toYear);
    seg.title = en ? `${era.title} (${fromStr} – ${toStr})` : `${era.title}（${fromStr} — ${toStr}）`;

    const lbl = document.createElement('span');
    lbl.className = 'w-band-label';
    lbl.textContent = era.badge;
    seg.appendChild(lbl);

    const { phasePcts, dotPcts } = computeEraBandDecorations(rawEra, snapYears, landmarkYears);
    for (const pct of phasePcts) {
      const pt = document.createElement('i');
      pt.className = 'w-band-phase-tick';
      pt.style.left = `${pct}%`;
      seg.appendChild(pt);
    }
    for (const pct of dotPcts) {
      const dot = document.createElement('i');
      dot.className = 'w-band-ev-dot';
      dot.style.left = `${pct}%`;
      seg.appendChild(dot);
    }

    if (ctrl) {
      seg.onclick = () => {
        ctrl.stopAutoplay();
        ctrl.jumpToYear(rawEra.focusYear);
      };
    }
    bandsEl.appendChild(seg);
  }
  syncMacroTriggerLabel();
  if (ctrl) {
    const rawEra = findWorldEra(ctrl.year);
    renderZoomedBandsAndRuler(rawEra.key);
    positionFloatingWorldBubble(globalToViewFrac(zoomWin, yearToScrubberFrac(ctrl.year)), ctrl.year, rawEra);
  } else {
    renderZoomedBandsAndRuler('');
  }
}

export function buildWorldEraScrubber(ctrl) {
  if (ctrl) boundCtrl = ctrl;
  const macroHost = document.getElementById('w-macro-epochs');
  const macroTrig = document.getElementById('w-macro-trigger');
  if (macroHost) {
    macroHost.replaceChildren();
    for (const rawM of MACRO_EPOCHS) {
      const m = localizeMacroEpoch(rawM) || rawM;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-macro-pill${rawM.id === activeMacroId ? ' is-active' : ''}`;
      btn.dataset.macro = rawM.id;
      btn.textContent = m.label;
      btn.title = m.shortLabel || m.label;
      btn.onclick = () => {
        macroHost.classList.add('is-hidden');
        if (macroTrig) macroTrig.setAttribute('aria-expanded', 'false');
        ctrl.stopAutoplay();
        activeMacroId = rawM.id;
        zoomWin = createTimelineZoomState();
        buildWorldEraScrubber(ctrl);
        const eras = activeErasList();
        if (ctrl.year < eras[0].fromYear || ctrl.year > eras[eras.length - 1].toYear) {
          ctrl.jumpToYear(rawM.jumpYear);
        } else {
          syncWorldScrubberUi(ctrl.year);
        }
      };
      macroHost.appendChild(btn);
    }
  }
  renderEraBandsDom(ctrl);
}

export function syncWorldScrubberUi(year) {
  if (!hasHydratedBandTicks && boundCtrl?.data?.manifest?.snapshots?.length) {
    renderEraBandsDom(boundCtrl);
  }
  const eras = activeErasList();
  if (year < eras[0].fromYear || year > eras[eras.length - 1].toYear) {
    activeMacroId = 'all';
    zoomWin = createTimelineZoomState();
    document.querySelectorAll('#w-macro-epochs .w-macro-pill').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.macro === 'all');
    });
    renderEraBandsDom(boundCtrl);
  }
  const globalFrac = yearToScrubberFrac(year);
  if (!isDraggingTrack) zoomWin = ensureFracVisible(zoomWin, globalFrac);
  const rawViewFrac = globalToViewFrac(zoomWin, globalFrac);
  const inp = document.getElementById('w-inp-year');
  const track = document.getElementById('w-scrubber-track');
  const rawEra = findWorldEra(year);
  if (inp) inp.value = String(year);
  if (track) track.setAttribute('aria-valuenow', String(year));
  renderZoomedBandsAndRuler(rawEra.key);
  positionFloatingWorldBubble(rawViewFrac, year, rawEra);
}

function bindScrubberTrackGestures(ctrl, track, railWrap) {
  let dragRaf = 0;
  let pendingClientX = 0;
  const scrubAt = (clientX) => {
    const r = track.getBoundingClientRect();
    const viewFrac = (clientX - r.left) / Math.max(1, r.width);
    ctrl.activeMilestone = null;
    ctrl.jumpToYear(scrubberFracToYear(viewToGlobalFrac(zoomWin, viewFrac)), false);
  };
  track.addEventListener('pointerdown', (e) => {
    ctrl.stopAutoplay();
    ctrl.noteUserGesture?.();
    isDraggingTrack = true;
    track.setPointerCapture(e.pointerId);
    scrubAt(e.clientX);
  });
  track.addEventListener('pointermove', (e) => {
    if (!isDraggingTrack) return;
    pendingClientX = e.clientX;
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      if (isDraggingTrack) scrubAt(pendingClientX);
    });
  });
  const finishDrag = () => {
    if (!isDraggingTrack) return;
    isDraggingTrack = false;
    if (dragRaf) {
      cancelAnimationFrame(dragRaf);
      dragRaf = 0;
      scrubAt(pendingClientX);
    }
    ctrl._syncUrl();
  };
  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);

  railWrap?.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      ctrl.noteUserGesture?.();
      const r = track.getBoundingClientRect();
      const viewFrac = (e.clientX - r.left) / Math.max(1, r.width);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        zoomWin = panTimelineWindow(zoomWin, (e.deltaX / Math.max(1, r.width)) * (zoomWin.end - zoomWin.start));
      } else {
        zoomWin = zoomTimelineWindow(zoomWin, viewFrac, e.deltaY, 12);
      }
      const rawEra = findWorldEra(ctrl.year);
      renderZoomedBandsAndRuler(rawEra.key);
      positionFloatingWorldBubble(globalToViewFrac(zoomWin, yearToScrubberFrac(ctrl.year)), ctrl.year, rawEra);
    },
    { passive: false },
  );
}

export function bindWorldDomControls(ctrl) {
  boundCtrl = ctrl;
  const track = document.getElementById('w-scrubber-track');
  const railWrap = track?.closest('.w-rail-wrap') || track;
  bindScrubberTrackGestures(ctrl, track, railWrap);

  const resetTimelineZoom = () => {
    zoomWin = createTimelineZoomState();
    syncWorldScrubberUi(ctrl.year);
  };
  track.addEventListener('dblclick', resetTimelineZoom);
  const resetZoomBtn = document.getElementById('w-zoom-reset');
  if (resetZoomBtn) resetZoomBtn.onclick = resetTimelineZoom;

  const macroTrig = document.getElementById('w-macro-trigger');
  const macroPop = document.getElementById('w-macro-epochs');
  if (macroTrig && macroPop) {
    macroTrig.onclick = (e) => {
      e.stopPropagation();
      const isOpen = !macroPop.classList.toggle('is-hidden');
      macroTrig.setAttribute('aria-expanded', String(isOpen));
    };
    document.addEventListener('click', (e) => {
      if (!macroPop.classList.contains('is-hidden') && !e.target.closest('.w-macro-dropdown')) {
        macroPop.classList.add('is-hidden');
        macroTrig.setAttribute('aria-expanded', 'false');
      }
    });
  }

  window.addEventListener('resize', () => {
    if (!boundCtrl) return;
    fitWorldBandLabels();
    positionFloatingWorldBubble(
      globalToViewFrac(zoomWin, yearToScrubberFrac(boundCtrl.year)),
      boundCtrl.year,
      findWorldEra(boundCtrl.year),
    );
  });

  document.getElementById('w-act-prev').onclick = () => { ctrl.stopAutoplay(); ctrl.stepMilestone(-1); };
  document.getElementById('w-act-next').onclick = () => { ctrl.stopAutoplay(); ctrl.stepMilestone(1); };
  document.getElementById('w-inp-year').onchange = (e) => {
    ctrl.stopAutoplay();
    ctrl.activeMilestone = null;
    ctrl.jumpToYear(e.target.value);
  };
  document.getElementById('w-act-autoplay').onclick = () => ctrl.toggleAutoplay();
  document.getElementById('w-act-speed').onclick = () => {
    ctrl.playSpeedIdx = (ctrl.playSpeedIdx + 1) % PLAY_SPEEDS.length;
    document.getElementById('w-lbl-speed').textContent = `${PLAY_SPEEDS[ctrl.playSpeedIdx]}×`;
    if (ctrl.playing) ctrl.rescheduleAutoplay();
  };
  bindWorldStageAndLayerButtons(ctrl);
}

export function getWorldPlayStepMs(speedIdx) {
  return Math.round(1650 / PLAY_SPEEDS[speedIdx % PLAY_SPEEDS.length]);
}
