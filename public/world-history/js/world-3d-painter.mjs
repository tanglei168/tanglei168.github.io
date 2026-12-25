// Equirectangular globe texture painter and 3D spherical markers/arcs/dinosaurs builder for World3DGlobe.

import * as THREE from '../vendor/three/three.module.min.js';
import { WORLD_CITIES, isCityVisibleAtYear } from './world-cities-data.mjs?v=20261225';
import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261225';
import { buildDinosaurMesh } from './world-dino-meshes.mjs?v=20261225';
import { WORLD_CORRIDORS, WORLD_PASSES } from './world-passes-corridors.mjs?v=20261225';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261225';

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

export function paintWorldGlobeTexture(globe, state) {
  const ctx = globe.texCtx;
  const isPaleo = state.year <= -1000000;

  ctx.clearRect(0, 0, TEX_W, TEX_H);
  ctx.fillStyle = isPaleo ? '#c9dce8' : '#dfe9f0';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  if (!isPaleo) {
    if (state.layers.terrain && globe.reliefImg) {
      ctx.drawImage(globe.reliefImg, 0, 0, TEX_W, TEX_H);
    } else if (globe.worldLand) {
      ctx.beginPath();
      globe.texPath(globe.worldLand);
      ctx.fillStyle = '#f2eee4';
      ctx.fill();
    }
  }

  ctx.beginPath();
  globe.texPath(globe.d3.geoGraticule10());
  ctx.strokeStyle = 'rgba(120, 146, 165, 0.26)';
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
      ctx.strokeStyle = isFoc ? '#9c2416' : isPaleo ? 'rgba(84, 68, 48, 0.75)' : 'rgba(92, 74, 54, 0.65)';
      ctx.lineWidth = isFoc ? 2.5 : 1.05;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (!isPaleo && state.layers.polities && state.ghostFeatures && state.ghostFeatures.length) {
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(184, 52, 34, 0.8)';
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
    ctx.strokeStyle = 'rgba(72, 84, 98, 0.45)';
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
    ctx.strokeStyle = '#a43535';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    globe.texPath(globe.chinaModernFeature);
    ctx.stroke();
    ctx.restore();
  }

  if (!isPaleo && globe.nineDash && ((state.snapYear >= 1945 && state.layers.polities) || state.layers.modernBorders)) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#a43535';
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
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.9)';
    ctx.fillStyle = '#2d241b';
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
          color: dino.isChinaTreasure ? 0xb53826 : 0x2f6b55,
          side: THREE.DoubleSide,
        }),
      );
      ring.position.y = 0.02 / scale;
      ring.rotation.x = -Math.PI * 0.5;
      ring.scale.setScalar(1 / scale);
      dinoGroup.add(ring);

      dinoGroup.traverse((child) => {
        if (child.isMesh) {
          child.userData = { kind: 'dino', dino };
          globe.interactiveMeshes.push(child);
        }
      });
      globe.overlayGroup.add(dinoGroup);
      globe.dinoIdleTargets.push(dinoGroup);
    }
  }

  // Statutory Chinese Sovereign Island Beacons in 3D (1949+ or modernBorders)
  if (!inQuiz && !isPaleo && ((state.year >= 1949 && state.layers.polities) || state.layers.modernBorders)) {
    for (const isl of CHINA_SOVEREIGN_ISLANDS) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xa43535, emissive: 0x3b0c08 }),
      );
      m.position.copy(lngLatToVec3(isl.coord[0], isl.coord[1], GLOBE_R + 0.14));
      m.userData = { kind: 'island', island: isl };
      globe.overlayGroup.add(m);
      globe.interactiveMeshes.push(m);
    }
  }

  if (!isPaleo && state.layers.corridors) {
    for (const cor of WORLD_CORRIDORS) {
      if (state.year < cor.span[0] || state.year > cor.span[1]) continue;
      const color = cor.kind === 'sea' ? 0x1f628e : 0xb5651d;
      for (const seg of cor.segments) {
        const pts = seg.map(([lng, lat]) => lngLatToVec3(lng, lat, GLOBE_R + 0.08));
        const curve = new THREE.CatmullRomCurve3(pts);
        const geom = new THREE.TubeGeometry(curve, Math.max(16, seg.length * 5), 0.035, 6, false);
        globe.overlayGroup.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color })));
      }
    }
    if (!inQuiz) {
      for (const pass of WORLD_PASSES) {
        if (state.year < pass.appear) continue;
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshStandardMaterial({ color: 0x8a4e1d }),
        );
        m.position.copy(lngLatToVec3(pass.coord[0], pass.coord[1], GLOBE_R + 0.2));
        m.userData = { kind: 'pass', pass };
        globe.overlayGroup.add(m);
        globe.interactiveMeshes.push(m);
      }
    }
  }

  if (!inQuiz && !isPaleo && state.layers.cities) {
    for (const city of WORLD_CITIES) {
      if (!isCityVisibleAtYear(city, state.year)) continue;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xb53826, emissive: 0x3b0e08 }),
      );
      m.position.copy(lngLatToVec3(city.coord[0], city.coord[1], GLOBE_R + 0.16));
      m.userData = { kind: 'city', city };
      globe.overlayGroup.add(m);
      globe.interactiveMeshes.push(m);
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
            color: isCur ? 0xc62f1d : 0x8a4d3a,
            emissive: isCur ? 0x5c1008 : 0x000000,
          }),
        ),
      );
      if (isCur) {
        globe.activeArcCurve = curve;
        globe.travelSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xffe6b8 }),
        );
        globe.overlayGroup.add(globe.travelSpark);
      }
    }
    stops.forEach((st, idx) => {
      const isCur = idx === state.journey.activeIdx;
      const sm = new THREE.Mesh(
        new THREE.SphereGeometry(isCur ? 0.2 : 0.14, 12, 12),
        new THREE.MeshStandardMaterial({ color: isCur ? 0xc62f1d : 0x1f2428 }),
      );
      sm.position.copy(lngLatToVec3(st.coord[0], st.coord[1], GLOBE_R + 0.2));
      sm.userData = { kind: 'journey-stop', idx };
      globe.overlayGroup.add(sm);
      globe.interactiveMeshes.push(sm);
    });
  }

  if (Array.isArray(state.activeTrace)) {
    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xb53826, emissive: 0x4f120a }),
    );
    pin.position.copy(lngLatToVec3(state.activeTrace[0], state.activeTrace[1], GLOBE_R + 0.25));
    globe.overlayGroup.add(pin);
  }

  if (state.quiz) {
    if (Array.isArray(state.quiz.pendingCoord)) {
      const gp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xc62f1d, emissive: 0x4f1008 }),
      );
      gp.position.copy(lngLatToVec3(state.quiz.pendingCoord[0], state.quiz.pendingCoord[1], GLOBE_R + 0.25));
      globe.overlayGroup.add(gp);
    }
    if (state.quiz.answered && state.quiz.currentItem) {
      const ap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0x1d5c38, emissive: 0x0b2a19 }),
      );
      const c = state.quiz.currentItem.coord;
      ap.position.copy(lngLatToVec3(c[0], c[1], GLOBE_R + 0.26));
      globe.overlayGroup.add(ap);
    }
  }
}
