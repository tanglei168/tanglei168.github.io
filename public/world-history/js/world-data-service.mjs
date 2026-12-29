// World Atlas Data Service: deep-time/prehistory/5000-yr chronology, 60-snapshot loader with
// synchronous memory cache + Cache Storage persistence + sliding-window & idle background prefetcher,
// 100% Chinese/English lexicon & academic lore/persons hydration, spatial genealogy, and China sync.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261247';
import { WORLD_DINOSAURS } from './world-dino-catalog.mjs?v=20261247';
import { WORLD_ERAS, getLandmarkEvents, setWorldLoreBundle } from './world-eras-data.mjs?v=20261247';
import { continentDisplayName, isWorldEn, polityDisplayName, trUi } from './world-i18n.mjs?v=20261247';
import {
  localizeCity, localizeDinosaur, localizeEra,
  localizeIsland, localizeLandmarkEvent, localizePass,
} from './world-i18n-entities.mjs?v=20261247';
import { setWorldPersonsBundle } from './world-journeys-data.mjs?v=20261247';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261247';
import {
  POLITY_CONTINENT_OVERRIDES, POLITY_LABEL_ANCHORS, WORLD_CONTINENTS, WORLD_REGIONS,
  setPolityLexicon, setPolitySearchIndex, translatePolityName,
} from './world-polity-names.mjs?v=20261247';
import { CHINA_SOVEREIGN_ISLANDS } from './world-sovereign-islands.mjs?v=20261247';
import {
  continentForCoord, continentForFeature, evaluateFeatureFocusState, formatWorldYear,
  greatCircleKm, hasFeatureName, isCityActiveCapital, normalizeWorldYear, polityTint,
  regionForCoord, resolveChinaSyncInfo, unifyFeatureContinents,
} from './world-geo-utils.mjs?v=20261247';
import { adaptWorldFeaturesForYear } from './world-year-adapter.mjs?v=20261247';

export {
  continentForCoord, continentForFeature, evaluateFeatureFocusState, formatWorldYear,
  greatCircleKm, hasFeatureName, isCityActiveCapital, normalizeWorldYear, polityTint,
  regionForCoord, resolveChinaSyncInfo, unifyFeatureContinents,
};

const SNAP_CACHE_NAME = 'shanhai-world-snapshots-v20261247';

async function fetchSnapshotJson(url) {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const box = await window.caches.open(SNAP_CACHE_NAME);
      const hit = await box.match(url);
      if (hit && hit.ok) return hit.json();
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
      box.put(url, res.clone()).catch(() => {});
      return res.json();
    } catch (_) {
      // Fall back to direct network fetch when Cache Storage is unavailable
    }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
  return res.json();
}

