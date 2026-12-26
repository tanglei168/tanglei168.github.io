// Clade ornaments for the dinosaur sculptures: stegosaur dorsal plates and thagomizer, spinosaur sail,
// ceratopsian frill and horns, Tsintaosaurus nasal crest and tyrannosauroid nasal ridges.

import { loftGeometry, tubeGeometry, paintGeometry, mergeGeometries, makeMesh } from './world-dino-geo-loft.mjs?v=20261228';
import { makeKeratinPainter } from './world-dino-skin.mjs?v=20261228';
import { skullAt } from './world-dino-head.mjs?v=20261228';

const UP = { x: 0, y: 1, z: 0 };

function tone(THREE, hex, k, mixHex = null, t = 0) {
  const c = new THREE.Color(hex);
  if (mixHex !== null) c.lerp(new THREE.Color(mixHex), t);
  return c.multiplyScalar(k);
}

function extrudeThin(THREE, shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  g.translate(0, 0, -depth * 0.5);
  return g;
}

export function addPlates(THREE, root, mat, spine, L, palette) {
  const geos = [];
  const base = tone(THREE, palette.primary, 0.85);
  const tip = tone(THREE, palette.accent, 0.92, palette.primary, 0.4);
  const n = 17;
  for (let i = 0; i < n; i += 1) {
    const f = i / (n - 1);
    const x = (0.25 - f * 0.66) * L;
    const bump = Math.exp(-(((x / L + 0.03) / 0.2) ** 2));
    const h = L * (0.025 + 0.075 * bump);
    const b = h * 0.95;
    const shape = new THREE.Shape();
    shape.moveTo(-0.5 * b, 0);
    shape.quadraticCurveTo(-0.6 * b, 0.65 * h, 0.08 * b, h);
    shape.quadraticCurveTo(0.6 * b, 0.55 * h, 0.5 * b, 0);
    shape.lineTo(-0.5 * b, 0);
    const g = extrudeThin(THREE, shape, h * 0.035, h * 0.02);
    paintGeometry(THREE, g, makeKeratinPainter(THREE, base, tip, { x: 0, y: 0, z: 0 }, UP, h));
    const side = i % 2 === 0 ? 1 : -1;
    const s = spine.at(x);
    g.rotateX(side * 0.14);
    g.rotateZ(s.angle * 0.8);
    g.translate(s.top.x, s.top.y - h * 0.12, side * L * 0.011);
    geos.push(g);
  }
  makeMesh(THREE, mergeGeometries(THREE, geos), mat, root).name = 'dino-plates';
}

export function addThagomizer(THREE, root, mat, spine, L) {
  const geos = [];
  for (const [xf, back] of [[-0.4, 0.25], [-0.44, 0.45]]) {
    const s = spine.at(xf * L);
    for (const side of [-1, 1]) {
      const dir = new THREE.Vector3(-back, 0.55, side * 0.8).normalize();
      const len = L * 0.075;
      const P = s.top.clone();
      P.y -= L * 0.006;
      const mid = P.clone().addScaledVector(dir, len * 0.5);
      const end = P.clone().addScaledVector(dir, len);
      const g = tubeGeometry(THREE, [[P.x, P.y, P.z, L * 0.009], [mid.x, mid.y, mid.z, L * 0.006], [end.x, end.y, end.z, L * 0.0008]], { radial: 10, segments: 12 });
      paintGeometry(THREE, g, makeKeratinPainter(THREE, 0x6d6150, 0xe6dcc6, P, dir, len));
      geos.push(g);
    }
  }
  makeMesh(THREE, mergeGeometries(THREE, geos), mat, root).name = 'dino-thagomizer';
}

export function addSail(THREE, root, mat, spine, L, palette) {
  // dorsal neural spines up to ~1.65 m on a 15 m animal (Stromer 1915; Ibrahim et al. 2014)
  const xa = -0.12 * L;
  const xb = 0.21 * L;
  const pts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const x = xa + ((xb - xa) * i) / steps;
    pts.push(new THREE.Vector2(x, spine.at(x).top.y - L * 0.012));
  }
  for (let i = steps; i >= 0; i -= 1) {
    const f = i / steps;
    const x = xa + (xb - xa) * f;
    const h = L * 0.11 * Math.pow(Math.sin(Math.PI * f), 0.75) * (0.86 + 0.14 * Math.sin(Math.PI * f * 2 + 0.6));
    pts.push(new THREE.Vector2(x, spine.at(x).top.y + h));
  }
  const g = extrudeThin(THREE, new THREE.Shape(pts), L * 0.004, L * 0.003);
  const base = tone(THREE, palette.primary, 0.9);
  const tip = tone(THREE, palette.accent, 0.9, palette.primary, 0.45);
  const grad = makeKeratinPainter(THREE, base, tip, { x: 0, y: spine.at(0).top.y, z: 0 }, UP, L * 0.11);
  paintGeometry(THREE, g, (out, p, nrm) => {
    grad(out, p, nrm);
    const rib = Math.abs(Math.sin((p.x / L) * Math.PI * 34));
    const k = 0.82 + 0.18 * Math.pow(rib, 0.3);
    out[0] *= k;
    out[1] *= k;
    out[2] *= k;
  });
  makeMesh(THREE, g, mat, root).name = 'dino-sail';
}

