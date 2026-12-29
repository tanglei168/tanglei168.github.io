// Shared forest-palette 3D map pins (YaYaExplore style): slim stem + teardrop head with a
// white collar ring, plus variant accents and a soft pulsing halo, for globe and China sandbox.

import * as THREE from '../vendor/three/three.module.min.js';

export const PIN_COLORS = Object.freeze({
  green: 0x244F75,
  greenDeep: 0x1A1917,
  lime: 0xF3C98B,
  white: 0xffffff,
  ink: 0x1A1917,
  ink3: 0x66625A,
  warn: 0xD48124,
  blue: 0x244F75,
  red: 0xb23a2e,
  route: 0xe84520,
  routeFocus: 0xff5420,
});

// Variant table: head fill, collar ring, top accent dot, relative size, stem height.
const VARIANTS = Object.freeze({
  capital: { head: PIN_COLORS.green, ring: PIN_COLORS.white, dot: PIN_COLORS.lime, size: 1.0, stem: 1.0 },
  city: { head: PIN_COLORS.white, ring: PIN_COLORS.green, dot: PIN_COLORS.green, size: 0.78, stem: 0.8 },
  pass: { head: PIN_COLORS.blue, ring: PIN_COLORS.white, dot: null, size: 0.78, stem: 0.7, diamond: true },
  island: { head: PIN_COLORS.red, ring: PIN_COLORS.white, dot: null, size: 0.82, stem: 0.45, diamond: true },
  milestone: { head: PIN_COLORS.warn, ring: PIN_COLORS.white, dot: 0xfff3e2, size: 0.9, stem: 1.15 },
  'milestone-active': { head: PIN_COLORS.warn, ring: PIN_COLORS.white, dot: 0xfff3e2, size: 1.2, stem: 1.45 },
  stop: { head: PIN_COLORS.route, ring: PIN_COLORS.white, dot: null, size: 0.82, stem: 0.82 },
  'stop-active': { head: PIN_COLORS.routeFocus, ring: PIN_COLORS.white, dot: PIN_COLORS.lime, size: 1.16, stem: 1.22 },
  trace: { head: PIN_COLORS.green, ring: PIN_COLORS.white, dot: PIN_COLORS.lime, size: 1.35, stem: 1.5 },
  guess: { head: PIN_COLORS.warn, ring: PIN_COLORS.white, dot: PIN_COLORS.white, size: 1.2, stem: 1.3 },
  answer: { head: PIN_COLORS.green, ring: PIN_COLORS.white, dot: PIN_COLORS.lime, size: 1.3, stem: 1.4 },
});

// Unit pin metrics (scaled by caller): head radius and stem length in local units.
export const PIN_HEAD_R = 0.075;
export const PIN_STEM_H = 0.17;

function teardropProfile(r, tipDepth, segs = 18) {
  // Profile in XY rotated around Y: tip at y=0, bulb centre at y=tipDepth.
  const c = tipDepth;
  const alpha = Math.asin(Math.min(0.95, r / c));
  const pts = [new THREE.Vector2(0, 0)];
  const start = -Math.PI * 0.5 + alpha;
  for (let i = 0; i <= segs; i += 1) {
    const a = start + ((Math.PI * 0.5 - start) * i) / segs;
    pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), c + r * Math.sin(a)));
  }
  pts[pts.length - 1].x = 0;
  return pts;
}

// One kit per rebuild: shared geometries so dozens of pins stay cheap.
export function createPinKit() {
  const r = PIN_HEAD_R;
  return {
    stem: new THREE.CylinderGeometry(r * 0.13, r * 0.13, 1, 6).translate(0, 0.5, 0),
    drop: new THREE.LatheGeometry(teardropProfile(r, r * 1.9), 22),
    collar: new THREE.TorusGeometry(r * 1.0, r * 0.2, 8, 28).rotateX(Math.PI * 0.5),
    dot: new THREE.SphereGeometry(r * 0.42, 14, 10).scale(1, 0.55, 1),
    diamond: new THREE.OctahedronGeometry(r * 1.05, 0).scale(1, 1.25, 1),
    base: new THREE.CircleGeometry(r * 0.75, 20).rotateX(-Math.PI * 0.5),
    halo: new THREE.RingGeometry(r * 1.4, r * 2.1, 40).rotateX(-Math.PI * 0.5),
    mats: new Map(),
  };
}

