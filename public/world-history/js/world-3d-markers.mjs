// World 3D globe point & typography markers: Jiangshan-serif polity names, trade corridor tags,
// capital/city pins, strait/pass diamonds, Chinese sovereign island beacons, milestones & journeys.

import * as THREE from '../vendor/three/three.module.min.js';
import { WORLD_CITIES, isCityVisibleAtYear } from './world-cities-data.mjs?v=20261247';
import { dinosaursForYear } from './world-dino-catalog.mjs?v=20261247';
import { WORLD_CORRIDORS, WORLD_PASSES } from './world-passes-corridors.mjs?v=20261247';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261247';
import { createPinKit, buildMapPin, buildHaloRing, standOnNormal, PIN_COLORS } from './map-pin-3d.mjs?v=20261247';
import { GlobeMarkerLayout, makePillSprite, makeSerifHaloSprite } from './world-3d-label-sprites.mjs?v=20261247';
import { evaluateFeatureFocusState, isCityActiveCapital } from './world-geo-utils.mjs?v=20261247';
import { compactPolityLabelI18n, isWorldEn, polityDisplayName } from './world-i18n.mjs?v=20261247';
import {
  localizeCity, localizeCorridor, localizeDinosaur, localizeEra,
  localizeIsland, localizeJourney, localizePass, localizePersonProfile, localizeQuizItem,
} from './world-i18n-entities.mjs?v=20261247';
import { compute3DStopPlacements, resolveStopShortLabel } from './world-journey-layout.mjs?v=20261247';
import { globeEnvelopeRadius } from './trajectory-3d.mjs?v=20261247';

const DEG = Math.PI / 180;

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

function surfaceRadius(globe, radius, lng, lat) {
  return globeEnvelopeRadius(globe.dem, radius, lng, lat, 1);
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
  return isCityActiveCapital(city, year);
}

export class GlobeMarkerBuilder {
  constructor(globe, radius) {
    this.globe = globe;
    this.radius = radius;
    this.kit = createPinKit();
    this.layout = new GlobeMarkerLayout(globe);
    globe.dinoIdleTargets.push(this.layout);
  }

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

  pillLabel(coord, text, styleKey, userData, opts = {}) {
    if (!text || !Array.isArray(coord)) return;
    const [lng, lat] = coord;
    const normal = unitNormal(lng, lat);
    const anchor = normal.clone().multiplyScalar(surfaceRadius(this.globe, this.radius, lng, lat) + (opts.lift ?? 0.42));
    const label = placeLabel(text, styleKey, opts.side || 'above');
    label.sprite.position.copy(anchor);
    if (userData) {
      label.sprite.userData = userData;
      this.globe.interactiveMeshes.push(label.sprite);
    }
    this.globe.overlayGroup.add(label.sprite);
    this.layout.add({
      pin: null,
      anchor,
      normal,
      label,
      priority: opts.priority || 50,
      minZoom: opts.minZoom || 0,
      minLabelFacing: opts.minFacing ?? 0.28,
      force: Boolean(opts.force),
    });
  }

  surfaceText(coord, text, tierKey, userData, opts = {}) {
    if (!text || !Array.isArray(coord)) return;
    const [lng, lat] = coord;
    const normal = unitNormal(lng, lat);
    const anchor = normal.clone().multiplyScalar(surfaceRadius(this.globe, this.radius, lng, lat) + (opts.lift ?? 0.06));
    const label = makeSerifHaloSprite(text, tierKey, opts.offset || { x: 0, y: 0 });
    label.sprite.position.copy(anchor);
    if (userData) {
      label.sprite.userData = userData;
      this.globe.interactiveMeshes.push(label.sprite);
    }
    this.globe.overlayGroup.add(label.sprite);
    this.layout.add({
      pin: null,
      anchor,
      normal,
      label,
      priority: opts.priority || 30,
      minZoom: opts.minZoom || 0,
      minLabelFacing: opts.minFacing ?? 0.34,
      force: Boolean(opts.force),
    });
  }

