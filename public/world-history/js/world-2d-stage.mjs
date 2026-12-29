// D3 2D World Cartographic Stage supporting Mesozoic paleogeography, 70ka prehistory,
// BORDERPRECISION fuzzy/crisp boundaries, Alibaba L7Plot-style Top-Layer China Statutory Border,
// 10-segment DataV 100000_JD line, and interactive pan/zoom/flyTo.

import {
  render2DCitiesAndMilestones,
  render2DCorridorsAndPasses,
  render2DDinosaursAndSovereignIslands,
  render2DJourney,
  render2DPins,
  rescale2DZoomOverlays,
} from './world-2d-overlays.mjs?v=20261247';
import { evaluateFeatureFocusState } from './world-geo-utils.mjs?v=20261247';

const TEN_DASH_SINCE = 1945;

export class World2DStage {
  constructor(d3, svgEl, stageEl, callbacks) {
    this.d3 = d3;
    this.svgEl = svgEl;
    this.stageEl = stageEl;
    this.cb = callbacks;
    this.svg = d3.select(svgEl);
    this.width = Math.max(360, stageEl.clientWidth || 1000);
    this.height = Math.max(260, stageEl.clientHeight || 640);

    this.projection = d3.geoEquirectangular();
    this.geoPath = d3.geoPath(this.projection);
    this._updateProjectionFit();

    this.rig = this.svg.append('g').attr('class', 'w2d-rig');
    this.oceanRect = this.rig.append('rect').attr('class', 'w2d-ocean');
    this.reliefImg = this.rig
      .append('image')
      .attr('class', 'w2d-relief')
      .attr('href', './assets/world-relief.webp')
      .attr('preserveAspectRatio', 'none');
    this.landGroup = this.rig.append('g').attr('class', 'w2d-land');
    this.graticulePath = this.rig
      .append('path')
      .attr('class', 'w2d-graticule')
      .datum(d3.geoGraticule10());
    this.polityGroup = this.rig.append('g').attr('class', 'w2d-polities');
    this.ghostGroup = this.rig.append('g').attr('class', 'w2d-ghost');
    this.modernGroup = this.rig.append('g').attr('class', 'w2d-modern');
    this.chinaStatutoryGroup = this.rig.append('g').attr('class', 'w2d-china-statutory');
    this.nineDashGroup = this.rig.append('g').attr('class', 'w2d-nine-dash');
    this.corridorGroup = this.rig.append('g').attr('class', 'w2d-corridors');
    this.labelGroup = this.rig.append('g').attr('class', 'w2d-labels');
    this.modernLabelGroup = this.rig.append('g').attr('class', 'w2d-modern-labels');
    this.sovereignIslandGroup = this.rig.append('g').attr('class', 'w2d-sovereign-islands');
    this.cityGroup = this.rig.append('g').attr('class', 'w2d-cities');
    this.milestoneGroup = this.rig.append('g').attr('class', 'w2d-milestones');
    this.dinoGroup = this.rig.append('g').attr('class', 'w2d-dinos');
    this.journeyGroup = this.rig.append('g').attr('class', 'w2d-journeys');
    this.pinGroup = this.rig.append('g').attr('class', 'w2d-pins');

    this._syncBackdropBounds();
    this._initZoom();
    this.lastState = null;
  }

  _updateProjectionFit() {
    const mapW = this.width;
    const mapH = mapW * 0.5;
    const scale = mapW / (2 * Math.PI);
    this.projection.scale(scale).translate([mapW * 0.5, this.height * 0.5]);
    this.mapBounds = { x: 0, y: (this.height - mapH) * 0.5, w: mapW, h: mapH };
  }

  _syncBackdropBounds() {
    const b = this.mapBounds;
    this.oceanRect.attr('x', -b.w).attr('y', -b.h).attr('width', b.w * 3).attr('height', b.h * 4);
    this.reliefImg.attr('x', b.x).attr('y', b.y).attr('width', b.w).attr('height', b.h);
    this.graticulePath.attr('d', this.geoPath);
  }

