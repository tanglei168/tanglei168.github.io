// Shared 3D trajectory & corridor terrain-envelope curve builders, slim UV-dashed dual-layer tubes,
// and tangent-aligned directional arrowheads for China 3D Sandbox and World 3D Globe.

import * as THREE from '../vendor/three/three.module.min.js';
import {
  STAGE_RECT,
  WORLD_SCALE,
  geoToStage,
  metersToWorldY,
  sampleStageMeters,
} from './china-3d-dem.mjs?v=20261241';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const UP_VEC = new THREE.Vector3(0, 1, 0);

// Vivid high-contrast trajectory palette (distinct from statutory border #b23a2e).
export const TRAJECTORY_STYLE = Object.freeze({
  TRACK_HEX: Object.freeze(['#e84520', '#2563eb', '#0d9488', '#9333ea']),
  TRACK_COLORS: Object.freeze([0xe84520, 0x2563eb, 0x0d9488, 0x9333ea]),
  FOCUS_CORE: 0xff5420,
  FOCUS_EMISSIVE: 0xcc2e08,
  HALO_COLOR: 0xfff8eb,
  SPARK_COLOR: 0xffd166,
});

let cachedDashTex = null;

function getSharedDashTexture() {
  if (cachedDashTex) return cachedDashTex;
  const width = 64;
  const data = new Uint8Array(width * 4);
  for (let i = 0; i < width; i += 1) {
    // 62% crisp opaque dash with soft 2px anti-aliased shoulders + 38% open transparent gap
    let alpha = 0;
    if (i >= 2 && i <= 38) alpha = 255;
    else if (i === 1 || i === 39) alpha = 150;
    else if (i === 0 || i === 40) alpha = 52;
    const base = i * 4;
    data[base] = 255;
    data[base + 1] = 255;
    data[base + 2] = 255;
    data[base + 3] = alpha;
  }
  const tex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedDashTex = tex;
  return tex;
}

export function sampleChinaDemEnvelopeMeters(dem, sx, sy, padCells = 1) {
  if (!dem || !dem.grid) return 0;
  let peak = sampleStageMeters(dem, sx, sy);
  const u = (sx - STAGE_RECT.x) / STAGE_RECT.width;
  const v = (sy - STAGE_RECT.y) / STAGE_RECT.height;
  const cx = Math.round(Math.max(0, Math.min(dem.cols - 1, u * (dem.cols - 1))));
  const cy = Math.round(Math.max(0, Math.min(dem.rows - 1, v * (dem.rows - 1))));
  for (let dy = -padCells; dy <= padCells; dy += 1) {
    const ry = Math.max(0, Math.min(dem.rows - 1, cy + dy));
    const rowOff = ry * dem.cols;
    for (let dx = -padCells; dx <= padCells; dx += 1) {
      const rx = Math.max(0, Math.min(dem.cols - 1, cx + dx));
      const val = dem.grid[rowOff + rx];
      if (val > peak) peak = val;
    }
  }
  return peak;
}

export function sampleGlobeDemEnvelopeMeters(dem, lng, lat, padCells = 1) {
  if (!dem || !dem.grid || !dem.cols || !dem.rows) return 0;
  const u = (((lng + 180) % 360) + 360) % 360 / 360;
  const w = Math.max(0, Math.min(1, (90 - lat) / 180));
  const fx = u * dem.cols;
  const fy = Math.max(0, Math.min(dem.rows - 1.001, w * dem.rows));
  const ix0 = Math.floor(fx) % dem.cols;
  const ix1 = (ix0 + 1) % dem.cols;
  const iy0 = Math.floor(fy);
  const iy1 = Math.min(dem.rows - 1, iy0 + 1);
  const tx = fx - Math.floor(fx);
  const ty = fy - iy0;
  const b00 = dem.grid[iy0 * dem.cols + ix0];
  const b10 = dem.grid[iy0 * dem.cols + ix1];
  const b01 = dem.grid[iy1 * dem.cols + ix0];
  const b11 = dem.grid[iy1 * dem.cols + ix1];
  let peak = (b00 * (1 - tx) + b10 * tx) * (1 - ty) + (b01 * (1 - tx) + b11 * tx) * ty;

  for (let dy = -padCells; dy <= padCells; dy += 1) {
    const ry = Math.max(0, Math.min(dem.rows - 1, iy0 + dy));
    const rowOff = ry * dem.cols;
    for (let dx = -padCells; dx <= padCells; dx += 1) {
      const rx = ((ix0 + dx) % dem.cols + dem.cols) % dem.cols;
      const val = dem.grid[rowOff + rx];
      if (val > peak) peak = val;
    }
  }
  return peak;
}

