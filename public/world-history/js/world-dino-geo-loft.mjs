// Organic loft toolkit for procedural dinosaur sculptures:
// spline-swept elliptical cross-section bodies, tapered limb tubes, vertex painting and merging.
// All geometry is built in the dinosaur root frame (meters, +X forward, +Y up, ground Y = 0).

const TAU = Math.PI * 2;

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(a, b, v) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function makeRng(seedText) {
  let h = 2166136261;
  const s = String(seedText || 'dino');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom interpolation of keyed rows [t, v1, v2, ...] (t ascending) at parameter t.
export function sampleKeys(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i += 1;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k3 = keys[Math.min(n - 1, i + 2)];
  const f = (t - k1[0]) / Math.max(1e-6, k2[0] - k1[0]);
  const f2 = f * f;
  const f3 = f2 * f;
  const out = [];
  for (let c = 1; c < k1.length; c += 1) {
    const p0 = k0[c];
    const p1 = k1[c];
    const p2 = k2[c];
    const p3 = k3[c];
    const v = 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (-p0 + 3 * p1 - 3 * p2 + p3) * f3);
    const lo = Math.min(p1, p2);
    const hi = Math.max(p1, p2);
    const pad = (hi - lo) * 0.35 + Math.abs(hi) * 0.02;
    out.push(Math.min(hi + pad, Math.max(lo - pad, v)));
  }
  return out;
}

// Chord-length parameters for a polyline of [x, y, z, ...] rows.
export function chordParams(rows) {
  const ts = [0];
  let acc = 0;
  for (let i = 1; i < rows.length; i += 1) {
    const a = rows[i - 1];
    const b = rows[i];
    acc += Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
    ts.push(acc);
  }
  return { ts: ts.map((v) => v / (acc || 1)), length: acc };
}

// Sweep a superelliptical cross-section along a curve.
// profile(u) -> { w, up, down, lift } (half-width along binormal, top/bottom extents along normal).
export function loftGeometry(THREE, curve, profile, opts = {}) {
  const seg = opts.segments ?? 96;
  const rad = opts.radial ?? 18;
  const ref = opts.ref ?? new THREE.Vector3(0, 0, 1);
  const k = opts.squareness ?? 1;
  const ringVerts = rad;
  const total = (seg + 1) * ringVerts + 2;
  const pos = new Float32Array(total * 3);
  const uArr = new Float32Array(total);
  const T = new THREE.Vector3();
  const B = new THREE.Vector3();
  const N = new THREE.Vector3();
  const P = new THREE.Vector3();
  const ends = [];
  for (let i = 0; i <= seg; i += 1) {
    const u = i / seg;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    B.copy(ref).addScaledVector(T, -ref.dot(T)).normalize();
    N.crossVectors(B, T).normalize();
    const pr = profile(u);
    const lift = pr.lift || 0;
    for (let j = 0; j < rad; j += 1) {
      const a = (TAU * j) / rad;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const ss = Math.sign(s) * Math.pow(Math.abs(s), k);
      const cc = Math.sign(c) * Math.pow(Math.abs(c), k);
      const y = ss * (s >= 0 ? pr.up : pr.down) + lift + (pr.bend || 0) * cc * cc;
      const z = cc * pr.w;
      const idx = i * ringVerts + j;
      pos[idx * 3] = P.x + N.x * y + B.x * z;
      pos[idx * 3 + 1] = P.y + N.y * y + B.y * z;
      pos[idx * 3 + 2] = P.z + N.z * y + B.z * z;
      uArr[idx] = u;
    }
    if (i === 0 || i === seg) {
      const yc = lift;
      ends.push([P.x + N.x * yc, P.y + N.y * yc, P.z + N.z * yc]);
    }
  }
  const cs = (seg + 1) * ringVerts;
  pos.set(ends[0], cs * 3);
  pos.set(ends[1], (cs + 1) * 3);
  uArr[cs] = 0;
  uArr[cs + 1] = 1;
  const index = [];
  for (let i = 0; i < seg; i += 1) {
    for (let j = 0; j < rad; j += 1) {
      const j1 = (j + 1) % rad;
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = i * ringVerts + j1;
      const d = (i + 1) * ringVerts + j1;
      index.push(a, b, c, b, d, c);
    }
  }
  for (let j = 0; j < rad; j += 1) {
    const j1 = (j + 1) % rad;
    index.push(cs, j, j1);
    index.push(cs + 1, seg * ringVerts + j1, seg * ringVerts + j);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.userData.u = uArr;
  return geo;
}

// Smooth tapered tube through joints rows [x, y, z, r] with hemispherical rounded ends.
export function tubeGeometry(THREE, rows, opts = {}) {
  const pts = rows.map((r) => new THREE.Vector3(r[0], r[1], r[2]));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const { ts, length } = chordParams(rows);
  const keys = rows.map((r, i) => [ts[i], r[3]]);
  const flat = opts.flat ?? 1;
  const capA = opts.capStart ?? true;
  const capB = opts.capEnd ?? true;
  const e0 = Math.min(0.45, (rows[0][3] * 0.9) / Math.max(1e-4, length));
  const e1 = Math.min(0.45, (rows[rows.length - 1][3] * 0.9) / Math.max(1e-4, length));
  const profile = (u) => {
    let r = sampleKeys(keys, u)[0];
    if (capA && u < e0) r *= Math.sqrt(Math.max(0, 1 - (1 - u / e0) ** 2));
    if (capB && u > 1 - e1) r *= Math.sqrt(Math.max(0, 1 - (1 - (1 - u) / e1) ** 2));
    return { w: r * flat, up: r, down: r, lift: 0 };
  };
  return loftGeometry(THREE, curve, profile, {
    segments: opts.segments ?? Math.max(10, Math.round(rows.length * 7)),
    radial: opts.radial ?? 12,
    ref: opts.ref,
  });
}

// Bake a per-vertex color attribute: fn(out[3], position, normal, u) writes linear RGB.
export function paintGeometry(THREE, geo, fn) {
  const p = geo.getAttribute('position');
  const n = geo.getAttribute('normal');
  const uArr = geo.userData.u;
  const col = new Float32Array(p.count * 3);
  const P = new THREE.Vector3();
  const Nn = new THREE.Vector3(0, 1, 0);
  const out = [0, 0, 0];
  for (let i = 0; i < p.count; i += 1) {
    P.fromBufferAttribute(p, i);
    if (n) Nn.fromBufferAttribute(n, i);
    fn(out, P, Nn, uArr ? uArr[i] : 0);
    col[i * 3] = out[0];
    col[i * 3 + 1] = out[1];
    col[i * 3 + 2] = out[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// Merge geometries (position/normal/color) into one non-indexed BufferGeometry.
export function mergeGeometries(THREE, geos) {
  const parts = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  for (const g of parts) count += g.getAttribute('position').count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3).fill(1);
  let off = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    pos.set(p.array, off * 3);
    nor.set(g.getAttribute('normal').array, off * 3);
    const c = g.getAttribute('color');
    if (c) col.set(c.array.subarray(0, p.count * 3), off * 3);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

export function makeMesh(THREE, geo, mat, parent, shadow = true) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}
