// Museum-quality procedural Three.js dinosaur sculptures & 1.70m human scale reference mannequin.
// Coordinates use real meters (1.0 unit = 1.0 meter, +X forward, +Y up, ground at Y = 0).
// Torso, neck and tail are one continuous lofted mesh (spline spine + elliptical sections);
// head, limbs, ornaments and filament coats are attached per clade body plan.

import { CLADE_PROFILES, profileForClade } from './world-dino-clades.mjs?v=20261226';
import { loftGeometry, sampleKeys, chordParams, paintGeometry, makeMesh } from './world-dino-geo-loft.mjs?v=20261226';
import { makeSkinPainter, makeDinoMaterials, paletteColors } from './world-dino-skin.mjs?v=20261226';
import { createDinoMotion } from './world-dino-motion.mjs?v=20261226';
import { buildLimbPair } from './world-dino-limbs.mjs?v=20261226';
import { buildHead } from './world-dino-head.mjs?v=20261226';
import { addPlates, addThagomizer, addSail, addFrillAndHorns, addHadroCrest, addNasalRidge } from './world-dino-ornaments.mjs?v=20261226';
import { buildFuzzCoat } from './world-dino-feathers.mjs?v=20261226';

function buildBody(THREE, prof, L, detail) {
  const rows = prof.spine.map((r) => [r[0] * L, r[1] * L, 0, r[2] * L, r[3] * L, r[4] * L]);
  const j = rows[rows.length - 1];
  const hl = prof.head.len * L;
  const pc = Math.cos(prof.head.pitch);
  const ps = Math.sin(prof.head.pitch);
  rows.push([j[0] + pc * hl * 0.22, j[1] + ps * hl * 0.22, 0, j[3] * 0.75, j[4] * 0.75, j[5] * 0.75]);
  rows.push([j[0] + pc * hl * 0.4, j[1] + ps * hl * 0.4, 0, j[3] * 0.3, j[4] * 0.3, j[5] * 0.3]);
  const curve = new THREE.CatmullRomCurve3(
    rows.map((r) => new THREE.Vector3(r[0], r[1], 0)),
    false,
    'centripetal',
  );
  const { ts } = chordParams(rows);
  const keys = rows.map((r, i) => [ts[i], r[3], r[4], r[5]]);
  const profile = (u) => {
    const [w, up, down] = sampleKeys(keys, u);
    return { w: Math.max(0.0005, w), up: Math.max(0.0005, up), down: Math.max(0.0005, down), lift: 0 };
  };
  const geo = loftGeometry(THREE, curve, profile, { segments: Math.round(180 * detail), radial: Math.round(26 * Math.sqrt(detail)) });

  const samples = [];
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  for (let i = 0; i <= 240; i += 1) {
    const u = i / 240;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    const pr = profile(u);
    const Nn = new THREE.Vector3(-T.y, T.x, 0).normalize();
    samples.push({ x: P.x, w: pr.w, top: P.clone().addScaledVector(Nn, pr.up * 0.96), center: P.clone(), angle: Math.atan2(T.y, T.x) });
  }
  const spine = {
    at(x) {
      let best = samples[0];
      for (const s of samples) if (Math.abs(s.x - x) < Math.abs(best.x - x)) best = s;
      return { top: best.top.clone(), center: best.center.clone(), angle: best.angle, w: best.w };
    },
  };
  return { geo, spine, rows };
}

function headPainterFor(THREE, dino, prof, L, hl) {
  const mask = prof.head.mask ? (p) => p.x > 0.02 * hl && p.x < 0.42 * hl && Math.abs(p.z) > 0.1 * hl && p.y > -0.02 * hl && p.y < 0.12 * hl : null;
  const base = makeSkinPainter(THREE, prof.palette || dino.palette, { L, hipY: 0, stripes: 0.12, stripeFreq: 30, mask });
  if (prof.head.type !== 'ceratopsian' && prof.head.type !== 'hadrosaur') return base;
  const beak = new THREE.Color(0x3b342c);
  return (out, p, n) => {
    base(out, p, n);
    const t = Math.max(0, Math.min(1, (p.x / hl - 0.86) / 0.06));
    out[0] += (beak.r - out[0]) * t;
    out[1] += (beak.g - out[1]) * t;
    out[2] += (beak.b - out[2]) * t;
  };
}