  _initZoom() {
    this.zoom = this.d3
      .zoom()
      .scaleExtent([1, 16])
      .on('zoom', (event) => {
        this.rig.attr('transform', event.transform);
        if (event.sourceEvent) this.cb.onUserGesture?.();
        this.updateScaleBar(event.transform);
        if (this.lastState) rescale2DZoomOverlays(this, event.transform);
      });
    this.svg.call(this.zoom).on('dblclick.zoom', null);

    this.svg.on('click', (event) => {
      if (this.lastState?.quiz && !this.lastState.quiz.answered) {
        const coord = this._clientToGeo(event.clientX, event.clientY);
        if (coord) this.cb.onQuizGuess(coord);
        return;
      }
      if (event.target === this.svgEl || event.target === this.oceanRect.node()) {
        this.cb.onBackgroundClick();
      }
    });

    this.svg.on('dblclick', (event) => {
      event.preventDefault();
      const coord = this._clientToGeo(event.clientX, event.clientY);
      if (coord) this.cb.onDoubleClickGeo(coord);
    });
  }

  _clientToGeo(clientX, clientY) {
    const rect = this.svgEl.getBoundingClientRect();
    const t = this.d3.zoomTransform(this.svgEl);
    const px = (clientX - rect.left - t.x) / t.k;
    const py = (clientY - rect.top - t.y) / t.k;
    const coord = this.projection.invert([px, py]);
    if (!coord || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) return null;
    if (coord[0] < -180 || coord[0] > 180 || coord[1] < -89 || coord[1] > 89) return null;
    return coord;
  }

  setStaticLayers(worldLand, modernCountries, nineDash, chinaModernFeature = null) {
    if (worldLand) {
      this.landGroup
        .selectAll('path')
        .data(worldLand.features || [worldLand])
        .join('path')
        .attr('class', 'w2d-land-path')
        .attr('d', this.geoPath);
    }
    if (modernCountries) {
      this.modernGroup
        .selectAll('path')
        .data(modernCountries.features || [])
        .join('path')
        .attr('class', 'w2d-modern-border')
        .attr('d', this.geoPath);
    }
    this.chinaModernFeature = chinaModernFeature;
    this.nineDashFeature = nineDash;
  }

  render(state) {
    this.lastState = state;
    const {
      year,
      snapYear,
      features,
      ghostFeatures,
      layers,
      focusedPolity,
      focusedRegion,
      era,
      activeTrace,
      journey,
      quiz,
    } = state;
    const inQuiz = Boolean(quiz);
    const isPaleo = year <= -1000000;

    // Suppress modern topography and modern national outlines during continental-drift Mesozoic snapshots
    this.reliefImg.style('display', !isPaleo && layers.terrain ? null : 'none');
    this.landGroup.style('display', !isPaleo ? null : 'none');
    this.modernGroup.style('display', !isPaleo && layers.modernBorders ? null : 'none');
    this.modernLabelGroup.style('display', !isPaleo && layers.modernNames && !inQuiz ? null : 'none');

    this.polityGroup.style('display', layers.polities ? null : 'none');
    const hasAnyFocus = Boolean(focusedPolity || (!isPaleo && (state.focusedContinent || focusedRegion)));
    this.polityGroup.classed('has-polity-focus', hasAnyFocus);
    const paths = this.polityGroup
      .selectAll('path')
      .data(layers.polities ? features : [], (_, idx) => idx)
      .join('path')
      .attr('class', 'w2d-polity')
      .classed(
        'is-fuzzy-border',
        (f) =>
          !isPaleo &&
          (year < -3000 ||
            (year < 1800 &&
              f._borderPrecision <= 1 &&
              !/(?:Empire|Dynasty|Kingdom|Republic|Caliphate|Sultanate|Khanate|State|China|Qin|Han|Tang|Song|Yuan|Ming|Qing)/i.test(
                f._rawName,
              ))),
      )
      .attr('fill', (f) => (f._rawName ? f._tint : 'rgba(238, 234, 224, 0.45)'))
      .attr('d', this.geoPath)
      .classed('is-focused', (f) => evaluateFeatureFocusState(f, state, isPaleo).isFocused)
      .classed('is-dim', (f) => evaluateFeatureFocusState(f, state, isPaleo).isDim);

    paths
      .on('click', (event, f) => {
        event.stopPropagation();
        if (inQuiz && !quiz.answered) {
          const coord = this._clientToGeo(event.clientX, event.clientY);
          if (coord) this.cb.onQuizGuess(coord);
          return;
        }
        if (f._rawName) this.cb.onSelectPolity(f);
      })
      .on('dblclick', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const coord = this._clientToGeo(event.clientX, event.clientY);
        if (coord) this.cb.onDoubleClickGeo(coord);
      })
      .on('pointermove', (event, f) => {
        if (f._rawName) this.cb.onHoverPolity(event, f, snapYear);
      })
      .on('pointerleave', () => this.cb.onLeavePolity());

