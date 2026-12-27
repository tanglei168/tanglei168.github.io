// Reusable single-WebGL-context 360-degree 3D Dinosaur Museum Turntable Inspector
// with side-by-side 1.70m human scale mannequin, 1m/5m ground scale grid, 3D-projected anatomy
// hotspots, OrbitControls, soft-shadowed round plinth and bounding-box auto framing.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import { buildDinosaurMesh, buildHumanScaleMesh } from './world-dino-meshes.mjs?v=20261230';
import { hasDinoModel, hasDinoFossil, swapInDinoModel, swapInHumanScaleModel } from './world-dino-gltf.mjs?v=20261230';
import {
  gradientTexture,
  blobTexture,
  disposeTree,
  rebuildPedestal,
  sampleSpecimenProfile,
  DinoHotspotController,
} from './world-dino-stage-ui.mjs?v=20261230';

export class DinoTurntableInspector {
  constructor() {
    this.hostEl = null;
    this.currentDino = null;
    this.showHuman = true;
    this.showGrid = true;
    this.autoRotate = true;
    this.fossilMode = false;
    this.rafId = 0;
    this.startTime = performance.now();
    this.frameBox = new THREE.Box3();
    this.procProfile = null;
    this.gridGroup = null;

    this.hotspots = new DinoHotspotController(THREE, () => {
      this.autoRotate = false;
      if (this.controls) this.controls.autoRotate = false;
      if (this.spinBtn) this.spinBtn.classList.remove('is-active');
    });

    this._buildDom();
    this._initScene();
  }

