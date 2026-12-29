// Equirectangular globe texture painter and 3D spherical markers/arcs/dinosaurs builder for World3DGlobe.

import * as THREE from '../vendor/three/three.module.min.js';
import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261246';
import { buildDinosaurMesh } from './world-dino-meshes.mjs?v=20261246';
import {
  buildCachedDinoModelSync,
  hasCachedDinoModel,
  hasDinoModel,
  loadDinoModel,
} from './world-dino-gltf.mjs?v=20261246';
import { WORLD_CORRIDORS } from './world-passes-corridors.mjs?v=20261246';
import { GlobeMarkerBuilder } from './world-3d-markers.mjs?v=20261246';
import { evaluateFeatureFocusState } from './world-geo-utils.mjs?v=20261246';
import {
  TRAJECTORY_STYLE,
  build3DTrajectoryLegMeshes,
  buildWorld3DCorridorPoints,
  buildWorld3DTrajectoryCurve,
} from './trajectory-3d.mjs?v=20261246';

export const GLOBE_R = 10;
export const TEX_W = 2048;
export const TEX_H = 1024;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const UP_VEC = new THREE.Vector3(0, 1, 0);

export function lngLatToVec3(lng, lat, radius = GLOBE_R) {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lng + 180) * DEG_TO_RAD;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export function vec3ToLngLat(v) {
  const r = v.length();
  if (r === 0) return [0, 0];
  const lat = 90 - Math.acos(Math.max(-1, Math.min(1, v.y / r))) * RAD_TO_DEG;
  let lng = Math.atan2(v.z, -v.x) * RAD_TO_DEG - 180;
  if (lng < -180) lng += 360;
  if (lng > 180) lng -= 360;
  return [lng, lat];
}

function disposeChildren(group) {
  while (group.children.length > 0) {
    const c = group.children.pop();
    const sharedGlb = Boolean(c?.userData?.isModel);
    if (c.children && c.children.length && !sharedGlb) disposeChildren(c);
    if (!sharedGlb && c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
      else c.material.dispose();
    }
  }
}

function applyGlobePalette(globe) {
  if (globe._forestPalette || !globe.globeMesh) return;
  globe._forestPalette = true;
  const mat = globe.globeMesh.material;
  mat.emissive = new THREE.Color(0xffffff);
  mat.emissiveMap = globe.globeTexture;
  mat.emissiveIntensity = 0.42;
  mat.roughness = 0.92;
  mat.needsUpdate = true;
  if (globe.scene) globe.scene.background = new THREE.Color(0xF6F3EB);
  globe.scene?.traverse((o) => {
    if (o.isMesh && o !== globe.globeMesh && o.material && o.material.side === THREE.BackSide) {
      o.material.color = new THREE.Color(0xc9dade);
      o.material.opacity = 0.32;
    }
  });
}

