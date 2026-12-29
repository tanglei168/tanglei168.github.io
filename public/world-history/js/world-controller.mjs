// World Historical Atlas Controller integrating 2D D3 Stage, 3D WebGL Globe, 15-Era Piecewise Scrubber,
// Mesozoic 3D Dinosaur Turntable, 3-Tier Academic Persons, Statutory Sovereign Islands, and Deep-Link state sync.

import '../vendor/d3/d3.min.js';
import { dinosaursForYear, findDinosaurById } from './world-dino-catalog.mjs?v=20261245';
import { prewarmDinoAssets } from './world-dino-gltf.mjs?v=20261245';
import { findWorldEra } from './world-eras-data.mjs?v=20261245';
import { WorldDataService, normalizeWorldYear } from './world-data-service.mjs?v=20261245';
import { World2DStage } from './world-2d-stage.mjs?v=20261245';
import { World3DGlobe } from './world-3d-globe.mjs?v=20261245';
import { WorldPanelsRenderer } from './world-panels.mjs?v=20261245';
import { WorldGameplayController } from './world-gameplay.mjs?v=20261245';
import {
  createWorldControllerHooks, handleWorldKeydown, hideWorldTooltip, noteWorldUserGesture,
  runToggleWorldAutoplay, scheduleNextWorldPlayStep, showWorldTooltip, stepWorldMilestone,
  syncAutoplayBtnUi, syncWorldUrlState,
} from './world-controller-hooks.mjs?v=20261245';
import { bindWorldDomControls, buildWorldEraScrubber, syncWorldScrubberUi } from './world-scrubber.mjs?v=20261245';
import { locateOnWorldAtlas, queryWorldSearchCatalog } from './world-search-locate.mjs?v=20261245';

