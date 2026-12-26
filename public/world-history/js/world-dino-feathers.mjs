// Filament "dino-fuzz" coat for feathered theropods: thousands of instanced tapered filaments
// scattered area-uniformly over painted surfaces, swept backward and inheriting skin color patterns.

import { makeRng, smoothstep } from './world-dino-geo-loft.mjs?v=20261228';

function triangleTable(geo) {
  const pos = geo.getAttribute('position');
  const idx = geo.index ? geo.index.array : null;
  const triCount = idx ? idx.length / 3 : pos.count / 3;
  const areas = new Float32Array(triCount);
  let total = 0;
  const a = [0, 0, 0];
  const b = [0, 0, 0];
  const c = [0, 0, 0];
  for (let t = 0; t < triCount; t += 1) {
    const ia = idx ? idx[t * 3] : t * 3;
    const ib = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const ic = idx ? idx[t * 3 + 2] : t * 3 + 2;
    for (let k = 0; k < 3; k += 1) {
      a[k] = pos.array[ia * 3 + k];
      b[k] = pos.array[ib * 3 + k];
      c[k] = pos.array[ic * 3 + k];
    }
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    total += Math.sqrt(cx * cx + cy * cy + cz * cz) * 0.5;
    areas[t] = total;
  }
  return { areas, total, idx, triCount };
}

function lerpAttr(attr, ia, ib, ic, u, v, out) {
  const w = 1 - u - v;
  const s = attr.itemSize;
  for (let k = 0; k < 3; k += 1) {
    out[k] = attr.array[ia * s + k] * w + attr.array[ib * s + k] * u + attr.array[ic * s + k] * v;
  }
  return out;
}

// sources: [{ geo, count, len, width, weight(p, n) }] all in the dino root frame (identity transforms).
export function buildFuzzCoat(THREE, sources, material, seed) {
  const rng = makeRng(seed);
  const total = sources.reduce((acc, s) => acc + s.count, 0);
  const cone = new THREE.ConeGeometry(1, 1, 3, 1, true);
  cone.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(cone, material, total);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const D = new THREE.Vector3();
  const col = new THREE.Color();
  const tp = [0, 0, 0];
  const tn = [0, 0, 0];
  const tc = [0, 0, 0];
  let k = 0;
  for (const src of sources) {
    const geo = src.geo;
    const tbl = triangleTable(geo);
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const clr = geo.getAttribute('color');
    let placed = 0;
    let guard = 0;
    while (placed < src.count && guard < src.count * 4) {
      guard += 1;
      const r = rng() * tbl.total;
      let lo = 0;
      let hi = tbl.triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tbl.areas[mid] < r) lo = mid + 1;
        else hi = mid;
      }
      const t = lo;
      const ia = tbl.idx ? tbl.idx[t * 3] : t * 3;
      const ib = tbl.idx ? tbl.idx[t * 3 + 1] : t * 3 + 1;
      const ic = tbl.idx ? tbl.idx[t * 3 + 2] : t * 3 + 2;
      let u = rng();
      let v = rng();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      lerpAttr(pos, ia, ib, ic, u, v, tp);
      lerpAttr(nor, ia, ib, ic, u, v, tn);
      P.set(tp[0], tp[1], tp[2]);
      N.set(tn[0], tn[1], tn[2]).normalize();
      const wgt = src.weight ? src.weight(P, N) : 1;
      if (wgt <= 0 || rng() > wgt) continue;
      const belly = smoothstep(-0.2, -0.85, N.y);
      D.set(-1, -0.3, 0).normalize().addScaledVector(N, 0.3 + rng() * 0.25);
      D.x += (rng() - 0.5) * 0.25;
      D.z += (rng() - 0.5) * 0.25;
      D.normalize();
      q.setFromUnitVectors(Y, D);
      const len = src.len * (0.65 + rng() * 0.7) * (1 - belly * 0.45) * Math.max(0.35, wgt);
      sc.set(src.width * (0.8 + rng() * 0.4), len, src.width * (0.8 + rng() * 0.4));
      P.addScaledVector(N, -src.width * 0.5);
      m.compose(P, q, sc);
      inst.setMatrixAt(k, m);
      if (clr) lerpAttr(clr, ia, ib, ic, u, v, tc);
      else tc[0] = tc[1] = tc[2] = 0.5;
      const j = 0.88 + rng() * 0.22;
      col.setRGB(tc[0] * j, tc[1] * j, tc[2] * j);
      inst.setColorAt(k, col);
      k += 1;
      placed += 1;
    }
  }
  inst.count = k;
  inst.castShadow = false;
  inst.receiveShadow = true;
  inst.name = 'dino-fuzz';
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}
