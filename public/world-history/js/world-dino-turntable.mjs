// Reusable single-WebGL-context 360-degree 3D Dinosaur Museum Turntable Inspector
// with side-by-side 1.70m 3D human scale reference figure, OrbitControls, and metric pedestal rings.

import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/orbit-controls.js';
import { buildDinosaurMesh, buildHumanScaleMesh } from './world-dino-meshes.mjs?v=20261225';

export class DinoTurntableInspector {
  constructor() {
    this.hostEl = null;
    this.currentDino = null;
    this.showHuman = true;
    this.autoRotate = true;
    this.rafId = 0;
    this.startTime = performance.now();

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

    btnWrap.append(this.spinBtn, this.humanBtn, resetBtn);
    this.barEl.append(this.scaleBadge, btnWrap);
    this.rootEl.append(this.canvasEl, this.barEl);
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasEl,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf3eee3);

    this.camera = new THREE.PerspectiveCamera(36, 1.6, 0.2, 180);
    this.controls = new OrbitControls(this.camera, this.canvasEl);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.4;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    const hemi = new THREE.HemisphereLight(0xfff9ee, 0x9b8d78, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
    keyLight.position.set(14, 22, 16);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd2e0ec, 0.65);
    rimLight.position.set(-16, 10, -14);
    this.scene.add(rimLight);

    this.pedestalGroup = new THREE.Group();
    this.scene.add(this.pedestalGroup);

    this.specimenGroup = new THREE.Group();
    this.scene.add(this.specimenGroup);

    this.humanGroup = buildHumanScaleMesh(THREE);
    this.scene.add(this.humanGroup);
  }

  _rebuildPedestal(radiusM) {
    while (this.pedestalGroup.children.length > 0) {
      const child = this.pedestalGroup.children.pop();
      child.geometry?.dispose?.();
      child.material?.dispose?.();
    }
    const r = Math.max(2.4, radiusM);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 1.04, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.85, metalness: 0.04 }),
    );
    disc.position.y = -0.07;
    this.pedestalGroup.add(disc);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xb9ab93, side: THREE.DoubleSide });
    for (const step of [1, 5, 10]) {
      if (step < r * 0.96) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(step - 0.03, step + 0.03, 48), ringMat);
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.y = 0.006;
        this.pedestalGroup.add(ring);
      }
    }
  }

  _frameSpecimen() {
    if (!this.currentDino) return;
    const L = Math.max(2.0, Number(this.currentDino.lengthM) || 8.0);
    const H = Math.max(1.7, Number(this.currentDino.heightM) || 3.2);
    const span = Math.max(L * 0.85, H * 1.52, 3.0);
    this.controls.target.set(0, H * 0.48, 0);
    this.camera.position.set(span * 0.98, H * 0.62 + span * 0.24, span * 1.38);
    this.controls.minDistance = Math.max(1.5, span * 0.45);
    this.controls.maxDistance = Math.max(18, span * 3.2);
    this.controls.update();
  }

  mount(containerEl, dino) {
    if (!containerEl) return;
    this.hostEl = containerEl;
    if (this.rootEl.parentElement !== containerEl) {
      containerEl.innerHTML = '';
      containerEl.appendChild(this.rootEl);
    }
    this.setDinosaur(dino);
    this.resize();
    this._startLoop();
  }

  setDinosaur(dino) {
    if (!dino) return;
    this.currentDino = dino;
    while (this.specimenGroup.children.length > 0) {
      this.specimenGroup.remove(this.specimenGroup.children[0]);
    }
    const mesh = buildDinosaurMesh(THREE, dino);
    this.specimenGroup.add(mesh);
    this.activeMesh = mesh;

    const L = Math.max(1.3, Number(dino.lengthM) || 8.0);
    const zOffset = Math.max(1.15, L * 0.16);
    this.humanGroup.position.set(L * 0.16, 0, zOffset);
    this.humanGroup.visible = this.showHuman;

    this._rebuildPedestal(Math.max(2.6, L * 0.62));
    this.scaleBadge.textContent = `体长 ${dino.lengthM} m · 高 ${dino.heightM} m · 约 ${dino.massTons} 吨（旁立 1.70 m 人类参照）`;
    this._frameSpecimen();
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