function kitMat(kit, color, kind = 'std') {
  const key = `${kind}:${color}`;
  if (!kit.mats.has(key)) {
    const mat =
      kind === 'flat'
        ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.04, emissive: color, emissiveIntensity: 0.28 });
    kit.mats.set(key, mat);
  }
  return kit.mats.get(key).clone();
}

// Builds a pin standing on local +Y (origin = ground contact). userData is copied onto every
// mesh child so non-recursive raycasts against the returned `pickables` keep working.
export function buildMapPin(kit, variant, userData = null) {
  const v = VARIANTS[variant] || VARIANTS.city;
  const group = new THREE.Group();
  const pickables = [];
  const s = v.size;
  const stemH = PIN_STEM_H * v.stem;

  const stem = new THREE.Mesh(kit.stem, kitMat(kit, PIN_COLORS.greenDeep));
  stem.scale.set(s, stemH, s);
  group.add(stem);

  const base = new THREE.Mesh(kit.base, kitMat(kit, PIN_COLORS.greenDeep, 'flat'));
  base.scale.setScalar(s);
  base.position.y = 0.004;
  group.add(base);

  const head = new THREE.Group();
  head.position.y = stemH;
  head.scale.setScalar(s);
  group.add(head);

  let headMesh;
  let topY;
  if (v.diamond) {
    headMesh = new THREE.Mesh(kit.diamond, kitMat(kit, v.head));
    headMesh.position.y = PIN_HEAD_R * 1.3;
    topY = PIN_HEAD_R * 2.6;
    const collar = new THREE.Mesh(kit.collar, kitMat(kit, v.ring));
    collar.position.y = PIN_HEAD_R * 1.3;
    collar.scale.set(1.08, 1, 1.08);
    head.add(collar);
    pickables.push(collar);
  } else {
    headMesh = new THREE.Mesh(kit.drop, kitMat(kit, v.head));
    const bulbY = PIN_HEAD_R * 1.9;
    topY = bulbY + PIN_HEAD_R;
    const collar = new THREE.Mesh(kit.collar, kitMat(kit, v.ring));
    collar.position.y = bulbY;
    head.add(collar);
    pickables.push(collar);
    if (v.dot !== null) {
      const dot = new THREE.Mesh(kit.dot, kitMat(kit, v.dot));
      dot.position.y = topY - PIN_HEAD_R * 0.08;
      head.add(dot);
      pickables.push(dot);
    }
  }
  head.add(headMesh);
  pickables.push(headMesh, stem);

  if (userData) for (const m of pickables) m.userData = userData;
  group.userData.pinTop = stemH + topY * s;
  group.userData.pinVariant = variant;
  return { group, pickables, top: stemH + topY * s };
}

// Flat ground halo ring (pulses via animateHalo) for milestones / active trace.
export function buildHaloRing(kit, color = PIN_COLORS.warn, size = 1) {
  const ring = new THREE.Mesh(kit.halo, kitMat(kit, color, 'flat'));
  ring.scale.setScalar(size);
  ring.position.y = 0.006;
  ring.renderOrder = 2;
  return ring;
}

export function animateHalo(ring, elapsedSec, phase = 0) {
  const raw = (elapsedSec * 0.7 + phase) % 1;
  const t = raw < 0 ? raw + 1 : raw;
  const base = ring.userData.baseScale || 1;
  ring.scale.setScalar(base * (0.8 + t * 1.6));
  ring.material.opacity = 0.62 * (1 - t);
}

// Orients an object so its local +Y aligns with the given unit normal.
const UP = new THREE.Vector3(0, 1, 0);
export function standOnNormal(obj, position, normal) {
  obj.position.copy(position);
  obj.quaternion.setFromUnitVectors(UP, normal);
}

export function disposePinKit(kit) {
  for (const key of ['stem', 'drop', 'collar', 'dot', 'diamond', 'base', 'halo']) kit[key].dispose();
  for (const m of kit.mats.values()) m.dispose();
  kit.mats.clear();
}
