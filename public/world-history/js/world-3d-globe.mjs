// Three.js WebGL 3D Interactive Historical Globe with USGS/NOAA DEM displacement, OrbitControls,
// spherical raycasting, smooth camera flyTo, and auto-spin.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import {
  GLOBE_R,
  TEX_H,
  TEX_W,
  lngLatToVec3,
  paintWorldGlobeTexture,
  rebuildWorldGlobeOverlays,
  vec3ToLngLat,
} from './world-3d-painter.mjs?v=20261247';
import { isWorldEn } from './world-i18n.mjs?v=20261247';

export class World3DGlobe {
  constructor(d3, hostEl, callbacks) {
    this.d3 = d3;
    this.hostEl = hostEl;
    this.cb = callbacks;
    this.active = false;
    this.autoSpin = false;
    this.dem = null;
    this.readyPromise = null;
    this.reliefImg = null;
    this.lastState = null;
    this.tween = null;
    this.pointerDown = null;
    this.clockStart = performance.now();

    this._buildDom();
    this._initThree();
    this._loadReliefImage();
  }

  _buildDom() {
    this.wrapEl = document.createElement('div');
    this.wrapEl.id = 'world-3d-stage';
    this.wrapEl.className = 'world-3d-stage is-hidden';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.id = 'world-3d-canvas';
    this.canvasEl['_hansAttr_aria-label'] = '世界历史 3D 互动地球仪';
    this.canvasEl.setAttribute('aria-label', isWorldEn() ? '3D Interactive World Historical Globe' : '世界历史 3D 互动地球仪');

    this.hudEl = null;
    this.wrapEl.append(this.canvasEl);
    this.hostEl.appendChild(this.wrapEl);
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasEl,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xedf1f6);

    this.camera = new THREE.PerspectiveCamera(40, 1.5, 0.5, 160);
    this.camera.position.copy(lngLatToVec3(78, 24, 28));
    this._cameraInitialized = false;

    this.controls = new OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 0.85;
    this.controls.maxTargetRadius = GLOBE_R * 1.15;
    this.controls.minDistance = 12.2;
    this.controls.maxDistance = 44;
    this.controls.autoRotateSpeed = 0.65;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const sun = new THREE.DirectionalLight(0xfff9ee, 1.15);
    sun.position.set(-28, 22, 26);
    this.scene.add(sun);

