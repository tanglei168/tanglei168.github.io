// Canvas 2D geometry tracing and collision-free label rendering helpers for China 3D Terrain Sandbox.

import { RELIEF_STAGE_HEIGHT, STAGE_RECT, geoToStage, stageToGeo } from './china-3d-dem.mjs?v=20261246';

export const TEX_W = 2320;
export const TEX_H = 1800;
const SCALE_X = TEX_W / STAGE_RECT.width;
const SCALE_Y = TEX_H / STAGE_RECT.height;
export const RELIEF_TEX_H = Math.round(RELIEF_STAGE_HEIGHT * SCALE_Y);

const POLITY_NUDGE_OFFSETS = Object.freeze([
  [0, 0],
  [0, 50],
  [0, -50],
  [-68, 36],
  [68, 36],
  [-68, -36],
  [68, -36],
  [-96, 0],
  [96, 0],
  [0, 84],
  [0, -84],
]);

export function geoToTex(lng, lat) {
  const [sx, sy] = geoToStage(lng, lat);
  return [(sx - STAGE_RECT.x) * SCALE_X, (sy - STAGE_RECT.y) * SCALE_Y];
}

export function texToGeo(tx, ty) {
  const sx = tx / SCALE_X + STAGE_RECT.x;
  const sy = ty / SCALE_Y + STAGE_RECT.y;
  return stageToGeo(sx, sy);
}

function pointInRing(lng, lat, ring) {
  let isInside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (hit) isInside = !isInside;
  }
  return isInside;
}

export function pointInShape(lng, lat, shape) {
  if (!shape || !Array.isArray(shape.coordinates)) return true;
  const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  for (const rings of polys) {
    if (!Array.isArray(rings) || rings.length === 0 || !pointInRing(lng, lat, rings[0])) continue;
    let isInHole = false;
    for (let h = 1; h < rings.length; h += 1) {
      if (pointInRing(lng, lat, rings[h])) {
        isInHole = true;
        break;
      }
    }
    if (!isInHole) return true;
  }
  return false;
}

function addSegmentTexObstacles(c1, c2, occupied) {
  const [x1, y1] = geoToTex(c1[0], c1[1]);
  const [x2, y2] = geoToTex(c2[0], c2[1]);
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 34));
  for (let k = 0; k <= steps; k += 1) {
    const u = k / steps;
    occupied.push({ x: x1 + (x2 - x1) * u, y: y1 + (y2 - y1) * u, w: 28, h: 22, isRouteObstacle: true });
  }
}

export function seedActiveRouteTexObstacles(app, occupied) {
  if (!app || !Array.isArray(occupied)) return;
  const chains = [];
  const stopCoords = [];
  if (app.activePerson && Array.isArray(app.activePerson.events)) {
    const tracks = Array.isArray(app.activePerson.tracks) && app.activePerson.tracks.length > 0
      ? app.activePerson.tracks
      : [{ events: app.activePerson.events }];
    for (const tr of tracks) {
      const evs = (tr.events || []).filter((e) => Array.isArray(e.coord));
      const chain = [];
      for (const e of evs) {
        if (Array.isArray(e.via) && Array.isArray(e.via[0])) chain.push(...e.via);
        chain.push(e.coord);
        stopCoords.push(e.coord);
      }
      chains.push(chain);
    }
  } else {
    const rawCustom = Array.isArray(app.activeCustomRoute) ? app.activeCustomRoute : app.activeCustomRoute?.stops;
    if (Array.isArray(rawCustom)) {
      const stops = rawCustom.filter((s) => Array.isArray(s.coord));
      let curChain = [];
      for (let i = 0; i < stops.length; i += 1) {
        if (i > 0 && (stops[i - 1].trackIdx || 0) !== (stops[i].trackIdx || 0)) {
          if (curChain.length > 1) chains.push(curChain);
          curChain = [];
        }
        curChain.push(stops[i].coord);
        stopCoords.push(stops[i].coord);
      }
      if (curChain.length > 1) chains.push(curChain);
    }
  }
  for (const coord of stopCoords) {
    const [tx, ty] = geoToTex(coord[0], coord[1]);
    occupied.push({ x: tx, y: ty - 12, w: 86, h: 30, isRouteObstacle: true });
  }
  for (const chain of chains) {
    for (let i = 0; i < chain.length - 1; i += 1) addSegmentTexObstacles(chain[i], chain[i + 1], occupied);
  }
}

