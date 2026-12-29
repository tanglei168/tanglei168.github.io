// China 3D DEM loader, Mercator-to-3D coordinate projector, terrain mesh builder, and presets.

import * as THREE from '../vendor/three/three.module.min.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const STAGE_RECT = Object.freeze({
  x: -80,
  y: -40,
  width: 1160,
  height: 900,
  centerX: 500,
  centerY: 410,
});

export const RELIEF_STAGE_HEIGHT = 780;

// 1 stage unit -> 0.1 3D world units => mesh is 116 x 90 units centered at (0, 0, 0)
export const WORLD_SCALE = 0.1;

const PROJ_BOUNDS = Object.freeze({
  width: 1000,
  height: 700,
  west: 66,
  east: 142,
  south: 14,
  north: 55,
});

function latToMerc(lat) {
  const c = Math.max(-85, Math.min(85, lat));
  return Math.log(Math.tan(Math.PI * 0.25 + c * DEG_TO_RAD * 0.5));
}

const SPAN_LNG = PROJ_BOUNDS.east - PROJ_BOUNDS.west;
const NORTH_MERC = latToMerc(PROJ_BOUNDS.north);
const SPAN_LAT = (NORTH_MERC - latToMerc(PROJ_BOUNDS.south)) * RAD_TO_DEG;
const PROJ_SCALE = Math.min(PROJ_BOUNDS.width / SPAN_LNG, PROJ_BOUNDS.height / SPAN_LAT);
const PAD_X = (PROJ_BOUNDS.width - SPAN_LNG * PROJ_SCALE) * 0.5;
const PAD_Y = (PROJ_BOUNDS.height - SPAN_LAT * PROJ_SCALE) * 0.5;

export const CHINA_3D_PRESETS = Object.freeze([
  { id: 'all', label: '九州总览', lng: 105.0, lat: 26.8, dist: 102, pitchDeg: 34, azimuthDeg: 0 },
  { id: 'guanzhong', label: '关中四塞', lng: 109.4, lat: 34.4, dist: 20, pitchDeg: 54, azimuthDeg: -14 },
  { id: 'hexi', label: '河西走廊', lng: 98.8, lat: 39.3, dist: 23, pitchDeg: 56, azimuthDeg: 18 },
  { id: 'shudao', label: '蜀道剑门', lng: 105.5, lat: 31.5, dist: 21, pitchDeg: 55, azimuthDeg: -10 },
  { id: 'yanmen', label: '太行燕塞', lng: 115.2, lat: 39.8, dist: 22, pitchDeg: 53, azimuthDeg: 12 },
  { id: 'tibet', label: '雪域葱岭', lng: 87.5, lat: 32.0, dist: 34, pitchDeg: 52, azimuthDeg: 16 },
  { id: 'jiangnan', label: '江南形胜', lng: 119.0, lat: 30.8, dist: 20, pitchDeg: 50, azimuthDeg: -8 },
]);

export function geoToStage(lng, lat) {
  const sx = (lng - PROJ_BOUNDS.west) * PROJ_SCALE + PAD_X;
  const sy = (NORTH_MERC - latToMerc(lat)) * RAD_TO_DEG * PROJ_SCALE + PAD_Y;
  return [sx, sy];
}

export function stageToGeo(sx, sy) {
  const lng = (sx - PAD_X) / PROJ_SCALE + PROJ_BOUNDS.west;
  const merc = NORTH_MERC - (sy - PAD_Y) / (PROJ_SCALE * RAD_TO_DEG);
  const lat = (2 * Math.atan(Math.exp(merc)) - Math.PI * 0.5) * RAD_TO_DEG;
  return [lng, lat];
}

export async function loadChinaDem() {
  try {
    const [metaRes, binRes] = await Promise.all([
      fetch('./data/china-dem-meta.json?v=20261241'),
      fetch('./data/china-dem.bin?v=20261241'),
    ]);
    if (!metaRes.ok || !binRes.ok) {
      throw new Error('Failed to load China 3D DEM data');
    }
    const meta = await metaRes.json();
    const buf = await binRes.arrayBuffer();
    const grid = new Int16Array(buf);
    return { cols: meta.cols, rows: meta.rows, grid, meta };
  } catch (_) {
    const cols = 348;
    const rows = 270;
    return { cols, rows, grid: new Int16Array(cols * rows), meta: { cols, rows } };
  }
}

