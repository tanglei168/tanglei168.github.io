// 3D spatial overlays for China 3D Terrain Sandbox: Great Wall/Silk Road corridors,
// imperial capital spires, 20 strategic mountain pass bastions, milestone beacons,
// 3D terrain-envelope person journey & custom poetry arcs, and 3D locate-quiz pins.

import * as THREE from '../vendor/three/three.module.min.js';
import { geoToWorld3D, stageToWorld3D } from './china-3d-dem.mjs?v=20261247';
import { extractChinaTrajectorySpec, selectVisible3DSettlementsAndPasses } from './china-3d-topo.mjs?v=20261247';
import { createPinKit, buildMapPin, buildHaloRing, animateHalo, PIN_COLORS } from './map-pin-3d.mjs?v=20261247';
import {
  TRAJECTORY_STYLE,
  build3DTrajectoryLegMeshes,
  buildChina3DCorridorCurve,
  buildChina3DTrajectoryCurve,
} from './trajectory-3d.mjs?v=20261247';
import { compute3DStopPlacements } from './world-journey-layout.mjs?v=20261247';

const PIN_SCALE = Object.freeze({ capital: 3.4, city: 2.6, pass: 2.6, milestone: 2.8, stop: 2.8, trace: 3.4 });

export { selectVisible3DSettlementsAndPasses };

function isChecked(id, fallback = true) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return fallback;
  const el = document.getElementById(id);
  return el ? Boolean(el.checked) : fallback;
}

function disposeGroup(group, sharedGeoms) {
  while (group.children.length > 0) {
    const child = group.children.pop();
    if (child.children && child.children.length > 0) disposeGroup(child, sharedGeoms);
    if (child.geometry && (!sharedGeoms || !sharedGeoms.has(child.geometry))) {
      child.geometry.dispose();
    }
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  }
}

const LABEL_PRIORITY = Object.freeze({
  'quiz-confirm': 6,
  'quiz-next': 6,
  'route-active': 5,
  route: 4,
  cap: 3,
  city: 2,
  pass: 1,
});

export class China3DOverlayManager {
  constructor(rootScene, labelLayerEl) {
    this.group = new THREE.Group();
    rootScene.add(this.group);
    this.corridorGroup = new THREE.Group();
    this.markerGroup = new THREE.Group();
    this.journeyGroup = new THREE.Group();
    this.pinGroup = new THREE.Group();
    this.group.add(this.corridorGroup, this.markerGroup, this.journeyGroup, this.pinGroup);
    this.labelLayerEl = labelLayerEl;
    this.kit = createPinKit();
    this.kitGeoms = new Set([
      this.kit.stem,
      this.kit.drop,
      this.kit.collar,
      this.kit.dot,
      this.kit.diamond,
      this.kit.base,
      this.kit.halo,
    ]);
    this.labelNodes = new Map();
    this.activeLabelKeys = new Set();
    this.interactiveMeshes = [];
    this.labelItems = [];
    this.pulseTargets = [];
    this.haloTargets = [];
    this.travelSparks = [];
  }

  _pin(pos, variant, scale, userData, group = this.markerGroup, halo = null) {
    const { group: pin, pickables, top } = buildMapPin(this.kit, variant, userData);
    pin.position.copy(pos);
    pin.scale.setScalar(scale);
    if (halo) {
      const ring = buildHaloRing(this.kit, halo.color, halo.size);
      ring.userData.baseScale = halo.size;
      pin.add(ring);
      this.haloTargets.push({ ring, phase: halo.phase || 0 });
    }
    group.add(pin);
    if (userData) this.interactiveMeshes.push(...pickables);
    return pos.clone().setY(pos.y + top * scale - 0.42);
  }

  rebuild(app, dem, exaggeration) {
    if (!app || !dem) return;
    disposeGroup(this.corridorGroup, this.kitGeoms);
    disposeGroup(this.markerGroup, this.kitGeoms);
    disposeGroup(this.journeyGroup, this.kitGeoms);
    disposeGroup(this.pinGroup, this.kitGeoms);
    this.interactiveMeshes = [];
    this.labelItems = [];
    this.activeLabelKeys.clear();
    this.pulseTargets = [];
    this.haloTargets = [];
    this.travelSparks = [];

    const dynasty = app.dynasties[app.dynastyIdx] || app.dynasties[0];
    const inQuiz = Boolean(app.challenge);

    if (isChecked('chk-corridors', true)) this._buildCorridors(app, dem, exaggeration);
    if (!inQuiz && isChecked('chk-settlements', true)) this._buildSettlementsAndPasses(app, dynasty, dem, exaggeration);
    if (!inQuiz && isChecked('chk-milestones', true)) this._buildMilestones(app, dynasty, dem, exaggeration);
    this._buildTrajectories(app, dem, exaggeration);
    this._buildPins(app, dem, exaggeration);

    for (const [k, rec] of this.labelNodes.entries()) {
      if (!this.activeLabelKeys.has(k)) {
        rec.el.remove();
        this.labelNodes.delete(k);
      }
    }
    this.labelItems.sort((a, b) => (LABEL_PRIORITY[b.variant] || 0) - (LABEL_PRIORITY[a.variant] || 0));
  }

