// Dynamic 2D-to-3D historical canvas texture compositor for China 3D Terrain Sandbox,
// strictly aligned with Jiangshan Atlas (江山时序) 2D across all 18 eras (including ROC & PRC).

import * as THREE from '../vendor/three/three.module.min.js';
import {
  RELIEF_TEX_H,
  TEX_H,
  TEX_W,
  drawPolitySurfaceLabels,
  drawPrcSurfaceProvinceLabels,
  paintSurfaceCaptionList,
  seedActiveRouteTexObstacles,
  strokeSegmentBatch,
  traceRing,
  traceShape,
} from './china-3d-labels.mjs?v=20261247';
import { classifyProvinceBoundaries, sortChinaPolitiesForRender } from './china-3d-topo.mjs?v=20261247';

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
    const neighbors = app.snapshots && app.snapshots.neighbors;

    ctx.fillStyle = '#DCE5E8';
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    const showTerrain = isChecked('chk-terrain', true);
    if (showTerrain && this.reliefImg) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      // Match terrain_relief.webp exact ocean parchment RGB(230,223,209) across extended South China Sea
      ctx.fillStyle = '#E6DFD1';
      ctx.fillRect(0, 0, TEX_W, TEX_H);
      ctx.drawImage(this.reliefImg, 0, 0, TEX_W, RELIEF_TEX_H);
      if (
        TEX_H > RELIEF_TEX_H &&
        Array.isArray(neighbors) &&
        typeof ctx.rect === 'function' &&
        typeof ctx.clip === 'function'
      ) {
        ctx.beginPath();
        ctx.rect(0, RELIEF_TEX_H, TEX_W, TEX_H - RELIEF_TEX_H);
        ctx.clip();
        ctx.fillStyle = '#EAE1D0';
        for (const n of neighbors) {
          if (!n.shape) continue;
          traceShape(ctx, n.shape);
          ctx.fill('evenodd');
        }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#f3f1ea';
      ctx.fillRect(0, 0, TEX_W, TEX_H);
    }

    if (Array.isArray(neighbors)) {
      ctx.save();
      ctx.fillStyle = showTerrain ? 'rgba(243, 241, 234, 0.3)' : '#EFECE2';
      ctx.strokeStyle = 'rgba(121, 129, 123, 0.4)';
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
    seedActiveRouteTexObstacles(app, occupied);
    if (isPrc) {
      if (showPolities) paintSurfaceCaptionList(ctx, app, neighbors || [], occupied, 17, 'rgba(61, 59, 55, 0.86)', false);
      if (showPrefectures || showProvNames) drawPrcSurfaceProvinceLabels(ctx, app, snap, occupied);
    } else {
      if (snap && Array.isArray(snap.polities) && showPolities) {
        drawPolitySurfaceLabels(ctx, app, snap.polities, focusedTitle, occupied);
      }
      if (snap && showPrefectures && Array.isArray(snap.regions)) {
        paintSurfaceCaptionList(ctx, app, snap.regions, occupied, 17, 'rgba(24, 32, 27, 0.82)', true);
      }
    }

    this.texture.needsUpdate = true;
  }

  _drawPrcBenchmarkTerritory(ctx, app, showTerrain, showPolities, showAdminLines) {
    const topo = classifyProvinceBoundaries(app.provinces || []);
    if (topo.landProvinces.length === 0) return;
    const showNationalBorder = showPolities || showAdminLines;

    if (showPolities) {
      ctx.save();
      ctx.beginPath();
      for (const prov of topo.landProvinces) {
        for (const poly of prov.rings) {
          if (!Array.isArray(poly)) continue;
          for (const ring of poly) traceRing(ctx, ring, true);
        }
      }
      ctx.fillStyle = showTerrain ? 'rgba(36, 79, 117, 0.1)' : 'rgba(36, 79, 117, 0.16)';
      ctx.fill('evenodd');
      ctx.restore();
    }

    if (showNationalBorder) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 4.4;
      strokeSegmentBatch(ctx, topo.outerSegments);
      if (topo.maritimeDashRings.length > 0) {
        ctx.lineWidth = 5.0;
        ctx.beginPath();
        for (const ring of topo.maritimeDashRings) traceRing(ctx, ring, true);
        ctx.stroke();
      }
      if (showAdminLines) {
        ctx.lineWidth = 2.8;
        strokeSegmentBatch(ctx, topo.interiorSegments);
      }
      ctx.restore();
    }

    if (showAdminLines) {
      ctx.save();
      ctx.strokeStyle = '#3D3B37';
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.45;
      ctx.setLineDash([7, 4]);
      strokeSegmentBatch(ctx, topo.interiorSegments);
      ctx.restore();
    }

    if (showNationalBorder) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#b23a2e';
      ctx.lineWidth = 2.8;
      strokeSegmentBatch(ctx, topo.outerSegments);
      if (topo.maritimeDashRings.length > 0) {
        ctx.strokeStyle = '#b23a2e';
        ctx.fillStyle = '#b23a2e';
        ctx.lineWidth = 3.0;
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
          ? 'rgba(36, 79, 117, 0.2)'
          : showTerrain
            ? 'rgba(121, 129, 123, 0.1)'
            : 'rgba(212, 212, 204, 0.36)';
        ctx.globalAlpha = isDimmed ? 0.35 : 1;
        ctx.fill('evenodd');
        ctx.strokeStyle = isFocused ? 'rgba(36, 79, 117, 0.72)' : 'rgba(121, 129, 123, 0.36)';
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
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.lineWidth = isFocused ? 5.2 : isProt ? 2.6 : 3.4;
      ctx.stroke();

      ctx.strokeStyle = isFocused ? '#244F75' : tint;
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
      ctx.strokeStyle = 'rgba(61, 59, 55, 0.3)';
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
      ctx.strokeStyle = 'rgba(61, 59, 55, 0.52)';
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
      ctx.fillStyle = 'rgba(105, 156, 176, 0.62)';
      ctx.fill('evenodd');
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const river of hydro.rivers || []) {
      if (!isVis(river)) continue;
      const segs = river.segments || (river.points ? [river.points] : []);
      ctx.strokeStyle = river.major ? 'rgba(62, 124, 150, 0.82)' : 'rgba(86, 146, 168, 0.6)';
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
    ctx.strokeStyle = 'rgba(61, 59, 55, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 5]);
    strokeSegmentBatch(ctx, topo.interiorSegments);

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(61, 59, 55, 0.5)';
    ctx.lineWidth = 1.25;
    strokeSegmentBatch(ctx, topo.outerSegments);

    if (topo.maritimeDashRings.length > 0) {
      ctx.beginPath();
      for (const ring of topo.maritimeDashRings) traceRing(ctx, ring, true);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(178, 58, 46, 0.9)';
      ctx.fillStyle = 'rgba(178, 58, 46, 0.9)';
      ctx.lineWidth = 2.0;
      ctx.fill('evenodd');
      ctx.stroke();
    }
    if (showNames) drawPrcSurfaceProvinceLabels(ctx, app, null, []);
    ctx.restore();
  }

  _drawGhostDiff(ctx, ghostPolities) {
    ctx.save();
    ctx.strokeStyle = 'rgba(181, 101, 29, 0.85)';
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
