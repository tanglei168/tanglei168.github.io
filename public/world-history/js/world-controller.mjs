// World Historical Atlas Controller integrating 2D D3 Stage, 3D WebGL Globe, 10-Era Band Scrubber,
// Ghost Diff, Place Genealogy, Person Chronicles, Locate Quiz, and Deep-Link state sync.

import '../vendor/d3/d3.min.js';
import { findWorldEra } from './world-eras-data.mjs?v=20261223';
import {
  WorldDataService,
  formatWorldYear,
  normalizeWorldYear,
} from './world-data-service.mjs?v=20261223';
import { World2DStage } from './world-2d-stage.mjs?v=20261223';
import { World3DGlobe } from './world-3d-globe.mjs?v=20261223';
import { WorldPanelsRenderer } from './world-panels.mjs?v=20261223';
import { WorldGameplayController } from './world-gameplay.mjs?v=20261223';
import {
  bindWorldDomControls,
  buildWorldEraScrubber,
  getWorldPlayStepMs,
  syncWorldScrubberUi,
} from './world-scrubber.mjs?v=20261223';
import { locateOnWorldAtlas, queryWorldSearchCatalog } from './world-search-locate.mjs?v=20261223';

export class WorldAtlasController {
  constructor(shellHooks) {
    this.d3 = globalThis.d3;
    this.shellHooks = shellHooks;
    this.data = new WorldDataService(this.d3);
    this.year = 1500;
    this.dimension = '2d';
    this.snapshot = null;
    this.features = [];
    this.ghostFeatures = null;
    this.focusedPolity = null;
    this.focusedRegion = null;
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

    const stageCallbacks = {
      onSelectPolity: (f) => this.focusPolity(f),
      onHoverPolity: (ev, f, snapYr) =>
        this._showTooltip(ev, `${f._zhName}（${formatWorldYear(snapYr)}）`),
      onLeavePolity: () => this._hideTooltip(),
      onSelectCity: (c) => this.openGenealogy(c.coord[0], c.coord[1], c.nameZh),
      onSelectPass: (p) => this.openGenealogy(p.coord[0], p.coord[1], p.nameZh),
      onSelectMilestone: (m) => this.selectMilestone(m),
      onSelectJourneyStop: (idx) => this.gameplay.selectStop(idx, true),
      onDoubleClickGeo: ([lng, lat]) => this.openGenealogy(lng, lat),
      onGlobePointClick: ([lng, lat]) => {
        const hit = this.data.findFeatureAt(this.features, lng, lat);
        if (hit) this.focusPolity(hit);
      },
      onQuizGuess: (coord) => this.gameplay.previewQuizGuess(coord),
      onBackgroundClick: () => this.panels.hideMilestoneBalloon(),
    };

    this.stage2d = new World2DStage(this.d3, svgEl, stageEl, stageCallbacks);
    this.globe3d = new World3DGlobe(this.d3, stageEl, stageCallbacks);

    this.panels = new WorldPanelsRenderer({
      clearFocus: () => {
        this.focusedPolity = null;
        this.focusedRegion = null;
        this._refreshStageAndPanels();
      },
      toggleRegion: (regId) => {
        this.focusedRegion = this.focusedRegion === regId ? null : regId;
        this.focusedPolity = null;
        const reg = this.data.regionMap.get(regId);
        if (this.focusedRegion && reg) this.flyTo(reg.center[0], reg.center[1], reg.zoom);
        else if (this.dimension === '2d') this.stage2d.resetView();
        this._refreshStageAndPanels();
      },
      hoverPolityLegend: (rawName) => {
        this.hoverLegendPolity = rawName;
        this._refreshStageOnly();
      },
      focusPolity: (f) => this.focusPolity(f),
      focusRegionCamera: (r) => {
        this.focusedRegion = r.id;
        this.flyTo(r.center[0], r.center[1], r.zoom);
        this._refreshStageAndPanels();
      },
      selectMilestone: (m) => this.selectMilestone(m),
      jumpToYear: (yr) => this.jumpToYear(yr),
      openGenealogy: (lng, lat, title) => this.openGenealogy(lng, lat, title),
      drillToChina: (cnYear) => this.shellHooks.switchScope('china', { year: cnYear }),
      drillToChinaPlace: (place, coord) =>
        this.shellHooks.switchScope('china', {
          year: Math.max(-403, this.year),
          place,
          coord,
        }),
    });

    this.gameplay = new WorldGameplayController({
      getDimension: () => this.dimension,
      onJumpAndFocus: (yr, coord, zoom) => {
        this.jumpToYear(yr).then(() => {
          if (Array.isArray(coord)) this.flyTo(coord[0], coord[1], zoom || 2.5);
        });
      },
      onCloseGenealogy: () => {
        this.activeTrace = null;
        this.panels.closeGenealogyCard();
      },
      onOpenChinaPerson: (cnKey) =>
        this.shellHooks.switchScope('china', { person: cnKey }),
      onStateChanged: () => this._refreshStageAndPanels(),
    });

    buildWorldEraScrubber(this);
    bindWorldDomControls(this);
    new ResizeObserver(() => this.resize()).observe(stageEl);
  }

