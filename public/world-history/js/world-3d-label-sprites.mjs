// Crisp CanvasTexture pill labels (YaYa Haoxue style) + Jiangshan classical serif halo sprites
// for distortion-free, collision-resolved 3D Globe polity & corridor typography.

import * as THREE from '../vendor/three/three.module.min.js';
import { compactPolityLabelI18n } from './world-i18n.mjs?v=20261247';

const CJK_RE = /[\u4e00-\u9fff]/;
const SANS_STACK = '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const SERIF_STACK = '"Georgia", "Times New Roman", "Source Han Serif SC", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif';
const HIDDEN_LAYER = 31;

export const LABEL_STYLES = Object.freeze({
  capital: { fill: '#244F75', text: '#ffffff', border: '#ffffff', px: 12.5, weight: 700 },
  city: { fill: '#ffffff', text: '#1A1917', border: '#244F75', px: 11.5, weight: 600 },
  island: { fill: '#ffffff', text: '#b23a2e', border: '#b23a2e', px: 11.5, weight: 700 },
  pass: { fill: '#ffffff', text: '#244F75', border: '#244F75', px: 11, weight: 600 },
  milestone: { fill: '#D48124', text: '#ffffff', border: '#ffffff', px: 12, weight: 700 },
  dino: { fill: '#ffffff', text: '#244F75', border: '#244F75', px: 11.5, weight: 700 },
  'dino-china': { fill: '#D48124', text: '#ffffff', border: '#fff8eb', px: 12, weight: 700 },
  stop: { fill: '#ffffff', text: '#c83218', border: '#e84520', px: 11.5, weight: 700 },
  'stop-active': { fill: '#e84520', text: '#ffffff', border: '#fff8eb', px: 12.5, weight: 700 },
  answer: { fill: '#244F75', text: '#ffffff', border: '#F3C98B', px: 12.5, weight: 700 },
});

const HALO_STYLES = Object.freeze({
  empire: { px: 15.5, weight: 700, fill: '#1c1612', halo: 'rgba(246, 243, 235, 0.96)', haloW: 4.2, track: 1.5 },
  kingdom: { px: 13.5, weight: 700, fill: '#241e18', halo: 'rgba(246, 243, 235, 0.94)', haloW: 3.8, track: 1.0 },
  minor: { px: 12.0, weight: 600, fill: '#332c24', halo: 'rgba(246, 243, 235, 0.92)', haloW: 3.4, track: 0.6 },
  'corridor-road': { px: 11.2, weight: 700, fill: '#7a4610', halo: 'rgba(246, 243, 235, 0.96)', haloW: 3.4, track: 0.6 },
  'corridor-sea': { px: 11.2, weight: 700, fill: '#1b3e5e', halo: 'rgba(246, 243, 235, 0.96)', haloW: 3.4, track: 0.6 },
});

const texCache = new Map();

export function compactPolityMapLabel(name) {
  return compactPolityLabelI18n(name);
}

function pixelRatio() {
  return Math.min(3, Math.max(1.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) * 1.25);
}

function pillTexture(text, styleKey) {
  const key = `pill|${styleKey}|${text}`;
  if (texCache.has(key)) return texCache.get(key);
  const probeEl = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const probe = probeEl && typeof probeEl.getContext === 'function' ? probeEl.getContext('2d') : null;
  if (!probe) {
    const out = { texture: new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat), cssW: 34, cssH: 22 };
    texCache.set(key, out);
    return out;
  }
  const st = LABEL_STYLES[styleKey] || LABEL_STYLES.city;
  const dpr = pixelRatio();
  const font = `${st.weight} ${st.px}px ${SANS_STACK}`;
  probe.font = font;
  const textW = Math.ceil(probe.measureText(text).width);
  const padX = 9;
  const pillH = Math.round(st.px + 11);
  const margin = 5;
  const cssW = textW + padX * 2 + margin * 2;
  const cssH = pillH + margin * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(cssW * dpr);
  cv.height = Math.ceil(cssH * dpr);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const x = margin;
  const y = margin - 1;
  const w = cssW - margin * 2;
  const r = pillH * 0.5;
  ctx.save();
  ctx.shadowColor = 'rgba(26, 25, 23, 0.22)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, pillH, r);
  ctx.fillStyle = st.fill;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, pillH - 2, r - 1);
  ctx.lineWidth = 2;
  ctx.strokeStyle = st.border;
  ctx.stroke();
  ctx.font = font;
  ctx.fillStyle = st.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + pillH * 0.5 + 0.5);
  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const out = { texture, cssW, cssH };
  texCache.set(key, out);
  return out;
}

