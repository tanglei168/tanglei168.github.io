// Tapered multi-segment dinosaur limbs: thigh-shin-metatarsus tubes with stride posing,
// bird-like toes with curved talons, blunt hooves, columnar sauropod pads and clawed hands.

import { tubeGeometry, paintGeometry, mergeGeometries, makeMesh, smoothstep } from './world-dino-geo-loft.mjs?v=20261228';

function toMeters(rows, zr, side, L) {
  const n = rows.length - 1;
  return rows.map((r, i) => [r[0] * L, r[1] * L, side * (zr[0] + (zr[1] - zr[0]) * (i / n)) * L, r[2] * L]);
}

// Rotate the limb about its proximal joint (stride) and re-plant the distal end at its original height.
function applyStride(rows, ang) {
  if (!ang) return rows;
  const [hx, hy] = rows[0];
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const targetY = rows[rows.length - 1][1];
  const out = rows.map((r) => {
    const dx = r[0] - hx;
    const dy = r[1] - hy;
    return [hx + dx * c - dy * s, hy + dx * s + dy * c, r[2], r[3]];
  });
  const dy = targetY - out[out.length - 1][1];
  const n = out.length - 1;
  return out.map((r, i) => [r[0], r[1] + dy * smoothstep(0.25, 1, i / n), r[2], r[3]]);
}

// `bend` is the flexion direction the claw curves toward (ground for toes, palm for hands).
function clawGeo(THREE, P, dir, h, r, bend = null) {
  const down = bend || new THREE.Vector3(0, -1, 0);
  const a = P.clone();
  const b = P.clone().addScaledVector(dir, h * 0.5).addScaledVector(down, h * 0.12);
  const c = P.clone().addScaledVector(dir, h).addScaledVector(down, h * 0.4);
  return tubeGeometry(
    THREE,
    [
      [a.x, a.y, a.z, r],
      [b.x, b.y, b.z, r * 0.62],
      [c.x, c.y, c.z, r * 0.12],
    ],
    { radial: 8, segments: 9 },
  );
}

function nailGeo(THREE, P, r) {
  const g = new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
  g.scale(1.25, 0.9, 1.15);
  g.translate(P.x, P.y, P.z);
  return g;
}

function digitRows(B, dir, len, r, groundY, drop) {
  const rows = [];
  const fr = [0, 0.4, 0.75, 1];
  const rr = [1.15, 1, 0.82, 0.62];
  for (let i = 0; i < fr.length; i += 1) {
    const f = fr[i];
    const y = drop ? B.y + (groundY - B.y) * Math.sqrt(f) : B.y + dir.y * len * f;
    rows.push([B.x + dir.x * len * f, y, B.z + dir.z * len * f, r * rr[i]]);
  }
  return rows;
}

function buildDigits(THREE, B, cfg, L, side, isHand) {
  const toes = [];
  const claws = [];
  const kind = cfg.kind;
  const len = (cfg.len || 0.04) * L;
  const r = (cfg.r || 0.008) * L;
  const spread = kind === 'claw2' ? [-0.18, 0.18] : [-0.4, 0, 0.4];
  // Theropod and early sauropodomorph hands could not pronate: the palm faces the body midline
  // ("clapping" pose), so digits fan fore-aft in a vertical plane and claws flex medially.
  const palm = new THREE.Vector3(0, -0.25, -side).normalize();
  for (const yaw of spread) {
    const outer = Math.abs(yaw) > 0.3 ? 0.8 : 1;
    const a = 0.35 + yaw * 0.85;
    const dir = isHand
      ? new THREE.Vector3(Math.sin(a), -Math.cos(a), -side * 0.12).normalize()
      : new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    const dl = len * outer;
    const rows = digitRows(B, dir, dl, r, r * 0.85, !isHand);
    toes.push(tubeGeometry(THREE, rows, { radial: 10, segments: 14 }));
    const tip = rows[rows.length - 1];
    const T = new THREE.Vector3(tip[0], tip[1], tip[2]);
    if (kind === 'hoof') {
      claws.push(nailGeo(THREE, T.addScaledVector(dir, r * 0.2), r * 0.95));
    } else {
      const cdir = dir.clone();
      if (!isHand) cdir.y = -0.25;
      claws.push(clawGeo(THREE, T, cdir.normalize(), isHand ? len * 0.55 : len * 0.42, r * 0.62, isHand ? palm : null));
    }
  }
  if (kind === 'thumb') {
    const dir = new THREE.Vector3(0.45, -0.55, -side * 0.7).normalize();
    const rows = digitRows(B, dir, len * 0.55, r * 1.2, 0, false);
    toes.push(tubeGeometry(THREE, rows, { radial: 10, segments: 10 }));
    const tip = rows[rows.length - 1];
    claws.push(clawGeo(THREE, new THREE.Vector3(tip[0], tip[1], tip[2]), dir, len * 0.75, r * 0.95, palm));
  }
  if (kind === 'hand5') {
    for (const [yaw, scale] of [[-0.68, 0.52], [-0.9, 0.34]]) {
      const a = 0.35 + yaw * 0.85;
      const dir = new THREE.Vector3(Math.sin(a), -Math.cos(a), -side * 0.14).normalize();
      toes.push(tubeGeometry(THREE, digitRows(B, dir, len * scale, r * 0.72, 0, false), { radial: 8, segments: 8 }));
    }
  }
  return { toes, claws };
}

