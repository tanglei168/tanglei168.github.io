// World 3D globe point markers: capital/city pins, strait/pass diamonds, Chinese sovereign
// island beacons, era milestone beacons, journey stops, trace and quiz pins (forest palette).

import * as THREE from '../vendor/three/three.module.min.js';
import { WORLD_CITIES, isCityVisibleAtYear, cityDisplayNameForYear } from './world-cities-data.mjs?v=20261228';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261228';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261228';
import { createPinKit, buildMapPin, buildHaloRing, standOnNormal, PIN_COLORS } from './map-pin-3d.mjs?v=20261228';
import { GlobeMarkerLayout, makePillSprite } from './world-3d-label-sprites.mjs?v=20261228';

const DEG = Math.PI / 180;

// Label placements (px, x right / y up) keeping Diaoyu Dao / Chiwei Yu and the South China Sea
// anchors from colliding: Diaoyu to the west, Chiwei to the south-east, Huangyan below.
const ISLAND_LABEL_SIDE = Object.freeze({
  diaoyu_island: 'left',
  chiwei_islet: 'right-below',
  zhongsha_islands: 'left',
  huangyan_island: 'below',
});

function unitNormal(lng, lat) {
  const phi = (90 - lat) * DEG;
  const theta = (lng + 180) * DEG;
  return new THREE.Vector3(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
}

// Matches the DEM lift applied to the globe mesh so pins stand on mountains, not inside them.
function surfaceRadius(globe, radius, lng, lat) {
  const dem = globe.dem;
  if (!dem || !dem.grid) return radius;
  const u = (lng + 180) / 360;
  const w = (90 - lat) / 180;
  const cx = Math.min(dem.cols - 1, Math.max(0, Math.floor(u * dem.cols)));
  const cy = Math.min(dem.rows - 1, Math.max(0, Math.floor(w * dem.rows)));
  const meters = dem.grid[cy * dem.cols + cx];
  return radius + (meters > 0 ? Math.pow(meters / 6000, 0.85) * 0.36 : 0);
}

function sideOffset(side, cssW, cssH) {
  const hw = cssW * 0.5;
  const hh = cssH * 0.5;
  if (side === 'left') return { x: -(hw + 4), y: 2 };
  if (side === 'right-below') return { x: hw + 2, y: -(hh - 2) };
  if (side === 'below') return { x: 0, y: -(hh + 6) };
  return { x: 0, y: hh + 1 };
}

function placeLabel(text, styleKey, side = 'above') {
  const probe = makePillSprite(text, styleKey, { x: 0, y: 0 });
  probe.sprite.material.dispose();
  return makePillSprite(text, styleKey, sideOffset(side, probe.cssW, probe.cssH));
}

export function isCapitalAtYear(city, year) {
  return Boolean(
    city.capitals?.some((cy) => Math.abs(cy - year) <= 220 || (year >= 1949 && cy === 1949 && city.key === 'beijing'))
  );
}

export class GlobeMarkerBuilder {
  constructor(globe, radius) {
    this.globe = globe;
    this.radius = radius;
    this.kit = createPinKit();
    this.layout = new GlobeMarkerLayout(globe);
    globe.dinoIdleTargets.push(this.layout);
  }

  // Adds a pin (and optional label/halo) at lng/lat; registers pickables with the globe.
  pin(coord, variant, userData, opts = {}) {
    const [lng, lat] = coord;
    const normal = unitNormal(lng, lat);
    const anchor = normal.clone().multiplyScalar(surfaceRadius(this.globe, this.radius, lng, lat) + 0.005);
    const { group, pickables } = buildMapPin(this.kit, variant, userData);
    standOnNormal(group, anchor, normal);
    if (opts.halo) {
      const ring = buildHaloRing(this.kit, opts.haloColor ?? PIN_COLORS.warn, opts.haloSize ?? 1.4);
      ring.userData.baseScale = opts.haloSize ?? 1.4;
      group.add(ring);
      this.layout.addHalo(ring, opts.phase || 0);
    }
    this.globe.overlayGroup.add(group);
    if (userData) this.globe.interactiveMeshes.push(...pickables);
    let label = null;
    if (opts.text) {
      label = placeLabel(opts.text, opts.labelStyle || 'city', opts.side);
      if (userData) {
        label.sprite.userData = userData;
        this.globe.interactiveMeshes.push(label.sprite);
      }
      label.sprite.position.copy(anchor);
      this.globe.overlayGroup.add(label.sprite);
    }
    this.layout.add({
      pin: group,
      anchor,
      normal,
      label,
      priority: opts.priority || 0,
      minZoom: opts.minZoom || 0,
      force: Boolean(opts.force),
    });
    return group;
  }

  build(state, { inQuiz, isPaleo, showStatutory }) {
    const year = state.year;

    if (!inQuiz && !isPaleo && showStatutory) {
      for (const isl of CHINA_SOVEREIGN_ISLANDS) {
        this.pin(isl.coord, 'island', { kind: 'island', island: isl }, {
          text: isl.nameZh,
          labelStyle: 'island',
          side: ISLAND_LABEL_SIDE[isl.key] || 'above',
          priority: 100,
          minZoom: (isl.minZoomLabel || 1.8) * 0.82,
          force: true,
        });
      }
    }

    if (!inQuiz && !isPaleo && state.layers.corridors) {
      for (const pass of WORLD_PASSES) {
        if (year < pass.appear) continue;
        this.pin(pass.coord, 'pass', { kind: 'pass', pass }, {
          text: pass.nameZh.replace(/（.*?）/g, ''),
          labelStyle: 'pass',
          priority: 20,
          minZoom: 2.2,
        });
      }
    }

    if (!inQuiz && !isPaleo && state.layers.cities) {
      for (const city of WORLD_CITIES) {
        if (!isCityVisibleAtYear(city, year)) continue;
        const cap = isCapitalAtYear(city, year);
        this.pin(city.coord, cap ? 'capital' : 'city', { kind: 'city', city }, {
          text: cityDisplayNameForYear(city, year),
          labelStyle: cap ? 'capital' : 'city',
          priority: cap ? 60 : 40,
          minZoom: cap ? 0.9 : 1.5,
        });
      }
    }

    if (!inQuiz && state.layers.milestones && state.era && Array.isArray(state.era.milestones)) {
      state.era.milestones.forEach((m, idx) => {
        if (!Array.isArray(m.coord)) return;
        const isCur = m.year === year;
        this.pin(m.coord, isCur ? 'milestone-active' : 'milestone', null, {
          halo: true,
          haloSize: isCur ? 1.9 : 1.3,
          phase: idx * 0.27,
          text: isCur ? m.site || '' : '',
          labelStyle: 'milestone',
          priority: isCur ? 80 : 0,
          force: isCur,
        });
      });
    }

    if (state.journey && Array.isArray(state.journey.stops)) {
      state.journey.stops.forEach((st, idx) => {
        const isCur = idx === state.journey.activeIdx;
        this.pin(st.coord, isCur ? 'stop-active' : 'stop', { kind: 'journey-stop', idx }, {
          text: String(idx + 1),
          labelStyle: isCur ? 'stop-active' : 'stop',
          priority: isCur ? 90 : 70,
          force: isCur,
          halo: isCur,
          haloColor: PIN_COLORS.green,
        });
      });
    }

    if (Array.isArray(state.activeTrace)) {
      this.pin(state.activeTrace, 'trace', null, { halo: true, haloColor: PIN_COLORS.green, haloSize: 2.2, priority: 95 });
    }

    if (state.quiz) {
      if (Array.isArray(state.quiz.pendingCoord)) {
        this.pin(state.quiz.pendingCoord, 'guess', null, { halo: true, haloSize: 1.8, priority: 95 });
      }
      if (state.quiz.answered && state.quiz.currentItem) {
        this.pin(state.quiz.currentItem.coord, 'answer', null, {
          halo: true,
          haloColor: PIN_COLORS.green,
          haloSize: 2.2,
          text: state.quiz.currentItem.targetZh || '',
          labelStyle: 'answer',
          priority: 99,
          force: true,
        });
      }
    }
    this.layout.update(0);
  }
}