  _buildPolitySerifLabels(state, isPaleo) {
    const byRaw = new Map();
    for (const f of state.features || []) {
      if (!f._rawName || !Array.isArray(f._center)) continue;
      const focus = evaluateFeatureFocusState(f, state, isPaleo);
      if (focus.hasFocus && focus.isDim) continue;
      const cur = byRaw.get(f._rawName);
      if (!cur) {
        byRaw.set(f._rawName, {
          feature: f,
          totalArea: f._area || 0,
          bestPieceArea: f._area || 0,
          center: f._center,
        });
      } else {
        cur.totalArea += f._area || 0;
        if ((f._area || 0) > cur.bestPieceArea) {
          cur.bestPieceArea = f._area || 0;
          cur.center = f._center;
          cur.feature = f;
        }
      }
    }

    const items = [...byRaw.values()]
      .filter((it) => it.totalArea >= 0.0018 || evaluateFeatureFocusState(it.feature, state, isPaleo).isFocused)
      .sort((a, b) => b.totalArea - a.totalArea)
      .slice(0, 72);

    for (const it of items) {
      const f = it.feature;
      const isSingleFoc = Boolean(state.focusedPolity && state.focusedPolity === f._rawName);
      const isContFoc = Boolean(!isSingleFoc && evaluateFeatureFocusState(f, state, isPaleo).isFocused);
      const isTribalZone = /群体|文化$/.test(f._zhName);
      const area = it.totalArea;
      const tier = isTribalZone && !isSingleFoc ? 'minor' : area >= 0.018 || isSingleFoc ? 'empire' : area >= 0.006 || isContFoc ? 'kingdom' : 'minor';
      const minZoom = isSingleFoc ? 0 : isContFoc ? 0.45 : isTribalZone ? 1.08 : area >= 0.018 ? 0.5 : area >= 0.006 ? 0.72 : 1.35;
      const basePri = isSingleFoc ? 92 : isContFoc ? 64 : area >= 0.018 ? 55 : area >= 0.006 ? 43 : 25;
      const priority = isTribalZone && !isSingleFoc ? Math.max(16, basePri - 22) : basePri;
      const labelText = compactPolityLabelI18n(polityDisplayName(f));
      this.surfaceText(
        it.center,
        labelText,
        tier,
        { kind: 'polity-label', feature: f },
        { priority, minZoom, minFacing: 0.34, force: isSingleFoc },
      );
    }
  }

  _buildCorridorCaptions(year) {
    for (const cor of WORLD_CORRIDORS) {
      if (year < cor.span[0] || year > cor.span[1]) continue;
      const seg = cor.segments?.[0];
      if (!Array.isArray(seg) || seg.length < 2) continue;
      const idx = cor.key === 'silk_overland' ? 3 : Math.floor(seg.length * 0.5);
      const mid = seg[Math.min(seg.length - 1, idx)];
      const tier = cor.kind === 'road' ? 'corridor-road' : 'corridor-sea';
      const lCor = localizeCorridor(cor);
      this.surfaceText(
        mid,
        lCor.name || lCor.title,
        tier,
        { kind: 'corridor', corridor: cor },
        { priority: 26, minZoom: 0.95, lift: 0.11, minFacing: 0.35 },
      );
    }
  }