function buildPad(THREE, B, cfg, padR) {
  const claws = [];
  const n = cfg.claws || 0;
  const angles = n === 1 ? [0.35] : n === 2 ? [-0.25, 0.35] : [-0.5, 0, 0.5];
  for (const a of angles.slice(0, n)) {
    const P = new THREE.Vector3(B.x + Math.cos(a) * padR * 0.92, padR * 0.28, B.z + Math.sin(a) * padR * 0.92);
    if (cfg.hoof) {
      claws.push(nailGeo(THREE, new THREE.Vector3(P.x, padR * 0.12, P.z), padR * 0.32));
    } else {
      const dir = new THREE.Vector3(Math.cos(a), -0.35, Math.sin(a)).normalize();
      claws.push(clawGeo(THREE, P, dir, padR * 0.6, padR * 0.2));
    }
  }
  return { toes: [], claws };
}

// cfg: { rows, z, side, L, stride, foot, isHand }
export function buildLimb(THREE, parent, mats, painter, cfg) {
  const { L, side } = cfg;
  const base = toMeters(cfg.rows, cfg.z, side, L);
  if (cfg.anchorY) {
    const r0 = base[0];
    base.unshift([r0[0] - r0[3] * 0.1, cfg.anchorY, r0[2] * 0.45, r0[3] * 0.82]);
  }
  const rows = applyStride(base, cfg.stride || 0);
  const pad = cfg.foot.kind === 'pad';
  const geo = tubeGeometry(THREE, rows, {
    radial: Math.round(14 * Math.sqrt(cfg.detail ?? 1)),
    segments: Math.round(rows.length * 9 * (cfg.detail ?? 1)),
    capEnd: !pad,
    flat: cfg.flat ?? 0.92,
  });
  paintGeometry(THREE, geo, painter);
  const limbMesh = makeMesh(THREE, geo, mats.skinStatic, parent);
  limbMesh.name = cfg.isHand ? 'dino-forelimb' : 'dino-hindlimb';

  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  const B = new THREE.Vector3(last[0], last[1], last[2]);
  if (cfg.isHand && !pad) {
    const d = new THREE.Vector3(last[0] - prev[0], last[1] - prev[1], last[2] - prev[2]).normalize();
    B.addScaledVector(d, -last[3] * 0.9);
  }
  const parts = pad ? buildPad(THREE, B, cfg.foot, last[3]) : buildDigits(THREE, B, cfg.foot, L, side, cfg.isHand);
  if (parts.toes.length > 0) {
    const tg = mergeGeometries(THREE, parts.toes.map((g) => paintGeometry(THREE, g, painter)));
    makeMesh(THREE, tg, mats.skinStatic, parent).name = 'dino-digits';
  }
  if (parts.claws.length > 0) {
    const cg = mergeGeometries(THREE, parts.claws);
    makeMesh(THREE, cg, mats.claw, parent).name = 'dino-claws';
  }
  return limbMesh;
}

// Mirror pair helper with diagonal gait offsets.
export function buildLimbPair(THREE, parent, mats, painter, base, strides) {
  for (const side of [-1, 1]) {
    buildLimb(THREE, parent, mats, painter, { ...base, side, stride: side < 0 ? strides[0] : strides[1] });
  }
}
