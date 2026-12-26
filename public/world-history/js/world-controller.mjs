// World Historical Atlas Controller integrating 2D D3 Stage, 3D WebGL Globe, 15-Era Piecewise Scrubber,
// Mesozoic 3D Dinosaur Turntable, 3-Tier Academic Persons, Statutory Sovereign Islands, and Deep-Link state sync.

import '../vendor/d3/d3.min.js';
import { findDinosaurById } from './world-dino-catalog.mjs?v=20261227';
import { findWorldEra } from './world-eras-data.mjs?v=20261227';
import { WorldDataService, normalizeWorldYear } from './world-data-service.mjs?v=20261227';
import { World2DStage } from './world-2d-stage.mjs?v=20261227';
import { World3DGlobe } from './world-3d-globe.mjs?v=20261227';
import { WorldPanelsRenderer } from './world-panels.mjs?v=20261227';
import { WorldGameplayController } from './world-gameplay.mjs?v=20261227';
import { createWorldControllerHooks } from './world-controller-hooks.mjs?v=20261227';
import {
  bindWorldDomControls,
  buildWorldEraScrubber,
  getWorldPlayStepMs,
  syncWorldScrubberUi,
} from './world-scrubber.mjs?v=20261227';
import { locateOnWorldAtlas, queryWorldSearchCatalog } from './world-search-locate.mjs?v=20261227';

export class WorldAtlasController {
  constructor(shellHooks) {
    this.d3 = globalThis.d3;
    this.shellHooks = shellHooks;
    this.data = new WorldDataService(this.d3);
    this.year = 2026;
    this.dimension = '2d';
    this.snapshot = null;
    this.features = [];
    this.ghostFeatures = null;
    this.focusedPolity = null;
    this.focusedRegion = null;
    this.focusedPersonProfile = null;
    this.activeTrace = null;
    this.playing = false;
    this.playSpeedIdx = 0;
    this.playTimer = null;
    this.reqVersion = 0;

    this.layers = {
      polities: true,
      labels: true,
      cities: true,
      corridors: true,
      milestones: true,
      terrain: true,
      modernBorders: false,
      modernNames: false,
    };

    this._initModules();
  }

  _initModules() {
    const stageEl = document.getElementById('w-viewport-frame');
    const svgEl = document.getElementById('world-svg');
    const { stageCallbacks, panelActions, gameplayHooks } = createWorldControllerHooks(this);

    this.stage2d = new World2DStage(this.d3, svgEl, stageEl, stageCallbacks);
    this.globe3d = new World3DGlobe(this.d3, stageEl, stageCallbacks);
    this.panels = new WorldPanelsRenderer(panelActions);
    this.gameplay = new WorldGameplayController(gameplayHooks);

    buildWorldEraScrubber(this);
    bindWorldDomControls(this);
    new ResizeObserver(() => this.resize()).observe(stageEl);
  }

  async boot(initialParams = null) {
    await this.data.init();
    this.stage2d.setStaticLayers(
      this.data.worldLand,
      this.data.modernCountries,
      this.data.nineDash,
      this.data.chinaModernFeature,
    );
    this.globe3d.setStaticData(
      this.data.worldLand,
      this.data.modernCountries,
      this.data.nineDash,
      this.data.chinaModernFeature,
    );
    const q = initialParams || new URLSearchParams(location.search);
    const startYear = normalizeWorldYear(q.get('year'), 2026);
    await this.jumpToYear(startYear, false);
    await Promise.all([this.data.warmKeySnapshots(), this.globe3d.ensureGlobeMesh()]);
    if (q.get('dim') === '3d') await this.setDimension('3d');
    this.applyQueryParams(q);
  }

  applyQueryParams(q) {
    if (q.get('quiz') === 'locate') {
      this.gameplay.startQuiz();
      return;
    }
    if (q.get('dino')) {
      const d = findDinosaurById(q.get('dino'));
      if (d) this.openDinosaur(d);
      return;
    }
    if (q.get('person')) {
      this.gameplay.openPerson(q.get('person'), Number(q.get('stop') || 0));
      return;
    }
    if (q.get('place')) {
      this.locate({ year: q.get('year') || this.year, place: q.get('place') });
    }
  }

  async openDinosaur(dino) {
    if (!dino) return;
    this.stopAutoplay();
    if (this.year > -65000000 || Math.abs(this.year - dino.snapshotYear) > 45000000) {
      await this.jumpToYear(dino.snapshotYear);
    }
    this.flyTo(dino.paleoCoord[0], dino.paleoCoord[1], 2.5);
    this.panels.openDinosaurCard(dino);
  }