export function globeEnvelopeRadius(dem, baseRadius, lng, lat, padCells = 1) {
  const meters = sampleGlobeDemEnvelopeMeters(dem, lng, lat, padCells);
  return baseRadius + (meters > 0 ? Math.pow(meters / 6000, 0.85) * 0.36 : 0);
}

export function smoothEnvelopeFloor(archArr, floorArr, passes = 4) {
  const n = archArr.length;
  const cur = new Float64Array(n);
  const tmp = new Float64Array(n);
  for (let i = 0; i < n; i += 1) cur[i] = Math.max(archArr[i], floorArr[i]);
  for (let p = 0; p < passes; p += 1) {
    tmp[0] = cur[0];
    tmp[n - 1] = cur[n - 1];
    for (let i = 1; i < n - 1; i += 1) {
      const blurred = cur[i - 1] * 0.24 + cur[i] * 0.52 + cur[i + 1] * 0.24;
      tmp[i] = Math.max(blurred, floorArr[i]);
    }
    cur.set(tmp);
  }
  return cur;
}

function sampleStageChain(coordsChain, minSteps = 36) {
  const valid = coordsChain.filter((c) => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]));
  if (valid.length < 2) return null;
  const stageAnchors = valid.map(([lng, lat]) => geoToStage(lng, lat));
  const segLens = [];
  let totalStageLen = 0;
  for (let i = 0; i < stageAnchors.length - 1; i += 1) {
    const len = Math.hypot(
      stageAnchors[i + 1][0] - stageAnchors[i][0],
      stageAnchors[i + 1][1] - stageAnchors[i][1],
    );
    segLens.push(len);
    totalStageLen += len;
  }
  const totalWorldLen = totalStageLen * WORLD_SCALE;
  if (!Number.isFinite(totalWorldLen) || totalWorldLen < 0.03) return null;

  const steps = Math.min(96, Math.max(minSteps, Math.ceil(totalWorldLen / 0.32)));
  const samples = [];
  for (let k = 0; k <= steps; k += 1) {
    const target = (k / steps) * totalStageLen;
    let acc = 0;
    let sx = stageAnchors[stageAnchors.length - 1][0];
    let sy = stageAnchors[stageAnchors.length - 1][1];
    for (let s = 0; s < segLens.length; s += 1) {
      if (target <= acc + segLens[s] || s === segLens.length - 1) {
        const localU = segLens[s] > 1e-6 ? Math.min(1, Math.max(0, (target - acc) / segLens[s])) : 0;
        sx = stageAnchors[s][0] + (stageAnchors[s + 1][0] - stageAnchors[s][0]) * localU;
        sy = stageAnchors[s][1] + (stageAnchors[s + 1][1] - stageAnchors[s][1]) * localU;
        break;
      }
      acc += segLens[s];
    }
    samples.push({ sx, sy, t: k / steps });
  }
  return { samples, totalWorldLen };
}

function stageSamplesToCurve(samples, yArr) {
  const pts = samples.map(({ sx, sy }, idx) => new THREE.Vector3(
    (sx - STAGE_RECT.centerX) * WORLD_SCALE,
    yArr[idx],
    (sy - STAGE_RECT.centerY) * WORLD_SCALE,
  ));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}

export function buildChina3DTrajectoryCurve(dem, coordsChain, exaggeration = 2.2, opts = {}) {
  if (!Array.isArray(coordsChain) || coordsChain.length < 2) return null;
  const sampled = sampleStageChain(coordsChain, 40);
  if (!sampled) return null;
  const { samples, totalWorldLen } = sampled;
  const endClear = opts.endClearance ?? 0.20;
  const midClear = opts.midClearance ?? 0.30;
  const archBoost = Math.min(2.1, Math.max(0.26, totalWorldLen * 0.095));
  const n = samples.length;
  const floorArr = new Float64Array(n);
  const archArr = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const { sx, sy, t } = samples[i];
    const clear = endClear + (midClear - endClear) * Math.min(1, Math.sin(Math.PI * t) * 2.2);
    floorArr[i] = metersToWorldY(sampleChinaDemEnvelopeMeters(dem, sx, sy, 1), exaggeration) + clear;
  }
  for (let i = 0; i < n; i += 1) {
    const t = samples[i].t;
    archArr[i] = floorArr[0] + (floorArr[n - 1] - floorArr[0]) * t + Math.sin(Math.PI * t) * archBoost;
  }
  return stageSamplesToCurve(samples, smoothEnvelopeFloor(archArr, floorArr, 5));
}

export function buildChina3DCorridorCurve(dem, segCoords, exaggeration = 2.2, clearance = 0.13) {
  if (!Array.isArray(segCoords) || segCoords.length < 2) return null;
  const sampled = sampleStageChain(segCoords, 32);
  if (!sampled) return null;
  const { samples } = sampled;
  const floorArr = new Float64Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    floorArr[i] = metersToWorldY(sampleChinaDemEnvelopeMeters(dem, samples[i].sx, samples[i].sy, 1), exaggeration) + clearance;
  }
  return stageSamplesToCurve(samples, smoothEnvelopeFloor(floorArr, floorArr, 3));
}