  _buildDom() {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'w-dino-widget';

    this.stageEl = document.createElement('div');
    this.stageEl.className = 'w-dino-stage';

    this.canvasEl = document.createElement('canvas');
    this.canvasEl.className = 'w-dino-canvas';
    this.canvasEl.setAttribute('aria-label', '3D 恐龙与 1.70 米人体比例 360 度互动检视台');

    this.barEl = document.createElement('div');
    this.barEl.className = 'w-dino-hud';

    this.scaleBadge = document.createElement('span');
    this.scaleBadge.className = 'w-dino-scale-tag';
    this.scaleBadge.textContent = '1.70m 人体等比例参照';

    const btnWrap = document.createElement('div');
    btnWrap.className = 'w-dino-btns';

    this.spinBtn = document.createElement('button');
    this.spinBtn.type = 'button';
    this.spinBtn.className = 'w-dino-chip is-active';
    this.spinBtn.textContent = '360° 旋转';
    this.spinBtn.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      this.spinBtn.classList.toggle('is-active', this.autoRotate);
    });

    this.humanBtn = document.createElement('button');
    this.humanBtn.type = 'button';
    this.humanBtn.className = 'w-dino-chip is-active';
    this.humanBtn.textContent = '1.70m 人类参照';
    this.humanBtn.addEventListener('click', () => {
      this.showHuman = !this.showHuman;
      if (this.humanGroup) this.humanGroup.visible = this.showHuman;
      this.humanBtn.classList.toggle('is-active', this.showHuman);
    });

    this.gridBtn = document.createElement('button');
    this.gridBtn.type = 'button';
    this.gridBtn.className = 'w-dino-chip is-active';
    this.gridBtn.textContent = '1m 标尺网格';
    this.gridBtn.title = '切换台面 1 米 / 5 米等比例标尺网格';
    this.gridBtn.addEventListener('click', () => {
      this.showGrid = !this.showGrid;
      if (this.gridGroup) this.gridGroup.visible = this.showGrid;
      this.gridBtn.classList.toggle('is-active', this.showGrid);
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'w-dino-chip';
    resetBtn.textContent = '复位视角';
    resetBtn.addEventListener('click', () => this._frameSpecimen());

    this.fossilBtn = document.createElement('button');
    this.fossilBtn.type = 'button';
    this.fossilBtn.className = 'w-dino-chip';
    this.fossilBtn.style.display = 'none';
    this.fossilBtn.title = '切换：复原模型 / 化石骨架';
    this.fossilBtn.addEventListener('click', () => {
      this.fossilMode = !this.fossilMode;
      this._syncFossilBtn();
      this.hotspots.updateAnchors(this.procProfile, this.procProfile, true, this.fossilMode);
      this._loadModel();
    });

    this.creditEl = document.createElement('div');
    this.creditEl.className = 'w-dino-credit';

    btnWrap.append(this.spinBtn, this.humanBtn, this.gridBtn, resetBtn, this.fossilBtn);
    this.barEl.append(this.scaleBadge, btnWrap);
    this.stageEl.append(this.canvasEl, this.hotspots.pinsEl, this.barEl, this.creditEl);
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
    this.controls.autoRotate = true;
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
    this.scene.add(this.pedestalGroup);

    this.specimenGroup = new THREE.Group();
    this.scene.add(this.specimenGroup);

    this.blobTex = blobTexture(THREE);
    this.humanGroup = buildHumanScaleMesh(THREE);
    this.scene.add(this.humanGroup);
    swapInHumanScaleModel(THREE, this.humanGroup)
      .then((m) => {
        if (m && this.currentDino) this._layoutSpecimen(true);
      })
      .catch(() => {});
  }

  _rebuildPedestal(radiusM, footprint) {
    this.gridGroup = rebuildPedestal(THREE, this.pedestalGroup, this.blobTex, radiusM, footprint, this.showGrid);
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
    while (this.specimenGroup.children.length > 0) {
      const old = this.specimenGroup.children[0];
      this.specimenGroup.remove(old);
      disposeTree(old);
    }
    const mesh = buildDinosaurMesh(THREE, dino);
    mesh.userData.setAmbientLift?.(0);
    this.specimenGroup.add(mesh);
    this.activeMesh = mesh;
    this.procProfile = sampleSpecimenProfile(THREE, mesh);
    this.hotspots.setHotspots(dino.hotspots, this.procProfile, this.procProfile, false, this.fossilMode);

    this.scaleBadge.textContent = `体长 ${dino.lengthM} m · 高 ${dino.heightM} m · 约 ${dino.massTons} 吨`;
    const fossilAvail = hasDinoFossil(dino);
    this.fossilBtn.style.display = fossilAvail ? '' : 'none';
    this._syncFossilBtn();
    this._layoutSpecimen();
    this._loadModel();
  }

  _syncFossilBtn() {
    this.fossilBtn.textContent = this.fossilMode ? '化石 / 复原' : '复原 / 化石';
    this.fossilBtn.classList.toggle('is-active', Boolean(this.fossilMode));
    this.fossilBtn.setAttribute('aria-pressed', this.fossilMode ? 'true' : 'false');
  }

  _loadModel() {
    const dino = this.currentDino;
    const root = this.activeMesh;
    const fossil = Boolean(this.fossilMode && hasDinoFossil(dino));
    this.creditEl.textContent = hasDinoModel(dino, { fossil }) ? '' : '模型：古生物解剖参数化复原';
    if (!hasDinoModel(dino, { fossil })) return;
    swapInDinoModel(THREE, root, dino, { fossil, isStale: () => this.activeMesh !== root })
      .then((model) => {
        if (!model || this.activeMesh !== root) return;
        this.creditEl.textContent = model.userData.credit || '';
        const activeProf = sampleSpecimenProfile(THREE, root);
        this.hotspots.updateAnchors(this.procProfile, activeProf, !model.userData.exactAnchors, fossil);
        this._layoutSpecimen();
      })
      .catch(() => {});
  }

  _layoutSpecimen(keepView = false) {
    const mesh = this.activeMesh;
    if (!mesh) return;
    mesh.updateMatrixWorld(true);
    const dinoBox = new THREE.Box3().setFromObject(mesh, true);
    this.humanGroup.position.set(dinoBox.max.x + 0.45, 0, Math.max(0.3, dinoBox.max.z * 0.4));
    this.humanGroup.rotation.y = -0.35;
    this.humanGroup.visible = this.showHuman;

    const box = dinoBox.clone().union(new THREE.Box3().setFromObject(this.humanGroup));
    this.frameBox.copy(box);
    const c = box.getCenter(new THREE.Vector3());
    const reach = Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z));
    const ds = dinoBox.getSize(new THREE.Vector3());
    const dc = dinoBox.getCenter(new THREE.Vector3());
    this._rebuildPedestal(reach * 1.08 + 0.35, { x: dc.x, z: dc.z, w: ds.x * 1.05, d: Math.max(ds.z * 2.2, ds.x * 0.22) });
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

  _startLoop() {
    if (this.rafId) return;
    const tick = (now) => {
      if (!this.rootEl.isConnected) {
        this.rafId = 0;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      if (this.activeMesh?.userData?.animateIdle) {
        this.activeMesh.userData.animateIdle((now - this.startTime) * 0.001);
      }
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
    if (this.rootEl.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
  }
}