export function sampleStageMeters(dem, sx, sy) {
  if (!dem || !dem.grid) return 0;
  const u = (sx - STAGE_RECT.x) / STAGE_RECT.width;
  const v = (sy - STAGE_RECT.y) / STAGE_RECT.height;
  const fx = Math.max(0, Math.min(dem.cols - 1.001, u * (dem.cols - 1)));
  const fy = Math.max(0, Math.min(dem.rows - 1.001, v * (dem.rows - 1)));
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const dx = fx - ix;
  const dy = fy - iy;
  const i00 = iy * dem.cols + ix;
  const v00 = dem.grid[i00];
  const v10 = dem.grid[i00 + 1];
  const v01 = dem.grid[i00 + dem.cols];
  const v11 = dem.grid[i00 + dem.cols + 1];
  return (v00 * (1 - dx) + v10 * dx) * (1 - dy) + (v01 * (1 - dx) + v11 * dx) * dy;
}

export function metersToWorldY(meters, exaggeration = 2.2) {
  if (meters <= 0) {
    return Math.max(-0.32, (meters / 6500) * 0.22);
  }
  // Smooth non-linear boost so 500m hills & passes (Hangu/Jianmen/Taihang) read clearly alongside 5500m Tibet
  const norm = Math.pow(meters / 5500, 0.82);
  return norm * 2.15 * exaggeration;
}

export function stageToWorld3D(dem, sx, sy, exaggeration = 2.2, lift = 0) {
  const wx = (sx - STAGE_RECT.centerX) * WORLD_SCALE;
  const wz = (sy - STAGE_RECT.centerY) * WORLD_SCALE;
  const meters = sampleStageMeters(dem, sx, sy);
  const wy = metersToWorldY(meters, exaggeration) + lift;
  return new THREE.Vector3(wx, wy, wz);
}

export function geoToWorld3D(dem, lng, lat, exaggeration = 2.2, lift = 0) {
  const [sx, sy] = geoToStage(lng, lat);
  return stageToWorld3D(dem, sx, sy, exaggeration, lift);
}

export function world3DToStage(wx, wz) {
  return [wx / WORLD_SCALE + STAGE_RECT.centerX, wz / WORLD_SCALE + STAGE_RECT.centerY];
}

export function world3DToGeo(wx, wz) {
  const [sx, sy] = world3DToStage(wx, wz);
  return stageToGeo(sx, sy);
}

export function buildChinaTerrainGeometry(dem, exaggeration = 2.2) {
  const segX = dem.cols - 1;
  const segY = dem.rows - 1;
  const worldW = STAGE_RECT.width * WORLD_SCALE;
  const worldH = STAGE_RECT.height * WORLD_SCALE;
  const geom = new THREE.PlaneGeometry(worldW, worldH, segX, segY);
  geom.rotateX(-Math.PI * 0.5);
  applyChinaTerrainExaggeration(geom, dem, exaggeration);
  return geom;
}

export function applyChinaTerrainExaggeration(geom, dem, exaggeration = 2.2) {
  const pos = geom.attributes.position;
  const total = dem.cols * dem.rows;
  for (let i = 0; i < total && i < pos.count; i += 1) {
    const meters = dem.grid[i];
    pos.setY(i, metersToWorldY(meters, exaggeration));
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

export function computeChina3DRouteView(app, dem, exaggeration = 2.2) {
  const pts = [];
  const customStops = Array.isArray(app?.activeCustomRoute) ? app.activeCustomRoute : app?.activeCustomRoute?.stops;
  if (app?.activePerson && Array.isArray(app.activePerson.events)) {
    for (const ev of app.activePerson.events) if (Array.isArray(ev.coord)) pts.push(ev.coord);
  } else if (Array.isArray(customStops)) {
    for (const st of customStops) if (Array.isArray(st.coord)) pts.push(st.coord);
  }
  let { lng, lat, dist } = CHINA_3D_PRESETS[0];
  if (pts.length > 0) {
    let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
    for (const [cLng, cLat] of pts) {
      if (!Number.isFinite(cLng) || !Number.isFinite(cLat)) continue;
      const p = geoToWorld3D(dem, cLng, cLat, exaggeration, 0);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    if (Number.isFinite(minX) && Number.isFinite(maxX)) {
      [lng, lat] = world3DToGeo((minX + maxX) * 0.5, (minZ + maxZ) * 0.5);
      const span = Math.max(maxX - minX, (maxZ - minZ) * 1.35);
      dist = Math.max(18, Math.min(88, span * 1.15 + 14));
    }
  }
  const target = geoToWorld3D(dem, lng, lat, exaggeration, 0);
  const camPos = new THREE.Vector3(target.x, target.y + dist * 0.74, target.z + dist * 0.66);
  return { target, camPos };
}