function unitVecFromLngLat(lng, lat) {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lng + 180) * DEG_TO_RAD;
  return new THREE.Vector3(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
}

function unitVecToLngLat(u) {
  const lat = 90 - Math.acos(Math.max(-1, Math.min(1, u.y))) * RAD_TO_DEG;
  let lng = Math.atan2(u.z, -u.x) * RAD_TO_DEG - 180;
  if (lng < -180) lng += 360;
  if (lng > 180) lng -= 360;
  return [lng, lat];
}

function slerpUnitVectors(u1, u2, t) {
  if (t <= 0) return u1.clone();
  if (t >= 1) return u2.clone();
  const dot = Math.max(-1, Math.min(1, u1.dot(u2)));
  if (dot > 0.99995) return u1.clone().lerp(u2, t).normalize();
  if (dot < -0.99999999) {
    const ortho = Math.abs(u1.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const axis = new THREE.Vector3().crossVectors(u1, ortho).normalize();
    return u1.clone().applyAxisAngle(axis, Math.PI * t).normalize();
  }
  const omega = Math.acos(dot);
  const sinO = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / sinO;
  const w2 = Math.sin(t * omega) / sinO;
  return new THREE.Vector3(u1.x * w1 + u2.x * w2, u1.y * w1 + u2.y * w2, u1.z * w1 + u2.z * w2);
}

export function buildWorld3DTrajectoryCurve(dem, baseRadius, fromCoord, toCoord, opts = {}) {
  if (!Array.isArray(fromCoord) || !Array.isArray(toCoord)) return null;
  if (!Number.isFinite(fromCoord[0]) || !Number.isFinite(fromCoord[1]) || !Number.isFinite(toCoord[0]) || !Number.isFinite(toCoord[1])) {
    return null;
  }
  const u1 = unitVecFromLngLat(fromCoord[0], fromCoord[1]);
  const u2 = unitVecFromLngLat(toCoord[0], toCoord[1]);
  const omega = Math.acos(Math.max(-1, Math.min(1, u1.dot(u2))));
  if (!Number.isFinite(omega) || omega < 0.0015) return null;

  const steps = Math.min(96, Math.max(36, Math.ceil(omega * 52)));
  const endClear = opts.endClearance ?? 0.042;
  const midClear = opts.midClearance ?? 0.068;
  const archLift = Math.min(0.72, Math.max(0.085, omega * 0.34));
  const units = [];
  const floorR = new Float64Array(steps + 1);
  const archR = new Float64Array(steps + 1);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = slerpUnitVectors(u1, u2, t);
    units.push(u);
    const [lng, lat] = unitVecToLngLat(u);
    const clear = endClear + (midClear - endClear) * Math.min(1, Math.sin(Math.PI * t) * 2.2);
    floorR[i] = globeEnvelopeRadius(dem, baseRadius, lng, lat, 1) + clear;
  }
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    archR[i] = floorR[0] + (floorR[steps] - floorR[0]) * t + Math.sin(Math.PI * t) * archLift;
  }
  const finalR = smoothEnvelopeFloor(archR, floorR, 5);
  return new THREE.CatmullRomCurve3(units.map((u, idx) => u.clone().multiplyScalar(finalR[idx])), false, 'centripetal', 0.5);
}

export function buildWorld3DCorridorPoints(dem, baseRadius, segCoords, clearance = 0.042) {
  if (!Array.isArray(segCoords) || segCoords.length < 2) return [];
  const units = [];
  for (let s = 0; s < segCoords.length - 1; s += 1) {
    const c1 = segCoords[s];
    const c2 = segCoords[s + 1];
    if (!Array.isArray(c1) || !Array.isArray(c2) || !Number.isFinite(c1[0]) || !Number.isFinite(c1[1]) || !Number.isFinite(c2[0]) || !Number.isFinite(c2[1])) continue;
    const u1 = unitVecFromLngLat(c1[0], c1[1]);
    const u2 = unitVecFromLngLat(c2[0], c2[1]);
    const omega = Math.acos(Math.max(-1, Math.min(1, u1.dot(u2))));
    if (!Number.isFinite(omega) || omega < 1e-4) continue;
    const sub = Math.max(8, Math.ceil(omega * 42));
    for (let k = units.length === 0 ? 0 : 1; k <= sub; k += 1) units.push(slerpUnitVectors(u1, u2, k / sub));
  }
  const floorR = new Float64Array(units.length);
  for (let i = 0; i < units.length; i += 1) {
    const [lng, lat] = unitVecToLngLat(units[i]);
    floorR[i] = globeEnvelopeRadius(dem, baseRadius, lng, lat, 1) + clearance;
  }
  const finalR = smoothEnvelopeFloor(floorR, floorR, 3);
  return units.map((u, idx) => u.clone().multiplyScalar(finalR[idx]));
}

