// Reusable single-WebGL-context 360-degree 3D Dinosaur Museum Turntable Inspector
// with side-by-side 1.70m human scale mannequin, OrbitControls, soft-shadowed round plinth and
// bounding-box auto framing (light warm gallery palette with forest-green accent ring).

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import { buildDinosaurMesh, buildHumanScaleMesh } from './world-dino-meshes.mjs?v=20261227';
import { hasDinoModel, hasDinoFossil, swapInDinoModel } from './world-dino-gltf.mjs?v=20261227';

const PLINTH_COLOR = 0xEAE5D9;
const ACCENT_COLOR = 0x244F75;

function gradientTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#F6F3EB');
  g.addColorStop(1, '#ecece6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(30,34,30,0.55)');
  g.addColorStop(0.55, 'rgba(30,34,30,0.22)');
  g.addColorStop(1, 'rgba(30,34,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function disposeTree(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    const m = o.material;
    if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
    else m?.dispose?.();
  });
}

export class DinoTurntableInspector {
  constructor() {
    this.hostEl = null;
    this.currentDino = null;
    this.showHuman = true;
    this.autoRotate = true;
    this.rafId = 0;
    this.startTime = performance.now();
    this.frameBox = new THREE.Box3();

    this._buildDom();
    this._initScene();
  }

  _buildDom() {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'w-dino-stage';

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
    this.spinBtn.textContent = '360° 展台旋转';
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

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'w-dino-chip';
    resetBtn.textContent = '复位视角';
    resetBtn.addEventListener('click', () => this._frameSpecimen());

    this.fossilBtn = document.createElement('button');
    this.fossilBtn.type = 'button';
    this.fossilBtn.className = 'w-dino-chip';
    this.fossilBtn.style.display = 'none';
    this.fossilBtn.title = '切换：复原模型 / 史密森尼博物馆化石扫描';
    this.fossilBtn.addEventListener('click', () => {
      this.fossilMode = !this.fossilMode;
      this._syncFossilBtn();
      this._loadModel();
    });

    this.creditEl = document.createElement('div');
    this.creditEl.className = 'w-dino-credit';
    this.creditEl.style.cssText = 'position:absolute;top:6px;right:10px;font-size:10px;line-height:1.3;color:rgba(60,52,40,0.62);pointer-events:none;letter-spacing:0.02em;';

    btnWrap.append(this.spinBtn, this.humanBtn, resetBtn, this.fossilBtn);
    this.barEl.append(this.scaleBadge, btnWrap);
    this.rootEl.append(this.canvasEl, this.barEl, this.creditEl);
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
    this.scene.background = gradientTexture();

    this.camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.1;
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

    this.fillLight = new THREE.DirectionalLight(0xe4ecf2, 0.55);
    this.scene.add(this.fillLight);

    this.pedestalGroup = new THREE.Group();
    this.scene.add(this.pedestalGroup);

    this.specimenGroup = new THREE.Group();
    this.scene.add(this.specimenGroup);

    this.blobTex = blobTexture();
    this.humanGroup = buildHumanScaleMesh(THREE);
    this.scene.add(this.humanGroup);
  }

  _rebuildPedestal(radiusM, footprint) {
    while (this.pedestalGroup.children.length > 0) {
      const child = this.pedestalGroup.children.pop();
      child.geometry?.dispose?.();
      child.material?.dispose?.();
    }
    const r = Math.max(2.2, radiusM);
    const h = Math.max(0.18, r * 0.07);
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 1.01, h, 128),
      new THREE.MeshStandardMaterial({ color: PLINTH_COLOR, roughness: 0.92, metalness: 0 }),
    );
    plinth.position.y = -h * 0.5;
    plinth.receiveShadow = true;
    this.pedestalGroup.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.955, r * 0.968, 160),
      new THREE.MeshBasicMaterial({ color: ACCENT_COLOR, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.004;
    this.pedestalGroup.add(ring);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.003, r * 1.003, h * 0.12, 128, 1, true),
      new THREE.MeshBasicMaterial({ color: ACCENT_COLOR }),
    );
    band.position.y = -h * 0.22;
    this.pedestalGroup.add(band);

    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, opacity: 0.75 }),
    );
    blob.rotation.x = -Math.PI * 0.5;
    blob.position.set(footprint.x, 0.006, footprint.z);
    blob.scale.set(footprint.w, footprint.d, 1);
    this.pedestalGroup.add(blob);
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
    const tanV = Math.tan(vfov * 0.5) / 1.07;
    const tanH = (Math.tan(vfov * 0.5) * Math.max(0.6, this.camera.aspect)) / 1.05;
    const dir = new THREE.Vector3(0.4, 0.22, 1).normalize();
    const target = new THREE.Vector3(c.x, c.y * 0.82, c.z);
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
    if (this.currentDino?.id !== dino.id) this.fossilMode = false;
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
    this.scaleBadge.textContent = `体长 ${dino.lengthM} m · 高 ${dino.heightM} m · 约 ${dino.massTons} 吨（旁立 1.70 m 人类参照）`;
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
    this.creditEl.textContent = '';
    if (!hasDinoModel(dino, { fossil })) return;
    swapInDinoModel(THREE, root, dino, { fossil, isStale: () => this.activeMesh !== root })
      .then((model) => {
        if (!model || this.activeMesh !== root) return;
        this.creditEl.textContent = model.userData.credit || '';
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
    this._rebuildPedestal(reach * 1.08 + 0.3, { x: dc.x, z: dc.z, w: ds.x * 1.05, d: Math.max(ds.z * 2.2, ds.x * 0.22) });
    this._fitShadow(box.clone().expandByVector(new THREE.Vector3(0.2, 0, 0.2)).union(new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3())));
    if (!keepView) this._frameSpecimen();
  }

  resize() {
    if (!this.hostEl) return;
    const rect = this.rootEl.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width || this.hostEl.clientWidth || 320));
    const h = Math.max(200, Math.floor(rect.height || 228));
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