export function paintWorldGlobeTexture(globe, state) {
  const ctx = globe.texCtx;
  const isPaleo = state.year <= -1000000;
  applyGlobePalette(globe);

  ctx.clearRect(0, 0, TEX_W, TEX_H);
  ctx.fillStyle = isPaleo ? '#c9dade' : '#DCE5E8';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  if (!isPaleo) {
    if (state.layers.terrain && globe.reliefImg) {
      ctx.drawImage(globe.reliefImg, 0, 0, TEX_W, TEX_H);
    } else if (globe.worldLand) {
      ctx.beginPath();
      globe.texPath(globe.worldLand);
      ctx.fillStyle = '#f3f1ea';
      ctx.fill();
    }
  }

  ctx.beginPath();
  globe.texPath(globe.d3.geoGraticule10());
  ctx.strokeStyle = 'rgba(96, 128, 128, 0.16)';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  if (state.layers.polities) {
    for (const f of state.features) {
      const focus = evaluateFeatureFocusState(f, state, isPaleo);
      const isDim = focus.isDim;
      const isFoc = focus.isFocused;
      ctx.save();
      ctx.beginPath();
      globe.texPath(f);
      ctx.fillStyle = f._rawName ? f._tint : 'rgba(236, 232, 222, 0.35)';
      ctx.globalAlpha = isDim ? 0.14 : isFoc ? 0.85 : isPaleo ? 0.88 : state.layers.terrain ? 0.54 : 0.72;
      ctx.fill();
      ctx.globalAlpha = isDim ? 0.18 : isFoc ? 0.96 : 0.84;
      if (!isPaleo && f._borderPrecision <= 1 && !isFoc) ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isFoc ? '#b23a2e' : isPaleo ? 'rgba(74, 70, 56, 0.58)' : 'rgba(80, 84, 72, 0.46)';
      ctx.lineWidth = isFoc ? 2.1 : 0.72;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!isPaleo && state.layers.polities && state.ghostFeatures && state.ghostFeatures.length) {
    ctx.save();
    ctx.setLineDash([4, 3.5]);
    ctx.strokeStyle = 'rgba(125, 106, 85, 0.68)';
    ctx.lineWidth = 1.15;
    for (const gf of state.ghostFeatures) {
      if (!gf._rawName) continue;
      ctx.beginPath();
      globe.texPath(gf);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (!isPaleo && state.layers.modernBorders && globe.modernCountries) {
    ctx.save();
    ctx.setLineDash([3.5, 3.5]);
    ctx.strokeStyle = 'rgba(61, 59, 55, 0.36)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    globe.texPath(globe.modernCountries);
    ctx.stroke();
    ctx.restore();
  }

  // Alibaba L7Plot-style Top-Layer China Statutory Border & 10-segment 100000_JD line
  const showStatutoryChina =
    !isPaleo && ((state.year >= 1949 && state.layers.polities) || state.layers.modernBorders);
  if (showStatutoryChina && globe.chinaModernFeature) {
    ctx.save();
    ctx.strokeStyle = '#b23a2e';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    globe.texPath(globe.chinaModernFeature);
    ctx.stroke();
    ctx.restore();
  }

  if (!isPaleo && globe.nineDash && ((state.snapYear >= 1945 && state.layers.polities) || state.layers.modernBorders)) {
    ctx.save();
    ctx.setLineDash([5, 3.5]);
    ctx.strokeStyle = '#b23a2e';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    globe.texPath(globe.nineDash);
    ctx.stroke();
    ctx.restore();
  }

  globe.globeTexture.needsUpdate = true;
}

function registerDinoPickables(root, dino, picks) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.userData = { kind: 'dino', dino };
      picks.push(child);
    }
  });
}

export function rebuildWorldGlobeOverlays(globe, state) {
  disposeChildren(globe.overlayGroup);
  globe.interactiveMeshes = [];
  globe.dinoIdleTargets = [];
  globe.activeArcCurve = null;
  globe.travelSpark = null;
  const inQuiz = Boolean(state.quiz);
  const isPaleo = state.year <= -1000000;

  // Standing 3D Dinosaur Sculptures on the Mesozoic 3D Paleogeographic Globe (single-pass GLB mount)
  if (!inQuiz && state.year <= -65000000) {
    const dinos = dinosaursForYear(state.year);
    const picks = globe.interactiveMeshes;
    for (const dino of dinos) {
      const dinoGroup = new THREE.Group();
      const targetSize = Math.max(0.45, Math.min(1.05, 0.34 + Math.log10(Math.max(1.2, dino.lengthM)) * 0.48));
      const scale = targetSize / Math.max(1.2, dino.lengthM);
      dinoGroup.scale.setScalar(scale);

      const surfPos = lngLatToVec3(dino.paleoCoord[0], dino.paleoCoord[1], GLOBE_R + 0.07);
      const normal = surfPos.clone().normalize();
      dinoGroup.position.copy(surfPos);
      dinoGroup.quaternion.setFromUnitVectors(UP_VEC, normal);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.28, 24),
        new THREE.MeshBasicMaterial({
          color: dino.isChinaTreasure ? 0xD48124 : 0x244F75,
          side: THREE.DoubleSide,
        }),
      );
      ring.position.y = 0.02 / scale;
      ring.rotation.x = -Math.PI * 0.5;
      ring.scale.setScalar(1 / scale);
      ring.userData = { kind: 'dino', dino };
      picks.push(ring);
      dinoGroup.add(ring);

      globe.overlayGroup.add(dinoGroup);
      globe.dinoIdleTargets.push(dinoGroup);

      const useGlb = hasDinoModel(dino);
      if (!useGlb || hasCachedDinoModel(dino)) {
        const specimen = useGlb
          ? buildCachedDinoModelSync(THREE, dino) || buildDinosaurMesh(THREE, dino)
          : buildDinosaurMesh(THREE, dino);
        dinoGroup.add(specimen);
        dinoGroup.userData.animateIdle = specimen.userData?.animateIdle;
        registerDinoPickables(specimen, dino, picks);
      } else {
        loadDinoModel(THREE, dino)
          .catch(() => buildDinosaurMesh(THREE, dino))
          .then((specimen) => {
            if (!specimen || !dinoGroup.parent || globe.interactiveMeshes !== picks) return;
            dinoGroup.add(specimen);
            dinoGroup.userData.animateIdle = specimen.userData?.animateIdle;
            registerDinoPickables(specimen, dino, picks);
          });
      }
    }
  }

  if (!isPaleo && state.layers.corridors) mountWorldCorridors(globe, state.year);
  if (state.journey && Array.isArray(state.journey.stops)) mountWorldJourneys(globe, state.journey);

  const showStatutory = (state.year >= 1949 && state.layers.polities) || state.layers.modernBorders;
  new GlobeMarkerBuilder(globe, GLOBE_R).build(state, { inQuiz, isPaleo, showStatutory });
}

