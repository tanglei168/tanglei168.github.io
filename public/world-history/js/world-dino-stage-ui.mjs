// K12 Teaching-Aid Stage Helpers for the 3D Dinosaur Turntable:
// 1. Circularly clipped 1m / 5m Cartesian ground ruler grid with metre scale labels on the plinth.
// 2. 3D-to-2D projected numbered seal-red anatomy hotspot pins + paper-themed teaching callout card,
//    with longitudinal slice remapping so anchors land accurately on both procedural & realistic GLBs.

const SLICE_COUNT = 24;
const PLINTH_COLOR = 0xEAE5D9;
const ACCENT_COLOR = 0x244F75;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function gradientTexture(THREE) {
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

export function blobTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(30,34,30,0.52)');
  g.addColorStop(0.55, 'rgba(30,34,30,0.2)');
  g.addColorStop(1, 'rgba(30,34,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function disposeTree(obj) {
  const sharedAsset = Boolean(obj?.userData?.isModel);
  obj.traverse((o) => {
    if (!sharedAsset) o.geometry?.dispose?.();
    const m = o.material;
    const mats = Array.isArray(m) ? m : m ? [m] : [];
    for (const mat of mats) {
      if (!sharedAsset) mat.map?.dispose?.();
      mat.dispose?.();
    }
  });
}

export function rebuildPedestal(THREE, pedestalGroup, blobTex, radiusM, footprint, showGrid) {
  while (pedestalGroup.children.length > 0) {
    disposeTree(pedestalGroup.children.pop());
  }
  const r = Math.max(2.2, radiusM);
  const h = Math.max(0.18, r * 0.07);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.01, h, 128),
    new THREE.MeshStandardMaterial({ color: PLINTH_COLOR, roughness: 0.92, metalness: 0 }),
  );
  plinth.position.y = -h * 0.5;
  plinth.receiveShadow = true;
  pedestalGroup.add(plinth);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.955, r * 0.968, 160),
    new THREE.MeshBasicMaterial({ color: ACCENT_COLOR, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.004;
  pedestalGroup.add(ring);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.003, r * 1.003, h * 0.12, 128, 1, true),
    new THREE.MeshBasicMaterial({ color: ACCENT_COLOR }),
  );
  band.position.y = -h * 0.22;
  pedestalGroup.add(band);

  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.68 }),
  );
  blob.rotation.x = -Math.PI * 0.5;
  blob.position.set(footprint.x, 0.005, footprint.z);
  blob.scale.set(footprint.w, footprint.d, 1);
  pedestalGroup.add(blob);

  const gridGroup = buildScaleGridGroup(THREE, r);
  gridGroup.visible = showGrid;
  pedestalGroup.add(gridGroup);
  return gridGroup;
}

function makeMeterLabelSprite(THREE, text) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(246, 243, 235, 0.88)';
  ctx.beginPath();
  ctx.roundRect(4, 4, 88, 32, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 79, 117, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#244F75';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 48, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.42), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  return mesh;
}

export function buildScaleGridGroup(THREE, radiusM) {
  const group = new THREE.Group();
  group.name = 'dino-scale-grid-1m';
  const R = Math.max(2.0, radiusM * 0.942);
  const maxK = Math.floor(R);
  const minorPts = [];
  const majorPts = [];

  for (let k = -maxK; k <= maxK; k += 1) {
    const span = Math.sqrt(Math.max(0, R * R - k * k));
    if (span < 0.15) continue;
    const target = k % 5 === 0 ? majorPts : minorPts;
    const y = k % 5 === 0 ? 0.009 : 0.0075;
    target.push(k, y, -span, k, y, span);
    target.push(-span, y, k, span, y, k);
  }

  if (minorPts.length > 0) {
    const gMinor = new THREE.BufferGeometry();
    gMinor.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
    const mMinor = new THREE.LineBasicMaterial({ color: 0xb5ae9e, transparent: true, opacity: 0.55 });
    group.add(new THREE.LineSegments(gMinor, mMinor));
  }

  if (majorPts.length > 0) {
    const gMajor = new THREE.BufferGeometry();
    gMajor.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
    const mMajor = new THREE.LineBasicMaterial({ color: 0x244F75, transparent: true, opacity: 0.72 });
    group.add(new THREE.LineSegments(gMajor, mMajor));
  }

  const labelScale = clamp(R * 0.085, 0.38, 1.15);
  const zFront = Math.min(R * 0.82, Math.max(1.25, R * 0.58));
  const ticks = [1];
  if (maxK >= 5) ticks.push(5);
  if (maxK >= 10) ticks.push(10);
  for (const mVal of ticks) {
    if (mVal * mVal + zFront * zFront > R * R * 0.92) continue;
    const tag = makeMeterLabelSprite(THREE, `${mVal}m`);
    tag.scale.setScalar(labelScale);
    tag.position.set(mVal, 0.012, zFront);
    group.add(tag);
  }
  return group;
}

