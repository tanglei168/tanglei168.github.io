// Naturalistic museum skin painting for procedural dinosaurs: countershading (dark dorsum, pale belly),
// restrained transverse stripes, value-noise mottling, darker distal limbs, and optional ringed tail.

import { smoothstep } from './world-dino-geo-loft.mjs?v=20261227';

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fy = y - yi;
  const fz = z - zi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  let acc = 0;
  for (let dz = 0; dz <= 1; dz += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        const w = (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
        acc += w * hash3(xi + dx, yi + dy, zi + dz);
      }
    }
  }
  return acc;
}

function mixInto(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

export function paletteColors(THREE, palette = {}) {
  const toArr = (hex) => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  return {
    primary: toArr(palette.primary ?? 0x6f5843),
    accent: toArr(palette.accent ?? 0xb87442),
    belly: toArr(palette.belly ?? 0xdcd0bc),
  };
}

// cfg: { L, hipY, stripes, stripeFreq, accentWash, ringTail: { x0, len } | null, mask }
export function makeSkinPainter(THREE, palette, cfg) {
  const pal = paletteColors(THREE, palette);
  for (const key of Object.keys(pal)) {
    const c = pal[key];
    const lum = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
    pal[key] = c.map((v) => v + (lum - v) * 0.18);
  }
  const L = cfg.L;
  const dorsal = pal.primary.map((v) => v * 0.62);
  const stripeCol = pal.primary.map((v, i) => v * 0.55 + pal.accent[i] * 0.05);
  const white = pal.belly.map((v) => Math.min(1, v * 1.08));
  const nScale = 7 / L;
  const fScale = 26 / L;
  const stripeFreq = (cfg.stripeFreq ?? 14) / L;
  const stripes = cfg.stripes ?? 0.35;
  const wash = cfg.accentWash ?? 0.1;
  const tmp = [0, 0, 0];
  return (out, p, n) => {
    const ny = n.y;
    const t = smoothstep(-0.62, 0.18, ny);
    mixInto(out, pal.belly, pal.primary, t);
    const lateral = Math.exp(-((ny - 0.05) ** 2) / 0.06) * wash * t;
    mixInto(out, out, pal.accent, lateral);
    mixInto(out, out, dorsal, smoothstep(0.3, 0.98, ny) * 0.55);
    const warp = valueNoise(p.x * nScale * 0.6, p.y * nScale * 0.6, p.z * nScale * 0.6) * 2.4;
    const band = Math.sin(p.x * stripeFreq * Math.PI * 2 + warp);
    const stripe = smoothstep(0.35, 0.92, band) * stripes * smoothstep(-0.05, 0.55, ny);
    mixInto(out, out, stripeCol, stripe);
    if (cfg.ringTail && p.x < cfg.ringTail.x0) {
      const ph = (cfg.ringTail.x0 - p.x) / cfg.ringTail.len;
      const f = ph - Math.floor(ph);
      const ring = smoothstep(0.38, 0.5, f) * (1 - smoothstep(0.88, 0.99, f));
      mixInto(tmp, out, white, 0.9);
      mixInto(out, out, tmp, ring * smoothstep(0, 0.6, ph));
    }
    if (cfg.mask && cfg.mask(p)) mixInto(out, out, dorsal.map((v) => v * 0.55), 0.75);
    const coarse = valueNoise(p.x * nScale, p.y * nScale, p.z * nScale) - 0.5;
    const fine = valueNoise(p.x * fScale, p.y * fScale, p.z * fScale) - 0.5;
    let bright = 1 + coarse * 0.3 + fine * 0.16;
    if (cfg.hipY) bright *= 1 - (1 - smoothstep(0, cfg.hipY * 0.45, p.y)) * 0.28;
    out[0] *= bright;
    out[1] *= bright;
    out[2] *= bright;
  };
}

export function makeDinoMaterials(THREE) {
  return {
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }),
    skinStatic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }),
    claw: new THREE.MeshStandardMaterial({ color: 0x3f372f, roughness: 0.62, metalness: 0 }),
    horn: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.58, metalness: 0 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x1b130c, roughness: 0.22, metalness: 0 }),
    iris: new THREE.MeshStandardMaterial({ color: 0x9a6a2a, roughness: 0.35, metalness: 0 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x4a2622, roughness: 0.85, metalness: 0 }),
  };
}

// Keratin gradient (dark base to pale tip) painter driven by distance from a base point along an axis.
export function makeKeratinPainter(THREE, baseHex, tipHex, origin, axis, len) {
  const a = new THREE.Color(baseHex);
  const b = new THREE.Color(tipHex);
  const A = [a.r, a.g, a.b];
  const Bc = [b.r, b.g, b.b];
  return (out, p) => {
    const d = (p.x - origin.x) * axis.x + (p.y - origin.y) * axis.y + (p.z - origin.z) * axis.z;
    mixInto(out, A, Bc, smoothstep(0, len, d));
  };
}
