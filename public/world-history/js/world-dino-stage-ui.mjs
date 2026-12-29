// K12 Teaching-Aid Stage Helpers, Fullscreen Controller & Localization Formatters for 3D Dinosaur Turntable:
// 1. Circularly clipped 1m / 5m Cartesian ground ruler grid with metre scale labels on the plinth.
// 2. 3D-to-2D projected numbered seal-red anatomy hotspot pins + localized teaching callout card.
// 3. Fullscreen 3D inspector toggle + bilingual HUD, scale badge, fossil toggle & CC-BY/IVPP credits.

import { DinoHotspotController as BaseDinoHotspotController } from './world-dino-hotspots.mjs?v=20261247';
import { getWorldLocale, isWorldEn, trUi } from './world-i18n.mjs?v=20261247';

const SLICE_COUNT = 24;
const PLINTH_COLOR = 0xEAE5D9;
const ACCENT_COLOR = 0x244F75;
const SVG_URI = 'http://www.w3.org/2000/svg';
const EXPAND_D = 'M2.5 6.2V2.5h3.7M9.8 2.5h3.7v3.7M13.5 9.8v3.7H9.8M6.2 13.5H2.5V9.8';
const COLLAPSE_D = 'M6.2 2.5v3.7H2.5M13.5 6.2H9.8V2.5M9.8 13.5V9.8h3.7M2.5 9.8h3.7v3.7';
const fsResizeRegistry = new WeakMap();

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const toZhVariant = (str) =>
  getWorldLocale() === 'zh-tw' && typeof globalThis.ZH_HANT_CONV?.toHant === 'function' ? globalThis.ZH_HANT_CONV.toHant(str) : str;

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

export function formatDinoScaleBadge(dino) {
  if (!dino) return trUi('dinoScaleTag');
  if (isWorldEn()) return `Length ${dino.lengthM} m · Height ${dino.heightM} m · ~${dino.massTons} t`;
  return toZhVariant(`体长 ${dino.lengthM} m · 高 ${dino.heightM} m · 约 ${dino.massTons} 吨`);
}

export function formatDinoFossilBtn(fossilMode) {
  if (isWorldEn()) return fossilMode ? 'Fossil / Life' : trUi('dinoFossilBtn');
  return toZhVariant(fossilMode ? '化石 / 复原' : '复原 / 化石');
}

export function formatDinoModelCredit(mesh) {
  if (!mesh?.userData?.isModel) return trUi('dinoProcCredit');
  const raw = String(mesh.userData.credit || '').trim();
  if (!raw) return '';
  if (!isWorldEn()) return toZhVariant(raw);
  const rem = raw.match(/基于\s*([^（]+)\s*（([^）]+)）近缘高模按\s*IVPP\s*骨骼特征改编/);
  if (rem) return `Model: Remodeled after IVPP osteology from ${rem[1].trim()} (${rem[2].trim()})`;
  if (raw.includes('博物馆激光扫描')) return 'Model: SCANOLOGY_3D Museum Laser Scan (CC BY 4.0 · Sketchfab)';
  if (raw.includes('格斗恐龙')) return 'Fossil Scan: sekiri (CC BY 4.0 · Sketchfab · Fighting Dinosaurs: Velociraptor vs. Protoceratops)';
  if (raw.includes('馆藏卧姿骨架')) return 'Fossil Scan: Smithsonian NMNH (CC0 · Resting Skeletal Mount)';
  return raw
    .replace(/^模型：/, 'Model: ').replace(/^化石骨架：/, 'Fossil Skeleton: ').replace(/^化石扫描：/, 'Fossil Scan: ')
    .replace(/（/g, ' (').replace(/）/g, ')');
}

function syncDinoFsBtn(btn, isFs) {
  if (!btn) return;
  const en = isWorldEn();
  btn.classList.toggle('is-active', isFs);
  btn.setAttribute('aria-pressed', isFs ? 'true' : 'false');
  const tip = en
    ? (isFs ? 'Exit fullscreen 3D dinosaur inspector (Esc)' : 'Inspect 3D dinosaur specimen in fullscreen')
    : toZhVariant(isFs ? '退出恐龙 3D 全屏检视（Esc）' : '全屏检视 3D 恐龙模型');
  btn.title = tip;
  btn.setAttribute('aria-label', tip);
  const pathEl = btn.children?.[0]?.children?.[0];
  if (pathEl?.setAttribute) pathEl.setAttribute('d', isFs ? COLLAPSE_D : EXPAND_D);
}

