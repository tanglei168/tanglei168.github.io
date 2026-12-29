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

export { DinoHotspotController } from './world-dino-hotspots.mjs?v=20261245';

const SVG_URI = 'http://www.w3.org/2000/svg';
const EXPAND_D = 'M2.5 6.2V2.5h3.7M9.8 2.5h3.7v3.7M13.5 9.8v3.7H9.8M6.2 13.5H2.5V9.8';
const COLLAPSE_D = 'M6.2 2.5v3.7H2.5M13.5 6.2H9.8V2.5M9.8 13.5V9.8h3.7M2.5 9.8h3.7v3.7';
const fsResizeRegistry = new WeakMap();

export function makeDinoChip(label, active, onClick, title = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = active ? 'w-dino-chip is-active' : 'w-dino-chip';
  btn.textContent = label;
  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  if (title) btn.title = title;
  btn.addEventListener('click', onClick);
  return btn;
}

function syncDinoFsBtn(btn, isFs) {
  if (!btn) return;
  btn.classList.toggle('is-active', isFs);
  btn.setAttribute('aria-pressed', isFs ? 'true' : 'false');
  const tip = isFs ? '退出恐龙 3D 全屏检视（Esc）' : '全屏检视 3D 恐龙模型';
  btn.title = tip;
  btn.setAttribute('aria-label', tip);
  const pathEl = btn.children?.[0]?.children?.[0];
  if (pathEl?.setAttribute) pathEl.setAttribute('d', isFs ? COLLAPSE_D : EXPAND_D);
}

function syncDinoFsControls(doc, isFs) {
  syncDinoFsBtn(doc?.getElementById?.('w-dino-fs-btn'), isFs);
  const chips = doc?.querySelectorAll?.('[data-dino-fs-chip]') || [];
  for (const chip of chips) {
    chip.classList.toggle('is-active', isFs);
    chip.setAttribute('aria-pressed', isFs ? 'true' : 'false');
    chip.textContent = isFs ? '退出全屏' : '全屏';
    chip.title = isFs ? '退出全屏检视（Esc）' : '全屏检视 3D 恐龙模型';
  }
}

export function createDinoFullscreenBtn(onToggle, doc = globalThis.document) {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.id = 'w-dino-fs-btn';
  btn.className = 'wj-close w-dino-fs-btn';
  const svg = doc.createElementNS(SVG_URI, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('aria-hidden', 'true');
  const path = doc.createElementNS(SVG_URI, 'path');
  path.setAttribute('d', EXPAND_D);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  btn.appendChild(svg);
  btn.addEventListener('click', onToggle);
  const isFs = isDinoCardFullscreen(doc);
  syncDinoFsBtn(btn, isFs);
  syncDinoFsControls(doc, isFs);
  return btn;
}

export function isDinoCardFullscreen(doc = globalThis.document) {
  return Boolean(doc?.getElementById?.('w-dino-card')?.classList?.contains('is-fullscreen'));
}

export function setDinoCardFullscreen(enable, opts = {}) {
  const doc = opts.doc || globalThis.document;
  const card = doc?.getElementById?.('w-dino-card');
  if (!card) return false;
  const next = Boolean(enable);
  card.classList.toggle('is-fullscreen', next);
  doc?.body?.classList?.toggle('is-dino-fullscreen', next);
  syncDinoFsControls(doc, next);
  const win = doc?.defaultView || globalThis.window;
  const screenFits =
    !win?.screen?.width ||
    (win.screen.width >= (win.innerWidth || 0) && win.screen.height >= (win.innerHeight || 0));
  const useNative = opts.nativeFullscreen ?? (!win?.navigator?.webdriver && screenFits);
  if (next) {
    if (useNative && typeof card.requestFullscreen === 'function' && doc.fullscreenElement !== card) {
      Promise.resolve(card.requestFullscreen()).catch(() => null);
    }
  } else if (doc.fullscreenElement === card && typeof doc.exitFullscreen === 'function') {
    Promise.resolve(doc.exitFullscreen()).catch(() => null);
  }
  const cb = opts.onResize || fsResizeRegistry.get(doc);
  if (typeof cb === 'function') {
    cb();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => cb());
  }
  return next;
}

export function toggleDinoCardFullscreen(opts = {}) {
  const doc = opts.doc || globalThis.document;
  return setDinoCardFullscreen(!isDinoCardFullscreen(doc), opts);
}

export function bindDinoFullscreenSync(onResize, doc = globalThis.document) {
  if (!doc || typeof doc.addEventListener !== 'function') return;
  const hadListener = fsResizeRegistry.has(doc);
  fsResizeRegistry.set(doc, onResize);
  if (hadListener) return;
  doc.addEventListener('fullscreenchange', () => {
    const cb = fsResizeRegistry.get(doc);
    if (!doc.fullscreenElement && isDinoCardFullscreen(doc)) {
      const card = doc.getElementById?.('w-dino-card');
      card?.classList.remove('is-fullscreen');
      doc?.body?.classList?.remove('is-dino-fullscreen');
      syncDinoFsControls(doc, false);
    }
    if (typeof cb === 'function') {
      cb();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => cb());
    }
  });
  const win = doc.defaultView || globalThis.window;
  win?.addEventListener?.('resize', () => {
    if (isDinoCardFullscreen(doc)) fsResizeRegistry.get(doc)?.();
  });
}

