// Pure layout & label helpers for World and China multi-stop historical journeys:
// geographically aligned short stop pill labels, adaptive bounding-box zoom, 2D screen spiderfy, and 3D tangent offsets.

const DEG = Math.PI / 180;
const SIDE_CYCLE = ['above', 'below', 'left', 'right-below'];

function fallbackShortLabel(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const noParen = s.replace(/\s*（[^）]*）\s*/g, '').replace(/\s*\([^)]*\)\s*/g, '').trim();
  const base = noParen || s;
  const arrowParts = base.split(/\s*(?:→|->)\s*/).filter(Boolean);
  return arrowParts.length > 1 ? arrowParts[arrowParts.length - 1].trim() : base;
}

export function resolveStopShortLabel(stop, isEn = false) {
  if (!stop || typeof stop !== 'object') return '';
  if (isEn) {
    return String(stop.label || stop.labelEn || fallbackShortLabel(stop.place || stop.siteZh || '')).trim();
  }
  return String(stop.labelZh || stop.label || fallbackShortLabel(stop.siteZh || stop.place || '')).trim();
}

function minCircularLngSpan(lngs) {
  if (lngs.length <= 1) return 0;
  const norm = lngs
    .map((x) => ((((Number(x) || 0) + 180) % 360) + 360) % 360)
    .sort((a, b) => a - b);
  let maxGap = 360 - norm[norm.length - 1] + norm[0];
  for (let i = 1; i < norm.length; i += 1) {
    const gap = norm[i] - norm[i - 1];
    if (gap > maxGap) maxGap = gap;
  }
  return Math.max(0, 360 - maxGap);
}

export function computeAdaptiveJourneyZoom(stops) {
  if (!Array.isArray(stops) || stops.length === 0) return 2.7;
  const coords = stops.map((s) => s?.coord).filter((c) => Array.isArray(c) && c.length >= 2);
  if (coords.length <= 1) return 5.4;
  let minLat = 90;
  let maxLat = -90;
  const lngs = [];
  for (const [lng, lat] of coords) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    lngs.push(lng);
  }
  const latSpan = Math.max(0, maxLat - minLat);
  const meanLat = (minLat + maxLat) * 0.5;
  const cosLat = Math.max(0.25, Math.cos(meanLat * DEG));
  const lngSpan = minCircularLngSpan(lngs) * cosLat;
  const effectiveDeg = Math.max(latSpan * 1.35, lngSpan);
  const rawZoom = 78 / Math.max(10, effectiveDeg);
  return Number(Math.max(2.3, Math.min(7.8, rawZoom)).toFixed(2));
}

function clusterIndices(points, threshold) {
  const n = points.length;
  const visited = new Uint8Array(n);
  const clusters = [];
  for (let i = 0; i < n; i += 1) {
    if (visited[i] || !points[i]) continue;
    const comp = [i];
    visited[i] = 1;
    for (let head = 0; head < comp.length; head += 1) {
      const u = comp[head];
      for (let v = 0; v < n; v += 1) {
        if (visited[v] || !points[v]) continue;
        if (Math.hypot(points[u][0] - points[v][0], points[u][1] - points[v][1]) < threshold) {
          visited[v] = 1;
          comp.push(v);
        }
      }
    }
    comp.sort((a, b) => a - b);
    clusters.push(comp);
  }
  return clusters;
}

export function compute2DStopSpiderfy(stops, projectFn, zoomK = 1, minSepPx = 22) {
  if (!Array.isArray(stops) || stops.length === 0) return [];
  const k = Math.max(0.2, Number(zoomK) || 1);
  const screenPts = stops.map((st) => {
    const p = Array.isArray(st?.coord) ? projectFn(st.coord) : null;
    return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [p[0] * k, p[1] * k] : null;
  });
  const out = stops.map(() => ({ dx: 0, dy: 0, spiderfied: false }));
  for (const comp of clusterIndices(screenPts, minSepPx)) {
    if (comp.length < 2) continue;
    let cx = 0;
    let cy = 0;
    for (const idx of comp) {
      cx += screenPts[idx][0];
      cy += screenPts[idx][1];
    }
    cx /= comp.length;
    cy /= comp.length;
    const m = comp.length;
    const radius = Math.max(15.5, 11 + m * 2.6);
    const startAng = m === 2 ? -Math.PI * 0.75 : -Math.PI * 0.5;
    comp.forEach((idx, slot) => {
      const ang = startAng + (2 * Math.PI * slot) / m;
      const tx = cx + radius * Math.cos(ang);
      const ty = cy + radius * Math.sin(ang);
      out[idx] = {
        dx: Number((tx - screenPts[idx][0]).toFixed(2)),
        dy: Number((ty - screenPts[idx][1]).toFixed(2)),
        spiderfied: true,
      };
    });
  }
  return out;
}

