// Pure Piecewise Timeline Wheel-Zoom, Ruler Tick, Milestone Dot & Event-Stepping Engine
// Supports smooth [1x..12x] mouse-wheel zoom anchored at cursor, chronological <- / -> milestone
// stepping, and epoch-aware Shift + <- / -> year stepping across 250Ma deep time to 2026 CE.

import { formatWorldYear, normalizeWorldYear } from './world-geo-utils.mjs?v=20261244';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createTimelineZoomState() {
  return { start: 0, end: 1 };
}

export function viewToGlobalFrac(win, viewFrac) {
  const span = Math.max(1e-6, win.end - win.start);
  return clamp(win.start + clamp(viewFrac, 0, 1) * span, 0, 1);
}

export function globalToViewFrac(win, globalFrac) {
  const span = Math.max(1e-6, win.end - win.start);
  return (globalFrac - win.start) / span;
}

export function zoomTimelineWindow(win, anchorViewFrac, wheelDeltaY, maxZoom = 12) {
  const minSpan = 1 / Math.max(1, maxZoom);
  const curSpan = clamp(win.end - win.start, minSpan, 1);
  const av = clamp(anchorViewFrac, 0, 1);
  const anchorGlobal = win.start + av * curSpan;

  // Negative wheelDeltaY (scroll up) zooms IN (smaller span); positive zooms OUT
  const normDelta = clamp(wheelDeltaY, -320, 320);
  const factor = Math.exp(normDelta * 0.0022);
  const nextSpan = clamp(curSpan * factor, minSpan, 1);
  if (nextSpan >= 0.998) return { start: 0, end: 1 };

  let nextStart = anchorGlobal - av * nextSpan;
  let nextEnd = nextStart + nextSpan;
  if (nextStart < 0) {
    nextStart = 0;
    nextEnd = nextSpan;
  } else if (nextEnd > 1) {
    nextEnd = 1;
    nextStart = 1 - nextSpan;
  }
  return { start: nextStart, end: nextEnd };
}

export function panTimelineWindow(win, deltaFrac) {
  const span = clamp(win.end - win.start, 1 / 12, 1);
  if (span >= 0.999) return { start: 0, end: 1 };
  const nextStart = clamp(win.start + deltaFrac, 0, 1 - span);
  return { start: nextStart, end: nextStart + span };
}

export function ensureFracVisible(win, globalFrac, padRatio = 0.06) {
  const span = clamp(win.end - win.start, 1 / 12, 1);
  if (span >= 0.999) return { start: 0, end: 1 };
  const gf = clamp(globalFrac, 0, 1);
  const pad = span * padRatio;
  if (gf >= win.start + pad && gf <= win.end - pad) return win;
  let nextStart = win.start;
  if (gf < win.start + pad) nextStart = gf - pad;
  else if (gf > win.end - pad) nextStart = gf + pad - span;
  nextStart = clamp(nextStart, 0, 1 - span);
  return { start: nextStart, end: nextStart + span };
}

export function formatCompactTickYear(yr) {
  if (yr >= 2025) return '今';
  if (yr <= -1000000) {
    const yi = Math.abs(yr) / 100000000;
    return yi >= 1 ? `${yi.toFixed(1).replace(/\.0$/, '')}亿前` : `${Math.round(Math.abs(yr) / 10000)}万前`;
  }
  if (yr <= -10000) return `${(Math.abs(yr) / 10000).toFixed(1).replace(/\.0$/, '')}万前`;
  if (yr < 0) return `前${Math.abs(yr)}`;
  return String(yr);
}

export function computeTimelineRulerTicks(win, globalFracToYearFn, count = 7) {
  const n = Math.max(2, count);
  const ticks = [];
  for (let i = 0; i < n; i += 1) {
    const vf = i / (n - 1);
    const gf = viewToGlobalFrac(win, vf);
    const year = normalizeWorldYear(globalFracToYearFn(gf));
    ticks.push({
      viewPct: Number((vf * 100).toFixed(2)),
      year,
      label: formatCompactTickYear(year),
      fullLabel: formatWorldYear(year),
    });
  }
  return ticks;
}