  _buildCorridors(app, dem, exaggeration) {
    const year = app.year;
    const colors = { wall: 0x5a3826, canal: 0x1f6f8b, road: 0x9c6317, sea: 0x2c5d8f };
    for (const c of app.corridors || []) {
      if (Array.isArray(c.span) && (year < c.span[0] || year > c.span[1])) continue;
      const color = colors[c.kind] || 0x9c6317;
      const label = typeof app.corridorTitle === 'function' ? app.corridorTitle(c) : this._tr(app, c.title);
      for (const seg of c.segments || []) {
        const curve = buildChina3DCorridorCurve(dem, seg, exaggeration, 0.13);
        if (!curve) continue;
        const steps = Math.max(28, seg.length * 8);
        if (c.kind === 'wall') {
          const geom = new THREE.TubeGeometry(curve, steps, 0.032, 5, false);
          const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05 }));
          mesh.renderOrder = 2;
          mesh.userData = { kind: 'corridor', corridor: c, label };
          this.corridorGroup.add(mesh);
        } else {
          const lineGeom = new THREE.BufferGeometry().setFromPoints(curve.getPoints(steps));
          const lineMat = new THREE.LineDashedMaterial({
            color,
            dashSize: c.kind === 'canal' ? 0.24 : 0.16,
            gapSize: c.kind === 'canal' ? 0.12 : 0.15,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
          });
          const line = new THREE.Line(lineGeom, lineMat);
          line.computeLineDistances();
          line.renderOrder = 2;
          line.userData = { kind: 'corridor', corridor: c, label };
          this.corridorGroup.add(line);
        }
      }
    }
  }

  _tr(app, rawText, isMod = false) {
    const text = String(rawText || '');
    if (!text || !app) return text;
    if (app.locale === 'en') {
      if (isMod && typeof app.trModernCity === 'function') return app.trModernCity(text);
      if (typeof app.trTerm === 'function') return app.trTerm(text);
      return text;
    }
    return typeof app._zh === 'function' ? app._zh(text) : text;
  }

  _buildSettlementsAndPasses(app, dynasty, dem, exaggeration) {
    const isMod = Boolean(dynasty && (dynasty.key === 'roc' || dynasty.key === 'prc'));
    const { settlements, passes } = selectVisible3DSettlementsAndPasses(app, dynasty);
    for (const item of settlements) {
      const { coord, isCap, label, showLabel } = item;
      const locLabel = app?.locale === 'en' && /[\u4e00-\u9fff]/.test(label) ? this._tr(app, label, isMod) : this._tr(app, label, false);
      const pos = geoToWorld3D(dem, coord[0], coord[1], exaggeration, 0.02);
      const ud = { kind: 'place', lng: coord[0], lat: coord[1], label: locLabel };
      const top = this._pin(pos, isCap ? 'capital' : 'city', isCap ? PIN_SCALE.capital : PIN_SCALE.city, ud);
      if (showLabel) {
        this._registerLabel(top, locLabel, isCap ? 'cap' : 'city', coord, null, `place:${coord[0].toFixed(4)},${coord[1].toFixed(4)}`);
      }
    }
    for (const p of passes) {
      const locPass = app?.locale === 'en' && /[\u4e00-\u9fff]/.test(p.label) ? this._tr(app, p.label) : this._tr(app, p.label);
      const pos = geoToWorld3D(dem, p.coord[0], p.coord[1], exaggeration, 0.02);
      const ud = { kind: 'pass', lng: p.coord[0], lat: p.coord[1], label: locPass };
      const top = this._pin(pos, 'pass', PIN_SCALE.pass, ud);
      this._registerLabel(top, locPass, 'pass', p.coord, null, `pass:${p.coord[0].toFixed(4)},${p.coord[1].toFixed(4)}`);
    }
  }

  _buildMilestones(app, dynasty, dem, exaggeration) {
    const list = (dynasty && dynasty.milestones) || [];
    for (const m of list) {
      if (!Array.isArray(m.coord)) continue;
      const isActive = m.year === app.year;
      if (!isActive && Math.abs(m.year - app.year) > 35) continue;
      const pos = geoToWorld3D(dem, m.coord[0], m.coord[1], exaggeration, 0.02);
      const ud = { kind: 'milestone', milestone: m, dynasty, lng: m.coord[0], lat: m.coord[1] };
      const halo = { color: PIN_COLORS.warn, size: isActive ? 2.0 : 1.4, phase: (((m.year % 7) + 7) % 7) / 7 };
      this._pin(pos, isActive ? 'milestone-active' : 'milestone', PIN_SCALE.milestone, ud, this.markerGroup, halo);
    }
  }

  _buildTrajectories(app, dem, exaggeration) {
    const spec = extractChinaTrajectorySpec(app, TRAJECTORY_STYLE.TRACK_COLORS);
    if (!spec || spec.stops.length === 0) return;

    for (const leg of spec.legs) {
      const curve = buildChina3DTrajectoryCurve(dem, leg.chain, exaggeration);
      if (!curve) continue;
      this.journeyGroup.add(
        build3DTrajectoryLegMeshes(curve, {
          color: leg.color,
          isFocus: leg.isFocus,
          isDimmed: leg.isDimmed,
          coreRadius: leg.isFocus ? 0.050 : 0.032,
          haloRadius: leg.isFocus ? 0.082 : 0.054,
          dashPeriod: 0.62,
          arrowStep: 7.5,
          arrowScale: 1.0,
        }),
      );
      if (leg.isFocus) {
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 12),
          new THREE.MeshBasicMaterial({ color: TRAJECTORY_STYLE.SPARK_COLOR }),
        );
        spark.position.copy(curve.getPoint(0));
        spark.renderOrder = 6;
        this.journeyGroup.add(spark);
        this.travelSparks.push({ spark, curve });
      }
    }

    const placements = compute3DStopPlacements(spec.stops, 0.12);
    spec.stops.forEach((st, idx) => {
      const isCur = st.idx === spec.activeIdx;
      const pCoord = placements[idx]?.coord || st.coord;
      const pos = geoToWorld3D(dem, pCoord[0], pCoord[1], exaggeration, 0.02);
      const ud = { kind: spec.kind, stopIdx: st.idx, lng: st.coord[0], lat: st.coord[1] };
      const halo = isCur ? { color: PIN_COLORS.route, size: 1.9 } : null;
      const top = this._pin(pos, isCur ? 'stop-active' : 'stop', PIN_SCALE.stop, ud, this.journeyGroup, halo);
      const ev = spec.isPerson ? app.activePerson?.events?.[st.idx] : null;
      const rawSite = String(st.label || '').replace(/^\d+\.\s*/, '');
      const locSite = app?.locale === 'en' ? ev?.siteEn || this._tr(app, rawSite) : this._tr(app, rawSite);
      const stopText = locSite ? `${st.idx + 1}. ${locSite}` : String(st.idx + 1);
      this._registerLabel(top, stopText, isCur ? 'route-active' : 'route', pCoord, null, `stop:${spec.isPerson ? 'p' : 'r'}:${st.idx}`);
    });
  }

  _buildPins(app, dem, exaggeration) {
    if (Array.isArray(app.activeTrace) && app.activeTrace.length === 2) {
      const [lng, lat] = app.activeTrace;
      const pos = geoToWorld3D(dem, lng, lat, exaggeration, 0.02);
      this._pin(pos, 'trace', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.green, size: 2.4 });
    }

    const q = app.challenge;
    const isEn = app?.locale === 'en';
    if (q && Array.isArray(q.pendingGuess)) {
      const ground = stageToWorld3D(dem, q.pendingGuess[0], q.pendingGuess[1], exaggeration, 0.02);
      const pos = this._pin(ground, 'guess', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.warn, size: 2.0 });
      const confirmLbl = isEn ? 'Click Here to Confirm Pin' : this._tr(app, '点击此处确认落针');
      this._registerLabel(pos, confirmLbl, 'quiz-confirm', null, () => {
        if (app.challenge && Array.isArray(app.challenge.pendingGuess)) {
          app._evaluateLocateClick(app.challenge.pendingGuess[0], app.challenge.pendingGuess[1]);
        }
      }, 'quiz:confirm');
    } else if (q && q.answered && q.deck[q.index]) {
      const dynasty = app.dynasties?.[app.dynastyIdx] || app.dynasties?.[0];
      const isMod = Boolean(dynasty && (dynasty.key === 'roc' || dynasty.key === 'prc'));
      const ansCoord = q.deck[q.index].settlement.coord;
      const ansGround = geoToWorld3D(dem, ansCoord[0], ansCoord[1], exaggeration, 0.02);
      const ansPos = this._pin(ansGround, 'answer', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.green, size: 2.4 });
      const ansName = this._tr(app, q.deck[q.index].settlement.ancient, isMod);
      const isDone = q.index + 1 >= q.deck.length;
      const nextLabel = isEn ? (isDone ? 'View Results ›' : 'Next Round ›') : this._tr(app, isDone ? '查看成绩 ›' : '下一题 ›');
      this._registerLabel(ansPos, `${ansName} · ${nextLabel}`, 'quiz-next', ansCoord, () => {
        const nextBtn = document.getElementById('act-next-round');
        if (nextBtn && typeof nextBtn.onclick === 'function') nextBtn.onclick();
        else if (typeof app._advanceChallengeRound === 'function') app._advanceChallengeRound();
      }, 'quiz:next');
    }
  }

  _registerLabel(worldPos, text, variant, coord, onClick = null, key = '') {
    if (!this.labelLayerEl || !text) return;
    const baseKey = key || `${variant}:${coord ? `${coord[0].toFixed(4)},${coord[1].toFixed(4)}` : text}`;
    let nodeKey = baseKey;
    if (this.activeLabelKeys.has(nodeKey)) nodeKey = `${baseKey}#${this.activeLabelKeys.size}`;
    this.activeLabelKeys.add(nodeKey);

    const isButton = Boolean(onClick);
    let rec = this.labelNodes.get(nodeKey);
    if (rec && rec.isButton !== isButton) {
      rec.el.remove();
      this.labelNodes.delete(nodeKey);
      rec = null;
    }
    if (!rec) {
      const el = document.createElement(isButton ? 'button' : 'div');
      if (isButton) el.type = 'button';
      el.style.display = 'none';
      rec = { el, isButton, onClick: null };
      if (isButton) {
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (typeof rec.onClick === 'function') rec.onClick();
        });
      }
      this.labelLayerEl.appendChild(el);
      this.labelNodes.set(nodeKey, rec);
    }
    rec.onClick = onClick;
    const nextClass = `c3d-label c3d-label-${variant}`;
    if (rec.el.className !== nextClass) rec.el.className = nextClass;
    if (rec.el.textContent !== text) rec.el.textContent = text;
    this.labelItems.push({ el: rec.el, worldPos: worldPos.clone(), variant, coord, interactive: isButton });
  }

  updateFrame(camera, width, height, elapsedSec) {
    for (const mesh of this.pulseTargets) {
      const s = 1 + 0.14 * Math.sin(elapsedSec * 4.2);
      mesh.scale.set(s, s, s);
    }
    for (const h of this.haloTargets) animateHalo(h.ring, elapsedSec, h.phase);
    const sparkT = (elapsedSec * 0.36) % 1;
    for (const item of this.travelSparks) {
      item.spark.position.copy(item.curve.getPoint(sparkT));
    }
    if (!this.labelLayerEl || this.labelItems.length === 0) return;

    const occupied = [];
    const proj = new THREE.Vector3();
    for (const item of this.labelItems) {
      proj.copy(item.worldPos);
      proj.y += 0.55;
      proj.project(camera);
      if (proj.z > 0.995 || proj.z < -0.995) {
        if (item.el.style.display !== 'none') item.el.style.display = 'none';
        continue;
      }
      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;
      if (sx < 16 || sx > width - 16 || sy < 16 || sy > height - 16) {
        if (item.el.style.display !== 'none') item.el.style.display = 'none';
        continue;
      }
      const charW = /[\u4e00-\u9fff]/.test(item.el.textContent) ? 13 : 7.4;
      const boxW = Math.min(196, item.el.textContent.length * charW + 18);
      if (
        !item.interactive &&
        occupied.some((o) => Math.abs(o.x - sx) < (o.w + boxW) * 0.5 && Math.abs(o.y - sy) < 24)
      ) {
        if (item.el.style.display !== 'none') item.el.style.display = 'none';
        continue;
      }
      occupied.push({ x: sx, y: sy, w: boxW });
      const nextTransform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      if (item.el.style.transform !== nextTransform) item.el.style.transform = nextTransform;
      if (item.el.style.display !== '') item.el.style.display = '';
    }
  }
}
