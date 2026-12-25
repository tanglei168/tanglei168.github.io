// Dynamic 2D-to-3D historical canvas texture compositor for China 3D Terrain Sandbox,
// strictly aligned with Jiangshan Atlas (江山时序) 2D across all 18 eras (including ROC & PRC).

import * as THREE from '../vendor/three/three.module.min.js';
import {
  TEX_H,
  TEX_W,
  drawPolitySurfaceLabels,
  drawPrcSurfaceProvinceLabels,
  paintSurfaceCaptionList,
  strokeSegmentBatch,
  traceRing,
  traceShape,
} from './china-3d-labels.mjs?v=20261225';
import { classifyProvinceBoundaries, sortChinaPolitiesForRender } from './china-3d-topo.mjs?v=20261225';

export { classifyProvinceBoundaries, sortChinaPolitiesForRender };

function isChecked(id, fallback = true) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return fallback;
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
    if (typeof Image === 'undefined') return;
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

    const curDynasty = Array.isArray(app.dynasties) ? app.dynasties[app.dynastyIdx] : null;
    const isPrc = Boolean(curDynasty && curDynasty.key === 'prc');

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

    const neighbors = app.snapshots && app.snapshots.neighbors;
    if (Array.isArray(neighbors)) {
      ctx.save();
      ctx.fillStyle = showTerrain ? 'rgba(241, 236, 225, 0.28)' : '#ebe6da';
      ctx.strokeStyle = 'rgba(150, 141, 126, 0.42)';
      ctx.lineWidth = 1.1;
      for (const n of neighbors) {
        if (!n.shape) continue;
        traceShape(ctx, n.shape);
        ctx.fill('evenodd');
        ctx.stroke();
      }
      ctx.restore();
    }

    const snap = app.lastRenderedSnap;
    const focusedTitle = typeof app._eraFocusTitle === 'function' ? app._eraFocusTitle() : null;
    const showPolities = isChecked('chk-polities', true);
    const showPrefectures = isChecked('chk-prefectures', true);
    const showProvinces = isChecked('chk-provinces', true);
    const showProvNames = isChecked('chk-prov-names', false);

    if (isPrc) {
      this._drawPrcBenchmarkTerritory(ctx, app, showTerrain, showPolities, showPrefectures || showProvinces);
    } else {
      if (snap && Array.isArray(snap.polities) && showPolities) {
        this._drawPolities(ctx, snap.polities, focusedTitle, showTerrain);
      }
      if (snap && showPrefectures) this._drawPrefectures(ctx, snap);
    }

    this._drawHydrography(ctx, app);

    if (!isPrc && showProvinces) {
      this._drawModernProvinces(ctx, app, showProvNames);
    } else if (isPrc && showProvNames && !showPrefectures) {
      drawPrcSurfaceProvinceLabels(ctx, app, snap, []);
    }

    if (ghostSnap && Array.isArray(ghostSnap.polities)) {
      this._drawGhostDiff(ctx, ghostSnap.polities);
    }

    const occupied = [];
    if (isPrc) {
      if (showPolities) paintSurfaceCaptionList(ctx, app, neighbors || [], occupied, 17, 'rgba(92, 83, 70, 0.84)', false);
      if (showPrefectures || showProvNames) drawPrcSurfaceProvinceLabels(ctx, app, snap, occupied);
    } else {
      if (snap && Array.isArray(snap.polities) && showPolities) {
        drawPolitySurfaceLabels(ctx, app, snap.polities, focusedTitle, occupied);
      }
      if (snap && showPrefectures && Array.isArray(snap.regions)) {
        paintSurfaceCaptionList(ctx, app, snap.regions, occupied, 17, 'rgba(92, 68, 46, 0.84)', true);
      }
    }

    this.texture.needsUpdate = true;
  }

  _drawPrcBenchmarkTerritory(ctx, app, showTerrain, showPolities, showAdminLines) {
    const topo = classifyProvinceBoundaries(app.provinces || []);
    if (topo.landProvinces.length === 0) return;

    if (showPolities) {
      ctx.save();
      ctx.beginPath();
      for (const prov of topo.landProvinces) {
        for (const poly of prov.rings) {
          if (!Array.isArray(poly)) continue;
          for (const ring of poly) traceRing(ctx, ring, true);
        }
      }
      ctx.fillStyle = showTerrain ? 'rgba(182, 46, 43, 0.22)' : 'rgba(196, 52, 46, 0.34)';
      ctx.fill('evenodd');
      ctx.restore();
    }

    if (showAdminLines || showPolities) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(250, 244, 232, 0.84)';
      ctx.lineWidth = 4.2;
      if (showPolities) strokeSegmentBatch(ctx, topo.outerSegments);
      if (showAdminLines) {
        ctx.lineWidth = 2.8;
        strokeSegmentBatch(ctx, topo.interiorSegments);
      }
      ctx.restore();
    }

    if (showAdminLines) {
      ctx.save();
      ctx.strokeStyle = '#732b1b';
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.45;
      ctx.setLineDash([7, 4]);
      strokeSegmentBatch(ctx, topo.interiorSegments);
      ctx.restore();
    }

    if (showPolities) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#a43535';
      ctx.lineWidth = 2.7;
      strokeSegmentBatch(ctx, topo.outerSegments);
      if (topo.maritimeDashRings.length > 0) {
        ctx.strokeStyle = '#9e2a2b';
        ctx.fillStyle = '#9e2a2b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (const ring of topo.maritimeDashRings) traceRing(ctx, ring, true);
        ctx.fill('evenodd');
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawPolities(ctx, polities, focusedTitle, showTerrain) {
    for (const p of sortChinaPolitiesForRender(polities)) {
      if (!p || !p.shape) continue;
      const isNeighbor = p.role === 'neighbor';
      const isProt = p.role === 'protectorate';
      const isDimmed = Boolean(focusedTitle && p.title !== focusedTitle);
      const isFocused = Boolean(focusedTitle && p.title === focusedTitle);

      ctx.save();
      traceShape(ctx, p.shape);
      if (isNeighbor) {
        ctx.fillStyle = isFocused
          ? 'rgba(168, 122, 76, 0.34)'
          : showTerrain
            ? 'rgba(168, 122, 76, 0.12)'
            : 'rgba(216, 206, 190, 0.34)';
        ctx.globalAlpha = isDimmed ? 0.35 : 1;
        ctx.fill('evenodd');
        ctx.strokeStyle = isFocused ? 'rgba(122, 75, 42, 0.72)' : 'rgba(148, 134, 116, 0.34)';
        ctx.lineWidth = isFocused ? 2.0 : 1.0;
        if (isFocused) ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const tint = p.tint || '#c87d4b';
      ctx.fillStyle = tint;
      ctx.globalAlpha = isDimmed ? 0.14 : isFocused ? 0.68 : isProt ? (showTerrain ? 0.24 : 0.34) : showTerrain ? 0.46 : 0.62;
      ctx.fill('evenodd');

      ctx.globalAlpha = isDimmed ? 0.25 : 0.92;
      ctx.lineJoin = 'round';
      if (isProt) ctx.setLineDash([8, 5]);
      ctx.strokeStyle = 'rgba(248, 243, 232, 0.85)';
      ctx.lineWidth = isFocused ? 5.2 : isProt ? 2.6 : 3.4;
      ctx.stroke();

      ctx.strokeStyle = isFocused ? '#8f2418' : tint;
      ctx.lineWidth = isFocused ? 2.6 : isProt ? 1.5 : 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawPrefectures(ctx, snap) {
    if (snap._skipRegionBoundaryStroke) return;
    ctx.save();
    ctx.lineJoin = 'round';
    if ((snap.prefectures || []).length > 0) {
      ctx.strokeStyle = 'rgba(112, 92, 68, 0.32)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 3]);
      for (const pf of snap.prefectures) {
        if (pf.shape) {
          traceShape(ctx, pf.shape);
          ctx.stroke();
        }
      }
    }
    if ((snap.regions || []).length > 0) {
      ctx.strokeStyle = 'rgba(92, 68, 45, 0.54)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 4]);
      for (const rg of snap.regions) {
        if (rg.shape) {
          traceShape(ctx, rg.shape);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _drawHydrography(ctx, app) {
    const hydro = app.hydroData;
    if (!hydro) return;
    const isVis = (it) => (typeof app._isHydroVisible === 'function' ? app._isHydroVisible(it, app.year) : true);
    ctx.save();
    for (const lake of hydro.lakes || []) {
      if (!isVis(lake) || !Array.isArray(lake.rings)) continue;
      ctx.beginPath();
      for (const ring of lake.rings) traceRing(ctx, ring, true);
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
        traceRing(ctx, seg, false);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawModernProvinces(ctx, app, showNames) {
    const topo = classifyProvinceBoundaries(app.provinces || []);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(85, 95, 108, 0.40)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 5]);
    strokeSegmentBatch(ctx, topo.interiorSegments);

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(85, 95, 108, 0.50)';
    ctx.lineWidth = 1.25;
    strokeSegmentBatch(ctx, topo.outerSegments);

    if (topo.maritimeDashRings.length > 0) {
      ctx.strokeStyle = 'rgba(78, 61, 46, 0.72)';
      ctx.fillStyle = 'rgba(78, 61, 46, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const ring of topo.maritimeDashRings) traceRing(ctx, ring, true);
      ctx.fill('evenodd');
      ctx.stroke();
    }
    if (showNames) drawPrcSurfaceProvinceLabels(ctx, app, null, []);
    ctx.restore();
  }

  _drawGhostDiff(ctx, ghostPolities) {
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 48, 34, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    for (const p of ghostPolities) {
      if (p?.shape && p.role !== 'neighbor') {
        traceShape(ctx, p.shape);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
