// Lofted dinosaur heads: superelliptical skull with hinged lower jaw, mouth cavity, glossy eyes,
// nostrils and teeth rows. Rows (fractions of head length): skull [x, halfWidth, up, down, lift];
// jaw [x, depth]. Head-local frame: origin at the occipital joint, +X toward the snout.

import { loftGeometry, sampleKeys, paintGeometry, makeMesh } from './world-dino-geo-loft.mjs?v=20261226';

export const HEAD_SHAPES = Object.freeze({
  theropod: {
    skull: [[-0.14, 0.17, 0.17, 0.17, 0], [0, 0.22, 0.22, 0.17, 0.03], [0.2, 0.22, 0.24, 0.14, 0.05], [0.4, 0.17, 0.21, 0.11, 0.03], [0.62, 0.13, 0.17, 0.09, 0], [0.82, 0.105, 0.13, 0.08, -0.03], [0.96, 0.08, 0.09, 0.07, -0.05], [1.0, 0.03, 0.04, 0.04, -0.055]],
    jaw: [[-0.05, 0.14], [0.2, 0.13], [0.5, 0.09], [0.8, 0.07], [0.97, 0.05]],
    eye: { x: 0.22, r: 0.055 },
    sq: 0.8,
  },
  tyrannosaur: {
    skull: [[-0.14, 0.2, 0.2, 0.2, 0], [0, 0.3, 0.26, 0.2, 0.03], [0.2, 0.3, 0.28, 0.16, 0.05], [0.42, 0.2, 0.24, 0.13, 0.03], [0.65, 0.15, 0.2, 0.11, 0], [0.85, 0.12, 0.15, 0.1, -0.03], [0.97, 0.1, 0.1, 0.09, -0.05], [1.0, 0.04, 0.05, 0.05, -0.055]],
    jaw: [[-0.05, 0.18], [0.2, 0.16], [0.5, 0.12], [0.8, 0.1], [0.97, 0.07]],
    eye: { x: 0.2, r: 0.045 },
    sq: 0.78,
  },
  sauropod: {
    skull: [[-0.2, 0.17, 0.17, 0.17, 0], [0, 0.22, 0.22, 0.16, 0.02], [0.3, 0.22, 0.24, 0.12, 0.03], [0.55, 0.2, 0.17, 0.11, 0], [0.8, 0.19, 0.13, 0.1, -0.03], [0.96, 0.15, 0.1, 0.09, -0.04], [1.0, 0.06, 0.05, 0.05, -0.045]],
    jaw: [[-0.05, 0.1], [0.4, 0.08], [0.95, 0.07]],
    eye: { x: 0.25, r: 0.07 },
    sq: 0.9,
  },
  brachiosaur: {
    skull: [[-0.2, 0.16, 0.16, 0.16, 0], [0, 0.2, 0.2, 0.15, 0.02], [0.28, 0.2, 0.36, 0.12, 0.03], [0.45, 0.19, 0.32, 0.11, 0.01], [0.7, 0.17, 0.15, 0.1, -0.03], [0.95, 0.14, 0.1, 0.09, -0.04], [1.0, 0.06, 0.05, 0.05, -0.045]],
    jaw: [[-0.05, 0.1], [0.4, 0.08], [0.95, 0.07]],
    eye: { x: 0.22, r: 0.065 },
    sq: 0.9,
  },
  prosauropod: {
    skull: [[-0.18, 0.15, 0.15, 0.15, 0], [0, 0.2, 0.2, 0.14, 0.02], [0.25, 0.19, 0.2, 0.11, 0.03], [0.5, 0.14, 0.15, 0.09, 0], [0.78, 0.1, 0.11, 0.075, -0.03], [0.96, 0.07, 0.07, 0.06, -0.045], [1.0, 0.03, 0.03, 0.03, -0.05]],
    jaw: [[-0.05, 0.1], [0.5, 0.07], [0.95, 0.04]],
    eye: { x: 0.24, r: 0.07 },
    sq: 0.9,
  },
  hadrosaur: {
    skull: [[-0.14, 0.15, 0.15, 0.15, 0], [0, 0.2, 0.2, 0.15, 0.02], [0.22, 0.19, 0.2, 0.13, 0.02], [0.45, 0.14, 0.15, 0.1, -0.01], [0.7, 0.13, 0.1, 0.08, -0.04], [0.88, 0.17, 0.075, 0.06, -0.06], [0.98, 0.17, 0.06, 0.05, -0.07], [1.0, 0.11, 0.04, 0.035, -0.07]],
    jaw: [[-0.05, 0.14], [0.3, 0.12], [0.6, 0.08], [0.85, 0.05], [0.95, 0.03]],
    eye: { x: 0.24, r: 0.06 },
    sq: 0.85,
  },
  ceratopsian: {
    skull: [[-0.1, 0.2, 0.2, 0.2, 0], [0.05, 0.24, 0.24, 0.2, 0], [0.3, 0.2, 0.22, 0.17, 0], [0.55, 0.15, 0.2, 0.14, -0.02], [0.78, 0.11, 0.17, 0.12, -0.05], [0.93, 0.07, 0.12, 0.1, -0.09], [1.0, 0.02, 0.04, 0.06, -0.13]],
    jaw: [[-0.02, 0.15], [0.4, 0.13], [0.75, 0.1], [0.92, 0.06]],
    eye: { x: 0.3, r: 0.04 },
    sq: 0.85,
  },
  stegosaur: {
    skull: [[-0.15, 0.15, 0.15, 0.15, 0], [0, 0.18, 0.17, 0.13, 0.01], [0.3, 0.16, 0.16, 0.1, 0.01], [0.6, 0.11, 0.11, 0.08, -0.02], [0.88, 0.07, 0.07, 0.06, -0.04], [1.0, 0.03, 0.03, 0.03, -0.05]],
    jaw: [[-0.05, 0.09], [0.5, 0.06], [0.9, 0.04]],
    eye: { x: 0.26, r: 0.065 },
    sq: 0.9,
  },
  spinosaur: {
    skull: [[-0.12, 0.13, 0.14, 0.14, 0], [0, 0.16, 0.17, 0.12, 0.02], [0.2, 0.14, 0.15, 0.09, 0.02], [0.4, 0.08, 0.09, 0.06, -0.01], [0.65, 0.06, 0.06, 0.05, -0.03], [0.85, 0.065, 0.055, 0.045, -0.04], [0.95, 0.075, 0.05, 0.045, -0.045], [1.0, 0.03, 0.03, 0.03, -0.05]],
    jaw: [[-0.05, 0.09], [0.3, 0.06], [0.7, 0.045], [0.95, 0.04]],
    eye: { x: 0.17, r: 0.045 },
    sq: 0.85,
  },
});