function syncDinoFsControls(doc, isFs) {
  const en = isWorldEn();
  syncDinoFsBtn(doc?.getElementById?.('w-dino-fs-btn'), isFs);
  for (const chip of doc?.querySelectorAll?.('[data-dino-fs-chip]') || []) {
    chip.classList.toggle('is-active', isFs);
    chip.setAttribute('aria-pressed', isFs ? 'true' : 'false');
    chip.textContent = en ? (isFs ? 'Exit Fullscreen' : 'Fullscreen') : toZhVariant(isFs ? '退出全屏' : '全屏');
    chip.title = en
      ? (isFs ? 'Exit fullscreen inspector (Esc)' : 'Inspect 3D dinosaur model in fullscreen')
      : toZhVariant(isFs ? '退出全屏检视（Esc）' : '全屏检视 3D 恐龙模型');
  }
}

export function syncDinoTurntableHudLocale(tt) {
  if (!tt) return;
  const en = isWorldEn();
  tt.canvasEl?.setAttribute(
    'aria-label',
    en ? '3D dinosaur and 1.70m human scale 360-degree interactive turntable' : toZhVariant('3D 恐龙与 1.70 米人体比例 360 度互动检视台'),
  );
  if (tt.loadingPill) tt.loadingPill.textContent = trUi('dinoLoading');
  if (tt.scaleBadge) tt.scaleBadge.textContent = formatDinoScaleBadge(tt.currentDino);
  if (tt.spinBtn) tt.spinBtn.textContent = trUi('dinoSpinBtn');
  if (tt.humanBtn) tt.humanBtn.textContent = trUi('dinoHumanBtn');
  if (tt.gridBtn) {
    tt.gridBtn.textContent = trUi('dinoGridBtn');
    tt.gridBtn.title = en ? 'Toggle 1m / 5m ground scale grid' : toZhVariant('切换台面 1 米 / 5 米等比例标尺网格');
  }
  if (tt.resetBtn) tt.resetBtn.textContent = trUi('dinoResetBtn');
  if (tt.fossilBtn) {
    tt.fossilBtn.textContent = formatDinoFossilBtn(tt.fossilMode);
    tt.fossilBtn.title = en ? 'Toggle life reconstruction / fossil skeleton' : toZhVariant('切换：复原模型 / 化石骨架');
  }
  if (tt.fsChip) {
    const isFs = isDinoCardFullscreen();
    tt.fsChip.textContent = en ? (isFs ? 'Exit Fullscreen' : 'Fullscreen') : toZhVariant(isFs ? '退出全屏' : '全屏');
    tt.fsChip.title = en
      ? (isFs ? 'Exit fullscreen inspector (Esc)' : 'Inspect 3D dinosaur model in fullscreen')
      : toZhVariant(isFs ? '退出全屏检视（Esc）' : '全屏检视 3D 恐龙模型');
  }
  syncDinoFsControls(globalThis.document, isDinoCardFullscreen());
  if (tt.activeMesh && tt.creditEl) tt.creditEl.textContent = formatDinoModelCredit(tt.activeMesh);
}

export class DinoHotspotController extends BaseDinoHotspotController {
  setHotspots(hotspots, procProfile, activeProfile, isModel, fossilMode) {
    super.setHotspots(hotspots, procProfile, activeProfile, isModel, fossilMode);
    if (!isWorldEn()) return;
    for (let i = 0; i < this.pinBtns.length; i += 1) {
      const h = this.hotspots[i];
      if (h) this.pinBtns[i].setAttribute('aria-label', `Anatomy ${i + 1}: ${h.labelZh}`);
    }
  }
  _renderCallout() {
    super._renderCallout();
    const hint = this.calloutEl?.querySelector?.('.w-dino-callout-hint');
    if (hint) hint.textContent = trUi('dinoHotspotHint');
    if (isWorldEn()) this.calloutEl?.querySelector?.('.w-dino-callout-close')?.setAttribute('aria-label', 'Collapse anatomy note');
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
  const screenFits = !win?.screen?.width || (win.screen.width >= (win.innerWidth || 0) && win.screen.height >= (win.innerHeight || 0));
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
      doc.getElementById?.('w-dino-card')?.classList.remove('is-fullscreen');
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

export function gradientTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#F6F3EB'); g.addColorStop(1, '#ecece6');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function blobTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(30,34,30,0.52)'); g.addColorStop(0.55, 'rgba(30,34,30,0.2)'); g.addColorStop(1, 'rgba(30,34,30,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function disposeTree(obj) {
  const sharedAsset = Boolean(obj?.userData?.isModel);
  obj.traverse((o) => {
    if (!sharedAsset) o.geometry?.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const mat of mats) {
      if (!sharedAsset) mat.map?.dispose?.();
      mat.dispose?.();
    }
  });
}