// Spinosaurus paddle tail: tall neural spines above and long chevrons below the caudal vertebrae
// make a flexible, fin-like tail (Ibrahim et al. 2020, Nature 581: 67-70).
export function addTailFin(THREE, root, mat, spine, L, palette) {
  const xa = -0.54 * L;
  const xb = -0.1 * L;
  const steps = 32;
  const geos = [];
  for (const [dir, hmax] of [[1, 0.034], [-1, 0.022]]) {
    const pts = [];
    for (let i = 0; i <= steps; i += 1) {
      const x = xa + ((xb - xa) * i) / steps;
      const s = spine.at(x);
      const edge = dir > 0 ? s.top.y : s.center.y - (s.top.y - s.center.y) * 0.85;
      pts.push(new THREE.Vector2(x, edge - dir * L * 0.006));
    }
    for (let i = steps; i >= 0; i -= 1) {
      const f = i / steps;
      const x = xa + (xb - xa) * f;
      const s = spine.at(x);
      const edge = dir > 0 ? s.top.y : s.center.y - (s.top.y - s.center.y) * 0.85;
      const h = L * hmax * Math.sqrt(Math.min(1, f * 6)) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + f * 1.05)), 0.6) * (1 - 0.4 * f);
      pts.push(new THREE.Vector2(x, edge + dir * h));
    }
    geos.push(extrudeThin(THREE, new THREE.Shape(pts), L * 0.003, L * 0.002));
  }
  const g = mergeGeometries(THREE, geos);
  const base = tone(THREE, palette.primary, 0.62);
  const tip = tone(THREE, palette.accent, 0.8, palette.primary, 0.4);
  const grad = makeKeratinPainter(THREE, base, tip, { x: 0, y: spine.at(-0.3 * L).center.y, z: 0 }, UP, L * 0.06);
  paintGeometry(THREE, g, (out, p, nrm) => {
    grad(out, p, nrm);
    const k = 0.86 + 0.14 * Math.pow(Math.abs(Math.sin((p.x / L) * Math.PI * 46)), 0.3);
    out[0] *= k;
    out[1] *= k;
    out[2] *= k;
  });
  makeMesh(THREE, g, mat, root).name = 'dino-tail-fin';
}

function hornGeo(THREE, rows, hl) {
  const m = rows.map((r) => [r[0] * hl, r[1] * hl, r[2] * hl, r[3] * hl]);
  const g = tubeGeometry(THREE, m, { radial: 12, segments: 18 });
  const a = m[0];
  const b = m[m.length - 1];
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  paintGeometry(THREE, g, makeKeratinPainter(THREE, 0x5d5244, 0xeee5d0, { x: a[0], y: a[1], z: a[2] }, dir.normalize(), len));
  return g;
}