  build(state, { inQuiz, isPaleo, showStatutory }) {
    const year = state.year;

    if (!inQuiz && state.layers.polities && state.layers.labels) {
      this._buildPolitySerifLabels(state, isPaleo);
    }

    if (!inQuiz && year <= -65000000 && state.layers.labels !== false) {
      for (const dino of dinosaursForYear(year)) {
        const ld = localizeDinosaur(dino);
        const dinoText = isWorldEn() ? ld.nameEn || ld.name : dino.nameZh;
        const lift = Math.max(0.45, Math.min(0.95, 0.32 + Math.log10(Math.max(1.2, dino.lengthM)) * 0.42));
        this.pillLabel(
          dino.paleoCoord,
          dinoText,
          dino.isChinaTreasure ? 'dino-china' : 'dino',
          { kind: 'dino', dino },
          { lift, priority: dino.isChinaTreasure ? 85 : 68, minZoom: 0.45 },
        );
      }
    }

    if (!inQuiz && !isPaleo && showStatutory) {
      for (const isl of CHINA_SOVEREIGN_ISLANDS) {
        this.pin(isl.coord, 'island', { kind: 'island', island: isl }, {
          text: localizeIsland(isl).name || isl.nameZh,
          labelStyle: 'island',
          side: ISLAND_LABEL_SIDE[isl.key] || 'above',
          priority: 100,
          minZoom: (isl.minZoomLabel || 1.8) * 0.82,
          force: true,
        });
      }
    }

    if (!inQuiz && !isPaleo && state.layers.corridors) {
      this._buildCorridorCaptions(year);
      for (const pass of WORLD_PASSES) {
        if (year < pass.appear) continue;
        const lp = localizePass(pass);
        const passText = isWorldEn()
          ? String(lp.nameEn || lp.name || '').replace(/\s*\([^)]*\)/g, '').trim()
          : pass.nameZh.replace(/（.*?）/g, '');
        this.pin(pass.coord, 'pass', { kind: 'pass', pass }, {
          text: passText,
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
          text: localizeCity(city, year).activeName,
          labelStyle: cap ? 'capital' : 'city',
          priority: cap ? 60 : 40,
          minZoom: cap ? 0.9 : 1.5,
        });
      }
    }

    if (!inQuiz && state.layers.milestones && state.era && Array.isArray(state.era.milestones)) {
      const locEra = localizeEra(state.era);
      const locMs = locEra?.milestones || state.era.milestones;
      state.era.milestones.forEach((m, idx) => {
        if (!Array.isArray(m.coord)) return;
        const isCur = m.year === year;
        const lm = locMs[idx] || m;
        this.pin(m.coord, isCur ? 'milestone-active' : 'milestone', null, {
          halo: true,
          haloSize: isCur ? 1.9 : 1.3,
          phase: idx * 0.27,
          text: isCur ? lm.site || '' : '',
          labelStyle: 'milestone',
          priority: isCur ? 80 : 0,
          force: isCur,
        });
      });
    }

    if (state.journey && Array.isArray(state.journey.stops)) {
      const locJ = localizeJourney(state.journey);
      const locStops = locJ?.stops || state.journey.stops;
      const placements = compute3DStopPlacements(state.journey.stops, 0.42);
      state.journey.stops.forEach((st, idx) => {
        const isCur = idx === state.journey.activeIdx;
        const ls = locStops[idx] || st;
        const shortPlace = resolveStopShortLabel(ls, isWorldEn());
        const stopText = isCur && shortPlace ? `${idx + 1}. ${shortPlace}` : String(idx + 1);
        const pl = placements[idx] || { coord: st.coord, side: 'above' };
        this.pin(pl.coord, isCur ? 'stop-active' : 'stop', { kind: 'journey-stop', idx }, {
          text: stopText,
          side: pl.side,
          labelStyle: isCur ? 'stop-active' : 'stop',
          priority: isCur ? 96 : 84,
          force: true,
          halo: isCur,
          haloColor: PIN_COLORS.route,
        });
      });
    }

    if (state.focusedPersonProfile && Array.isArray(state.focusedPersonProfile.coord)) {
      const lp = localizePersonProfile(state.focusedPersonProfile);
      const pName = isWorldEn() ? lp.nameEn || lp.name || lp.nameZh : lp.nameZh;
      this.pin(state.focusedPersonProfile.coord, 'capital', null, {
        halo: true,
        haloColor: PIN_COLORS.route,
        haloSize: 1.7,
        text: pName,
        labelStyle: 'capital',
        priority: 88,
        force: true,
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
        const lq = localizeQuizItem(state.quiz.currentItem);
        const ansText = isWorldEn() ? lq.answerName || lq.target || lq.targetZh : lq.targetZh;
        this.pin(state.quiz.currentItem.coord, 'answer', null, {
          halo: true,
          haloColor: PIN_COLORS.green,
          haloSize: 2.2,
          text: ansText || '',
          labelStyle: 'answer',
          priority: 99,
          force: true,
        });
      }
    }
    this.layout.update(0);
  }
}