function buildSpecimen(THREE, dino, prof, L, detail = 1) {
  const palette = prof.palette || dino?.palette || {};
  const root = new THREE.Group();
  const body = buildBody(THREE, prof, L, detail);
  const tailTipX = body.rows[0][0];
  const joint = body.rows[body.rows.length - 3];
  const hipY = prof.hind[0][1] * L;
  const painter = makeSkinPainter(THREE, palette, {
    L,
    hipY,
    stripes: prof.stripes ?? 0.3,
    stripeFreq: prof.stripeFreq ?? 14,
    ringTail: prof.ringTail ? { x0: prof.ringTail.x0 * L, len: prof.ringTail.len * L } : null,
  });

  const mats = makeDinoMaterials(THREE);
  const neckX0 = prof.neckX0 * L;
  const motion = createDinoMotion(THREE, {
    tailX0: -0.06 * L,
    tailLen: Math.abs(tailTipX) - 0.06 * L,
    tailAmp: 0.03 * L,
    tailWave: 2.4,
    neckX0,
    neckLen: Math.max(0.05 * L, joint[0] - neckX0),
    neckAmpY: (prof.motion?.neckAmpY ?? 0.005) * L,
    neckAmpZ: (prof.motion?.neckAmpZ ?? 0.007) * L,
    breathX0: -0.02 * L,
    breathX1: neckX0,
    centerY: body.spine.at(0.08 * L).center.y,
    breathAmp: 0.012,
  });
  motion.patch(mats.skin);
  const swayHorn = motion.patch(mats.horn.clone());

  paintGeometry(THREE, body.geo, painter);
  const bodyMesh = makeMesh(THREE, body.geo, mats.skin, root);
  bodyMesh.name = 'dino-body';
  bodyMesh.customDepthMaterial = motion.depthMaterial;

  const hindStride = prof.quad ? [-0.08, 0.08] : [0.17, -0.11];
  const legs = [];
  const legRoot = new THREE.Group();
  root.add(legRoot);
  const anchorAt = (rows) => body.spine.at(rows[0][0] * L).center.y + 0.01 * L;
  const tuck = (rows, z, flat) => {
    const w = body.spine.at(rows[0][0] * L).w / L;
    const z0 = Math.min(z[0], w - rows[0][2] * flat * 0.55);
    return [z0, Math.min(z[1], z0 + 0.012)];
  };
  buildLimbPair(THREE, legRoot, mats, painter, { detail, rows: prof.hind, z: tuck(prof.hind, prof.hindZ, 0.8), L, foot: prof.foot, isHand: false, flat: 0.8, anchorY: anchorAt(prof.hind) }, hindStride);
  legRoot.children.forEach((m) => {
    if (m.name === 'dino-hindlimb') legs.push(m.geometry);
  });
  if (prof.quad) {
    buildLimbPair(THREE, root, mats, painter, { detail, rows: prof.fore, z: tuck(prof.fore, prof.foreZ, 0.85), L, foot: prof.hand, isHand: true, flat: 0.85, anchorY: anchorAt(prof.fore) }, [0.07, -0.07]);
  } else if (prof.arm) {
    buildLimbPair(THREE, legRoot, mats, painter, { detail, rows: prof.arm, z: tuck(prof.arm, prof.armZ, 0.85), L, foot: prof.hand, isHand: true, flat: 0.85 }, [0.12, -0.05]);
  }
  const arms = legRoot.children.filter((m) => m.name === 'dino-forelimb').map((m) => m.geometry);

  const hl = prof.head.len * L;
  const headPainter = headPainterFor(THREE, dino, prof, L, hl);
  const head = buildHead(THREE, { type: prof.head.type, hl, mats, painter: headPainter, teeth: prof.teeth });
  head.group.position.set(joint[0], joint[1], 0);
  head.group.rotation.z = prof.head.pitch;
  root.add(head.group);

  const ht = prof.head.type;
  if (ht === 'ceratopsian') addFrillAndHorns(THREE, head.group, mats, head.shape, hl, palette, headPainter);
  if (ht === 'hadrosaur') addHadroCrest(THREE, head.group, mats, head.shape, hl, palette);
  if (prof.head.crest) addNasalRidge(THREE, head.group, mats, head.shape, hl, palette, 0.075);
  if (ht === 'theropod' && !prof.head.mask) addNasalRidge(THREE, head.group, mats, head.shape, hl, palette, 0.035);
  if (ht === 'spinosaur') addNasalRidge(THREE, head.group, mats, head.shape, hl, palette, 0.05);
  if (prof.plates) {
    addPlates(THREE, root, mats.skin, body.spine, L, palette);
    addThagomizer(THREE, root, swayHorn, body.spine, L);
  }
  if (prof.sail) addSail(THREE, root, mats.skin, body.spine, L, palette);

  if (prof.feathers) {
    const f = { ...prof.feathers, count: prof.feathers.count * detail };
    const fuzzMat = motion.patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
    const sources = [{ geo: body.geo, count: Math.round(f.count * 0.82), len: f.len * L, width: f.width * L }];
    for (const g of legs) {
      sources.push({ geo: g, count: Math.round(f.count * 0.09), len: f.len * L * 0.75, width: f.width * L, weight: (p) => Math.min(1, Math.max(0, (p.y / hipY - 0.42) * 3)) });
    }
    for (const g of arms) {
      sources.push({ geo: g, count: Math.round(f.count * 0.03), len: f.len * L * 0.8, width: f.width * L, weight: () => 1 });
    }
    root.add(buildFuzzCoat(THREE, sources, fuzzMat, `${dino?.id}-coat`));
    const skull = head.group.getObjectByName('dino-skull');
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    const headFuzz = buildFuzzCoat(
      THREE,
      [{ geo: skull.geometry, count: Math.round(f.count * 0.06), len: f.len * L * 0.5, width: f.width * L * 0.8, weight: (p) => (p.x < 0.3 * hl ? 1 : 0) }],
      headMat,
      `${dino?.id}-head`,
    );
    head.group.add(headFuzz);
  }

  const off = new THREE.Vector3();
  root.userData.animateIdle = (elapsedSec) => {
    const t = Number(elapsedSec) || 0;
    motion.setTime(t);
    motion.offsetAt(joint[0], off);
    head.group.position.set(joint[0] + off.x, joint[1] + off.y, off.z);
    head.group.rotation.z = prof.head.pitch + Math.sin(t * 0.9 + 0.4) * 0.035;
    head.group.rotation.y = -off.z / Math.max(0.5, joint[0] - neckX0) * 1.2;
    head.jawPivot.rotation.z = -0.03 - 0.035 * (0.5 + 0.5 * Math.sin(t * 0.7));
  };
  root.userData.animateIdle(0);
  return root;
}