export function computeArrowFractions(arcLen, stepUnit = 7.0) {
  if (arcLen < stepUnit * 0.12) return [];
  if (arcLen < stepUnit * 1.35) return [0.54];
  if (arcLen < stepUnit * 2.5) return [0.34, 0.68];
  return [0.24, 0.50, 0.76];
}

function buildDirectionalArrow(curve, u, coneR, coneH, coreColor, isFocus, isDimmed) {
  const arrow = new THREE.Group();
  arrow.userData = { isDirectionArrow: true, curveFraction: u };
  arrow.position.copy(curve.getPointAt(u));
  arrow.quaternion.setFromUnitVectors(UP_VEC, curve.getTangentAt(u).normalize());

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(coneR * 1.18, coneR * 1.24, coneH * 0.22, 6),
    new THREE.MeshBasicMaterial({
      color: TRAJECTORY_STYLE.HALO_COLOR,
      transparent: true,
      opacity: isDimmed ? 0.35 : 0.88,
      depthWrite: false,
    }),
  );
  collar.position.y = -coneH * 0.32;
  collar.renderOrder = 5;

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(coneR, coneH, 6, 1),
    new THREE.MeshStandardMaterial({
      color: isFocus ? TRAJECTORY_STYLE.SPARK_COLOR : coreColor,
      emissive: isFocus ? TRAJECTORY_STYLE.FOCUS_CORE : coreColor,
      emissiveIntensity: isFocus ? 0.55 : 0.35,
      transparent: isDimmed,
      opacity: isDimmed ? 0.4 : 1,
      roughness: 0.3,
    }),
  );
  tip.renderOrder = 6;
  arrow.add(collar, tip);
  return arrow;
}

export function build3DTrajectoryLegMeshes(curve, opts = {}) {
  const group = new THREE.Group();
  if (!curve) return group;
  const isFocus = Boolean(opts.isFocus);
  const isDimmed = Boolean(opts.isDimmed);
  const coreColor = isFocus ? TRAJECTORY_STYLE.FOCUS_CORE : (opts.color ?? TRAJECTORY_STYLE.TRACK_COLORS[0]);
  const coreR = opts.coreRadius ?? (isFocus ? 0.050 : 0.032);
  const haloR = opts.haloRadius ?? (isFocus ? 0.082 : 0.054);
  const arcLen = curve.getLength();
  const tubSegs = Math.min(88, Math.max(32, Math.round(arcLen * 5.5)));

  const haloGeom = new THREE.TubeGeometry(curve, tubSegs, haloR, 6, false);
  const coreGeom = new THREE.TubeGeometry(curve, tubSegs, coreR, 7, false);
  if (!isFocus) {
    const dashRepeats = Math.max(3, Math.round(arcLen / (opts.dashPeriod ?? 0.6)));
    for (const geom of [haloGeom, coreGeom]) {
      const uv = geom.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * dashRepeats);
      uv.needsUpdate = true;
    }
  }

  const dashMap = isFocus ? null : getSharedDashTexture();
  const haloMesh = new THREE.Mesh(
    haloGeom,
    new THREE.MeshBasicMaterial({
      color: TRAJECTORY_STYLE.HALO_COLOR,
      alphaMap: dashMap,
      transparent: true,
      opacity: isDimmed ? 0.14 : isFocus ? 0.36 : 0.25,
      depthWrite: false,
    }),
  );
  haloMesh.renderOrder = 3;

  const coreMesh = new THREE.Mesh(
    coreGeom,
    new THREE.MeshStandardMaterial({
      color: coreColor,
      emissive: isFocus ? TRAJECTORY_STYLE.FOCUS_EMISSIVE : coreColor,
      emissiveIntensity: isFocus ? 0.48 : 0.28,
      alphaMap: dashMap,
      transparent: true,
      opacity: isDimmed ? 0.34 : isFocus ? 0.90 : 0.80,
      roughness: 0.35,
      metalness: 0.04,
      depthWrite: false,
    }),
  );
  coreMesh.renderOrder = 4;
  group.add(haloMesh, coreMesh);

  const s = opts.arrowScale ?? 1.0;
  const coneR = (isFocus ? 0.105 : 0.082) * s;
  const coneH = (isFocus ? 0.28 : 0.22) * s;
  for (const u of computeArrowFractions(arcLen, opts.arrowStep ?? 7.0)) {
    group.add(buildDirectionalArrow(curve, u, coneR, coneH, coreColor, isFocus, isDimmed));
  }
  return group;
}