export function traceRing(ctx, ring, close = false) {
  if (!Array.isArray(ring) || ring.length < 2) return;
  for (let i = 0; i < ring.length; i += 1) {
    const [tx, ty] = geoToTex(ring[i][0], ring[i][1]);
    if (i === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  }
  if (close) ctx.closePath();
}

export function traceShape(ctx, shape) {
  if (!shape || !shape.coordinates) return;
  const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  ctx.beginPath();
  for (const rings of polys) {
    if (!Array.isArray(rings)) continue;
    for (const ring of rings) traceRing(ctx, ring, true);
  }
}

export function strokeSegmentBatch(ctx, segments) {
  if (!segments || segments.length === 0) return;
  ctx.beginPath();
  let lastX = NaN;
  let lastY = NaN;
  for (let i = 0; i < segments.length; i += 1) {
    const [p1, p2] = segments[i];
    const [x1, y1] = geoToTex(p1[0], p1[1]);
    const [x2, y2] = geoToTex(p2[0], p2[1]);
    if (Math.abs(x1 - lastX) > 0.05 || Math.abs(y1 - lastY) > 0.05) ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    lastX = x2;
    lastY = y2;
  }
  ctx.stroke();
}

const CJK_RE = /[\u4e00-\u9fff]/;

export function resolveChinaTerm(app, rawTitle) {
  const text = String(rawTitle || '');
  if (!text || !app) return text;
  if (app.locale === 'en') {
    return typeof app.trTerm === 'function' ? app.trTerm(text) : text;
  }
  return typeof app._zh === 'function' ? app._zh(text) : text;
}

function tryPlaceTexLabel(occupied, tx, ty, text, fontPx, pad = 10, ignoreRoute = false) {
  if (tx < 24 || tx > TEX_W - 24 || ty < 24 || ty > TEX_H - 24) return false;
  const str = String(text);
  const charFactor = CJK_RE.test(str) ? 0.96 : 0.56;
  const w = Math.max(fontPx * 1.4, str.length * fontPx * charFactor) + pad;
  const h = fontPx + pad * 0.7;
  const hit = occupied.some(
    (b) => (!ignoreRoute || !b.isRouteObstacle)
      && Math.abs(tx - b.x) < (w + b.w) * 0.5
      && Math.abs(ty - b.y) < (h + b.h) * 0.5,
  );
  if (hit) return false;
  occupied.push({ x: tx, y: ty, w, h });
  return true;
}

export function findUnobstructedPolityTexPos(anchor, shape, text, fontPx, pad, occupied) {
  const [baseTx, baseTy] = geoToTex(anchor[0], anchor[1]);
  for (const [dx, dy] of POLITY_NUDGE_OFFSETS) {
    const tx = baseTx + dx;
    const ty = baseTy + dy;
    if (dx !== 0 || dy !== 0) {
      const [lng, lat] = texToGeo(tx, ty);
      if (!pointInShape(lng, lat, shape)) continue;
    }
    if (tryPlaceTexLabel(occupied, tx, ty, text, fontPx, pad, false)) return [tx, ty];
  }
  if (tryPlaceTexLabel(occupied, baseTx, baseTy, text, fontPx, pad, true)) return [baseTx, baseTy];
  return null;
}

export function drawPolitySurfaceLabels(ctx, app, polities, focusedTitle, occupied) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const seen = new Set();
  const order = { main: 0, rival: 1, protectorate: 2, neighbor: 3 };
  const sorted = polities.slice().sort((a, b) => (order[a?.role] ?? 1) - (order[b?.role] ?? 1));
  for (const p of sorted) {
    if (!p?.title || !Array.isArray(p.anchor) || seen.has(p.title)) continue;
    if (focusedTitle && p.title !== focusedTitle) continue;
    const lbl = app?.locale === 'en' && p.titleEn ? p.titleEn : resolveChinaTerm(app, p.title);
    const isNb = p.role === 'neighbor';
    const px = isNb ? 19 : p.role === 'protectorate' || p.role === 'minor' ? 23 : 31;
    const placed = findUnobstructedPolityTexPos(p.anchor, p.shape, lbl, px, isNb ? 8 : 14, occupied);
    if (!placed) continue;
    seen.add(p.title);
    ctx.font = isNb
      ? `600 ${px}px "Inter", "PingFang SC", "Noto Sans SC", sans-serif`
      : `700 ${px}px "Georgia", "Source Han Serif SC", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif`;
    ctx.lineWidth = isNb ? 3.6 : 5.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = isNb ? 'rgba(61, 59, 55, 0.86)' : '#1A1917';
    ctx.strokeText(lbl, placed[0], placed[1]);
    ctx.fillText(lbl, placed[0], placed[1]);
  }
  ctx.restore();
}

export function paintSurfaceCaptionList(ctx, app, items, occupied, px, fill, checkAllow) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${px}px "Inter", "PingFang SC", "Noto Sans SC", sans-serif`;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillStyle = fill;
  const seen = new Set();
  for (const it of items) {
    if (!it?.title || !Array.isArray(it.anchor) || seen.has(it.title)) continue;
    if (checkAllow && typeof app?._allowRegionAnchor === 'function' && !app._allowRegionAnchor(it.anchor[0], it.anchor[1])) continue;
    const [tx, ty] = geoToTex(it.anchor[0], it.anchor[1]);
    const lbl = app?.locale === 'en' && it.titleEn ? it.titleEn : resolveChinaTerm(app, it.title);
    if (!tryPlaceTexLabel(occupied, tx, ty, lbl, px, 7, false)) continue;
    seen.add(it.title);
    ctx.strokeText(lbl, tx, ty);
    ctx.fillText(lbl, tx, ty);
  }
  ctx.restore();
}

export function drawPrcSurfaceProvinceLabels(ctx, app, snap, occupied) {
  const entries =
    snap && Array.isArray(snap.regions) && snap.regions.length > 0
      ? snap.regions
      : (app?.provinces || [])
          .filter((p) => !String(p.code).includes('_JD'))
          .map((p) => ({
            title: String(p.title || '').replace(/(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, ''),
            anchor: ['北京市', '天津市', '上海市', '重庆市', '香港特别行政区', '澳门特别行政区'].includes(p.title)
              ? null
              : p.hub,
          }));
  paintSurfaceCaptionList(ctx, app, entries, occupied, 18, 'rgba(26, 25, 23, 0.88)', false);
}