export function sampleSpecimenProfile(THREE, root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const minX = box.min.x;
  const spanX = Math.max(1e-4, box.max.x - minX);
  const slices = Array.from({ length: SLICE_COUNT }, () => ({
    minY: Infinity,
    maxY: -Infinity,
    maxAbsZ: 0.05,
    count: 0,
  }));

  const v = new THREE.Vector3();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 2400));
    for (let i = 0; i < pos.count; i += step) {
      if (obj.isSkinnedMesh) obj.getVertexPosition(i, v);
      else v.fromBufferAttribute(pos, i);
      v.applyMatrix4(obj.matrixWorld);
      const idx = clamp(Math.floor(((v.x - minX) / spanX) * SLICE_COUNT), 0, SLICE_COUNT - 1);
      const sl = slices[idx];
      if (v.y < sl.minY) sl.minY = v.y;
      if (v.y > sl.maxY) sl.maxY = v.y;
      const az = Math.abs(v.z);
      if (az > sl.maxAbsZ) sl.maxAbsZ = az;
      sl.count += 1;
    }
  });

  for (let i = 0; i < SLICE_COUNT; i += 1) {
    if (slices[i].count === 0) {
      slices[i].minY = box.min.y;
      slices[i].maxY = box.max.y;
      slices[i].maxAbsZ = Math.max(0.1, (box.max.z - box.min.z) * 0.5);
    }
  }
  return { box, slices };
}

function sliceWindow(profile, fx) {
  const center = clamp(Math.floor(fx * SLICE_COUNT), 0, SLICE_COUNT - 1);
  let minY = Infinity;
  let maxY = -Infinity;
  let maxAbsZ = 0.05;
  for (let i = Math.max(0, center - 1); i <= Math.min(SLICE_COUNT - 1, center + 1); i += 1) {
    const s = profile.slices[i];
    if (s.minY < minY) minY = s.minY;
    if (s.maxY > maxY) maxY = s.maxY;
    if (s.maxAbsZ > maxAbsZ) maxAbsZ = s.maxAbsZ;
  }
  return { minY, maxY, maxAbsZ };
}

export class DinoHotspotController {
  constructor(THREE, onInteract) {
    this.THREE = THREE;
    this.onInteract = onInteract;
    this.hotspots = [];
    this.worldAnchors = [];
    this.pinBtns = [];
    this.selectedIndex = 0;
    this.hiddenForFossil = false;
    this.projVec = new THREE.Vector3();

    this.pinsEl = document.createElement('div');
    this.pinsEl.className = 'w-dino-pins';

    this.calloutEl = document.createElement('div');
    this.calloutEl.className = 'w-dino-callout is-hidden';
  }