function serifHaloTexture(text, tierKey) {
  const key = `halo|${tierKey}|${text}`;
  if (texCache.has(key)) return texCache.get(key);
  const probeEl = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const probe = probeEl && typeof probeEl.getContext === 'function' ? probeEl.getContext('2d') : null;
  if (!probe) {
    const out = { texture: new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat), cssW: 48, cssH: 24 };
    texCache.set(key, out);
    return out;
  }
  const st = HALO_STYLES[tierKey] || HALO_STYLES.kingdom;
  const dpr = pixelRatio();
  const font = `${st.weight} ${st.px}px ${SERIF_STACK}`;
  probe.font = font;
  const chars = Array.from(String(text));
  const track = CJK_RE.test(String(text)) ? st.track : st.track * 0.35;
  const glyphWidths = chars.map((ch) => probe.measureText(ch).width);
  const totalW = glyphWidths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * track;
  const padX = 8;
  const padY = 6;
  const cssW = Math.ceil(totalW + padX * 2);
  const cssH = Math.ceil(st.px + padY * 2);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(cssW * dpr);
  cv.height = Math.ceil(cssH * dpr);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = st.haloW;
  ctx.strokeStyle = st.halo;
  ctx.fillStyle = st.fill;

  let cursor = padX;
  const cy = cssH * 0.5 + 0.5;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.strokeText(chars[i], cursor, cy);
    cursor += glyphWidths[i] + track;
  }
  cursor = padX;
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursor, cy);
    cursor += glyphWidths[i] + track;
  }

  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const out = { texture, cssW, cssH };
  texCache.set(key, out);
  return out;
}

export function makePillSprite(text, styleKey, offset = { x: 0, y: 14 }) {
  const str = String(text);
  const { texture, cssW, cssH } = pillTexture(str, styleKey);
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5 - offset.x / cssW, 0.5 - offset.y / cssH);
  sprite.renderOrder = 20;
  return { sprite, cssW, cssH, offset, text: str };
}

export function makeSerifHaloSprite(text, tierKey = 'kingdom', offset = { x: 0, y: 0 }) {
  const str = String(text);
  const { texture, cssW, cssH } = serifHaloTexture(str, tierKey);
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5 - offset.x / cssW, 0.5 - offset.y / cssH);
  sprite.renderOrder = 14;
  return { sprite, cssW, cssH, offset, text: str };
}

function setLayerDeep(obj, visible) {
  obj.traverse((o) => {
    if (visible) o.layers.set(0);
    else o.layers.set(HIDDEN_LAYER);
  });
}

export class GlobeMarkerLayout {
  constructor(globe) {
    this.globe = globe;
    this.items = [];
    this.halos = [];
    this.userData = { animateIdle: (t) => this.update(t) };
    this._v = new THREE.Vector3();
    this._p = new THREE.Vector3();
  }

  add(item) {
    this.items.push(item);
    return item;
  }

  addHalo(ring, phase = 0) {
    this.halos.push({ ring, phase });
  }

  update(elapsedSec) {
    const cam = this.globe.camera;
    const el = this.globe.renderer && this.globe.renderer.domElement;
    const H = (el && el.clientHeight) || 600;
    const W = (el && el.clientWidth) || 900;
    const p11 = cam.projectionMatrix.elements[5] || 2.7;
    const pxToScale = 2 / (p11 * H);
    const camDist = cam.position.length();
    const zoomEq = 30 / (0.65 * Math.max(1, camDist));
    const occupied = [];
    const sorted = this.items.slice().sort((a, b) => b.priority - a.priority);

    for (const it of sorted) {
      this._v.copy(cam.position).sub(it.anchor);
      const d = this._v.length();
      const facing = this._v.dot(it.normal) / Math.max(1e-6, d);
      const front = facing > (it.minFacing ?? 0.2);
      if (it.pin) {
        setLayerDeep(it.pin, front);
        if (front) it.pin.scale.setScalar(Math.max(0.1, Math.min(3.2, (d / 9.5) * (720 / H) * (0.62 + 0.38 * facing))));
      }
      if (!it.label) continue;
      const lab = it.label;
      let show = front && facing > (it.minLabelFacing ?? 0.3) && zoomEq >= (it.minZoom || 0);
      if (show && it.pin) {
        const top = (it.pin.userData.pinTop || 0) * it.pin.scale.x;
        lab.sprite.position.copy(it.anchor).addScaledVector(it.normal, top);
      }
      if (show) {
        this._p.copy(lab.sprite.position).project(cam);
        const sx = (this._p.x * 0.5 + 0.5) * W + lab.offset.x;
        const sy = (-this._p.y * 0.5 + 0.5) * H - lab.offset.y;
        const bw = lab.cssW - 6;
        const bh = lab.cssH - 6;
        const hit = occupied.some((o) => Math.abs(o.x - sx) < (o.w + bw) * 0.5 && Math.abs(o.y - sy) < (o.h + bh) * 0.5);
        if (hit && !it.force) show = false;
        else occupied.push({ x: sx, y: sy, w: bw, h: bh });
      }
      setLayerDeep(lab.sprite, show);
      if (show) lab.sprite.scale.set(lab.cssW * pxToScale, lab.cssH * pxToScale, 1);
    }

    for (const h of this.halos) {
      const t = (elapsedSec * 0.55 + h.phase) % 1;
      const base = h.ring.userData.baseScale || 1;
      h.ring.scale.setScalar(base * (0.7 + t * 1.5));
      h.ring.material.opacity = 0.7 * (1 - t) * (1 - t);
    }
  }
}