  async openSovereignIsland(isl) {
    if (!isl) return;
    this.stopAutoplay();
    if (this.year < 1949) await this.jumpToYear(2026);
    this.activeTrace = isl.coord;
    this.flyTo(isl.coord[0], isl.coord[1], 5.6);
    this._refreshStageOnly();
    const data = await this.data.buildCoordinateGenealogy(isl.coord[0], isl.coord[1], this.year);
    this.panels.openGenealogyCard(data, isl.nameZh);
  }

  async focusPersonProfile(person) {
    if (!person) return;
    this.stopAutoplay();
    this.focusedPersonProfile = person;
    await this.jumpToYear(person.activeYear);
    if (Array.isArray(person.coord)) this.flyTo(person.coord[0], person.coord[1], 2.8);
    this._refreshStageOnly();
    this.panels.openPersonProfileCard(person);
  }

  async openDualComparison(dual) {
    if (!dual) return;
    this.stopAutoplay();
    await this.jumpToYear(dual.eraYear);
    this.panels.openDualComparisonCard(dual);
  }

  async jumpAndFocusPolityRecord(rec) {
    if (!rec) return;
    this.stopAutoplay();
    await this.jumpToYear(rec.peakYear);
    const hit = this.features.find((f) => f._rawName === rec.raw || f._zhName === rec.zh);
    if (hit) {
      this.focusedPolity = hit._rawName;
      this.flyTo(hit._center[0], hit._center[1], 2.5);
      this._refreshStageAndPanels();
    } else if (Array.isArray(rec.coord)) {
      this.flyTo(rec.coord[0], rec.coord[1], 2.5);
    }
  }

  async setDimension(dim) {
    const next = dim === '3d' ? '3d' : '2d';
    if (this.dimension === next) return next;
    const center =
      this.dimension === '2d'
        ? this.stage2d.getCenterAndZoom()
        : { lng: this.globe3d.getCenterGeo()[0], lat: this.globe3d.getCenterGeo()[1], zoom: 1.8 };
    this.dimension = next;
    document.getElementById('world-svg').classList.toggle('is-3d-hidden', next === '3d');
    await this.globe3d.setActive(next === '3d', center);
    if (next === '2d') {
      this.stage2d.flyToGeo(center.lng, center.lat, Math.max(1, Math.min(4, center.zoom || 1)));
    }
    this._refreshStageOnly();
    this._syncUrl();
    return next;
  }

  async jumpToYear(targetYear, syncUrl = true) {
    const token = ++this.reqVersion;
    const prevFeatures = this.features;
    const prevSnapYear = this.snapshot ? this.snapshot.year : null;
    this.year = normalizeWorldYear(targetYear, this.year);
    const snapMeta = this.data.snapshotFor(this.year);
    syncWorldScrubberUi(this.year, snapMeta);

    if (this.year > -65000000) this.panels.closeDinosaurCard();

    const loadingEl = document.getElementById('w-loading');
    if (loadingEl) loadingEl.classList.remove('is-hidden');
    try {
      const feats = await this.data.loadSnapshot(snapMeta);
      if (token !== this.reqVersion) return false;
      const showGhost =
        prevSnapYear !== null &&
        prevSnapYear !== snapMeta.year &&
        prevSnapYear > -3000 &&
        snapMeta.year > -3000 &&
        Math.abs(snapMeta.year - prevSnapYear) <= 250;
      this.ghostFeatures = showGhost ? prevFeatures : null;
      this.snapshot = snapMeta;
      this.features = feats;
      if (loadingEl) loadingEl.classList.add('is-hidden');
      this._refreshStageAndPanels();
      if (syncUrl) this._syncUrl();
      if (this.shellHooks.onWorldYearChange) {
        this.shellHooks.onWorldYearChange(this.year, findWorldEra(this.year));
      }
      return true;
    } catch (_) {
      if (loadingEl) loadingEl.classList.add('is-hidden');
      this._refreshStageAndPanels();
      if (syncUrl) this._syncUrl();
      return false;
    }
  }

  focusPolity(feature) {
    if (!feature || !feature._rawName) return;
    this.focusedPolity = this.focusedPolity === feature._rawName ? null : feature._rawName;
    if (this.focusedPolity) this.flyTo(feature._center[0], feature._center[1], 2.5);
    this._refreshStageAndPanels();
  }

  selectMilestone(m) {
    this.stopAutoplay();
    this.jumpToYear(m.year).then(() => {
      if (Array.isArray(m.coord)) this.flyTo(m.coord[0], m.coord[1], 2.8);
      this.panels.showMilestoneBalloon(m);
    });
  }

