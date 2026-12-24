// Dynamic 2D-to-3D historical canvas texture compositor for China 3D Terrain Sandbox.

import * as THREE from '../vendor/three/three.module.min.js';
import { STAGE_RECT, geoToStage } from './china-3d-dem.mjs?v=20261223';

const TEX_W = 2320;
const TEX_H = 1560;
const SCALE_X = TEX_W / STAGE_RECT.width;
const SCALE_Y = TEX_H / STAGE_RECT.height;

function toTexX(sx) {
  return (sx - STAGE_RECT.x) * SCALE_X;
}

function toTexY(sy) {
  return (sy - STAGE_RECT.y) * SCALE_Y;
}

function geoToTex(lng, lat) {
  const [sx, sy] = geoToStage(lng, lat);
  return [toTexX(sx), toTexY(sy)];
}

function traceRing(ctx, ring) {
  if (!Array.isArray(ring) || ring.length < 2) return;
  for (let i = 0; i < ring.length; i += 1) {
    const [tx, ty] = geoToTex(ring[i][0], ring[i][1]);
    if (i === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  }
}

function traceShape(ctx, shape) {
  if (!shape || !shape.coordinates) return;
  const polys = shape.type === 'Polygon' ? [shape.coordinates] : shape.coordinates;
  ctx.beginPath();
  for (const rings of polys) {
    for (const ring of rings) {
      traceRing(ctx, ring);
      ctx.closePath();
    }
  }
}

function isChecked(id, fallback = true) {
  const el = document.getElementById(id);
  return el ? Boolean(el.checked) : fallback;
}

export class China3DTextureCompositor {
  constructor(renderer) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_W;
    this.canvas.height = TEX_H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    this.reliefImg = null;
    this._loadReliefImage();
  }

  _loadReliefImage() {
    const img = new Image();
    img.onload = () => {
      this.reliefImg = img;
      if (this.onReliefReady) this.onReliefReady();
    };
    img.src = './assets/terrain_relief.webp';
  }

  renderFromAtlas(app, ghostSnap = null) {
    if (!app) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, TEX_W, TEX_H);

    // 1. Warm daylight cartographic base & shaded relief
    ctx.fillStyle = '#e7eef2';
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    const showTerrain = isChecked('chk-terrain', true);
    if (showTerrain && this.reliefImg) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(this.reliefImg, 0, 0, TEX_W, TEX_H);
      ctx.restore();
    } else {
      ctx.fillStyle = '#f3efe6';
      ctx.fillRect(0, 0, TEX_W, TEX_H);
    }

    // 2. Context neighbor landmasses
    const neighbors = app.snapshots && app.snapshots.neighbors;
    if (Array.isArray(neighbors)) {
      ctx.save();
      ctx.fillStyle = showTerrain ? 'rgba(241, 236, 225, 0.36)' : '#ebe6da';
      ctx.strokeStyle = 'rgba(150, 141, 126, 0.45)';
      ctx.lineWidth = 1.2;
      for (const n of neighbors) {
        if (!n.shape) continue;
        traceShape(ctx, n.shape);
        ctx.fill('evenodd');
        ctx.stroke();
      }
      ctx.restore();
    }

    const snap = app.lastRenderedSnap;
    const focusedTitle =
      typeof app._eraFocusTitle === 'function' ? app._eraFocusTitle() : null;

    // 3. Historical polities (dynasty / multi-regime territories)
    if (snap && Array.isArray(snap.polities) && isChecked('chk-polities', true)) {
      this._drawPolities(ctx, snap.polities, focusedTitle, showTerrain);
    }

    // 4. Prefectures & macro-regions
    if (snap && isChecked('chk-prefectures', true)) {
      this._drawPrefectures(ctx, snap);
    }

    // 5. Historical rivers & ancient lakes for app.year
    this._drawHydrography(ctx, app);

    // 6. Modern provincial boundaries ("古今透视镜")
    if (isChecked('chk-provinces', true)) {
      this._drawModernProvinces(ctx, app, isChecked('chk-prov-names', false));
    }

    // 7. Previous-phase ghost diff
    if (ghostSnap && Array.isArray(ghostSnap.polities)) {
      this._drawGhostDiff(ctx, ghostSnap.polities);
    }

    // 8. Crisp cartographic regime labels on surface
    if (snap && Array.isArray(snap.polities) && isChecked('chk-polities', true)) {
      this._drawPolityLabels(ctx, app, snap.polities, focusedTitle);
    }

    this.texture.needsUpdate = true;
  }

  _drawPolities(ctx, polities, focusedTitle, showTerrain) {
    for (const p of polities) {
      if (!p.shape) continue;
      const isDimmed = Boolean(focusedTitle && p.title !== focusedTitle);
      const isFocused = Boolean(focusedTitle && p.title === focusedTitle);
      ctx.save();
      traceShape(ctx, p.shape);
      ctx.fillStyle = p.tint || '#d89c60';
      ctx.globalAlpha = isDimmed ? 0.16 : isFocused ? 0.68 : showTerrain ? 0.48 : 0.64;
      ctx.fill('evenodd');

      // Parchment outer casing + crisp regime stroke
      ctx.globalAlpha = isDimmed ? 0.25 : 0.92;
      ctx.strokeStyle = 'rgba(248, 243, 232, 0.85)';
      ctx.lineWidth = isFocused ? 5.2 : 3.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = isFocused ? '#8f2418' : p.tint || '#7a4b2a';
      ctx.lineWidth = isFocused ? 2.6 : 1.7;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawPrefectures(ctx, snap) {
    const regions = snap.regions || [];
    const prefs = snap.prefectures || [];
    ctx.save();
    ctx.lineJoin = 'round';
    if (prefs.length > 0) {
      ctx.strokeStyle = 'rgba(112, 92, 68, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 3]);
      for (const pf of prefs) {
        if (!pf.shape) continue;
        traceShape(ctx, pf.shape);
        ctx.stroke();
      }
    }
    if (regions.length > 0) {
      ctx.strokeStyle = 'rgba(92, 68, 45, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 4]);
      for (const rg of regions) {
        if (!rg.shape) continue;
        traceShape(ctx, rg.shape);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawHydrography(ctx, app) {
    const hydro = app.hydroData;
    if (!hydro) return;
    const isVis = (item) =>
      typeof app._isHydroVisible === 'function' ? app._isHydroVisible(item, app.year) : true;
    ctx.save();
    for (const lake of hydro.lakes || []) {
      if (!isVis(lake) || !Array.isArray(lake.rings)) continue;
      ctx.beginPath();
      for (const ring of lake.rings) {
        traceRing(ctx, ring);
        ctx.closePath();
      }
      ctx.fillStyle = 'rgba(94, 152, 186, 0.65)';
      ctx.fill('evenodd');
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const river of hydro.rivers || []) {
      if (!isVis(river)) continue;
      const segs = river.segments || (river.points ? [river.points] : []);
      ctx.strokeStyle = river.major ? 'rgba(66, 128, 168, 0.85)' : 'rgba(84, 144, 180, 0.62)';
      ctx.lineWidth = river.major ? 2.4 : 1.4;
      for (const seg of segs) {
        ctx.beginPath();
        traceRing(ctx, seg);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawModernProvinces(ctx, app, showNames) {
    const provinces = app.provinces || [];
    ctx.save();
    ctx.strokeStyle = 'rgba(85, 95, 108, 0.42)';
    ctx.lineWidth = 1.15;
    ctx.setLineDash([5, 5]);
    for (const prov of provinces) {
      if (!Array.isArray(prov.rings)) continue;
      ctx.beginPath();
      for (const group of prov.rings) {
        const ring = Array.isArray(group[0]) && typeof group[0][0] === 'number' ? group : group[0];
        if (Array.isArray(ring)) traceRing(ctx, ring);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (showNames) {
      ctx.font = '500 18px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.fillStyle = 'rgba(72, 80, 90, 0.82)';
      for (const prov of provinces) {
        if (!Array.isArray(prov.hub)) continue;
        const [tx, ty] = geoToTex(prov.hub[0], prov.hub[1]);
        const shortName = String(prov.title || '').replace(/(?:省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区)$/, '');
        ctx.strokeText(shortName, tx, ty);
        ctx.fillText(shortName, tx, ty);
      }
    }
    ctx.restore();
  }

  _drawGhostDiff(ctx, ghostPolities) {
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 48, 34, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    for (const p of ghostPolities) {
      if (!p.shape) continue;
      traceShape(ctx, p.shape);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPolityLabels(ctx, app, polities, focusedTitle) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const seen = new Set();
    for (const p of polities) {
      if (!p.title || !Array.isArray(p.anchor) || seen.has(p.title)) continue;
      if (focusedTitle && p.title !== focusedTitle) continue;
      seen.add(p.title);
      const [tx, ty] = geoToTex(p.anchor[0], p.anchor[1]);
      const label = app.locale === 'en' && typeof app.trTerm === 'function' ? app.trTerm(p.title) : p.title;
      const fontPx = p.role === 'minor' ? 22 : 30;
      ctx.font = `700 ${fontPx}px "Noto Serif SC", "Songti SC", "PingFang SC", serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(250, 246, 238, 0.9)';
      ctx.fillStyle = '#2b231c';
      ctx.strokeText(label, tx, ty);
      ctx.fillText(label, tx, ty);
    }
    ctx.restore();
  }
}
