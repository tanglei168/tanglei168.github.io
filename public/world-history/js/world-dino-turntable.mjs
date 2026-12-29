// Reusable single-WebGL-context 360-degree 3D Dinosaur Museum Turntable Inspector
// with side-by-side 1.70m human scale mannequin, 1m/5m ground scale grid, 3D-projected anatomy
// hotspots, OrbitControls, soft-shadowed round plinth and single-pass cached GLB mounting.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import { buildDinosaurMesh, buildHumanScaleMesh } from './world-dino-meshes.mjs?v=20261245';
import {
  applyHumanModelSync,
  buildCachedDinoModelSync,
  hasCachedDinoModel,
  hasCachedHumanModel,
  hasDinoFossil,
  hasDinoModel,
  loadDinoModel,
  prewarmDinoAssets,
  swapInHumanScaleModel,
} from './world-dino-gltf.mjs?v=20261245';
import {
  gradientTexture,
  blobTexture,
  disposeTree,
  rebuildPedestal,
  sampleSpecimenProfile,
  DinoHotspotController,
  makeDinoChip,
  toggleDinoCardFullscreen,
  bindDinoFullscreenSync,
} from './world-dino-stage-ui.mjs?v=20261245';

export class DinoTurntableInspector {
  constructor() {
    this.hostEl = null;
    this.currentDino = null;
    this.showHuman = true;
    this.showGrid = true;
    this.autoRotate = false;
    this.fossilMode = false;
    this.rafId = 0;
    this.loadSeq = 0;
    this.startTime = performance.now();
    this.frameBox = new THREE.Box3();
    this.procProfileCache = new Map();
    this.gridGroup = null;
    this.humanReadyPromise = null;

    this.hotspots = new DinoHotspotController(THREE, () => {
      this.autoRotate = false;
      if (this.controls) this.controls.autoRotate = false;
      if (this.spinBtn) this.spinBtn.classList.remove('is-active');
    });

    this._buildDom();
    this._initScene();
    bindDinoFullscreenSync(() => this.resizeAndReframe());
  }

  _buildDom() {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'w-dino-widget';
    this.stageEl = document.createElement('div');
    this.stageEl.className = 'w-dino-stage';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.className = 'w-dino-canvas';
    this.canvasEl.setAttribute('aria-label', '3D 恐龙与 1.70 米人体比例 360 度互动检视台');

    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'w-dino-loading is-hidden';
    const loadingPill = document.createElement('span');
    loadingPill.className = 'w-dino-loading-pill';
    loadingPill.textContent = '正在载入 3D 恐龙标本…';
    this.loadingEl.appendChild(loadingPill);

    this.barEl = document.createElement('div');
    this.barEl.className = 'w-dino-hud';
    this.scaleBadge = document.createElement('span');
    this.scaleBadge.className = 'w-dino-scale-tag';
    this.scaleBadge.textContent = '1.70m 人体等比例参照';

    const btnWrap = document.createElement('div');
    btnWrap.className = 'w-dino-btns';

    this.spinBtn = makeDinoChip('360° 旋转', false, () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      this.spinBtn.classList.toggle('is-active', this.autoRotate);
      this.spinBtn.setAttribute('aria-pressed', this.autoRotate ? 'true' : 'false');
    });
    this.humanBtn = makeDinoChip('1.70m 人类参照', true, () => {
      this.showHuman = !this.showHuman;
      if (this.humanGroup) this.humanGroup.visible = this.showHuman;
      this.humanBtn.classList.toggle('is-active', this.showHuman);
    });
    this.gridBtn = makeDinoChip('1m 标尺网格', true, () => {
      this.showGrid = !this.showGrid;
      if (this.gridGroup) this.gridGroup.visible = this.showGrid;
      this.gridBtn.classList.toggle('is-active', this.showGrid);
    }, '切换台面 1 米 / 5 米等比例标尺网格');
    const resetBtn = makeDinoChip('复位视角', false, () => this._frameSpecimen());
    this.fossilBtn = makeDinoChip('复原 / 化石', false, () => {
      this.fossilMode = !this.fossilMode;
      this._syncFossilBtn();
      this._presentCurrentDinosaur();
    }, '切换：复原模型 / 化石骨架');
    this.fossilBtn.style.display = 'none';
    this.fsChip = makeDinoChip('全屏', false, () => this.toggleFullscreen(), '全屏检视 3D 恐龙模型');
    this.fsChip.dataset.dinoFsChip = '1';

    this.creditEl = document.createElement('div');
    this.creditEl.className = 'w-dino-credit';

    btnWrap.append(this.spinBtn, this.humanBtn, this.gridBtn, resetBtn, this.fossilBtn, this.fsChip);
    this.barEl.append(this.scaleBadge, btnWrap);
    this.stageEl.append(this.canvasEl, this.hotspots.pinsEl, this.barEl, this.creditEl, this.loadingEl);
    this.rootEl.append(this.stageEl, this.hotspots.calloutEl);
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvasEl, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = gradientTexture(THREE);