export function buildDinosaurMesh(THREE, dino) {
  const L = Math.max(1.0, Number(dino?.lengthM) || 8.0);
  const prof = profileForClade(dino?.clade);
  const root = buildSpecimen(THREE, dino, prof, L);
  root.name = `dino-${dino?.id || 'species'}`;
  const anims = [root.userData.animateIdle];
  if (prof.companion === 'sinosauropteryx') {
    const comp = buildSpecimen(THREE, { id: 'sinosauropteryx-companion' }, CLADE_PROFILES.compsognathid, 1.07, 0.5);
    comp.name = 'dino-sinosauropteryx-companion';
    comp.position.set(-L * 0.24, 0, -L * 0.07);
    comp.rotation.y = -0.25;
    root.add(comp);
    anims.push(comp.userData.animateIdle);
  }
  root.userData.dinoId = dino?.id;
  root.userData.lengthM = L;
  root.userData.palette = paletteColors(THREE, dino?.palette);
  root.userData.animateIdle = (elapsedSec) => {
    for (const fn of anims) fn(elapsedSec);
  };
  applyAmbientLift(root, 0.42);
  return root;
}

// Adds albedo-proportional self-illumination to every material in the specimen. Default suits the
// globe's dim ambient+sun rig; the turntable (with its own studio lights) sets it to 0.
function applyAmbientLift(root, initial) {
  const lift = { value: initial };
  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material || seen.has(obj.material)) return;
    const mat = obj.material;
    seen.add(mat);
    const prev = mat.onBeforeCompile;
    const prevKey = mat.customProgramCacheKey?.call(mat) || 'std';
    mat.onBeforeCompile = (shader, renderer) => {
      if (typeof prev === 'function') prev.call(mat, shader, renderer);
      shader.uniforms.uDinoLift = lift;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDinoLift;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uDinoLift;');
    };
    mat.customProgramCacheKey = () => `${prevKey}-lift`;
  });
  root.userData.setAmbientLift = (v) => {
    lift.value = Math.max(0, Number(v) || 0);
  };
}

export function buildHumanScaleMesh(THREE) {
  const group = new THREE.Group();
  group.name = 'human-scale-170cm';
  const mat = new THREE.MeshStandardMaterial({ color: 0x79817b, roughness: 0.62, metalness: 0.02 });
  const add = (geo, x, y, z, rz = 0, rx = 0) => {
    const m = makeMesh(THREE, geo, mat, group);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    return m;
  };
  for (const side of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.068, 0.7, 6, 14), 0, 0.42, side * 0.095, 0, side * 0.02);
    add(new THREE.CapsuleGeometry(0.045, 0.56, 6, 12), 0, 1.07, side * 0.235, 0, side * 0.09);
  }
  const torso = add(new THREE.CapsuleGeometry(0.15, 0.4, 8, 18), 0, 1.13, 0);
  torso.scale.set(0.68, 1, 1);
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), 0, 1.47, 0);
  const head = add(new THREE.SphereGeometry(0.105, 20, 16), 0, 1.585, 0);
  head.scale.set(0.95, 1.08, 0.88);
  group.userData.heightM = 1.7;
  return group;
}
