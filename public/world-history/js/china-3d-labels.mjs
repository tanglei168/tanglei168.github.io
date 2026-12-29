// Canvas 2D geometry tracing and collision-free label rendering helpers for China 3D Terrain Sandbox.

import { RELIEF_STAGE_HEIGHT, STAGE_RECT, geoToStage } from './china-3d-dem.mjs?v=20261238';

export const TEX_W = 2320;
export const TEX_H = 1800;
const SCALE_X = TEX_W / STAGE_RECT.width;
const SCALE_Y = TEX_H / STAGE_RECT.height;
export const RELIEF_TEX_H = Math.round(RELIEF_STAGE_HEIGHT * SCALE_Y);

export function geoToTex(lng, lat) {
  const [sx, sy] = geoToStage(lng, lat);
  return [(sx - STAGE_RECT.x) * SCALE_X, (sy - STAGE_RECT.y) * SCALE_Y];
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

function tryPlaceTexLabel(occupied, tx, ty, text, fontPx, pad = 10) {
  if (tx < 24 || tx > TEX_W - 24 || ty < 24 || ty > TEX_H - 24) return false;
  const w = Math.max(fontPx * 1.4, String(text).length * fontPx * 0.96) + pad;
  const h = fontPx + pad * 0.7;
  if (occupied.some((b) => Math.abs(tx - b.x) < (w + b.w) * 0.5 && Math.abs(ty - b.y) < (h + b.h) * 0.5)) return false;
  occupied.push({ x: tx, y: ty, w, h });
  return true;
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
    const [tx, ty] = geoToTex(p.anchor[0], p.anchor[1]);
    const lbl = app.locale === 'en' && typeof app.trTerm === 'function' ? app.trTerm(p.title) : p.title;
    const isNb = p.role === 'neighbor';
    const px = isNb ? 19 : p.role === 'protectorate' || p.role === 'minor' ? 23 : 31;
    if (!tryPlaceTexLabel(occupied, tx, ty, lbl, px, isNb ? 8 : 14)) continue;
    seen.add(p.title);
    ctx.font = isNb
      ? `600 ${px}px "PingFang SC", "Noto Sans SC", sans-serif`
      : `700 ${px}px "Source Han Serif SC", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif`;
    ctx.lineWidth = isNb ? 3.6 : 5.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = isNb ? 'rgba(61, 59, 55, 0.86)' : '#1A1917';
    ctx.strokeText(lbl, tx, ty);
    ctx.fillText(lbl, tx, ty);
  }
  ctx.restore();
}

export function paintSurfaceCaptionList(ctx, app, items, occupied, px, fill, checkAllow) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${px}px "PingFang SC", "Noto Sans SC", sans-serif`;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillStyle = fill;
  const seen = new Set();
  for (const it of items) {
    if (!it?.title || !Array.isArray(it.anchor) || seen.has(it.title)) continue;
    if (checkAllow && typeof app._allowRegionAnchor === 'function' && !app._allowRegionAnchor(it.anchor[0], it.anchor[1])) continue;
    const [tx, ty] = geoToTex(it.anchor[0], it.anchor[1]);
    const lbl = app.locale === 'en' && typeof app.trTerm === 'function' ? app.trTerm(it.title) : it.title;
    if (!tryPlaceTexLabel(occupied, tx, ty, lbl, px, 7)) continue;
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
      : (app.provinces || [])
          .filter((p) => !String(p.code).includes('_JD'))
          .map((p) => ({
            title: String(p.title || '').replace(/(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, ''),
            anchor: ['北京市', '天津市', '上海市', '重庆市', '香港特别行政区', '澳门特别行政区'].includes(p.title)
              ? null
              : p.hub,
          }));
  paintSurfaceCaptionList(ctx, app, entries, occupied, 18, 'rgba(26, 25, 23, 0.88)', false);
}