  async openGenealogy(lng, lat, customTitle = '') {
    this.activeTrace = [lng, lat];
    this.flyTo(lng, lat, 3.0);
    this._refreshStageOnly();
    const data = await this.data.buildCoordinateGenealogy(lng, lat, this.year);
    this.panels.openGenealogyCard(data, customTitle);
    this._syncUrl();
    return data;
  }

  flyTo(lng, lat, zoom = 2.6) {
    if (this.dimension === '3d') this.globe3d.flyToGeo(lng, lat, zoom);
    else this.stage2d.flyToGeo(lng, lat, zoom);
  }

  async locate(opts) {
    return locateOnWorldAtlas(this, opts);
  }

  searchCatalog(query) {
    return queryWorldSearchCatalog(this, query);
  }

  _currentRenderState() {
    return {
      year: this.year,
      snapYear: this.snapshot ? this.snapshot.year : this.year,
      era: findWorldEra(this.year),
      features: this.features,
      ghostFeatures: this.ghostFeatures,
      layers: this.layers,
      focusedPolity: this.hoverLegendPolity || this.focusedPolity,
      focusedRegion: this.focusedRegion,
      focusedPersonProfile: this.focusedPersonProfile,
      activeTrace: this.activeTrace,
      journey: this.gameplay.journey,
      quiz: this.gameplay.quiz,
    };
  }

  _refreshStageOnly() {
    const st = this._currentRenderState();
    this.stage2d.render(st);
    this.globe3d.render(st);
  }

  _refreshStageAndPanels() {
    const st = this._currentRenderState();
    this.stage2d.render(st);
    this.globe3d.render(st);
    this.panels.renderLegend(this.features, this.focusedPolity, this.focusedRegion, this.year);
    this.panels.renderChroniclePane(st);
  }

  toggleAutoplay() {
    if (this.playing) {
      this.stopAutoplay();
      return;
    }
    this.playing = true;
    document.getElementById('w-act-autoplay')?.classList.add('is-playing');
    this.playTimer = setInterval(() => {
      if (this.year >= 2026) {
        this.stopAutoplay();
        return;
      }
      this.jumpToYear(this.data.adjacentSnapshotYear(this.year, 1));
    }, getWorldPlayStepMs(this.playSpeedIdx));
  }

  stopAutoplay() {
    this.playing = false;
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
    document.getElementById('w-act-autoplay')?.classList.remove('is-playing');
  }

  handleKeydown(e) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (this.gameplay.journey) {
        this.gameplay.stepStop(e.key === 'ArrowRight' ? 1 : -1);
      } else {
        this.stopAutoplay();
        const next = e.shiftKey
          ? this.year + (e.key === 'ArrowRight' ? 10 : -10)
          : this.data.adjacentSnapshotYear(this.year, e.key === 'ArrowRight' ? 1 : -1);
        this.jumpToYear(next);
      }
    } else if (e.key === ' ') {
      e.preventDefault();
      if (this.gameplay.journey) this.gameplay.toggleJourneyAutoplay();
      else this.toggleAutoplay();
    } else if (e.key === 'Escape') {
      this.panels.hideMilestoneBalloon();
      this.panels.toggleCompare(false);
      this.panels.closeGenealogyCard();
      this.panels.closeDinosaurCard();
      this.panels.closePersonCard();
      this.activeTrace = null;
      this.focusedPersonProfile = null;
      this._refreshStageOnly();
    }
  }

  _showTooltip(ev, text) {
    const tip = document.getElementById('w-hover-tip');
    const stage = document.getElementById('w-viewport-frame');
    if (!tip || !stage) return;
    const r = stage.getBoundingClientRect();
    tip.textContent = text;
    tip.classList.remove('is-hidden');
    tip.style.left = `${Math.min(r.width - 230, Math.max(10, ev.clientX - r.left + 14))}px`;
    tip.style.top = `${Math.max(10, ev.clientY - r.top - 36)}px`;
  }

  _hideTooltip() {
    document.getElementById('w-hover-tip')?.classList.add('is-hidden');
  }

  _syncUrl() {
    if (window.__WORLD_CULTURE_SCOPE !== 'world') return;
    const p = new URLSearchParams();
    p.set('scope', 'world');
    if (this.dimension === '3d') p.set('dim', '3d');
    p.set('year', String(this.year));
    if (this.gameplay.journey && this.gameplay.journey.kind === 'person') {
      p.set('person', this.gameplay.journey.key);
      p.set('stop', String(this.gameplay.journey.activeIdx));
    }
    history.replaceState(null, '', `${location.pathname}?${p.toString()}`);
  }

  resize() {
    this.stage2d.resize();
    if (this.dimension === '3d') this.globe3d.resize();
  }
}
