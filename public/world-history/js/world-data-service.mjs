// World Atlas Data Service: deep-time/prehistory/5000-yr chronology, 60-snapshot loader,
// 100% Chinese lexicon & academic lore/persons hydration, spatial point-in-polygon genealogy, and China sync.

import { WORLD_CITIES, isCityVisibleAtYear } from './world-cities-data.mjs?v=20261227';
import { WORLD_DINOSAURS, dinosaursForYear } from './world-dino-catalog.mjs?v=20261227';
import {
  WORLD_ERAS,
  findWorldEra,
  getLandmarkEvents,
  setWorldLoreBundle,
} from './world-eras-data.mjs?v=20261227';
import { setWorldPersonsBundle } from './world-journeys-data.mjs?v=20261227';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261227';
import {
  POLITY_LABEL_ANCHORS,
  WORLD_REGIONS,
  setPolityLexicon,
  setPolitySearchIndex,
  translatePolityName,
} from './world-polity-names.mjs?v=20261227';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261227';
import {
  formatWorldYear,
  greatCircleKm,
  hasFeatureName,
  normalizeWorldYear,
  polityTint,
  regionForCoord,
  resolveChinaSyncInfo,
} from './world-geo-utils.mjs?v=20261227';

export {
  formatWorldYear,
  greatCircleKm,
  hasFeatureName,
  normalizeWorldYear,
  polityTint,
  regionForCoord,
  resolveChinaSyncInfo,
};

export class WorldDataService {
  constructor(d3) {
    this.d3 = d3;
    this.manifest = null;
    this.nineDash = null;
    this.modernCountries = null;
    this.chinaModernFeature = null;
    this.worldLand = null;
    this.cache = new Map();
    this.regionMap = new Map(WORLD_REGIONS.map((r) => [r.id, r]));
  }

  async init() {
    if (this.manifest) return this.manifest;
    const fetchJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [manifest, nineDash, modern, land, lexicon, polIndex, lore, persons] = await Promise.all([
      fetchJson('./data/world/snapshots.json'),
      fetchJson('./data/world/nine-dash.json'),
      fetchJson('./data/world/modern-countries.geojson'),
      fetchJson('./data/world/world-land.geojson'),
      fetchJson('./data/world/polity-lexicon.json'),
      fetchJson('./data/world/polity-index.json'),
      fetchJson('./data/world/world-lore.json'),
      fetchJson('./data/world/world-persons.json'),
    ]);
    if (!manifest) throw new Error('Failed to load world snapshots manifest');
    if (lexicon) setPolityLexicon(lexicon);
    if (polIndex) setPolitySearchIndex(polIndex);
    if (lore) setWorldLoreBundle(lore);
    if (persons) setWorldPersonsBundle(persons);

    const snaps = Array.isArray(manifest) ? manifest : manifest.snapshots || [];
    this.manifest = { snapshots: snaps };
    this.nineDash = nineDash;
    this.worldLand = land;
    this.modernCountries = modern;
    this.chinaModernFeature =
      modern?.features?.find((f) => String(f.id) === '156' || f.properties?.name === 'China') || null;
    return this.manifest;
  }

  async warmKeySnapshots() {
    const focusYears = new Set([
      ...WORLD_ERAS.map((e) => e.focusYear),
      -220000000,
      -125000000,
      -70000,
      -3000,
      -200,
      700,
      1279,
      1500,
      1650,
      1880,
      1945,
      2010,
    ]);
    await Promise.all(
      [...focusYears].map((yr) => {
        const meta = this.snapshotFor(yr);
        return meta ? this.loadSnapshot(meta).catch(() => null) : Promise.resolve(null);
      }),
    );
  }