export function apply2DStopSpiderfyDom(journeyGroup, stops, projection, zoomK = 1) {
  if (!journeyGroup || !Array.isArray(stops) || stops.length === 0) return;
  const sel = journeyGroup.selectAll?.('g.w2d-stop');
  if (!sel || typeof sel.each !== 'function') return;
  const inv = 1 / Math.max(0.2, Number(zoomK) || 1);
  const offsets = compute2DStopSpiderfy(stops, projection, zoomK, 22);
  sel.each(function applyStopOffset(st, domIdx) {
    const p = projection(st.coord);
    if (!p) return;
    const foundIdx = stops.indexOf(st);
    const attrIdx = Number(this.getAttribute?.('data-stop-idx'));
    const origIdx = foundIdx >= 0 ? foundIdx : (Number.isFinite(attrIdx) ? attrIdx : domIdx);
    const off = offsets[origIdx] || { dx: 0, dy: 0, spiderfied: false };
    this.setAttribute('transform', `translate(${p[0]},${p[1]}) scale(${inv})`);
    const leader = this.querySelector('.w2d-stop-leader');
    if (leader) {
      leader.setAttribute('x1', '0');
      leader.setAttribute('y1', '0');
      leader.setAttribute('x2', String(off.dx));
      leader.setAttribute('y2', String(off.dy));
      leader.style.display = off.spiderfied ? '' : 'none';
    }
    const anchor = this.querySelector('.w2d-stop-anchor');
    if (anchor) anchor.style.display = off.spiderfied ? '' : 'none';
    const dot = this.querySelector('.w2d-stop-dot');
    if (dot) { dot.setAttribute('cx', String(off.dx)); dot.setAttribute('cy', String(off.dy)); }
    const txt = this.querySelector('text');
    if (txt) { txt.setAttribute('x', String(off.dx)); txt.setAttribute('y', String(off.dy)); }
  });
}

export function compute3DStopPlacements(stops, minSepDeg = 0.42) {
  if (!Array.isArray(stops) || stops.length === 0) return [];
  const scaledPts = stops.map((st) => {
    const c = st?.coord;
    if (!Array.isArray(c) || c.length < 2) return null;
    const cosLat = Math.max(0.25, Math.cos(c[1] * DEG));
    return [c[0] * cosLat, c[1]];
  });
  const out = stops.map((st) => ({ coord: st?.coord || [0, 0], side: 'above', spiderfied: false }));
  for (const comp of clusterIndices(scaledPts, minSepDeg)) {
    if (comp.length < 2) continue;
    let cLng = 0;
    let cLat = 0;
    for (const idx of comp) {
      cLng += stops[idx].coord[0];
      cLat += stops[idx].coord[1];
    }
    cLng /= comp.length;
    cLat /= comp.length;
    const cosLat = Math.max(0.25, Math.cos(cLat * DEG));
    const m = comp.length;
    const rDeg = Math.max(minSepDeg * 0.54, minSepDeg * (0.38 + m * 0.1));
    const startAng = m === 2 ? -Math.PI * 0.75 : -Math.PI * 0.5;
    const twoSides = ['below', 'above'];
    comp.forEach((idx, slot) => {
      const ang = startAng + (2 * Math.PI * slot) / m;
      const lng = cLng + (rDeg * Math.cos(ang)) / cosLat;
      const lat = Math.max(-85, Math.min(85, cLat - rDeg * Math.sin(ang)));
      out[idx] = {
        coord: [Number(lng.toFixed(4)), Number(lat.toFixed(4))],
        side: m === 2 ? twoSides[slot] : SIDE_CYCLE[slot % SIDE_CYCLE.length],
        spiderfied: true,
      };
    });
  }
  return out;
}
