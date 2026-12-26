// Equirectangular globe texture painter and 3D spherical markers/arcs/dinosaurs builder for World3DGlobe.

import * as THREE from '../vendor/three/three.module.min.js';
import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261228';
import { buildDinosaurMesh } from './world-dino-meshes.mjs?v=20261228';
import { hasDinoModel, swapInDinoModel } from './world-dino-gltf.mjs?v=20261228';
import { WORLD_CORRIDORS } from './world-passes-corridors.mjs?v=20261228';
import { GlobeMarkerBuilder } from './world-3d-markers.mjs?v=20261228';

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
    if (c.children && c.children.length) disposeChildren(c);
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
      else c.material.dispose();
    }
  }
}

// Forest palette: lift the PBR globe with a soft self-lit wash of its own texture so the light
// paper-like land/ocean colours survive the night-side shading; pale sky backdrop and halo.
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
  ctx.strokeStyle = 'rgba(96, 128, 128, 0.2)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  if (state.layers.polities) {
    for (const f of state.features) {
      const isDim =
        (state.focusedPolity && f._rawName !== state.focusedPolity) ||
        (state.focusedRegion && !isPaleo && f._region !== state.focusedRegion);
      const isFoc = Boolean(state.focusedPolity && f._rawName === state.focusedPolity);
      ctx.save();
      ctx.beginPath();
      globe.texPath(f);
      ctx.fillStyle = f._rawName ? f._tint : 'rgba(236, 232, 222, 0.35)';
      ctx.globalAlpha = isDim ? 0.18 : isFoc ? 0.82 : isPaleo ? 0.88 : state.layers.terrain ? 0.56 : 0.75;
      ctx.fill();
      ctx.globalAlpha = isDim ? 0.25 : 0.92;
      if (!isPaleo && f._borderPrecision <= 1 && !isFoc) ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isFoc ? '#244F75' : isPaleo ? 'rgba(74, 70, 56, 0.7)' : 'rgba(80, 84, 72, 0.55)';
      ctx.lineWidth = isFoc ? 2.5 : 1.05;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!isPaleo && state.layers.polities && state.ghostFeatures && state.ghostFeatures.length) {
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(181, 101, 29, 0.85)';
    ctx.lineWidth = 1.8;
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
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(61, 59, 55, 0.42)';
    ctx.lineWidth = 1.0;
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
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    globe.texPath(globe.chinaModernFeature);
    ctx.stroke();
    ctx.restore();
  }

  if (!isPaleo && globe.nineDash && ((state.snapYear >= 1945 && state.layers.polities) || state.layers.modernBorders)) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#b23a2e';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    globe.texPath(globe.nineDash);
    ctx.stroke();
    ctx.restore();
  }

  if (state.layers.polities && state.layers.labels && !state.quiz) {
    const seen = new Set();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 18px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = '#1A1917';
    for (const f of state.features) {
      if (!f._rawName || seen.has(f._rawName) || f._area < 0.008) continue;
      seen.add(f._rawName);
      const [tx, ty] = globe.texProj(f._center);
      ctx.strokeText(f._zhName, tx, ty);
      ctx.fillText(f._zhName, tx, ty);
    }
    ctx.restore();
  }

  globe.globeTexture.needsUpdate = true;
}

export function rebuildWorldGlobeOverlays(globe, state) {
  disposeChildren(globe.overlayGroup);
  globe.interactiveMeshes = [];
  globe.dinoIdleTargets = [];
  globe.activeArcCurve = null;
  globe.travelSpark = null;
  const inQuiz = Boolean(state.quiz);
  const isPaleo = state.year <= -1000000;

  // Standing 3D Dinosaur Sculptures on the Mesozoic 3D Paleogeographic Globe
  if (!inQuiz && state.year <= -65000000) {
    const dinos = dinosaursForYear(state.year);
    for (const dino of dinos) {
      const dinoGroup = buildDinosaurMesh(THREE, dino);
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
      dinoGroup.add(ring);

      const procMeshes = [];
      dinoGroup.traverse((child) => {
        if (child.isMesh) {
          child.userData = { kind: 'dino', dino };
          globe.interactiveMeshes.push(child);
          procMeshes.push(child);
        }
      });
      globe.overlayGroup.add(dinoGroup);
      globe.dinoIdleTargets.push(dinoGroup);
      if (hasDinoModel(dino)) {
        const picks = globe.interactiveMeshes;
        swapInDinoModel(THREE, dinoGroup, dino, { isStale: () => !dinoGroup.parent || globe.interactiveMeshes !== picks })
          .then((model) => {
            if (!model) return;
            const dead = new Set(procMeshes);
            for (let i = picks.length - 1; i >= 0; i -= 1) {
              if (dead.has(picks[i])) picks.splice(i, 1);
            }
            model.traverse((child) => {
              if (child.isMesh) {
                child.userData = { kind: 'dino', dino };
                picks.push(child);
              }
            });
          })
          .catch(() => {});
      }
    }
  }

  if (!isPaleo && state.layers.corridors) {
    for (const cor of WORLD_CORRIDORS) {
      if (state.year < cor.span[0] || state.year > cor.span[1]) continue;
      const color = cor.kind === 'sea' ? 0x244F75 : 0xD48124;
      for (const seg of cor.segments) {
        const pts = seg.map(([lng, lat]) => lngLatToVec3(lng, lat, GLOBE_R + 0.08));
        const curve = new THREE.CatmullRomCurve3(pts);
        const geom = new THREE.TubeGeometry(curve, Math.max(16, seg.length * 5), 0.024, 6, false);
        globe.overlayGroup.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color })));
      }
    }
  }

  if (state.journey && Array.isArray(state.journey.stops)) {
    const stops = state.journey.stops;
    for (let i = 0; i < stops.length - 1; i += 1) {
      const p1 = lngLatToVec3(stops[i].coord[0], stops[i].coord[1], GLOBE_R + 0.12);
      const p2 = lngLatToVec3(stops[i + 1].coord[0], stops[i + 1].coord[1], GLOBE_R + 0.12);
      const chord = p1.distanceTo(p2);
      const mid = p1.clone().add(p2).normalize().multiplyScalar(GLOBE_R + 0.28 + chord * 0.24);
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const isCur = state.journey.activeIdx === i + 1 || (state.journey.activeIdx < 0 && i === 0);
      const tube = new THREE.TubeGeometry(curve, 36, isCur ? 0.075 : 0.045, 8, false);
      globe.overlayGroup.add(
        new THREE.Mesh(
          tube,
          new THREE.MeshStandardMaterial({
            color: isCur ? 0x244F75 : 0x66625A,
            emissive: isCur ? 0x1A1917 : 0x000000,
          }),
        ),
      );
      if (isCur) {
        globe.activeArcCurve = curve;
        globe.travelSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xF3C98B }),
        );
        globe.overlayGroup.add(globe.travelSpark);
      }
    }
  }

  const showStatutory = (state.year >= 1949 && state.layers.polities) || state.layers.modernBorders;
  new GlobeMarkerBuilder(globe, GLOBE_R).build(state, { inQuiz, isPaleo, showStatutory });
}