export function rebuildPedestal(THREE, pedestalGroup, blobTex, radiusM, footprint, showGrid) {
  while (pedestalGroup.children.length > 0) disposeTree(pedestalGroup.children.pop());
  const r = Math.max(2.2, radiusM);
  const h = Math.max(0.18, r * 0.07);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.01, h, 128),
    new THREE.MeshStandardMaterial({ color: PLINTH_COLOR, roughness: 0.92, metalness: 0 }),
  );
  plinth.position.y = -h * 0.5;
  plinth.receiveShadow = true;
  pedestalGroup.add(plinth);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.955, r * 0.968, 160), new THREE.MeshBasicMaterial({ color: ACCENT_COLOR, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI * 0.5; ring.position.y = 0.004;
  pedestalGroup.add(ring);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.003, r * 1.003, h * 0.12, 128, 1, true), new THREE.MeshBasicMaterial({ color: ACCENT_COLOR }));
  band.position.y = -h * 0.22;
  pedestalGroup.add(band);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.68 }));
  blob.rotation.x = -Math.PI * 0.5; blob.position.set(footprint.x, 0.005, footprint.z); blob.scale.set(footprint.w, footprint.d, 1);
  pedestalGroup.add(blob);
  const gridGroup = buildScaleGridGroup(THREE, r);
  gridGroup.visible = showGrid;
  pedestalGroup.add(gridGroup);
  return gridGroup;
}

function makeMeterLabelSprite(THREE, text) {
  const c = document.createElement('canvas');
  c.width = 96; c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(246, 243, 235, 0.88)';
  ctx.beginPath(); ctx.roundRect(4, 4, 88, 32, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(36, 79, 117, 0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#244F75'; ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 48, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.42), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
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
    target.push(k, y, -span, k, y, span, -span, y, k, span, y, k);
  }
  if (minorPts.length > 0) {
    const gMinor = new THREE.BufferGeometry();
    gMinor.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
    group.add(new THREE.LineSegments(gMinor, new THREE.LineBasicMaterial({ color: 0xb5ae9e, transparent: true, opacity: 0.55 })));
  }
  if (majorPts.length > 0) {
    const gMajor = new THREE.BufferGeometry();
    gMajor.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
    group.add(new THREE.LineSegments(gMajor, new THREE.LineBasicMaterial({ color: 0x244F75, transparent: true, opacity: 0.72 })));
  }
  const labelScale = clamp(R * 0.085, 0.38, 1.15);
  const zFront = Math.min(R * 0.82, Math.max(1.25, R * 0.58));
  for (const mVal of [1, ...(maxK >= 5 ? [5] : []), ...(maxK >= 10 ? [10] : [])]) {
    if (mVal * mVal + zFront * zFront > R * R * 0.92) continue;
    const tag = makeMeterLabelSprite(THREE, `${mVal}m`);
    tag.scale.setScalar(labelScale); tag.position.set(mVal, 0.012, zFront);
    group.add(tag);
  }
  return group;
}

export function sampleSpecimenProfile(THREE, root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const minX = box.min.x;
  const spanX = Math.max(1e-4, box.max.x - minX);
  const slices = Array.from({ length: SLICE_COUNT }, () => ({ minY: Infinity, maxY: -Infinity, maxAbsZ: 0.05, count: 0 }));
  const v = new THREE.Vector3();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 2400));
    for (let i = 0; i < pos.count; i += step) {
      if (obj.isSkinnedMesh) obj.getVertexPosition(i, v);
      else v.fromBufferAttribute(pos, i);
      v.applyMatrix4(obj.matrixWorld);
      const sl = slices[clamp(Math.floor(((v.x - minX) / spanX) * SLICE_COUNT), 0, SLICE_COUNT - 1)];
      if (v.y < sl.minY) sl.minY = v.y;
      if (v.y > sl.maxY) sl.maxY = v.y;
      const az = Math.abs(v.z);
      if (az > sl.maxAbsZ) sl.maxAbsZ = az;
      sl.count += 1;
    }
  });
  for (const sl of slices) {
    if (sl.count === 0) { sl.minY = box.min.y; sl.maxY = box.max.y; sl.maxAbsZ = Math.max(0.1, (box.max.z - box.min.z) * 0.5); }
  }
  return { box, slices };
}