    const showGhost = Boolean(!isPaleo && layers.polities && ghostFeatures && ghostFeatures.length);
    this.ghostGroup
      .selectAll('path')
      .data(showGhost ? ghostFeatures.filter((f) => f._rawName) : [])
      .join('path')
      .attr('class', 'w2d-ghost-path')
      .attr('d', this.geoPath);

    // Alibaba L7Plot-style Top-Layer Statutory China National Border & 100000_JD 10-Dash Line
    const showStatutoryChina = Boolean(
      !isPaleo && ((year >= 1949 && layers.polities) || layers.modernBorders),
    );
    this.chinaStatutoryGroup
      .selectAll('path')
      .data(showStatutoryChina && this.chinaModernFeature ? [this.chinaModernFeature] : [])
      .join('path')
      .attr('class', 'w2d-china-statutory-border')
      .attr('d', this.geoPath);

    const showDash = Boolean(
      !isPaleo && this.nineDashFeature && ((snapYear >= TEN_DASH_SINCE && layers.polities) || layers.modernBorders),
    );
    this.nineDashGroup
      .selectAll('path')
      .data(showDash ? [this.nineDashFeature] : [])
      .join('path')
      .attr('class', 'w2d-nine-dash-line')
      .attr('d', this.geoPath);

    render2DCorridorsAndPasses(this, year, !isPaleo && layers.corridors, inQuiz);
    render2DCitiesAndMilestones(this, year, era, layers, inQuiz);
    render2DDinosaursAndSovereignIslands(this, year, showStatutoryChina, inQuiz);
    render2DJourney(this, journey);
    render2DPins(this, activeTrace, quiz, state.focusedPersonProfile);
    const curT = this.d3.zoomTransform(this.svgEl);
    this.updateScaleBar(curT);
    rescale2DZoomOverlays(this, curT);
  }

  updateScaleBar(transform = null) {
    const lbl = document.getElementById('w-scale-label');
    const ruler = document.getElementById('w-scale-ruler');
    if (!lbl || !ruler) return;
    const t = transform || this.d3.zoomTransform(this.svgEl);
    const centerGeo = this.projection.invert(t.invert([this.width * 0.5, this.height * 0.5])) || [25, 25];
    const cosLat = Math.max(0.28, Math.cos((Math.min(72, Math.abs(centerGeo[1])) * Math.PI) / 180));
    const kmPerPx = (40075 * cosLat) / Math.max(120, this.width * t.k);
    const steps = [50, 100, 200, 500, 1000, 2000, 5000];
    let chosen = steps[steps.length - 1];
    for (const s of steps) {
      if (s / kmPerPx >= 54) {
        chosen = s;
        break;
      }
    }
    const px = Math.max(44, Math.min(126, Math.round(chosen / kmPerPx)));
    lbl.textContent = `${chosen} km`;
    ruler.style.width = `${px}px`;
  }

  flyToGeo(lng, lat, k = 2.6, xFrac = 0.5, yFrac = 0.5) {
    const p = this.projection([lng, lat]);
    if (!p) return;
    this.svg
      .transition()
      .duration(480)
      .call(
        this.zoom.transform,
        this.d3.zoomIdentity.translate(this.width * xFrac - k * p[0], this.height * yFrac - k * p[1]).scale(k),
      );
  }

  zoomBy(factor) {
    this.svg.transition().duration(220).call(this.zoom.scaleBy, factor);
  }

  resetView() {
    this.svg.transition().duration(380).call(this.zoom.transform, this.d3.zoomIdentity);
  }

  getCenterAndZoom() {
    const t = this.d3.zoomTransform(this.svgEl);
    const coord = this.projection.invert(t.invert([this.width * 0.5, this.height * 0.5])) || [25, 25];
    return { lng: coord[0], lat: coord[1], zoom: t.k };
  }

  resize() {
    this.width = Math.max(360, this.stageEl.clientWidth || 1000);
    this.height = Math.max(260, this.stageEl.clientHeight || 640);
    this.svg.attr('viewBox', `0 0 ${this.width} ${this.height}`);
    this._updateProjectionFit();
    this._syncBackdropBounds();
    this.landGroup.selectAll('path').attr('d', this.geoPath);
    this.modernGroup.selectAll('path').attr('d', this.geoPath);
    this.updateScaleBar();
    if (this.lastState) this.render(this.lastState);
  }
}
