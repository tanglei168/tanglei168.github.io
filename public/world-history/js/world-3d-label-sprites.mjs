// Crisp CanvasTexture pill labels (YaYaExplore style) and a per-frame globe marker layout pass:
// constant on-screen pin size, far-side culling, zoom gating and greedy label de-overlap.

import * as THREE from '../vendor/three/three.module.min.js';

const FONT_STACK = '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const HIDDEN_LAYER = 31;

export const LABEL_STYLES = Object.freeze({
  capital: { fill: '#244F75', text: '#ffffff', border: '#ffffff', px: 12.5, weight: 700 },
  city: { fill: '#ffffff', text: '#1A1917', border: '#244F75', px: 11.5, weight: 600 },
  island: { fill: '#ffffff', text: '#b23a2e', border: '#b23a2e', px: 11.5, weight: 700 },
  pass: { fill: '#ffffff', text: '#244F75', border: '#244F75', px: 11, weight: 600 },
  milestone: { fill: '#D48124', text: '#ffffff', border: '#ffffff', px: 12, weight: 700 },
  stop: { fill: '#1A1917', text: '#ffffff', border: '#ffffff', px: 11.5, weight: 700 },
  'stop-active': { fill: '#244F75', text: '#ffffff', border: '#ffffff', px: 12.5, weight: 700 },
  answer: { fill: '#244F75', text: '#ffffff', border: '#F3C98B', px: 12.5, weight: 700 },
});

const texCache = new Map();

function pixelRatio() {
  return Math.min(3, Math.max(1.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) * 1.25);
}

// Returns { texture, cssW, cssH } where css sizes include the shadow margin.
function pillTexture(text, styleKey) {
  const key = `${styleKey}|${text}`;
  if (texCache.has(key)) return texCache.get(key);
  const st = LABEL_STYLES[styleKey] || LABEL_STYLES.city;
  const dpr = pixelRatio();
  const font = `${st.weight} ${st.px}px ${FONT_STACK}`;
  const probe = document.createElement('canvas').getContext('2d');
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

// Pill sprite with constant screen size (sizeAttenuation off); `offset` = label centre in px
// relative to the anchor (x right, y up). Textures are cached; materials are per sprite.
export function makePillSprite(text, styleKey, offset = { x: 0, y: 14 }) {
  const { texture, cssW, cssH } = pillTexture(String(text), styleKey);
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
  return { sprite, cssW, cssH, offset };
}

function setLayerDeep(obj, visible) {
  obj.traverse((o) => {
    if (visible) o.layers.set(0);
    else o.layers.set(HIDDEN_LAYER);
  });
}

// Per-frame layout for globe markers. Items: { pin, anchor, normal, label, priority, minZoom,
// halo, phase }. Driven by the globe's idle-animation loop hook (userData.animateIdle).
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
      const front = facing > 0.2;
      if (it.pin) {
        setLayerDeep(it.pin, front);
        if (front) it.pin.scale.setScalar(Math.max(0.1, Math.min(3.2, (d / 9.5) * (720 / H) * (0.62 + 0.38 * facing))));
      }
      if (!it.label) continue;
      const lab = it.label;
      let show = front && facing > 0.3 && zoomEq >= (it.minZoom || 0);
      if (show && it.pin) {
        const top = (it.pin.userData.pinTop || 0) * it.pin.scale.x;
        lab.sprite.position.copy(it.anchor).addScaledVector(it.normal, top);
      }
      if (show) {
        this._p.copy(lab.sprite.position).project(cam);
        const sx = (this._p.x * 0.5 + 0.5) * W + lab.offset.x;
        const sy = (-this._p.y * 0.5 + 0.5) * H - lab.offset.y;
        const bw = lab.cssW - 8;
        const bh = lab.cssH - 8;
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
