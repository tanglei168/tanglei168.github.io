// 3D spatial overlays for China 3D Terrain Sandbox: Great Wall/Silk Road corridors,
// imperial capital spires, 20 strategic mountain pass bastions, milestone beacons,
// 3D parabolic person journey & custom poetry arcs, and 3D locate-quiz pins.

import * as THREE from '../vendor/three/three.module.min.js';
import { geoToWorld3D, stageToWorld3D } from './china-3d-dem.mjs?v=20261223';

function isChecked(id, fallback = true) {
  const el = document.getElementById(id);
  return el ? Boolean(el.checked) : fallback;
}

function disposeGroup(group) {
  while (group.children.length > 0) {
    const child = group.children.pop();
    if (child.children && child.children.length > 0) disposeGroup(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  }
}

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
    this.interactiveMeshes = [];
    this.labelItems = [];
    this.pulseTargets = [];
    this.activeArcCurve = null;
    this.travelSpark = null;
  }

  rebuild(app, dem, exaggeration) {
    if (!app || !dem) return;
    disposeGroup(this.corridorGroup);
    disposeGroup(this.markerGroup);
    disposeGroup(this.journeyGroup);
    disposeGroup(this.pinGroup);
    this.interactiveMeshes = [];
    this.labelItems = [];
    this.pulseTargets = [];
    this.activeArcCurve = null;
    this.travelSpark = null;
    if (this.labelLayerEl) this.labelLayerEl.replaceChildren();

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
  }

  _buildCorridors(app, dem, exaggeration) {
    const year = app.year;
    const colors = {
      wall: 0x8c2f1f,
      canal: 0x1d6f96,
      road: 0xb5651d,
      sea: 0x285f88,
    };
    for (const c of app.corridors || []) {
      if (Array.isArray(c.span) && (year < c.span[0] || year > c.span[1])) continue;
      const color = colors[c.kind] || 0x9b4d26;
      for (const seg of c.segments || []) {
        if (!Array.isArray(seg) || seg.length < 2) continue;
        const pts = seg.map(([lng, lat]) => geoToWorld3D(dem, lng, lat, exaggeration, 0.09));
        const curve = new THREE.CatmullRomCurve3(pts);
        const steps = Math.max(12, seg.length * 4);
        const radius = c.kind === 'wall' ? 0.085 : 0.065;
        const geom = new THREE.TubeGeometry(curve, steps, radius, 6, false);
        const mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.45,
          metalness: 0.12,
        });
        this.corridorGroup.add(new THREE.Mesh(geom, mat));
      }
    }
  }

  _buildSettlementsAndPasses(app, dynasty, dem, exaggeration) {
    const year = app.year;
    const settlements = (dynasty && dynasty.settlements) || [];
    const capGeom = new THREE.CylinderGeometry(0.11, 0.28, 1.35, 8);
    const cityGeom = new THREE.CylinderGeometry(0.09, 0.14, 0.55, 8);

    for (const s of settlements) {
      if (!Array.isArray(s.coord)) continue;
      if (s.appear !== undefined && year < s.appear) continue;
      if (s.vanish !== undefined && year > s.vanish) continue;
      const isCap =
        typeof app._isSettlementCapital === 'function'
          ? app._isSettlementCapital(s, year)
          : Boolean(s.isCapital);
      const pos = geoToWorld3D(dem, s.coord[0], s.coord[1], exaggeration, isCap ? 0.68 : 0.28);
      const mat = new THREE.MeshStandardMaterial({
        color: isCap ? 0xb53826 : 0x2c3036,
        emissive: isCap ? 0x4c120a : 0x000000,
        roughness: 0.35,
        metalness: 0.2,
      });
      const mesh = new THREE.Mesh(isCap ? capGeom.clone() : cityGeom.clone(), mat);
      mesh.position.copy(pos);
      const name =
        typeof app._settlementAncient === 'function'
          ? app._settlementAncient(s, year)
          : s.ancient;
      mesh.userData = { kind: 'place', lng: s.coord[0], lat: s.coord[1], label: name };
      this.markerGroup.add(mesh);
      this.interactiveMeshes.push(mesh);
      if (isCap || settlements.length <= 48) {
        this._registerLabel(pos, name, isCap ? 'cap' : 'city', s.coord);
      }
    }
    capGeom.dispose();
    cityGeom.dispose();

    const passes = (window.ATLAS_LORE_DATA && window.ATLAS_LORE_DATA.STRATEGIC_PASSES) || [];
    const passGeom = new THREE.BoxGeometry(0.42, 0.52, 0.42);
    for (const p of passes) {
      if (!Array.isArray(p.coord)) continue;
      if (p.appear !== undefined && year < p.appear) continue;
      if (p.vanish !== undefined && year > p.vanish) continue;
      const pos = geoToWorld3D(dem, p.coord[0], p.coord[1], exaggeration, 0.28);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x7c4a1d,
        roughness: 0.42,
        metalness: 0.22,
      });
      const mesh = new THREE.Mesh(passGeom.clone(), mat);
      mesh.position.copy(pos);
      mesh.rotation.y = Math.PI * 0.25;
      const pName =
        typeof app._passName === 'function' ? app._passName(p, year, app.locale) : p.ancientZh;
      mesh.userData = { kind: 'pass', lng: p.coord[0], lat: p.coord[1], label: pName };
      this.markerGroup.add(mesh);
      this.interactiveMeshes.push(mesh);
      this._registerLabel(pos, pName, 'pass', p.coord);
    }
    passGeom.dispose();
  }

  _buildMilestones(app, dynasty, dem, exaggeration) {
    const list = (dynasty && dynasty.milestones) || [];
    for (const m of list) {
      if (!Array.isArray(m.coord)) continue;
      const isActive = m.year === app.year;
      if (!isActive && Math.abs(m.year - app.year) > 35) continue;
      const pos = geoToWorld3D(dem, m.coord[0], m.coord[1], exaggeration, isActive ? 0.95 : 0.45);
      const geom = new THREE.OctahedronGeometry(isActive ? 0.34 : 0.2, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: isActive ? 0xd46b18 : 0x9c542e,
        emissive: isActive ? 0x6b2c06 : 0x1a0b04,
        roughness: 0.28,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.copy(pos);
      mesh.userData = { kind: 'milestone', milestone: m, dynasty, lng: m.coord[0], lat: m.coord[1] };
      this.markerGroup.add(mesh);
      this.interactiveMeshes.push(mesh);
      if (isActive) this.pulseTargets.push(mesh);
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
        color: isCurrentLeg ? 0xc22f1d : 0x8f4d38,
        emissive: isCurrentLeg ? 0x5c1208 : 0x1a0804,
        transparent: true,
        opacity: isCurrentLeg ? 0.96 : 0.68,
        roughness: 0.3,
      });
      this.journeyGroup.add(new THREE.Mesh(tube, mat));
      if (isCurrentLeg) {
        this.activeArcCurve = curve;
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xffe5b4 })
        );
        this.journeyGroup.add(spark);
        this.travelSpark = spark;
      }
    }

    for (const st of stops) {
      const isCur = st.idx === activeIdx;
      const pos = geoToWorld3D(dem, st.coord[0], st.coord[1], exaggeration, isCur ? 0.85 : 0.45);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(isCur ? 0.34 : 0.22, 14, 14),
        new THREE.MeshStandardMaterial({
          color: isCur ? 0xc22f1d : 0x1f2428,
          emissive: isCur ? 0x55120a : 0x000000,
        })
      );
      sphere.position.copy(pos);
      sphere.userData = {
        kind: isPerson ? 'person-stop' : 'route-stop',
        stopIdx: st.idx,
        lng: st.coord[0],
        lat: st.coord[1],
      };
      this.journeyGroup.add(sphere);
      this.interactiveMeshes.push(sphere);
      this._registerLabel(pos, st.label, isCur ? 'route-active' : 'route', st.coord);
    }
  }

  _buildPins(app, dem, exaggeration) {
    if (Array.isArray(app.activeTrace) && app.activeTrace.length === 2) {
      const [lng, lat] = app.activeTrace;
      const pos = geoToWorld3D(dem, lng, lat, exaggeration, 1.15);
      const pin = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 1.3, 14),
        new THREE.MeshStandardMaterial({ color: 0xb53826, emissive: 0x451008, roughness: 0.28 })
      );
      pin.position.copy(pos);
      pin.rotation.x = Math.PI;
      this.pinGroup.add(pin);
      this.pulseTargets.push(pin);
    }

    const q = app.challenge;
    if (q && Array.isArray(q.pendingGuess)) {
      const pos = stageToWorld3D(dem, q.pendingGuess[0], q.pendingGuess[1], exaggeration, 0.9);
      const guessPin = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 1.2, 14),
        new THREE.MeshStandardMaterial({ color: 0xc22f1d, emissive: 0x4d1109 })
      );
      guessPin.position.copy(pos);
      guessPin.rotation.x = Math.PI;
      this.pinGroup.add(guessPin);
      this._registerLabel(pos, '点击此处确认落针', 'quiz-confirm', null, () => {
        if (app.challenge && Array.isArray(app.challenge.pendingGuess)) {
          app._evaluateLocateClick(app.challenge.pendingGuess[0], app.challenge.pendingGuess[1]);
        }
      });
    } else if (q && q.answered && q.deck[q.index]) {
      const ansCoord = q.deck[q.index].settlement.coord;
      const ansPos = geoToWorld3D(dem, ansCoord[0], ansCoord[1], exaggeration, 1.0);
      const ansPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.34, 1.4, 12),
        new THREE.MeshStandardMaterial({ color: 0x1d5c38, emissive: 0x0b2918 })
      );
      ansPin.position.copy(ansPos);
      this.pinGroup.add(ansPin);
      const nextLabel = q.index + 1 >= q.deck.length ? '查看成绩 ›' : '下一题 ›';
      this._registerLabel(ansPos, `${q.deck[q.index].settlement.ancient} · ${nextLabel}`, 'quiz-next', ansCoord, () => {
        const nextBtn = document.getElementById('act-next-round');
        if (nextBtn && typeof nextBtn.onclick === 'function') nextBtn.onclick();
        else if (typeof app._advanceChallengeRound === 'function') app._advanceChallengeRound();
      });
    }
  }

  _registerLabel(worldPos, text, variant, coord, onClick = null) {
    if (!this.labelLayerEl || !text) return;
    const el = document.createElement(onClick ? 'button' : 'div');
    if (onClick) el.type = 'button';
    el.className = `c3d-label c3d-label-${variant}`;
    el.textContent = text;
    if (onClick) {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick();
      });
    }
    this.labelLayerEl.appendChild(el);
    this.labelItems.push({ el, worldPos: worldPos.clone(), variant, coord, interactive: Boolean(onClick) });
  }

  updateFrame(camera, width, height, elapsedSec) {
    for (const mesh of this.pulseTargets) {
      const s = 1 + 0.14 * Math.sin(elapsedSec * 4.2);
      mesh.scale.set(s, s, s);
    }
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
        item.el.style.display = 'none';
        continue;
      }
      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;
      if (sx < 16 || sx > width - 16 || sy < 16 || sy > height - 16) {
        item.el.style.display = 'none';
        continue;
      }
      const priority = item.interactive || item.variant === 'cap' || item.variant === 'route-active';
      const boxW = Math.min(180, item.el.textContent.length * 13 + 18);
      if (
        !priority &&
        occupied.some((o) => Math.abs(o.x - sx) < (o.w + boxW) * 0.5 && Math.abs(o.y - sy) < 24)
      ) {
        item.el.style.display = 'none';
        continue;
      }
      occupied.push({ x: sx, y: sy, w: boxW });
      item.el.style.display = '';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
}