  snapshotFor(year) {
    const snaps = this.manifest?.snapshots || [];
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i].year <= year) return snaps[i];
    }
    return snaps[0] || null;
  }

  adjacentSnapshotYear(year, dir) {
    const snaps = this.manifest?.snapshots || [];
    if (!snaps.length) return year;
    if (dir > 0) {
      if (year >= 2010 && year < 2026) return 2026;
      const next = snaps.find((s) => s.year > year);
      return next ? next.year : 2026;
    }
    if (year > 2010) return 2010;
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i].year < year) return snaps[i].year;
    }
    return snaps[0].year;
  }

  async loadSnapshot(snapItem) {
    if (!snapItem) return [];
    const fname = snapItem.filename || snapItem.file;
    if (this.cache.has(fname)) return this.cache.get(fname);
    const promise = fetch(`./data/world/snapshots/${fname}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
        return res.json();
      })
      .then((geo) => this._prepareFeatures(geo, snapItem.year <= -1000000))
      .catch((err) => {
        this.cache.delete(fname);
        throw err;
      });
    this.cache.set(fname, promise);
    if (this.cache.size > 64) this.cache.delete(this.cache.keys().next().value);
    return promise;
  }

  _prepareFeatures(geo, isPaleo = false) {
    const d3 = this.d3;
    const fixRings = (coords) => {
      const poly = { type: 'Polygon', coordinates: coords };
      return d3.geoArea(poly) > 2 * Math.PI ? coords.map((r) => [...r].reverse()) : coords;
    };
    const out = [];
    for (const raw of geo.features || []) {
      if (!raw.geometry || !['Polygon', 'MultiPolygon'].includes(raw.geometry.type)) continue;
      const f = {
        type: 'Feature',
        properties: { ...(raw.properties || {}) },
        geometry: {
          type: raw.geometry.type,
          coordinates:
            raw.geometry.type === 'Polygon'
              ? fixRings(raw.geometry.coordinates)
              : raw.geometry.coordinates.map(fixRings),
        },
      };
      f._area = d3.geoArea(f);
      f._rawName = hasFeatureName(f) ? f.properties.NAME.trim() : '';
      f._zhName = f._rawName ? translatePolityName(f._rawName) : '';
      const anchor = f._zhName && POLITY_LABEL_ANCHORS[f._zhName];
      f._center = anchor || d3.geoCentroid(f);
      f._bounds = d3.geoBounds(f);
      f._region = regionForCoord(f._center);
      f._borderPrecision = Number(f.properties.BORDERPRECISION) || 3;
      f._tint = f._rawName ? polityTint(f.properties.SUBJECTO || f._rawName, isPaleo) : '#eae6dc';
      out.push(f);
    }
    return out.sort((a, b) => b._area - a._area);
  }

  findFeatureAt(features, lng, lat) {
    for (let i = features.length - 1; i >= 0; i -= 1) {
      const f = features[i];
      if (!f._rawName) continue;
      const [[w, s], [e, n]] = f._bounds;
      if (lat < s - 1 || lat > n + 1) continue;
      if (w <= e && (lng < w - 1 || lng > e + 1)) continue;
      if (this.d3.geoContains(f, [lng, lat])) return f;
    }
    return null;
  }

  resolvePlace(query, activeFeatures = []) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    for (const isl of CHINA_SOVEREIGN_ISLANDS) {
      if (isl.nameZh.toLowerCase().includes(q) || isl.key === q) {
        return { kind: 'island', nameZh: isl.nameZh, modernZh: isl.groupZh, coord: isl.coord, zoom: 5.2, island: isl };
      }
    }
    for (const dino of WORLD_DINOSAURS) {
      if (dino.id === q || dino.nameZh.toLowerCase().includes(q) || dino.latinName.toLowerCase().includes(q)) {
        return { kind: 'dino', nameZh: dino.nameZh, modernZh: dino.localityZh, coord: dino.paleoCoord, zoom: 3.0, dino };
      }
    }
    for (const city of WORLD_CITIES) {
      const hit =
        city.key === q ||
        city.nameZh.toLowerCase().includes(q) ||
        city.nameEn.toLowerCase().includes(q) ||
        city.aliases.some((a) => a.toLowerCase() === q || a.toLowerCase().includes(q));
      if (hit) return { kind: 'city', nameZh: city.nameZh, modernZh: city.modernZh, coord: city.coord, zoom: 3.4, city };
    }
    for (const pass of WORLD_PASSES) {
      if (pass.key === q || pass.nameZh.toLowerCase().includes(q) || pass.nameEn.toLowerCase().includes(q)) {
        return { kind: 'pass', nameZh: pass.nameZh, modernZh: pass.modernZh, coord: pass.coord, zoom: 3.8, pass };
      }
    }
    for (const f of activeFeatures) {
      if (!f._rawName) continue;
      if (f._zhName.toLowerCase().includes(q) || f._rawName.toLowerCase().includes(q)) {
        return { kind: 'polity', nameZh: f._zhName, modernZh: f._rawName, coord: f._center, zoom: 2.6, feature: f };
      }
    }
    return null;
  }

  async buildCoordinateGenealogy(lng, lat, currentYear = 1500) {
    let nearIsland = null;
    for (const isl of CHINA_SOVEREIGN_ISLANDS) {
      if (greatCircleKm([lng, lat], isl.coord) < 120) {
        nearIsland = isl;
        break;
      }
    }
    let nearCity = null;
    let bestCityKm = 240;
    for (const c of WORLD_CITIES) {
      const km = greatCircleKm([lng, lat], c.coord);
      if (km < bestCityKm) {
        bestCityKm = km;
        nearCity = c;
      }
    }
    let nearPass = null;
    for (const p of WORLD_PASSES) {
      if (greatCircleKm([lng, lat], p.coord) < 160) {
        nearPass = p;
        break;
      }
    }

    const landmarkKey = nearPass?.key || nearCity?.key || null;
    const curatedEvents = landmarkKey ? getLandmarkEvents(landmarkKey) : [];

    const erasToScan = currentYear < -1000000 ? WORLD_ERAS : WORLD_ERAS.filter((e) => e.fromYear >= -70000);
    const timeline = await Promise.all(
      erasToScan.map(async (era) => {
        const snapMeta = this.snapshotFor(era.focusYear);
        const feats = await this.loadSnapshot(snapMeta).catch(() => []);
        const hit = nearIsland && era.toYear >= 1949
          ? { _zhName: '中华人民共和国', _rawName: "People's Republic of China", properties: {} }
          : this.findFeatureAt(feats, lng, lat);

        const eraCurated = curatedEvents
          .filter((ev) => ev.year >= era.fromYear && ev.year <= era.toYear)
          .map((ev) => ({
            year: ev.year,
            headline: `${ev.titleZh} — ${ev.detailZh}`,
            site: nearPass?.nameZh || nearCity?.nameZh || '',
            sourceZh: ev.sourceZh,
            coord: [lng, lat],
          }));
        const fallbackMs = era.milestones.filter(
          (m) => Array.isArray(m.coord) && greatCircleKm([lng, lat], m.coord) < 380,
        );
        const mergedEvents = eraCurated.length > 0 ? eraCurated : fallbackMs;

        const isCap = Boolean(
          nearCity &&
            Array.isArray(nearCity.capitals) &&
            nearCity.capitals.some((cy) => cy >= era.fromYear && cy <= era.toYear),
        );
        return {
          era,
          snapYear: snapMeta ? snapMeta.year : era.focusYear,
          polityZh: hit ? hit._zhName : '自然生境 / 早期聚落未单列区',
          polityRaw: hit ? hit._rawName : '',
          subjectTo:
            hit?.properties?.SUBJECTO && hit.properties.SUBJECTO !== hit._rawName
              ? translatePolityName(hit.properties.SUBJECTO)
              : '',
          isCapital: isCap,
          events: mergedEvents,
        };
      }),
    );

    const reg = this.regionMap.get(regionForCoord([lng, lat])) || WORLD_REGIONS[0];
    const inChinaBounds = Boolean(nearIsland) || (lng >= 73 && lng <= 136 && lat >= 3 && lat <= 54);
    return {
      coord: [lng, lat],
      region: reg,
      nearIsland,
      nearCity,
      nearPass,
      inChinaBounds,
      activeDinos: currentYear <= -65000000 ? dinosaursForYear(currentYear) : [],
      era: findWorldEra(currentYear),
      timeline,
    };
  }
}

export { isCityVisibleAtYear };