export function collectMilestoneDots(eras, win, yearToGlobalFracFn) {
  const out = [];
  const seen = new Set();
  for (const era of eras || []) {
    for (const ms of era.milestones || []) {
      const key = `${ms.year}:${ms.headline}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const gf = yearToGlobalFracFn(ms.year);
      const vf = globalToViewFrac(win, gf);
      if (vf < -0.005 || vf > 1.005) continue;
      out.push({
        viewPct: Number((clamp(vf, 0, 1) * 100).toFixed(2)),
        year: ms.year,
        headline: ms.headline,
        milestone: ms,
      });
    }
  }
  return out.sort((a, b) => a.year - b.year);
}

export function listSortedWorldMilestones(eras) {
  const list = [];
  const seen = new Set();
  for (const era of eras || []) {
    for (const ms of era.milestones || []) {
      const key = `${ms.year}:${ms.headline}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(ms);
    }
  }
  return list.sort((a, b) => a.year - b.year);
}

export function adjacentWorldMilestone(eras, currentYear, dir, activeMilestone = null) {
  const all = listSortedWorldMilestones(eras);
  if (all.length === 0) return null;
  const step = dir >= 0 ? 1 : -1;

  if (activeMilestone) {
    const exactIdx = all.findIndex(
      (m) => m.year === activeMilestone.year && m.headline === activeMilestone.headline,
    );
    if (exactIdx !== -1) {
      const nextIdx = clamp(exactIdx + step, 0, all.length - 1);
      return all[nextIdx];
    }
  }

  if (step > 0) {
    return all.find((m) => m.year > currentYear) || all[all.length - 1];
  }
  for (let i = all.length - 1; i >= 0; i -= 1) {
    if (all[i].year < currentYear) return all[i];
  }
  return all[0];
}

export function shiftStepWorldYear(currentYear, dir) {
  const sign = dir >= 0 ? 1 : -1;
  let delta = 10;
  if (currentYear <= -1000000) delta = 5000000;
  else if (currentYear < -3000) delta = 1000;

  let raw = currentYear + sign * delta;
  // Eliminate year 0 when crossing BCE <-> CE boundary
  if (currentYear < 0 && raw >= 0) raw += 1;
  else if (currentYear > 0 && raw <= 0) raw -= 1;

  return normalizeWorldYear(raw, currentYear);
}

export function computeEraBandDecorations(era, snapshotYears = [], landmarkYears = []) {
  const lo = Number(era?.fromYear) || 0;
  const hi = Number(era?.toYear) || lo + 1;
  const span = Math.max(1, hi - lo);
  const phaseSet = new Set();
  for (const rawYr of snapshotYears || []) {
    const y = Number(rawYr);
    if (Number.isFinite(y) && y > lo && y < hi) {
      phaseSet.add(Number((((y - lo) / span) * 100).toFixed(2)));
    }
  }
  const dotSet = new Set();
  const evYears = [
    ...(era?.milestones || []).map((m) => m.year),
    ...(landmarkYears || []).filter((y) => Number(y) >= lo && Number(y) <= hi),
  ];
  for (const rawYr of evYears) {
    const y = Number(rawYr);
    if (!Number.isFinite(y) || y < lo || y > hi) continue;
    const pct = clamp(Math.round(((y - lo) / span) * 100), 3, 97);
    dotSet.add(pct);
  }
  return {
    phasePcts: Array.from(phaseSet).sort((a, b) => a - b),
    dotPcts: Array.from(dotSet).sort((a, b) => a - b),
  };
}

export function computeFloatingBubbleLayout(viewFrac, railWidth, bubbleWidth) {
  const railW = Math.max(1, Number(railWidth) || 1);
  const bW = Math.max(24, Number(bubbleWidth) || 84);
  const handleX = clamp(Number(viewFrac) || 0, 0, 1) * railW;
  const maxLeft = Math.max(0, railW - bW);
  const leftPx = Number(clamp(handleX - bW * 0.5, 0, maxLeft).toFixed(1));
  const arrowLeftPx = Number(clamp(handleX - leftPx, 8, Math.max(8, bW - 8)).toFixed(1));
  return { leftPx, arrowLeftPx };
}