const CARD_XFRAC = () => (typeof window !== 'undefined' && window.innerWidth > 960 ? 0.38 : 0.5);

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
    this.focusedContinent = null;
    this.focusedRegion = null;
    this.hoverLegendPolity = null;
    this.hoverMapPolity = null;
    this.hoverContinent = null;
    this.suppressedHoverPolity = null;
    this.suppressedHoverContinent = null;
    this.focusedPersonProfile = null;
    this.activeMilestone = null;
    this.activeTrace = null;
    this.playing = false;
    this.playSpeedIdx = 0;
    this.playTimer = null;
    this.playSessionId = 0;
    this.loadingTimer = null;
    this.reqVersion = 0;
    this.layers = {
      polities: true, labels: true, cities: true, corridors: true,
      milestones: true, terrain: true, modernBorders: false, modernNames: false,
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
    const { worldLand, modernCountries, nineDash, chinaModernFeature } = this.data;
    this.stage2d.setStaticLayers(worldLand, modernCountries, nineDash, chinaModernFeature);
    this.globe3d.setStaticData(worldLand, modernCountries, nineDash, chinaModernFeature);
    const q = initialParams || new URLSearchParams(location.search);
    const startYear = normalizeWorldYear(q.get('year'), 2026);
    await this.jumpToYear(startYear, false);
    if (q.get('dim') !== '2d') await this.setDimension('3d', { initialBoot: true });
    else this.globe3d.ensureGlobeMesh().catch(() => {});
    this.data.startIdlePrefetch(startYear);
    this.applyQueryParams(q);
  }

  applyQueryParams(q) {
    if (q.get('quiz') === 'locate') { this.gameplay.startQuiz(); return; }
    if (q.get('dino')) { const d = findDinosaurById(q.get('dino')); if (d) this.openDinosaur(d); return; }
    if (q.get('person')) { this.gameplay.openPerson(q.get('person'), Number(q.get('stop') || 0)); return; }
    if (q.get('place')) {
      this.locate({ year: q.get('year') || this.year, place: q.get('place') });
    }
  }

  async openDinosaur(dino) {
    if (!dino) return;
    this.stopAutoplay();
    prewarmDinoAssets([dino], { includeFossil: true });
    if (this.year > -65000000 || Math.abs(this.year - dino.snapshotYear) > 45000000) {
      await this.jumpToYear(dino.snapshotYear);
    }
    this.flyTo(dino.paleoCoord[0], dino.paleoCoord[1], 2.5, CARD_XFRAC());
    this.panels.openDinosaurCard(dino);
  }

  async openSovereignIsland(isl) {
    if (!isl) return;
    this.stopAutoplay();
    if (this.year < 1949) await this.jumpToYear(2026);
    this.activeTrace = isl.coord;
    this.flyTo(isl.coord[0], isl.coord[1], 5.6, CARD_XFRAC(), 0.45);
    this._refreshStageOnly();
    const data = await this.data.buildCoordinateGenealogy(isl.coord[0], isl.coord[1], this.year);
    this.panels.openGenealogyCard(data, isl.nameZh);
  }

  async focusPersonProfile(person) {
    if (!person) return;
    this.stopAutoplay();
    this.focusedPersonProfile = person;
    await this.jumpToYear(person.activeYear);
    if (Array.isArray(person.coord)) this.flyTo(person.coord[0], person.coord[1], 2.8, CARD_XFRAC(), 0.45);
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

  async setDimension(dim, opts = {}) {
    const next = dim === '3d' ? '3d' : '2d';
    if (this.dimension === next) return next;
    const center =
      this.dimension === '2d'
        ? this.stage2d.getCenterAndZoom()
        : { lng: this.globe3d.getCenterGeo()[0], lat: this.globe3d.getCenterGeo()[1], zoom: 1.8 };
    this.dimension = next;
    document.getElementById('world-svg').classList.toggle('is-3d-hidden', next === '3d');
    await this.globe3d.setActive(
      next === '3d',
      opts.initialBoot ? { ...center, initialBoot: true } : { lng: center.lng, lat: center.lat },
    );
    if (next === '2d') {
      this.stage2d.flyToGeo(center.lng, center.lat, Math.max(1, Math.min(4, center.zoom || 1)));
    }
    this._refreshStageOnly();
    this._syncUrl();
    return next;
  }

  _clearLoadingIndicator() {
    if (this.loadingTimer) {
      clearTimeout(this.loadingTimer);
      this.loadingTimer = null;
    }
    document.getElementById('w-loading')?.classList.add('is-hidden');
  }

  _finalizeYearApply(snapMeta, feats, prevSnapYear, prevFeatures, syncUrl, skipGlobeTexture = false) {
    const showGhost =
      prevSnapYear !== null &&
      prevSnapYear !== snapMeta.year &&
      prevSnapYear > -3000 &&
      snapMeta.year > -3000 &&
      Math.abs(snapMeta.year - prevSnapYear) <= 250;
    if (prevSnapYear !== snapMeta.year) {
      this.ghostFeatures = showGhost ? prevFeatures : null;
    }
    this.snapshot = snapMeta;
    this.features = this.data.adaptFeaturesForYear(feats, snapMeta.year, this.year);
    if (this.year >= 1949 && this.focusedPolity === 'Republic of China') {
      this.focusedPolity = "People's Republic of China";
    }
    this._clearLoadingIndicator();
    this._refreshStageAndPanels({ skipGlobeTexture });
    this.data.prefetchAround(this.year, 2);
    if (this.year <= -65000000) prewarmDinoAssets(dinosaursForYear(this.year));
    if (syncUrl) this._syncUrl();
    if (this.shellHooks.onWorldYearChange) {
      this.shellHooks.onWorldYearChange(this.year, findWorldEra(this.year));
    }
  }

  async jumpToYear(targetYear, syncUrl = true) {
    const token = ++this.reqVersion;
    const prevFeatures = this.features;
    const prevSnapYear = this.snapshot ? this.snapshot.year : null;
    this.year = normalizeWorldYear(targetYear, this.year);
    const snapMeta = this.data.snapshotFor(this.year);
    syncWorldScrubberUi(this.year, snapMeta);

    if (this.year > -65000000) this.panels.closeDinosaurCard();
    if (!snapMeta) return false;

    if (this.data.hasSnapshotSync(snapMeta)) {
      const rawFeats = this.data.getSnapshotSync(snapMeta);
      const nextFeats = this.data.adaptFeaturesForYear(rawFeats, snapMeta.year, this.year);
      const sameTexture =
        prevSnapYear === snapMeta.year &&
        nextFeats.length === prevFeatures.length &&
        nextFeats.every((f, idx) => f._zhName === prevFeatures[idx]?._zhName);
      this._finalizeYearApply(snapMeta, rawFeats, prevSnapYear, prevFeatures, syncUrl, sameTexture);
      return true;
    }

    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = setTimeout(() => {
      if (token === this.reqVersion) {
        document.getElementById('w-loading')?.classList.remove('is-hidden');
      }
    }, 180);

    try {
      const rawFeats = await this.data.loadSnapshot(snapMeta);
      if (token !== this.reqVersion) return false;
      this._finalizeYearApply(snapMeta, rawFeats, prevSnapYear, prevFeatures, syncUrl, false);
      return true;
    } catch (_) {
      if (token === this.reqVersion) {
        this._clearLoadingIndicator();
        this._refreshStageAndPanels();
        if (syncUrl) this._syncUrl();
      }
      return false;
    }
  }

  focusPolity(feature) {
    if (!feature || !feature._rawName) return;
    const isSame = this.focusedPolity === feature._rawName;
    this.focusedPolity = isSame ? null : feature._rawName;
    if (isSame) {
      this.hoverLegendPolity = null;
      this.hoverMapPolity = null;
      this.suppressedHoverPolity = feature._rawName;
      this.panels.syncMapHover(null, null);
    } else {
      this.suppressedHoverPolity = null;
      this.focusedContinent = null;
      this.flyTo(feature._center[0], feature._center[1], this.dimension === '3d' ? null : 2.5);
    }
    this._refreshStageAndPanels();
  }

  toggleContinent(contId) {
    if (!contId) return;
    const isSame = this.focusedContinent === contId;
    this.focusedContinent = isSame ? null : contId;
    this.focusedPolity = null;
    this.hoverContinent = null;
    this.suppressedHoverContinent = isSame ? contId : null;
    const cont = this.data.continentMap.get(contId);
    if (this.focusedContinent && cont) {
      this.flyTo(cont.center[0], cont.center[1], this.dimension === '3d' ? null : cont.zoom);
    } else if (this.dimension === '2d') {
      this.stage2d.resetView();
    }
    this._refreshStageAndPanels();
  }

  selectMilestone(m) {
    if (!m) return;
    this.stopAutoplay();
    this.activeMilestone = m;
    this.jumpToYear(m.year).then(() => {
      if (Array.isArray(m.coord)) {
        this.flyTo(m.coord[0], m.coord[1], this.dimension === '3d' ? null : 2.8);
      }
      this.panels.showMilestoneBalloon(m);
    });
  }

  stepMilestone(dir) { stepWorldMilestone(this, dir); }

  selectCorridor(cor) {
    if (!cor) return;
    const seg = cor.segments?.[0] || [];
    const mid = seg[Math.floor(seg.length * 0.5)] || null;
    if (mid) this.flyTo(mid[0], mid[1], this.dimension === '3d' ? null : 2.1);
    const kindZh = cor.kind === 'road' ? '陆上历史商道与走廊' : '海上丝路与跨洋航道';
    const fromZh = cor.span[0] < 0 ? `前${Math.abs(cor.span[0])}年` : `${cor.span[0]}年`;
    this.panels.showMilestoneBalloon({
      year: this.year, site: `${kindZh}（${fromZh}—${cor.span[1]}年）`, headline: cor.title, note: cor.summary,
    });
  }

  async openGenealogy(lng, lat, customTitle = '') {
    this.activeTrace = [lng, lat];
    this.flyTo(lng, lat, 3.0, CARD_XFRAC(), 0.45);
    this._refreshStageOnly();
    const data = await this.data.buildCoordinateGenealogy(lng, lat, this.year);
    this.panels.openGenealogyCard(data, customTitle);
    this._syncUrl();
    return data;
  }

  flyTo(lng, lat, zoom = null, xFrac = 0.5, yFrac = 0.5) {
    if (this.dimension === '3d') {
      const lngShift = (0.5 - xFrac) * (40 / Math.max(1, zoom || 2.2));
      this.globe3d.flyToGeo(lng + lngShift, lat, zoom);
    } else {
      this.stage2d.flyToGeo(lng, lat, zoom ?? 2.6, xFrac, yFrac);
    }
  }

  async locate(opts) { return locateOnWorldAtlas(this, opts); }
  searchCatalog(query) { return queryWorldSearchCatalog(this, query); }

  _currentRenderState() {
    const hoverPol = this.hoverLegendPolity || this.hoverMapPolity;
    return {
      year: this.year,
      snapYear: this.snapshot ? this.snapshot.year : this.year,
      era: findWorldEra(this.year),
      features: this.features,
      ghostFeatures: this.ghostFeatures,
      layers: this.layers,
      focusedPolity: hoverPol || this.focusedPolity,
      focusedContinent: hoverPol ? null : this.hoverContinent || this.focusedContinent,
      focusedRegion: this.focusedRegion,
      focusedPersonProfile: this.focusedPersonProfile,
      activeMilestone: this.activeMilestone,
      activeTrace: this.activeTrace,
      journey: this.gameplay.journey,
      quiz: this.gameplay.quiz,
    };
  }

  _refreshStageOnly(opts = {}) {
    const st = this._currentRenderState();
    this.stage2d.render(st);
    this.globe3d.render(st, opts);
  }

  _refreshStageAndPanels(opts = {}) {
    const st = this._currentRenderState();
    this.stage2d.render(st);
    this.globe3d.render(st, opts);
    this.panels.renderLegend(
      this.features, this.focusedPolity, this.focusedContinent, this.year,
      this.layers, Boolean(this.ghostFeatures?.length), this.data.manifest?.snapshots || [],
    );
    this.panels.renderChroniclePane(st);
  }

  rescheduleAutoplay() {
    if (this.playing) scheduleNextWorldPlayStep(this, this.playSessionId);
  }

  toggleAutoplay() {
    return runToggleWorldAutoplay(this);
  }

  stopAutoplay() {
    this.playing = false;
    this.playSessionId += 1;
    if (this.playTimer) {
      clearTimeout(this.playTimer);
      this.playTimer = null;
    }
    syncAutoplayBtnUi(false);
  }

  noteUserGesture() { noteWorldUserGesture(); }
  handleKeydown(e) { handleWorldKeydown(this, e); }
  _showTooltip(ev, text) { showWorldTooltip(ev, text); }
  _hideTooltip() { hideWorldTooltip(); }
  _syncUrl() { syncWorldUrlState(this); }

  resize() {
    this.stage2d.resize();
    if (this.dimension === '3d') this.globe3d.resize();
  }
}