    const haloMat = new THREE.MeshBasicMaterial({ color: 0xc5daf0, transparent: true, opacity: 0.22, side: THREE.BackSide });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 1.032, 64, 32), haloMat));

    this.texCanvas = document.createElement('canvas');
    this.texCanvas.width = TEX_W;
    this.texCanvas.height = TEX_H;
    this.texCtx = this.texCanvas.getContext('2d');
    this.texProj = this.d3
      .geoEquirectangular()
      .scale(TEX_W / (2 * Math.PI))
      .translate([TEX_W * 0.5, TEX_H * 0.5]);
    this.texPath = this.d3.geoPath(this.texProj, this.texCtx);

    this.globeTexture = new THREE.CanvasTexture(this.texCanvas);
    this.globeTexture.colorSpace = THREE.SRGBColorSpace;
    this.globeTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.overlayGroup = new THREE.Group();
    this.scene.add(this.overlayGroup);
    this.interactiveMeshes = [];
    this.activeArcCurve = null;
    this.travelSpark = null;
    this.raycaster = new THREE.Raycaster();

    this._bindPointer();
  }

  _loadReliefImage() {
    const img = new Image();
    img.onload = () => {
      this.reliefImg = img;
      if (this.active && this.lastState) this.render(this.lastState);
    };
    img.src = './assets/world-relief.webp';
  }

  async ensureGlobeMesh() {
    if (this.globeMesh) return;
    if (!this.readyPromise) {
      this.readyPromise = Promise.all([
        fetch('./data/world-dem-meta.json').then((r) => {
          if (!r.ok) throw new Error('world-dem-meta');
          return r.json();
        }),
        fetch('./data/world-dem.bin').then((r) => {
          if (!r.ok) throw new Error('world-dem-bin');
          return r.arrayBuffer();
        }),
      ])
        .catch(() => [{ cols: 360, rows: 180 }, new ArrayBuffer(360 * 180 * 2)])
        .then(([meta, buf]) => {
          this.dem = { cols: meta.cols, rows: meta.rows, grid: new Int16Array(buf) };
          const geom = new THREE.SphereGeometry(GLOBE_R, 180, 90);
          const pos = geom.attributes.position;
          const uv = geom.attributes.uv;
          const v = new THREE.Vector3();
          for (let i = 0; i < pos.count; i += 1) {
            const u = uv.getX(i);
            const w = 1 - uv.getY(i);
            const cx = Math.min(this.dem.cols - 1, Math.max(0, Math.floor(u * this.dem.cols)));
            const cy = Math.min(this.dem.rows - 1, Math.max(0, Math.floor(w * this.dem.rows)));
            const meters = this.dem.grid[cy * this.dem.cols + cx];
            const lift = meters > 0 ? Math.pow(meters / 6000, 0.85) * 0.36 : 0;
            v.fromBufferAttribute(pos, i).normalize().multiplyScalar(GLOBE_R + lift);
            pos.setXYZ(i, v.x, v.y, v.z);
          }
          pos.needsUpdate = true;
          geom.computeVertexNormals();
          this.globeMesh = new THREE.Mesh(
            geom,
            new THREE.MeshStandardMaterial({
              map: this.globeTexture,
              roughness: 0.82,
              metalness: 0.03,
            })
          );
          this.scene.add(this.globeMesh);
        });
    }
    await this.readyPromise;
  }

  async setActive(enable, centerHint = null) {
    if (this.active === enable) return;
    this.active = enable;
    if (enable) {
      await this.ensureGlobeMesh();
      this.wrapEl.classList.remove('is-hidden');
      this.resize();
      if (!this._cameraInitialized) {
        this._cameraInitialized = true;
        if (centerHint && !centerHint.initialBoot) {
          this.flyToGeo(centerHint.lng, centerHint.lat, null, true);
        }
      } else if (centerHint) {
        this.flyToGeo(centerHint.lng, centerHint.lat, null, true);
      }
      if (this.lastState) this.render(this.lastState);
      this._startLoop();
    } else {
      this.wrapEl.classList.add('is-hidden');
    }
  }

  setStaticData(worldLand, modernCountries, nineDash, chinaModernFeature = null) {
    this.worldLand = worldLand;
    this.modernCountries = modernCountries;
    this.nineDash = nineDash;
    this.chinaModernFeature = chinaModernFeature;
  }

  render(state, opts = {}) {
    this.lastState = state;
    if (!this.active || !this.globeMesh) return;
    if (!opts.skipGlobeTexture || !this._hasPaintedTex) {
      paintWorldGlobeTexture(this, state);
      this._hasPaintedTex = true;
    }
    rebuildWorldGlobeOverlays(this, state);
  }

  _bindPointer() {
    this.canvasEl.addEventListener('pointerdown', (e) => {
      this.pointerDown = { x: e.clientX, y: e.clientY };
    });
    this.canvasEl.addEventListener('pointermove', (e) => {
      if (!this.active || e.buttons !== 0) return;
      this._onHover(e);
    });
    this.canvasEl.addEventListener('pointerleave', () => {
      this.cb.onLeavePolity?.();
    });
    this.canvasEl.addEventListener('click', (e) => {
      if (!this.active || !this.pointerDown) return;
      if (Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y) > 6) return;
      this._onClick(e, false);
    });
    this.canvasEl.addEventListener('dblclick', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this._onClick(e, true);
    });
  }

  _onHover(e) {
    const now = performance.now();
    if (this._lastHoverMs && now - this._lastHoverMs < 48) return;
    this._lastHoverMs = now;
    const rect = this.canvasEl.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const mHits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    if (mHits.length > 0) {
      const d = mHits[0].object.userData || {};
      this.canvasEl.style.cursor = 'pointer';
      if (d.kind === 'corridor' && d.corridor) {
        this.cb.onHoverCorridor?.(e, d.corridor);
        return;
      }
      if (d.kind === 'polity-label' && d.feature) {
        this.cb.onHoverPolity?.(e, d.feature, this.lastState?.snapYear ?? 2010);
        return;
      }
    } else if (this.globeMesh && this.cb.onHoverGlobeGeo) {
      const gHits = this.raycaster.intersectObject(this.globeMesh, false);
      if (gHits.length > 0) {
        this.canvasEl.style.cursor = 'pointer';
        this.cb.onHoverGlobeGeo(vec3ToLngLat(gHits[0].point), e);
        return;
      }
      this.canvasEl.style.cursor = 'grab';
    } else {
      this.canvasEl.style.cursor = 'grab';
    }
    this.cb.onLeavePolity?.();
  }

  _onClick(e, isDouble) {
    const rect = this.canvasEl.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    if (!isDouble) {
      const mHits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
      if (mHits.length > 0) {
        const d = mHits[0].object.userData;
        if (d.kind === 'dino') this.cb.onSelectDino?.(d.dino);
        else if (d.kind === 'island') this.cb.onSelectIsland?.(d.island);
        else if (d.kind === 'city') this.cb.onSelectCity(d.city);
        else if (d.kind === 'pass') this.cb.onSelectPass(d.pass);
        else if (d.kind === 'corridor') this.cb.onSelectCorridor?.(d.corridor);
        else if (d.kind === 'polity-label') this.cb.onSelectPolity?.(d.feature);
        else if (d.kind === 'journey-stop') this.cb.onSelectJourneyStop(d.idx);
        return;
      }
    }
    if (!this.globeMesh) return;
    const gHits = this.raycaster.intersectObject(this.globeMesh, false);
    if (!gHits.length) return;
    const coord = vec3ToLngLat(gHits[0].point);
    if (this.lastState && this.lastState.quiz && !this.lastState.quiz.answered) {
      this.cb.onQuizGuess(coord);
    } else if (isDouble) {
      this.cb.onDoubleClickGeo(coord);
    } else {
      this.cb.onGlobePointClick(coord);
    }
  }

  flyToGeo(lng, lat, zoomHint = null, instant = false) {
    const curDist = this.camera.position.distanceTo(this.controls.target);
    const minD = this.controls?.minDistance ?? 12.2;
    const maxD = this.controls?.maxDistance ?? 42;
    const dist =
      zoomHint === null || zoomHint === undefined
        ? Math.max(minD, Math.min(maxD, curDist || 28))
        : Math.max(Math.max(minD, 12.4), Math.min(34, 30 / Math.max(0.9, zoomHint * 0.65)));
    const endPos = lngLatToVec3(lng, lat, dist);
    if (instant) {
      this.controls.target.set(0, 0, 0);
      this.camera.position.copy(endPos);
      this.controls.update();
      return;
    }
    this.tween = { t0: performance.now(), dur: 620, start: this.camera.position.clone(), end: endPos, targetStart: this.controls.target.clone(), targetEnd: new THREE.Vector3(0, 0, 0) };
  }

  resetView() {
    const endPos = lngLatToVec3(78, 24, this._defaultDist || 34);
    this.tween = { t0: performance.now(), dur: 620, start: this.camera.position.clone(), end: endPos, targetStart: this.controls.target.clone(), targetEnd: new THREE.Vector3(0, 0, 0) };
  }

  zoomBy(factor) {
    if (!this.controls || !Number.isFinite(factor) || factor <= 0) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = Math.max(this.controls.minDistance, Math.min(this.controls.maxDistance, offset.length() / factor));
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  getCenterGeo() {
    return vec3ToLngLat(this.camera.position.clone().sub(this.controls.target));
  }

  _idealDefaultDistance(w, h) {
    if (w < 860) return 29;
    const targetR = Math.min(Math.max(360, w - 348), Math.max(320, h - 88)) * 0.485;
    const tanTheta = (targetR / (h * 0.5)) * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const sinTheta = tanTheta / Math.sqrt(1 + tanTheta * tanTheta);
    return Math.max(28, Math.min(39, GLOBE_R / Math.max(0.18, sinTheta)));
  }

  resize() {
    const w = Math.max(320, this.hostEl.clientWidth || 960);
    const h = Math.max(240, this.hostEl.clientHeight || 600);
    this.camera.aspect = w / h;
    this._defaultDist = this._idealDefaultDistance(w, h);
    if (w >= 860) {
      const shiftX = Math.round(Math.min(166, Math.max(124, w * 0.19)));
      this.camera.setViewOffset(w, h, -shiftX, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    if (!this._cameraInitialized && this.camera.position.length() > 0) {
      this.camera.position.setLength(this._defaultDist);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _startLoop() {
    if (this._raf) return;
    const step = (now) => {
      if (!this.active) {
        this._raf = null;
        return;
      }
      this._raf = requestAnimationFrame(step);
      if (this.tween) {
        const u = Math.min(1, (now - this.tween.t0) / this.tween.dur);
        const ease = 1 - Math.pow(1 - u, 3);
        this.camera.position.lerpVectors(this.tween.start, this.tween.end, ease);
        if (this.tween.targetStart && this.tween.targetEnd) {
          this.controls.target.lerpVectors(this.tween.targetStart, this.tween.targetEnd, ease);
        }
        if (u >= 1) this.tween = null;
      }
      const elapsedSec = (now - this.clockStart) * 0.001;
      if (Array.isArray(this.dinoIdleTargets)) {
        for (const dg of this.dinoIdleTargets) {
          dg.userData?.animateIdle?.(elapsedSec);
        }
      }
      if (this.activeArcCurve && this.travelSpark) {
        const t = ((now - this.clockStart) * 0.00032) % 1;
        this.travelSpark.position.copy(this.activeArcCurve.getPoint(t));
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    this._raf = requestAnimationFrame(step);
  }
}