    this.camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.05;
    this.controls.maxPolarAngle = Math.PI * 0.47;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcabb, 1.35));

    this.keyLight = new THREE.DirectionalLight(0xfff6e8, 2.1);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.radius = 3;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight(0xe4ecf2, 0.58);
    this.scene.add(this.fillLight);

    this.pedestalGroup = new THREE.Group();
    this.specimenGroup = new THREE.Group();
    this.humanGroup = new THREE.Group();
    this.scene.add(this.pedestalGroup, this.specimenGroup, this.humanGroup);

    this.blobTex = blobTexture(THREE);
    if (hasCachedHumanModel()) {
      applyHumanModelSync(THREE, this.humanGroup);
      this.humanGroup.userData.ready = true;
    }
  }

  _ensureHumanReady() {
    if (this.humanGroup.userData.ready) return Promise.resolve();
    if (hasCachedHumanModel()) {
      applyHumanModelSync(THREE, this.humanGroup);
      this.humanGroup.userData.ready = true;
      return Promise.resolve();
    }
    if (!this.humanReadyPromise) {
      this.humanReadyPromise = swapInHumanScaleModel(THREE, this.humanGroup)
        .catch(() => null)
        .then((m) => {
          if (!m && this.humanGroup.children.length === 0) {
            this.humanGroup.add(buildHumanScaleMesh(THREE));
          }
          this.humanGroup.userData.ready = true;
        });
    }
    return this.humanReadyPromise;
  }

  _getProcProfile(dino) {
    if (!this.procProfileCache.has(dino.id)) {
      const tmp = buildDinosaurMesh(THREE, dino);
      const prof = sampleSpecimenProfile(THREE, tmp);
      disposeTree(tmp);
      this.procProfileCache.set(dino.id, prof);
    }
    return this.procProfileCache.get(dino.id);
  }

  _clearSpecimens() {
    while (this.specimenGroup.children.length > 0) {
      const old = this.specimenGroup.children[0];
      this.specimenGroup.remove(old);
      disposeTree(old);
    }
    this.activeMesh = null;
  }

  _mountResolvedSpecimen(dino, mesh, fossil) {
    this._clearSpecimens();
    mesh.userData.setAmbientLift?.(0);
    this.specimenGroup.add(mesh);
    this.activeMesh = mesh;

    const isGlb = Boolean(mesh.userData.isModel);
    const remap = Boolean(isGlb && !mesh.userData.exactAnchors);
    const activeProf = sampleSpecimenProfile(THREE, mesh);
    const procProf = remap ? this._getProcProfile(dino) : activeProf;

    this.creditEl.textContent = isGlb ? mesh.userData.credit || '' : '模型：古生物解剖参数化复原';
    this.hotspots.setHotspots(dino.hotspots, procProf, activeProf, remap, fossil);
    this._layoutSpecimen();
    this.loadingEl.classList.add('is-hidden');

    if (hasDinoFossil(dino) && !fossil) prewarmDinoAssets([dino], { includeFossil: true });
  }

  _presentCurrentDinosaur() {
    const dino = this.currentDino;
    if (!dino) return;
    const seq = ++this.loadSeq;
    const fossil = Boolean(this.fossilMode && hasDinoFossil(dino));
    const useGlb = hasDinoModel(dino, { fossil });
    const humanReady = Boolean(this.humanGroup.userData.ready || hasCachedHumanModel());

    if (!useGlb || (hasCachedDinoModel(dino, { fossil }) && humanReady)) {
      if (!this.humanGroup.userData.ready && hasCachedHumanModel()) {
        applyHumanModelSync(THREE, this.humanGroup);
        this.humanGroup.userData.ready = true;
      }
      const mesh = useGlb
        ? buildCachedDinoModelSync(THREE, dino, { fossil }) || buildDinosaurMesh(THREE, dino)
        : buildDinosaurMesh(THREE, dino);
      this._mountResolvedSpecimen(dino, mesh, fossil);
      return;
    }

    this._clearSpecimens();
    this.creditEl.textContent = '';
    this.hotspots.pinsEl.classList.add('is-hidden');
    this.hotspots.calloutEl.classList.add('is-hidden');
    this.loadingEl.classList.remove('is-hidden');

    Promise.all([loadDinoModel(THREE, dino, { fossil }).catch(() => null), this._ensureHumanReady()]).then(([model]) => {
      if (seq !== this.loadSeq) {
        if (model) disposeTree(model);
        return;
      }
      this._mountResolvedSpecimen(dino, model || buildDinosaurMesh(THREE, dino), fossil);
    });
  }

  _fitShadow(box) {
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    const span = Math.max(s.x, s.y, s.z) * 0.75 + 1;
    this.keyLight.target.position.copy(c);
    this.keyLight.position.copy(c).add(new THREE.Vector3(span * 0.55, span * 1.6, span * 0.85));
    const cam = this.keyLight.shadow.camera;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.near = 0.1;
    cam.far = span * 5;
    cam.updateProjectionMatrix();
    this.fillLight.position.copy(c).add(new THREE.Vector3(-span, span * 0.6, -span * 0.8));
  }

  _frameSpecimen() {
    if (!this.currentDino) return;
    const box = this.frameBox;
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const tanV = Math.tan(vfov * 0.5) / 1.35;
    const tanH = (Math.tan(vfov * 0.5) * Math.max(0.6, this.camera.aspect)) / 1.09;
    const dir = new THREE.Vector3(0.4, 0.22, 1).normalize();
    const target = new THREE.Vector3(c.x, c.y * 0.96, c.z);
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
    const up = new THREE.Vector3().crossVectors(dir, right).normalize();
    const p = new THREE.Vector3();
    let dist = s.length() * 0.3;
    for (let i = 0; i < 8; i += 1) {
      p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target);
      const zc = p.dot(dir);
      dist = Math.max(dist, zc + Math.abs(p.dot(right)) / tanH, zc + Math.abs(p.dot(up)) / tanV);
    }
    this.controls.target.copy(target);
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    this.camera.near = Math.max(0.05, dist * 0.02);
    this.camera.far = dist * 6;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = Math.max(1.2, dist * 0.3);
    this.controls.maxDistance = dist * 2.6;
    this.controls.update();
  }

  mount(containerEl, dino) {
    if (!containerEl) return;
    this.hostEl = containerEl;
    if (this.rootEl.parentElement !== containerEl) {
      containerEl.innerHTML = '';
      containerEl.appendChild(this.rootEl);
    }
    this.resize();
    this.setDinosaur(dino);
    this._startLoop();
  }

  setDinosaur(dino) {
    if (!dino) return;
    if (this.currentDino?.id !== dino.id) {
      this.fossilMode = false;
      this.hotspots.selectedIndex = 0;
    }
    this.currentDino = dino;
    this.scaleBadge.textContent = `体长 ${dino.lengthM} m · 高 ${dino.heightM} m · 约 ${dino.massTons} 吨`;
    this.fossilBtn.style.display = hasDinoFossil(dino) ? '' : 'none';
    this._syncFossilBtn();
    this._presentCurrentDinosaur();
  }

  _syncFossilBtn() {
    this.fossilBtn.textContent = this.fossilMode ? '化石 / 复原' : '复原 / 化石';
    this.fossilBtn.classList.toggle('is-active', Boolean(this.fossilMode));
    this.fossilBtn.setAttribute('aria-pressed', this.fossilMode ? 'true' : 'false');
  }

  _layoutSpecimen(keepView = false) {
    const mesh = this.activeMesh;
    if (!mesh) return;
    mesh.updateMatrixWorld(true);
    const dinoBox = new THREE.Box3().setFromObject(mesh, true);
    this.humanGroup.position.set(dinoBox.max.x + 0.45, 0, Math.max(0.3, dinoBox.max.z * 0.4));
    this.humanGroup.rotation.y = -0.35;
    this.humanGroup.visible = this.showHuman;

    const box = this.humanGroup.children.length > 0
      ? dinoBox.clone().union(new THREE.Box3().setFromObject(this.humanGroup))
      : dinoBox.clone();
    this.frameBox.copy(box);
    const c = box.getCenter(new THREE.Vector3());
    const reach = Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z));
    const ds = dinoBox.getSize(new THREE.Vector3());
    const dc = dinoBox.getCenter(new THREE.Vector3());
    this.gridGroup = rebuildPedestal(THREE, this.pedestalGroup, this.blobTex, reach * 1.08 + 0.35, {
      x: dc.x,
      z: dc.z,
      w: ds.x * 1.05,
      d: Math.max(ds.z * 2.2, ds.x * 0.22),
    }, this.showGrid);
    this._fitShadow(box.clone().expandByVector(new THREE.Vector3(0.2, 0, 0.2)).union(new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3())));
    if (!keepView) this._frameSpecimen();
  }

  resize() {
    if (!this.hostEl) return;
    const rect = this.stageEl.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width || this.hostEl.clientWidth || 320));
    const h = Math.max(200, Math.floor(rect.height || 260));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  resizeAndReframe() { this.resize(); this._frameSpecimen(); }
  toggleFullscreen() { return toggleDinoCardFullscreen({ onResize: () => this.resizeAndReframe() }); }

  _startLoop() {
    if (this.rafId) return;
    const tick = (now) => {
      if (!this.rootEl.isConnected) {
        this.rafId = 0;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      this.activeMesh?.userData?.animateIdle?.((now - this.startTime) * 0.001);
      this.controls.update();
      this.hotspots.project(this.camera, this.stageEl);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  unmount() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.rootEl.parentElement) this.rootEl.parentElement.removeChild(this.rootEl);
  }
}