export function addFrillAndHorns(THREE, head, mats, shape, hl, palette, painter) {
  const top = skullAt(shape, 0.3).top;
  const geos = [];
  for (const side of [-1, 1]) {
    geos.push(hornGeo(THREE, [[0.27, top - 0.04, side * 0.11, 0.05], [0.36, top + 0.18, side * 0.14, 0.036], [0.55, top + 0.36, side * 0.13, 0.02], [0.74, top + 0.42, side * 0.11, 0.003]], hl));
  }
  const nt = skullAt(shape, 0.82).top;
  geos.push(hornGeo(THREE, [[0.8, nt - 0.03, 0, 0.04], [0.85, nt + 0.08, 0, 0.024], [0.88, nt + 0.15, 0, 0.003]], hl));
  makeMesh(THREE, mergeGeometries(THREE, geos), mats.horn, head).name = 'dino-horns';

  const fw = 0.6 * hl;
  const back = skullAt(shape, 0.08);
  const yb = back.lift + back.up * 0.35;
  const curve = new THREE.CatmullRomCurve3(
    [[0.16, yb - 0.04], [-0.02, yb + 0.17], [-0.2, yb + 0.36], [-0.36, yb + 0.5]].map(([x, y]) => new THREE.Vector3(x * hl, y * hl, 0)),
  );
  const frill = loftGeometry(
    THREE,
    curve,
    (u) => {
      const grow = 0.62 + 0.38 * Math.sin(Math.PI * 0.5 * Math.min(1, u / 0.62));
      const close = u > 0.62 ? Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2)) : 1;
      const scallop = 1 + 0.045 * Math.max(0, Math.sin(u * Math.PI * 11)) * (u > 0.3 ? 1 : 0);
      const th = 0.035 * hl * (1 - 0.45 * u);
      const w = Math.max(0.002 * hl, fw * grow * close * scallop);
      return { w, up: th, down: th, lift: 0, bend: w * 0.32 };
    },
    { segments: 60, radial: 28, squareness: 0.7 },
  );
  const rimA = tone(THREE, palette.primary, 0.95);
  const rimB = tone(THREE, palette.accent, 0.9, palette.primary, 0.3);
  paintGeometry(THREE, frill, (out, p, n, u) => {
    painter(out, p, n);
    const t = Math.max(0, Math.min(1, Math.max((u - 0.45) / 0.5, (Math.abs(p.z) / fw - 0.55) / 0.4)));
    const c = rimA.clone().lerp(rimB, t);
    const k = 0.5;
    out[0] = out[0] * (1 - k) + c.r * k;
    out[1] = out[1] * (1 - k) + c.g * k;
    out[2] = out[2] * (1 - k) + c.b * k;
  });
  makeMesh(THREE, frill, mats.skinStatic, head).name = 'dino-frill';
}

export function addHadroCrest(THREE, head, mats, shape, hl, palette) {
  const t0 = skullAt(shape, 0.42).top;
  const rows = [[0.45, t0 - 0.05, 0, 0.05], [0.38, t0 + 0.24, 0, 0.046], [0.32, t0 + 0.48, 0, 0.042], [0.34, t0 + 0.64, 0, 0.038], [0.42, t0 + 0.7, 0, 0.034]];
  const tube = tubeGeometry(THREE, rows.map((r) => r.map((v) => v * hl)), { radial: 14, segments: 26 });
  const base = tone(THREE, palette.primary, 0.9);
  const tip = tone(THREE, palette.accent, 0.95, palette.primary, 0.25);
  const grad = makeKeratinPainter(THREE, base, tip, { x: 0, y: t0 * hl, z: 0 }, { x: -0.45, y: 0.89, z: 0 }, 0.55 * hl);
  paintGeometry(THREE, tube, grad);
  const fanPts = [
    [0.44, t0 - 0.02],
    [0.37, t0 + 0.26],
    [0.31, t0 + 0.5],
    [0.33, t0 + 0.65],
    [0.24, t0 + 0.6],
    [0.13, t0 + 0.4],
    [0.06, t0 + 0.16],
    [0.04, skullAt(shape, 0.04).top - 0.04],
  ].map(([x, y]) => new THREE.Vector2(x * hl, y * hl));
  const shp = new THREE.Shape();
  shp.moveTo(fanPts[0].x, fanPts[0].y);
  shp.splineThru(fanPts.slice(1));
  shp.lineTo(fanPts[0].x, fanPts[0].y);
  const fan = extrudeThin(THREE, shp, 0.03 * hl, 0.014 * hl);
  paintGeometry(THREE, fan, grad);
  makeMesh(THREE, mergeGeometries(THREE, [tube, fan]), mats.skinStatic, head).name = 'dino-crest';
}

export function addNasalRidge(THREE, head, mats, shape, hl, palette, height) {
  const pts = [];
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const x = 0.3 + f * 0.58;
    pts.push(new THREE.Vector2(x * hl, (skullAt(shape, x).top - 0.025) * hl));
  }
  for (let i = steps; i >= 0; i -= 1) {
    const f = i / steps;
    const x = 0.3 + f * 0.58;
    const h = height * Math.pow(Math.sin(Math.PI * f), 0.6) * (0.8 + 0.2 * Math.abs(Math.sin(f * 21)));
    pts.push(new THREE.Vector2(x * hl, (skullAt(shape, x).top + h) * hl));
  }
  const g = extrudeThin(THREE, new THREE.Shape(pts), 0.018 * hl, 0.01 * hl);
  const base = tone(THREE, palette.primary, 0.8);
  const tip = tone(THREE, palette.accent, 0.85, palette.primary, 0.5);
  paintGeometry(THREE, g, makeKeratinPainter(THREE, base, tip, { x: 0, y: skullAt(shape, 0.6).top * hl, z: 0 }, UP, height * hl));
  makeMesh(THREE, g, mats.skinStatic, head).name = 'dino-nasal-ridge';
}
