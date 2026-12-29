// Interactive WebGL Three.js 3D Topographic Sandbox Engine for China Historical Atlas.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import {
  CHINA_3D_PRESETS, STAGE_RECT, WORLD_SCALE, applyChinaTerrainExaggeration,
  buildChinaTerrainGeometry, computeChina3DRouteView, geoToWorld3D, loadChinaDem, world3DToGeo, world3DToStage,
} from './china-3d-dem.mjs?v=20261243';
import { China3DTextureCompositor } from './china-3d-texture.mjs?v=20261243';
import { China3DOverlayManager } from './china-3d-overlays.mjs?v=20261243';

export class China3DSandboxEngine {
  constructor(hostEl, atlasApp) {
    this.hostEl = hostEl;
    this.app = atlasApp;
    this.active = false;
    this.exaggeration = 2.2;
    this.dem = null;
    this.readyPromise = null;
    this.ghostSnap = null;
    this.syncDirty = false;
    this.pendingGhostSnap = null;
    this.tween = null;
    this.clockStart = performance.now();
    this.pointerDownPos = null;

    this._buildDom();
    this._initThree();
  }

  _buildDom() {
    this.wrapEl = document.createElement('div');
    this.wrapEl.id = 'china-3d-stage';
    this.wrapEl.className = 'china-3d-stage is-hidden';
    this.canvasEl = document.createElement('canvas');
    this.canvasEl.id = 'china-3d-canvas';
    this.canvasEl.setAttribute('aria-label', '中国历史 3D 山河地形沙盘');
    this.labelLayerEl = document.createElement('div');
    this.labelLayerEl.className = 'china-3d-labels';
    this.hudEl = null;
    this.wrapEl.append(this.canvasEl, this.labelLayerEl);
    this.hostEl.appendChild(this.wrapEl);
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvasEl, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xF6F3EB);
    this.scene.fog = new THREE.FogExp2(0xF6F3EB, 0.0042);
    this.camera = new THREE.PerspectiveCamera(42, 1.4, 0.5, 420);
    this.camera.position.set(0, 48, 48);

    this.controls = new OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.panSpeed = 1.15;
    this.controls.screenSpacePanning = false;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.minDistance = 7;
    this.controls.maxDistance = 145;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = 1.24;