export class WorldDataService {
  constructor(d3) {
    this.d3 = d3;
    this.manifest = null;
    this.nineDash = null;
    this.modernCountries = null;
    this.chinaModernFeature = null;
    this.worldLand = null;
    this.cache = new Map();
    this.resolvedSnapshots = new Map();
    this.idleStarted = false;
    this.regionMap = new Map(WORLD_REGIONS.map((r) => [r.id, r]));
    this.continentMap = new Map(WORLD_CONTINENTS.map((c) => [c.id, c]));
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

  hasSnapshotSync(snapItem) {
    const fname = snapItem && (snapItem.filename || snapItem.file);
    return Boolean(fname && this.resolvedSnapshots.has(fname));
  }

  getSnapshotSync(snapItem) {
    const fname = snapItem && (snapItem.filename || snapItem.file);
    return (fname && this.resolvedSnapshots.get(fname)) || null;
  }

  prefetchAround(year, radius = 2) {
    const snaps = this.manifest?.snapshots || [];
    if (snaps.length === 0) return;
    let idx = snaps.findIndex((s) => s.year >= year);
    if (idx === -1) idx = snaps.length - 1;
    const offsets = [idx];
    for (let d = 1; d <= radius; d += 1) offsets.push(idx + d, idx - d);
    for (const i of offsets) {
      if (i >= 0 && i < snaps.length && !this.hasSnapshotSync(snaps[i])) {
        this.loadSnapshot(snaps[i]).catch(() => {});
      }
    }
  }

  startIdlePrefetch(anchorYear = 2026) {
    if (this.idleStarted || typeof window === 'undefined') return;
    this.idleStarted = true;
    const snaps = this.manifest?.snapshots || [];
    if (snaps.length === 0) return;

    const priorityYears = [
      anchorYear, ...WORLD_ERAS.map((e) => e.focusYear),
      -220000000, -160000000, -125000000, -68000000,
      -70000, -3000, -500, -200, 100, 700, 1279, 1500, 1650, 1880, 1945, 2010,
    ];
    const queue = [];
    const seen = new Set();
    const enqueueMeta = (meta) => {
      const fname = meta && (meta.filename || meta.file);
      if (!fname || seen.has(fname)) return;
      seen.add(fname);
      queue.push(meta);
    };
    for (const yr of priorityYears) enqueueMeta(this.snapshotFor(yr));
    for (const meta of snaps.slice().sort((a, b) => Math.abs(a.year - anchorYear) - Math.abs(b.year - anchorYear))) {
      enqueueMeta(meta);
    }

    const scheduleIdle = window.requestIdleCallback
      ? (cb) => window.requestIdleCallback(cb, { timeout: 1200 })
      : (cb) => setTimeout(cb, 140);
    let activeWorkers = 0;
    const pump = () => {
      while (activeWorkers < 2 && queue.length > 0) {
        const next = queue.shift();
        if (this.hasSnapshotSync(next)) continue;
        activeWorkers += 1;
        this.loadSnapshot(next).catch(() => {}).finally(() => {
          activeWorkers -= 1;
          if (queue.length > 0) scheduleIdle(pump);
        });
      }
    };
    scheduleIdle(pump);
  }

  warmKeySnapshots() {
    this.startIdlePrefetch(2026);
    return Promise.resolve();
  }

  snapshotFor(year) {
    const snaps = this.manifest?.snapshots || [];
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i].year <= year) return snaps[i];
    }
    return snaps[0] || null;
  }

  firstSnapshotAtOrAfter(minYear) {
    const snaps = this.manifest?.snapshots || [];
    const hit = snaps.find((s) => s.year >= minYear);
    return hit ? hit.year : snaps[0]?.year ?? -3000;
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
    if (this.resolvedSnapshots.has(fname)) return this.resolvedSnapshots.get(fname);
    if (this.cache.has(fname)) return this.cache.get(fname);
    const promise = fetchSnapshotJson(`./data/world/snapshots/${fname}`)
      .then((geo) => {
        const prepared = this._prepareFeatures(geo, snapItem.year <= -1000000);
        this.resolvedSnapshots.set(fname, prepared);
        return prepared;
      })
      .catch((err) => { this.cache.delete(fname); throw err; });
    this.cache.set(fname, promise);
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
          coordinates: raw.geometry.type === 'Polygon' ? fixRings(raw.geometry.coordinates) : raw.geometry.coordinates.map(fixRings),
        },
      };
      f._area = d3.geoArea(f);
      f._rawName = hasFeatureName(f) ? f.properties.NAME.trim() : '';
      f._zhName = f._rawName ? translatePolityName(f._rawName) : '';
      const anchor = f._zhName && POLITY_LABEL_ANCHORS[f._zhName];
      f._center = anchor || d3.geoCentroid(f);
      f._bounds = d3.geoBounds(f);
      f._region = regionForCoord(f._center);
      f._continent = continentForFeature(f, POLITY_CONTINENT_OVERRIDES);
      f._borderPrecision = Number(f.properties.BORDERPRECISION) || 3;
      f._tint = f._rawName ? polityTint(f.properties.SUBJECTO || f._rawName, isPaleo) : '#eae6dc';
      out.push(f);
    }
    if (!isPaleo) unifyFeatureContinents(out, POLITY_CONTINENT_OVERRIDES);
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
      const li = localizeIsland(isl);
      if (isl.key === q || isl.nameZh.toLowerCase().includes(q) || li.nameZh.toLowerCase().includes(q)) {
        return { kind: 'island', nameZh: li.nameZh, modernZh: li.groupZh, coord: isl.coord, zoom: 5.2, island: isl };
      }
    }
    for (const dino of WORLD_DINOSAURS) {
      const ld = localizeDinosaur(dino);
      if (dino.id === q || dino.nameZh.toLowerCase().includes(q) || dino.latinName.toLowerCase().includes(q) || ld.nameZh.toLowerCase().includes(q)) {
        return { kind: 'dino', nameZh: ld.nameZh, modernZh: ld.localityZh, coord: dino.paleoCoord, zoom: 3.0, dino };
      }
    }
    for (const city of WORLD_CITIES) {
      const lc = localizeCity(city);
      const hit = city.key === q || city.nameZh.toLowerCase().includes(q) || city.nameEn.toLowerCase().includes(q) ||
        lc.nameZh.toLowerCase().includes(q) || city.aliases.some((a) => a.toLowerCase() === q || a.toLowerCase().includes(q));
      if (hit) return { kind: 'city', nameZh: lc.nameZh, modernZh: lc.modernZh, coord: city.coord, zoom: 3.4, city };
    }
    for (const pass of WORLD_PASSES) {
      const lp = localizePass(pass);
      if (pass.key === q || pass.nameZh.toLowerCase().includes(q) || pass.nameEn.toLowerCase().includes(q) || lp.nameZh.toLowerCase().includes(q)) {
        return { kind: 'pass', nameZh: lp.nameZh, modernZh: lp.modernZh, coord: pass.coord, zoom: 3.8, pass };
      }
    }
    for (const f of activeFeatures) {
      if (!f._rawName) continue;
      const disp = polityDisplayName(f);
      if (f._zhName.toLowerCase().includes(q) || f._rawName.toLowerCase().includes(q) || disp.toLowerCase().includes(q)) {
        return { kind: 'polity', nameZh: disp, modernZh: f._rawName, coord: f._center, zoom: 2.6, feature: f };
      }
    }
    return null;
  }

  adaptFeaturesForYear(baseFeatures, snapYear, targetYear) {
    return adaptWorldFeaturesForYear(this.d3, this.chinaModernFeature, baseFeatures, snapYear, targetYear);
  }

  async buildCoordinateGenealogy(lng, lat, currentYear = 1500) {
    const rawIsland = CHINA_SOVEREIGN_ISLANDS.find((isl) => greatCircleKm([lng, lat], isl.coord) < 120) || null;
    let rawCity = null;
    let bestCityKm = 240;
    for (const c of WORLD_CITIES) {
      const km = greatCircleKm([lng, lat], c.coord);
      if (km < bestCityKm) { bestCityKm = km; rawCity = c; }
    }
    const rawPass = WORLD_PASSES.find((p) => greatCircleKm([lng, lat], p.coord) < 160) || null;
    const en = isWorldEn();
    const nearIsland = rawIsland ? localizeIsland(rawIsland) : null;
    const nearCity = rawCity ? localizeCity(rawCity, currentYear) : null;
    const nearPass = rawPass ? localizePass(rawPass) : null;
    const regId = regionForCoord([lng, lat]);
    const rawRegion = this.regionMap.get(regId) || WORLD_REGIONS[0];
    const region = en ? { ...rawRegion, name: continentDisplayName(regId, false) } : rawRegion;
    const inChinaBounds = Boolean(
      rawIsland || rawCity?.isChinaLink || (this.chinaModernFeature && this.d3?.geoContains?.(this.chinaModernFeature, [lng, lat])),
    );

    const landmarkKey = rawPass?.key || rawCity?.key || null;
    const curatedEvents = landmarkKey ? getLandmarkEvents(landmarkKey) : [];
    const erasToScan = currentYear < -1000000 ? WORLD_ERAS : WORLD_ERAS.filter((e) => e.fromYear >= -70000);
    const timeline = await Promise.all(
      erasToScan.map(async (rawEra) => {
        const era = localizeEra(rawEra);
        const isActiveEra = currentYear >= era.fromYear && currentYear <= era.toYear;
        const probeYear = isActiveEra ? currentYear : era.focusYear;
        const snapMeta = this.snapshotFor(probeYear);
        const rawFeats = await this.loadSnapshot(snapMeta).catch(() => []);
        const feats = this.adaptFeaturesForYear(rawFeats, snapMeta ? snapMeta.year : probeYear, probeYear);
        const hit = this.findFeatureAt(feats, lng, lat);
        let polityZh = hit ? (en ? polityDisplayName(hit) : hit._zhName) : trUi('unincorporatedRealm');
        if (rawIsland && probeYear >= 1945) {
          const cnKey = probeYear >= 1949 ? '中华人民共和国' : '中国（抗战光复南海诸岛）';
          polityZh = en ? polityDisplayName(cnKey) : cnKey;
        }
        const rawSub = hit?.properties?.SUBJECTO;
        const subjectTo = rawSub && rawSub !== hit._rawName ? (en ? polityDisplayName(rawSub) : translatePolityName(rawSub)) : '';

        const events = [];
        for (const rawCe of curatedEvents) {
          if (rawCe.year >= era.fromYear && rawCe.year <= era.toYear) {
            const ce = localizeLandmarkEvent(rawCe);
            events.push({ year: ce.year, headline: ce.titleZh || ce.headline, site: nearCity?.nameZh || nearPass?.nameZh || '', coord: [lng, lat], sourceZh: ce.sourceZh || '' });
          }
        }
        for (const m of era.milestones || []) {
          if (Array.isArray(m.coord) && greatCircleKm([lng, lat], m.coord) < 420 && !events.some((e) => e.year === m.year)) {
            events.push({ year: m.year, headline: m.headline, site: m.site || '', coord: m.coord, sourceZh: m.sourceZh || '' });
          }
        }
        events.sort((a, b) => a.year - b.year);
        const isCap = rawCity?.isChinaLink && probeYear >= 1949
          ? rawCity.key === 'beijing'
          : Boolean(rawCity?.capitals?.some((cy) => cy >= era.fromYear && cy <= era.toYear));
        return {
          era, snapYear: snapMeta ? snapMeta.year : era.focusYear, polityZh, regime: polityZh,
          rawRegime: hit ? hit._rawName : '', subjectTo, isCapital: isCap, isActiveEra, events,
        };
      }),
    );

    return {
      coord: [lng, lat], region, nearIsland, nearCity, nearPass,
      island: nearIsland, city: nearCity, pass: nearPass, inChinaBounds,
      capitalCount: timeline.filter((r) => r.isCapital).length,
      eventCount: timeline.reduce((sum, r) => sum + r.events.length, 0),
      currentYear, curatedEvents, timeline,
    };
  }
}