  async boot(initialParams = null) {
    await this.data.init();
    this.stage2d.setStaticLayers(
      this.data.worldLand,
      this.data.modernCountries,
      this.data.nineDash
    );
    this.globe3d.setStaticData(
      this.data.worldLand,
      this.data.modernCountries,
      this.data.nineDash
    );
    const q = initialParams || new URLSearchParams(location.search);
    const startYear = normalizeWorldYear(q.get('year'), 1500);
    await this.jumpToYear(startYear, false);
    await Promise.all([
      this.data.warmKeySnapshots(),
      this.globe3d.ensureGlobeMesh(),
    ]);
    if (q.get('dim') === '3d') await this.setDimension('3d');
    this.applyQueryParams(q);
  }

  applyQueryParams(q) {
    if (q.get('quiz') === 'locate') {
      this.gameplay.startQuiz();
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

  async setDimension(dim) {
    const next = dim === '3d' ? '3d' : '2d';
    if (this.dimension === next) return next;
    const center =
      this.dimension === '2d'
        ? this.stage2d.getCenterAndZoom()
        : {
            lng: this.globe3d.getCenterGeo()[0],
            lat: this.globe3d.getCenterGeo()[1],
            zoom: 1.8,
          };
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

    const loadingEl = document.getElementById('w-loading');
    if (loadingEl) loadingEl.classList.remove('is-hidden');
    try {
      const feats = await this.data.loadSnapshot(snapMeta);
      if (token !== this.reqVersion) return false;
      this.ghostFeatures =
        prevSnapYear !== null && prevSnapYear !== snapMeta.year ? prevFeatures : null;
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
    const data = await this.data.buildCoordinateGenealogy(lng, lat);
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
    const era = findWorldEra(this.year);
    return {
      year: this.year,
      snapYear: this.snapshot ? this.snapshot.year : this.year,
      era,
      features: this.features,
      ghostFeatures: this.ghostFeatures,
      layers: this.layers,
      focusedPolity: this.hoverLegendPolity || this.focusedPolity,
      focusedRegion: this.focusedRegion,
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
    this.panels.renderLegend(this.features, this.focusedPolity, this.focusedRegion);
    this.panels.renderChroniclePane(st);
  }

  toggleAutoplay() {
    if (this.playing) {
      this.stopAutoplay();
      return;
    }
    this.playing = true;
    document.getElementById('w-act-autoplay').classList.add('is-playing');
    this.playTimer = setInterval(() => {
      if (this.year >= 2010) {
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
    const btn = document.getElementById('w-act-autoplay');
    if (btn) btn.classList.remove('is-playing');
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
      this.activeTrace = null;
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
    tip.style.left = `${Math.min(r.width - 220, Math.max(10, ev.clientX - r.left + 14))}px`;
    tip.style.top = `${Math.max(10, ev.clientY - r.top - 36)}px`;
  }

  _hideTooltip() {
    const tip = document.getElementById('w-hover-tip');
    if (tip) tip.classList.add('is-hidden');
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