    // 3-point warm daylight cartographic studio lighting
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc0, 0.92));
    const sun = new THREE.DirectionalLight(0xfff8ec, 1.28);
    sun.position.set(-48, 65, -36);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdce8f4, 0.42);
    fill.position.set(42, 34, 48);
    this.scene.add(fill);

    // Subtle tabletop frame plinth beneath the 3D terrain slab
    const baseW = STAGE_RECT.width * WORLD_SCALE;
    const baseH = STAGE_RECT.height * WORLD_SCALE;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.6, 1.1, baseH + 0.6),
      new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.85 })
    );
    plinth.position.set(0, -0.92, 0);
    this.scene.add(plinth);

    this.compositor = new China3DTextureCompositor(this.renderer);
    this.compositor.onReliefReady = () => { if (this.active) this.syncFromAtlas(); };
    this.overlays = new China3DOverlayManager(this.scene, this.labelLayerEl);
    this.raycaster = new THREE.Raycaster();
    this._bindInteractions();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.hostEl);
  }

  async ensureLoaded() {
    if (this.dem) return this.dem;
    if (!this.readyPromise) {
      this.readyPromise = loadChinaDem().then((dem) => {
        this.dem = dem;
        const geom = buildChinaTerrainGeometry(dem, this.exaggeration);
        const mat = new THREE.MeshStandardMaterial({
          map: this.compositor.texture,
          roughness: 0.84,
          metalness: 0.03,
        });
        this.terrainMesh = new THREE.Mesh(geom, mat);
        this.scene.add(this.terrainMesh);
        return dem;
      });
    }
    return this.readyPromise;
  }

  async setActive(enable) {
    if (this.active === enable) return;
    this.active = enable;
    if (enable) {
      await this.ensureLoaded();
      this.wrapEl.classList.remove('is-hidden');
      this.resize();
      const preserveZoom = Boolean(this._cameraInitialized);
      this._cameraInitialized = true;
      this._syncCameraFrom2D(preserveZoom);
      this.syncFromAtlas();
      this._startLoop();
    } else {
      this._syncCameraTo2D();
      this.wrapEl.classList.add('is-hidden');
    }
  }

  setExaggeration(nextVal) {
    this.exaggeration = Number(nextVal) || 2.2;
    this.hudEl?.querySelectorAll('[data-exag]').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.exag) === this.exaggeration);
    });
    if (this.dem && this.terrainMesh) {
      applyChinaTerrainExaggeration(this.terrainMesh.geometry, this.dem, this.exaggeration);
      this.overlays.rebuild(this.app, this.dem, this.exaggeration);
      this._projectOverlaysNow();
    }
  }

  applyPreset(presetId, animate = true) {
    const preset = CHINA_3D_PRESETS.find((p) => p.id === presetId) || CHINA_3D_PRESETS[0];
    this.hudEl?.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.preset === preset.id);
    });
    if (!this.dem) return;
    const target = geoToWorld3D(this.dem, preset.lng, preset.lat, this.exaggeration, 0);
    const pitch = (preset.pitchDeg * Math.PI) / 180;
    const azim = (preset.azimuthDeg * Math.PI) / 180;
    const horiz = Math.sin(pitch) * preset.dist;
    const camPos = new THREE.Vector3(
      target.x + Math.sin(azim) * horiz,
      target.y + Math.cos(pitch) * preset.dist,
      target.z + Math.cos(azim) * horiz
    );
    if (!animate) {
      this.tween = null;
      this.controls.target.copy(target);
      this.camera.position.copy(camPos);
      this.controls.update();
      return;
    }
    this._tweenCamera(target, camPos, 680);
  }

  resetView(animate = true) {
    this.applyPreset('all', animate);
  }

  flyToGeo(lng, lat, zoomHint = null) {
    if (!this.dem || !this.active) return;
    const target = geoToWorld3D(this.dem, lng, lat, this.exaggeration, 0);
    if (zoomHint === null || zoomHint === undefined) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      const minD = this.controls?.minDistance ?? 7;
      const maxD = this.controls?.maxDistance ?? 145;
      if (offset.length() > 1e-5) offset.setLength(Math.max(minD, Math.min(maxD, offset.length())));
      else offset.set(0, 34, 32);
      this._tweenCamera(target, target.clone().add(offset), 620);
      return;
    }
    const dist = Math.max(12, Math.min(82, 56 / Math.max(0.7, zoomHint)));
    this._tweenCamera(target, new THREE.Vector3(target.x, target.y + dist * 0.72, target.z + dist * 0.68), 620);
  }

  requestSync(ghostSnap = null) {
    if (ghostSnap) this.pendingGhostSnap = ghostSnap;
    this.syncDirty = true;
    if (this.active && !this._rafId) this._startLoop();
  }

  _projectOverlaysNow(now = performance.now()) {
    this.camera.updateMatrixWorld();
    const w = this.canvasEl.clientWidth || 1000;
    const h = this.canvasEl.clientHeight || 700;
    this.overlays.updateFrame(this.camera, w, h, (now - this.clockStart) * 0.001);
  }

  syncFromAtlas(ghostSnap = null) {
    this.syncDirty = false;
    this.pendingGhostSnap = null;
    if (!this.active || !this.dem) return;
    if (ghostSnap) this.ghostSnap = ghostSnap;
    this.compositor.renderFromAtlas(this.app, ghostSnap || null);
    this.overlays.rebuild(this.app, this.dem, this.exaggeration);
    this._projectOverlaysNow();
  }

  frameActiveRouteOrDefault(instant = false) {
    if (!this.dem) return;
    const { target, camPos } = computeChina3DRouteView(this.app, this.dem, this.exaggeration);
    if (instant) { this.controls.target.copy(target); this.camera.position.copy(camPos); this.controls.update(); }
    else this._tweenCamera(target, camPos, 640);
  }

  _syncCameraFrom2D(preserveZoom = false) {
    if (!this.app || !this.app.camera || !this.dem) return;
    const cam2d = this.app.camera;
    const cx = cam2d.x + cam2d.w * 0.5;
    const cy = cam2d.y + cam2d.h * 0.5;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cam2d.w) || cam2d.w <= 10) {
      this.frameActiveRouteOrDefault(true);
      return;
    }
    if (preserveZoom) {
      const [lng, lat] = this.app.projector.toGeo(cx, cy);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) { this.frameActiveRouteOrDefault(true); return; }
      const target = geoToWorld3D(this.dem, lng, lat, this.exaggeration, 0);
      const offset = this.camera.position.clone().sub(this.controls.target);
      this.controls.target.copy(target);
      this.camera.position.copy(target).add(offset);
      this.controls.update();
      return;
    }
    const defCam = typeof this.app._getDefaultCamera === 'function' ? this.app._getDefaultCamera() : null;
    if (defCam && !this.app.activeTrace && !this.app.activePerson && Math.abs(cam2d.w - defCam.w) <= 36 && Math.hypot(cam2d.x - defCam.x, cam2d.y - defCam.y) <= 36) {
      this.resetView(false);
      return;
    }
    const [lng, lat] = this.app.projector.toGeo(cx, cy);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) { this.frameActiveRouteOrDefault(true); return; }
    const target = geoToWorld3D(this.dem, lng, lat, this.exaggeration, 0);
    const dist = Math.max(11, Math.min(112, 62 / (1000 / Math.max(120, cam2d.w))));
    this.controls.target.copy(target);
    this.camera.position.set(target.x, target.y + dist * 0.74, target.z + dist * 0.66);
    this.controls.update();
  }

  _syncCameraTo2D() {
    if (!this.app || !this.app.camera) return;
    const t = this.controls.target;
    const [sx, sy] = world3DToStage(t.x, t.z);
    const w = Math.max(140, Math.min(1280, (this.camera.position.distanceTo(t) / 62) * 1000));
    const h = w * (this.app._getViewportAspect ? this.app._getViewportAspect() : 0.7);
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(w)) return;
    this.app._animateCameraTo({ x: sx - w * 0.5, y: sy - h * 0.5, w, h, zoom: 1000 / w });
  }

  _tweenCamera(targetEnd, posEnd, dur = 600) {
    this.tween = { t0: performance.now(), dur, targetStart: this.controls.target.clone(), targetEnd, posStart: this.camera.position.clone(), posEnd };
  }

  _bindInteractions() {
    this.canvasEl.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvasEl.addEventListener('click', (e) => {
      if (!this.active || !this.pointerDownPos) return;
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 6) {
        return;
      }
      this._handleCanvasClick(e, false);
    });

    this.canvasEl.addEventListener('dblclick', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this._handleCanvasClick(e, true);
    });
  }

  _raycastPointer(e) {
    const rect = this.canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const markerHits = this.raycaster.intersectObjects(this.overlays.interactiveMeshes, false);
    if (markerHits.length > 0) {
      return { type: 'marker', data: markerHits[0].object.userData, point: markerHits[0].point };
    }
    if (this.terrainMesh) {
      const terrainHits = this.raycaster.intersectObject(this.terrainMesh, false);
      if (terrainHits.length > 0) {
        return { type: 'terrain', point: terrainHits[0].point };
      }
    }
    return null;
  }

  _handleCanvasClick(e, isDouble) {
    const hit = this._raycastPointer(e);
    if (!hit) return;

    if (this.app.challenge && !this.app.challenge.answered) {
      const [sx, sy] = world3DToStage(hit.point.x, hit.point.z);
      this.app._previewLocatePin(sx, sy);
      this.overlays.rebuild(this.app, this.dem, this.exaggeration);
      this._projectOverlaysNow();
      return;
    }

    if (hit.type === 'marker' && !isDouble) {
      const d = hit.data;
      if (d.kind === 'place' || d.kind === 'pass') {
        this.app.openGenealogyAt(d.lng, d.lat, d.label);
        this.flyToGeo(d.lng, d.lat, 2.8);
      } else if (d.kind === 'milestone' && d.milestone) {
        this.app.jumpToYear(d.milestone.year);
        this.app.openMilestoneBalloon(d.dynasty, d.milestone);
        this.flyToGeo(d.lng, d.lat, null);
      } else if (d.kind === 'person-stop') {
        this.app.selectPersonEvent(d.stopIdx, true);
      } else if (d.kind === 'route-stop') {
        this.app.selectCustomRouteStop(d.stopIdx, true);
      }
      return;
    }

    if (isDouble && hit.point) {
      const [lng, lat] = world3DToGeo(hit.point.x, hit.point.z);
      this.app.openGenealogyAt(lng, lat, null);
      this.flyToGeo(lng, lat, 2.6);
    }
  }

  resize() {
    if (!this.hostEl) return;
    const w = Math.max(320, this.hostEl.clientWidth);
    const h = Math.max(240, this.hostEl.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _startLoop() {
    if (this._rafId) return;
    const tick = (now) => {
      if (!this.active) {
        this._rafId = null;
        return;
      }
      this._rafId = requestAnimationFrame(tick);
      if (this.tween) {
        const u = Math.min(1, (now - this.tween.t0) / this.tween.dur);
        const ease = 1 - Math.pow(1 - u, 3);
        this.controls.target.lerpVectors(this.tween.targetStart, this.tween.targetEnd, ease);
        this.camera.position.lerpVectors(this.tween.posStart, this.tween.posEnd, ease);
        if (u >= 1) this.tween = null;
      }
      this.controls.update();
      const clampedX = Math.max(-72, Math.min(72, this.controls.target.x));
      const clampedZ = Math.max(-54, Math.min(58, this.controls.target.z));
      const dx = clampedX - this.controls.target.x;
      const dz = clampedZ - this.controls.target.z;
      if (dx !== 0 || dz !== 0) {
        this.controls.target.x = clampedX;
        this.controls.target.z = clampedZ;
        this.camera.position.x += dx;
        this.camera.position.z += dz;
      }
      if (this.syncDirty && this.dem) {
        const g = this.pendingGhostSnap;
        this.syncDirty = false;
        this.pendingGhostSnap = null;
        if (g) this.ghostSnap = g;
        this.compositor.renderFromAtlas(this.app, g || null);
        this.overlays.rebuild(this.app, this.dem, this.exaggeration);
      }
      this._projectOverlaysNow(now);
      this.renderer.render(this.scene, this.camera);
    };
    this._rafId = requestAnimationFrame(tick);
  }
}