  setHotspots(hotspots, procProfile, activeProfile, isModel, fossilMode) {
    this.hotspots = Array.isArray(hotspots) ? hotspots : [];
    this.hiddenForFossil = Boolean(fossilMode);
    this.pinsEl.replaceChildren();
    this.pinBtns = [];
    this.worldAnchors = [];

    if (this.hotspots.length === 0 || this.hiddenForFossil) {
      this.pinsEl.classList.add('is-hidden');
      this.calloutEl.classList.add('is-hidden');
      return;
    }

    this.pinsEl.classList.remove('is-hidden');
    for (let i = 0; i < this.hotspots.length; i += 1) {
      const h = this.hotspots[i];
      this.worldAnchors.push(this._remapAnchor(h.anchor, procProfile, activeProfile, isModel));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-dino-pin';
      btn.textContent = String(i + 1);
      btn.title = `${i + 1}. ${h.labelZh}`;
      btn.setAttribute('aria-label', `解剖特征 ${i + 1}：${h.labelZh}`);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (this.onInteract) this.onInteract();
        this.select(this.selectedIndex === i ? -1 : i);
      });
      this.pinsEl.appendChild(btn);
      this.pinBtns.push(btn);
    }

    const nextIdx = this.selectedIndex >= 0 && this.selectedIndex < this.hotspots.length ? this.selectedIndex : 0;
    this.select(nextIdx);
  }

  updateAnchors(procProfile, activeProfile, isModel, fossilMode) {
    this.hiddenForFossil = Boolean(fossilMode);
    if (this.hotspots.length === 0 || this.hiddenForFossil) {
      this.pinsEl.classList.add('is-hidden');
      this.calloutEl.classList.add('is-hidden');
      return;
    }
    this.pinsEl.classList.remove('is-hidden');
    this.calloutEl.classList.remove('is-hidden');
    this.worldAnchors = this.hotspots.map((h) => this._remapAnchor(h.anchor, procProfile, activeProfile, isModel));
    if (this.pinBtns.length !== this.hotspots.length) {
      this.setHotspots(this.hotspots, procProfile, activeProfile, isModel, fossilMode);
    } else {
      this._renderCallout();
    }
  }

  _remapAnchor(anchor, procProfile, activeProfile, isModel) {
    const [ax, ay, az] = anchor;
    if (!isModel || !procProfile || !activeProfile) {
      return new this.THREE.Vector3(ax, ay, az);
    }
    const pBox = procProfile.box;
    const aBox = activeProfile.box;
    const fx = clamp((ax - pBox.min.x) / Math.max(1e-4, pBox.max.x - pBox.min.x), 0.02, 0.98);
    const wx = aBox.min.x + fx * (aBox.max.x - aBox.min.x);
    const pSl = sliceWindow(procProfile, fx);
    const aSl = sliceWindow(activeProfile, fx);
    const fy = clamp((ay - pSl.minY) / Math.max(0.12, pSl.maxY - pSl.minY), 0.05, 0.97);
    const wy = aSl.minY + fy * (aSl.maxY - aSl.minY);
    const fz = clamp(az / Math.max(0.06, pSl.maxAbsZ), -1.05, 1.05);
    const wz = fz * aSl.maxAbsZ;
    return new this.THREE.Vector3(wx, wy, wz);
  }

  select(index) {
    this.selectedIndex = index;
    for (let i = 0; i < this.pinBtns.length; i += 1) {
      const active = i === index;
      this.pinBtns[i].classList.toggle('is-active', active);
      this.pinBtns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    this._renderCallout();
  }

  _renderCallout() {
    this.calloutEl.replaceChildren();
    if (this.hotspots.length === 0 || this.hiddenForFossil) {
      this.calloutEl.classList.add('is-hidden');
      return;
    }
    this.calloutEl.classList.remove('is-hidden');
    if (this.selectedIndex < 0 || this.selectedIndex >= this.hotspots.length) {
      const hint = document.createElement('div');
      hint.className = 'w-dino-callout-hint';
      hint.textContent = '点击序号查看解剖特征';
      this.calloutEl.appendChild(hint);
      return;
    }
    const h = this.hotspots[this.selectedIndex];
    const head = document.createElement('div');
    head.className = 'w-dino-callout-head';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'w-dino-callout-title';

    const num = document.createElement('span');
    num.className = 'w-dino-callout-num';
    num.textContent = String(this.selectedIndex + 1);

    const label = document.createElement('strong');
    label.textContent = h.labelZh;
    titleWrap.append(num, label);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'w-dino-callout-close';
    close.textContent = '×';
    close.setAttribute('aria-label', '收起解剖特征说明');
    close.addEventListener('click', () => this.select(-1));

    head.append(titleWrap, close);
    const body = document.createElement('p');
    body.className = 'w-dino-callout-note';
    body.textContent = h.noteZh;
    this.calloutEl.append(head, body);
  }

  project(camera, stageEl) {
    if (this.hiddenForFossil || this.pinBtns.length === 0) return;
    const w = stageEl.clientWidth || 320;
    const h = stageEl.clientHeight || 260;
    for (let i = 0; i < this.pinBtns.length; i += 1) {
      const btn = this.pinBtns[i];
      const anchor = this.worldAnchors[i];
      if (!anchor) continue;
      this.projVec.copy(anchor).project(camera);
      if (this.projVec.z < -1 || this.projVec.z > 1) {
        btn.style.display = 'none';
        continue;
      }
      const x = clamp((this.projVec.x * 0.5 + 0.5) * w, 16, w - 16);
      const y = clamp((-this.projVec.y * 0.5 + 0.5) * h, 26, h - 44);
      btn.style.display = '';
      btn.style.left = `${x.toFixed(1)}px`;
      btn.style.top = `${y.toFixed(1)}px`;
    }
  }
}