function mountWorldCorridors(globe, year) {
  for (const cor of WORLD_CORRIDORS) {
    if (year < cor.span[0] || year > cor.span[1]) continue;
    const isRoad = cor.kind === 'road';
    const color = isRoad ? 0x9c6317 : cor.kind === 'canal' ? 0x1f6f8b : 0x2c5d8f;
    for (const seg of cor.segments) {
      const sampled = buildWorld3DCorridorPoints(globe.dem, GLOBE_R, seg, 0.042);
      if (sampled.length < 2) continue;
      const lineGeom = new THREE.BufferGeometry().setFromPoints(sampled);
      const lineMat = new THREE.LineDashedMaterial({
        color,
        dashSize: isRoad ? 0.065 : cor.kind === 'canal' ? 0.095 : 0.052,
        gapSize: isRoad ? 0.055 : cor.kind === 'canal' ? 0.048 : 0.062,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeom, lineMat);
      line.computeLineDistances();
      line.renderOrder = 2;
      globe.overlayGroup.add(line);

      const hitGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sampled), Math.max(16, seg.length * 4), 0.048, 5, false);
      const hitMesh = new THREE.Mesh(
        hitGeom,
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      hitMesh.userData = { kind: 'corridor', corridor: cor };
      globe.overlayGroup.add(hitMesh);
      globe.interactiveMeshes.push(hitMesh);
    }
  }
}

function mountWorldJourneys(globe, journey) {
  const stops = journey.stops;
  const colors = TRAJECTORY_STYLE.TRACK_COLORS;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const curve = buildWorld3DTrajectoryCurve(globe.dem, GLOBE_R, stops[i].coord, stops[i + 1].coord);
    if (!curve) continue;
    const isCur = journey.activeIdx === i + 1 || (journey.activeIdx < 0 && i === 0);
    const trackIdx = stops[i].trackIdx || 0;
    globe.overlayGroup.add(
      build3DTrajectoryLegMeshes(curve, {
        color: colors[trackIdx % colors.length],
        isFocus: isCur,
        isDimmed: false,
        coreRadius: isCur ? 0.017 : 0.011,
        haloRadius: isCur ? 0.029 : 0.019,
        dashPeriod: 0.22,
        arrowStep: 2.1,
        arrowScale: 0.36,
      }),
    );
    if (isCur) {
      globe.activeArcCurve = curve;
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 12, 12),
        new THREE.MeshBasicMaterial({ color: TRAJECTORY_STYLE.SPARK_COLOR }),
      );
      spark.renderOrder = 6;
      globe.overlayGroup.add(spark);
      globe.travelSpark = spark;
    }
  }
}
