// 3D spatial overlays for China 3D Terrain Sandbox: Great Wall/Silk Road corridors,
// imperial capital spires, 20 strategic mountain pass bastions, milestone beacons,
// 3D parabolic person journey & custom poetry arcs, and 3D locate-quiz pins.

import * as THREE from '../vendor/three/three.module.min.js';
import { geoToWorld3D, stageToWorld3D } from './china-3d-dem.mjs?v=20261237';
import { selectVisible3DSettlementsAndPasses } from './china-3d-topo.mjs?v=20261237';
import { createPinKit, buildMapPin, buildHaloRing, animateHalo, PIN_COLORS } from './map-pin-3d.mjs?v=20261237';

// Sandbox world units are ~3x the globe's, so pins are scaled up uniformly per role.
const PIN_SCALE = Object.freeze({ capital: 3.4, city: 2.6, pass: 2.6, milestone: 2.8, stop: 2.8, trace: 3.4 });

export { selectVisible3DSettlementsAndPasses };

function isChecked(id, fallback = true) {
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
  cap: 4,
  route: 3,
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
    this.activeArcCurve = null;
    this.travelSpark = null;
  }

  // Places a forest-palette pin at a sandbox position; returns its top (for label anchoring).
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
    this.activeArcCurve = null;
    this.travelSpark = null;

    const dynasty = app.dynasties[app.dynastyIdx] || app.dynasties[0];
    const inQuiz = Boolean(app.challenge);

    if (isChecked('chk-corridors', true)) {
      this._buildCorridors(app, dem, exaggeration);
    }
    if (!inQuiz && isChecked('chk-settlements', true)) {
      this._buildSettlementsAndPasses(app, dynasty, dem, exaggeration);
    }
    if (!inQuiz && isChecked('chk-milestones', true)) {
      this._buildMilestones(app, dynasty, dem, exaggeration);
    }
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
    const colors = {
      wall: 0x5a3826,
      canal: 0x1f6f8b,
      road: 0x9c6317,
      sea: 0x2c5d8f,
    };
    for (const c of app.corridors || []) {
      if (Array.isArray(c.span) && (year < c.span[0] || year > c.span[1])) continue;
      const color = colors[c.kind] || 0x9c6317;
      for (const seg of c.segments || []) {
        if (!Array.isArray(seg) || seg.length < 2) continue;
        const pts = seg.map(([lng, lat]) => geoToWorld3D(dem, lng, lat, exaggeration, 0.06));
        const curve = new THREE.CatmullRomCurve3(pts);
        const steps = Math.max(24, seg.length * 6);
        if (c.kind === 'wall') {
          const geom = new THREE.TubeGeometry(curve, steps, 0.042, 5, false);
          const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05 });
          this.corridorGroup.add(new THREE.Mesh(geom, mat));
        } else {
          const sampled = curve.getPoints(steps);
          const lineGeom = new THREE.BufferGeometry().setFromPoints(sampled);
          const lineMat = new THREE.LineDashedMaterial({
            color,
            dashSize: c.kind === 'canal' ? 0.24 : 0.16,
            gapSize: c.kind === 'canal' ? 0.12 : 0.15,
            transparent: true,
            opacity: 0.86,
          });
          const line = new THREE.Line(lineGeom, lineMat);
          line.computeLineDistances();
          this.corridorGroup.add(line);
        }
      }
    }
  }

  _buildSettlementsAndPasses(app, dynasty, dem, exaggeration) {
    const { settlements, passes } = selectVisible3DSettlementsAndPasses(app, dynasty);
    for (const item of settlements) {
      const { coord, isCap, label, showLabel } = item;
      const pos = geoToWorld3D(dem, coord[0], coord[1], exaggeration, 0.02);
      const ud = { kind: 'place', lng: coord[0], lat: coord[1], label };
      const top = this._pin(pos, isCap ? 'capital' : 'city', isCap ? PIN_SCALE.capital : PIN_SCALE.city, ud);
      if (showLabel) {
        const key = `place:${coord[0].toFixed(4)},${coord[1].toFixed(4)}`;
        this._registerLabel(top, label, isCap ? 'cap' : 'city', coord, null, key);
      }
    }

    for (const p of passes) {
      const pos = geoToWorld3D(dem, p.coord[0], p.coord[1], exaggeration, 0.02);
      const ud = { kind: 'pass', lng: p.coord[0], lat: p.coord[1], label: p.label };
      const top = this._pin(pos, 'pass', PIN_SCALE.pass, ud);
      const key = `pass:${p.coord[0].toFixed(4)},${p.coord[1].toFixed(4)}`;
      this._registerLabel(top, p.label, 'pass', p.coord, null, key);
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
    let stops = [];
    let activeIdx = -1;
    let isPerson = false;

    if (app.activePerson && Array.isArray(app.activePerson.events)) {
      stops = app.activePerson.events
        .filter((ev) => Array.isArray(ev.coord))
        .map((ev, idx) => ({
          coord: ev.coord,
          label: `${idx + 1}. ${ev.siteZh || ev.site || ''}`,
          idx,
        }));
      activeIdx = app.activePersonEventIdx;
      isPerson = true;
    } else if (app.activeCustomRoute && Array.isArray(app.activeCustomRoute.stops)) {
      stops = app.activeCustomRoute.stops
        .filter((st) => Array.isArray(st.coord))
        .map((st, idx) => ({
          coord: st.coord,
          label: `${idx + 1}. ${st.resolvedName || st.raw || ''}`,
          idx,
        }));
      activeIdx = app.customRouteStopIdx;
    }
    if (stops.length === 0) return;

    for (let i = 0; i < stops.length - 1; i += 1) {
      const p1 = geoToWorld3D(dem, stops[i].coord[0], stops[i].coord[1], exaggeration, 0.22);
      const p2 = geoToWorld3D(dem, stops[i + 1].coord[0], stops[i + 1].coord[1], exaggeration, 0.22);
      const dist = p1.distanceTo(p2);
      if (dist < 0.05) continue;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.y = Math.max(p1.y, p2.y) + Math.min(6.2, Math.max(0.9, dist * 0.28));
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const isCurrentLeg = activeIdx === i + 1 || (activeIdx < 0 && i === 0);
      const tube = new THREE.TubeGeometry(curve, 32, isCurrentLeg ? 0.14 : 0.08, 8, false);
      const mat = new THREE.MeshStandardMaterial({
        color: isCurrentLeg ? 0x244F75 : 0x66625A,
        emissive: isCurrentLeg ? 0x1A1917 : 0x000000,
        transparent: true,
        opacity: isCurrentLeg ? 0.96 : 0.68,
        roughness: 0.3,
      });
      this.journeyGroup.add(new THREE.Mesh(tube, mat));
      if (isCurrentLeg) {
        this.activeArcCurve = curve;
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xF3C98B })
        );
        this.journeyGroup.add(spark);
        this.travelSpark = spark;
      }
    }

    for (const st of stops) {
      const isCur = st.idx === activeIdx;
      const pos = geoToWorld3D(dem, st.coord[0], st.coord[1], exaggeration, 0.02);
      const ud = { kind: isPerson ? 'person-stop' : 'route-stop', stopIdx: st.idx, lng: st.coord[0], lat: st.coord[1] };
      const halo = isCur ? { color: PIN_COLORS.green, size: 1.9 } : null;
      const top = this._pin(pos, isCur ? 'stop-active' : 'stop', PIN_SCALE.stop, ud, this.journeyGroup, halo);
      this._registerLabel(top, st.label, isCur ? 'route-active' : 'route', st.coord, null, `stop:${isPerson ? 'p' : 'r'}:${st.idx}`);
    }
  }

  _buildPins(app, dem, exaggeration) {
    if (Array.isArray(app.activeTrace) && app.activeTrace.length === 2) {
      const [lng, lat] = app.activeTrace;
      const pos = geoToWorld3D(dem, lng, lat, exaggeration, 0.02);
      this._pin(pos, 'trace', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.green, size: 2.4 });
    }

    const q = app.challenge;
    if (q && Array.isArray(q.pendingGuess)) {
      const ground = stageToWorld3D(dem, q.pendingGuess[0], q.pendingGuess[1], exaggeration, 0.02);
      const pos = this._pin(ground, 'guess', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.warn, size: 2.0 });
      this._registerLabel(pos, '点击此处确认落针', 'quiz-confirm', null, () => {
        if (app.challenge && Array.isArray(app.challenge.pendingGuess)) {
          app._evaluateLocateClick(app.challenge.pendingGuess[0], app.challenge.pendingGuess[1]);
        }
      }, 'quiz:confirm');
    } else if (q && q.answered && q.deck[q.index]) {
      const ansCoord = q.deck[q.index].settlement.coord;
      const ansGround = geoToWorld3D(dem, ansCoord[0], ansCoord[1], exaggeration, 0.02);
      const ansPos = this._pin(ansGround, 'answer', PIN_SCALE.trace, null, this.pinGroup, { color: PIN_COLORS.green, size: 2.4 });
      const nextLabel = q.index + 1 >= q.deck.length ? '查看成绩 ›' : '下一题 ›';
      this._registerLabel(ansPos, `${q.deck[q.index].settlement.ancient} · ${nextLabel}`, 'quiz-next', ansCoord, () => {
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
    if (this.activeArcCurve && this.travelSpark) {
      const t = (elapsedSec * 0.36) % 1;
      this.travelSpark.position.copy(this.activeArcCurve.getPoint(t));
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
      const isPriority = item.interactive || item.variant === 'cap' || item.variant === 'route-active';
      const boxW = Math.min(180, item.el.textContent.length * 13 + 18);
      if (
        !isPriority &&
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