export function skullAt(shape, xf) {
  const [w, up, down, lift] = sampleKeys(shape.skull, xf);
  return { w, up, down, lift, top: lift + up, bottom: lift - down };
}

function lineLoft(THREE, x0, x1, profile, opts) {
  const curve = new THREE.LineCurve3(new THREE.Vector3(x0, 0, 0), new THREE.Vector3(x1, 0, 0));
  return loftGeometry(THREE, curve, profile, opts);
}

// cfg: { type, hl, mats, painter, teeth }
export function buildHead(THREE, cfg) {
  const shape = HEAD_SHAPES[cfg.type] || HEAD_SHAPES.theropod;
  const hl = cfg.hl;
  const { mats, painter } = cfg;
  const group = new THREE.Group();
  group.name = 'dino-head';
  const sk = shape.skull;
  const x0 = sk[0][0];
  const x1 = sk[sk.length - 1][0];

  const skullGeo = lineLoft(
    THREE,
    x0 * hl,
    x1 * hl,
    (u) => {
      const s = skullAt(shape, x0 + (x1 - x0) * u);
      return { w: s.w * hl, up: s.up * hl, down: s.down * hl, lift: s.lift * hl };
    },
    { segments: 48, radial: 22, squareness: shape.sq },
  );
  makeMesh(THREE, paintGeometry(THREE, skullGeo, painter), mats.skinStatic, group).name = 'dino-skull';

  const jk = shape.jaw;
  const j0 = jk[0][0];
  const j1 = jk[jk.length - 1][0];
  const hinge = skullAt(shape, Math.max(0, j0));
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, hinge.bottom * hl, 0);
  group.add(jawPivot);
  const jawGeo = lineLoft(
    THREE,
    j0 * hl,
    j1 * hl,
    (u) => {
      const xf = j0 + (j1 - j0) * u;
      const s = skullAt(shape, xf);
      const d = sampleKeys(jk, xf)[0];
      const tip = Math.min(1, Math.max(0.15, (j1 - xf) / 0.06));
      const top = s.bottom + 0.035;
      return {
        w: s.w * 0.8 * Math.sqrt(tip) * hl,
        up: 0.02 * hl,
        down: d * Math.sqrt(tip) * hl,
        lift: (top - 0.02 - hinge.bottom) * hl,
      };
    },
    { segments: 36, radial: 18, squareness: Math.min(1, shape.sq + 0.1) },
  );
  makeMesh(THREE, paintGeometry(THREE, jawGeo, painter), mats.skinStatic, jawPivot).name = 'dino-jaw';

  const mouthGeo = new THREE.SphereGeometry(1, 16, 8);
  const mid = skullAt(shape, 0.5);
  mouthGeo.scale(0.42 * hl, 0.03 * hl, mid.w * 0.7 * hl);
  mouthGeo.translate(0.5 * hl, (mid.bottom - 0.005) * hl, 0);
  makeMesh(THREE, mouthGeo, mats.mouth, group, false).name = 'dino-mouth';

  const e = shape.eye;
  const es = skullAt(shape, e.x);
  const ey = es.lift + es.up * 0.42;
  const ez = es.w * Math.sqrt(1 - 0.42 * 0.42) * 0.97;
  for (const side of [-1, 1]) {
    const eye = makeMesh(THREE, new THREE.SphereGeometry(e.r * hl, 16, 12), mats.eye, group, false);
    eye.position.set(e.x * hl, ey * hl, side * (ez - e.r * 0.35) * hl);
    eye.name = 'dino-eye';
    const lid = new THREE.SphereGeometry(e.r * 1.25 * hl, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    lid.rotateX(side * -0.35);
    lid.translate(e.x * hl, (ey + e.r * 0.15) * hl, side * (ez - e.r * 0.55) * hl);
    makeMesh(THREE, paintGeometry(THREE, lid, painter), mats.skinStatic, group).name = 'dino-brow';
    const ns = skullAt(shape, 0.9);
    const nostril = new THREE.SphereGeometry(0.03 * hl, 10, 6);
    nostril.scale(1.6, 0.7, 0.8);
    nostril.translate(0.9 * hl, (ns.lift + ns.up * 0.55) * hl, side * ns.w * 0.62 * hl);
    makeMesh(THREE, nostril, mats.mouth, group, false).name = 'dino-nostril';
  }

  if (cfg.teeth) {
    const toothH = (cfg.type === 'tyrannosaur' ? 0.055 : 0.045) * hl;
    const tooth = new THREE.ConeGeometry(toothH * 0.28, toothH, 6);
    tooth.rotateX(Math.PI);
    tooth.translate(0, -toothH * 0.5, 0);
    const xs = [];
    for (let x = 0.32; x <= 0.95; x += 0.055) xs.push(x);
    const inst = new THREE.InstancedMesh(tooth, mats.tooth, xs.length * 2);
    const m = new THREE.Matrix4();
    let k = 0;
    for (const x of xs) {
      const s = skullAt(shape, x);
      const scale = 0.75 + 0.5 * Math.sin(((x - 0.3) / 0.7) * Math.PI);
      for (const side of [-1, 1]) {
        m.makeScale(scale, scale, scale);
        m.setPosition(x * hl, (s.bottom + 0.012) * hl, side * s.w * 0.86 * hl);
        inst.setMatrixAt(k, m);
        k += 1;
      }
    }
    inst.castShadow = false;
    inst.name = 'dino-teeth';
    group.add(inst);
  }

  return { group, jawPivot, shape };
}
