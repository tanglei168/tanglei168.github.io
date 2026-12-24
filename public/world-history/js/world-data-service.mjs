// World Historical Basemaps loader, spatial point-in-polygon genealogy, place resolver, and China era sync.

import { WORLD_CITIES } from './world-cities-data.mjs?v=20261223';
import { WORLD_ERAS, findWorldEra } from './world-eras-data.mjs?v=20261223';
import { WORLD_PASSES } from './world-passes-corridors.mjs?v=20261223';
import { WORLD_REGIONS, translatePolityName } from './world-polity-names.mjs?v=20261223';

const DEG_TO_RAD = Math.PI / 180;
const EARTH_R_KM = 6371.0088;

const PALETTE = [
  '#e8caa4',
  '#cadbc0',
  '#d8cae0',
  '#ebc7bc',
  '#bfd6dc',
  '#e4ddb6',
  '#d8d0bc',
  '#c6d2e4',
  '#dfbe9f',
  '#c3d9cc',
];

export function greatCircleKm(a, b) {
  const dLat = (b[1] - a[1]) * DEG_TO_RAD;
  const dLng = (b[0] - a[0]) * DEG_TO_RAD;
  const lat1 = a[1] * DEG_TO_RAD;
  const lat2 = b[1] * DEG_TO_RAD;
  const h =
    Math.sin(dLat * 0.5) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng * 0.5) ** 2;
  return 2 * EARTH_R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatWorldYear(year) {
  const y = Number(year);
  return y < 0 ? `公元前 ${Math.abs(y)} 年` : `公元 ${y} 年`;
}

export function normalizeWorldYear(val, fallback = 1500) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const y = Math.max(-3000, Math.min(2010, Math.round(n)));
  return y === 0 ? 1 : y;
}

export function regionForCoord([lon, lat]) {
  if (lon < -30) return lat > 12 ? 'northAmerica' : 'southAmerica';
  if ((lon > 110 && lat < -10) || lon > 165) return 'oceania';
  if (lon > 95 && lat < 55) return 'eastAsia';
  if (lon >= 60 && lon <= 95 && lat < 35) return 'southAsia';
  if (lon > -20 && lon < 55 && lat < 35 && (lon < 35 || lat < 12)) return 'africa';
  if (lon < 45 && lat >= 35) return 'europe';
  return 'westAsia';
}

export function polityTint(rawName) {
  const key = String(rawName || '');
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function hasFeatureName(f) {
  return Boolean(f && f.properties && typeof f.properties.NAME === 'string' && f.properties.NAME.trim());
}

export function resolveChinaSyncInfo(year) {
  if (year < -2070) {
    return { label: '良渚·龙山新石器晚期', canDrill: false, chinaYear: -403 };
  }
  if (year < -1600) {
    return { label: '夏代（二里头文化时期）', canDrill: false, chinaYear: -403 };
  }
  if (year < -1046) {
    return { label: '商朝（殷商青铜文明）', canDrill: false, chinaYear: -403 };
  }
  if (year < -770) {
    return { label: '西周（宗法礼乐时期）', canDrill: false, chinaYear: -403 };
  }
  if (year < -403) {
    return { label: '东周 · 春秋时期', canDrill: false, chinaYear: -403 };
  }
  const app = window.atlasApp;
  if (app && Array.isArray(app.dynasties)) {
    const idx = typeof app._findDynastyIndex === 'function' ? app._findDynastyIndex(year) : -1;
    const dyn = app.dynasties[idx];
    if (dyn) {
      const era =
        typeof app.formatEraLabel === 'function' ? app.formatEraLabel(year, dyn) : '';
      return {
        label: era ? `${dyn.title} · ${era}` : dyn.title,
        dynastyTitle: dyn.title,
        canDrill: true,
        chinaYear: Math.max(-403, Math.min(2026, year)),
      };
    }
  }
  return { label: '中国历代纪年', canDrill: true, chinaYear: Math.max(-403, year) };
}

export class WorldDataService {
  constructor(d3) {
    this.d3 = d3;
    this.manifest = null;
    this.nineDash = null;
    this.modernCountries = null;
    this.worldLand = null;
    this.cache = new Map();
    this.regionMap = new Map(WORLD_REGIONS.map((r) => [r.id, r]));
  }

  async init() {
    if (this.manifest) return this.manifest;
    const [mRes, dashRes, modRes, landRes] = await Promise.all([
      fetch('./data/world/snapshots.json'),
      fetch('./data/world/nine-dash.json'),
      fetch('./data/world/modern-countries.geojson'),
      fetch('./data/world/world-land.geojson'),
    ]);
    if (!mRes.ok) throw new Error('Failed to load world snapshots manifest');
    this.manifest = await mRes.json();
    if (dashRes && dashRes.ok) this.nineDash = await dashRes.json();
    if (landRes && landRes.ok) this.worldLand = await landRes.json();
    if (modRes && modRes.ok) this.modernCountries = await modRes.json();
    return this.manifest;
  }

  async warmKeySnapshots() {
    const focusYears = new Set([
      ...WORLD_ERAS.map((e) => e.focusYear),
      -3000,
      -1000,
      -500,
      -323,
      -200,
      100,
      600,
      1000,
      1200,
      1300,
      1400,
      1492,
      1500,
      1600,
      1700,
      1815,
      1914,
      1945,
      2010,
    ]);
    await Promise.all(
      [...focusYears].map((yr) => {
        const meta = this.snapshotFor(yr);
        return meta ? this.loadSnapshot(meta).catch(() => null) : Promise.resolve(null);
      })
    );
  }

  snapshotFor(year) {
    const snaps = (this.manifest && this.manifest.snapshots) || [];
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i].year <= year) return snaps[i];
    }
    return snaps[0] || null;
  }

  adjacentSnapshotYear(year, dir) {
    const snaps = (this.manifest && this.manifest.snapshots) || [];
    if (!snaps.length) return year;
    if (dir > 0) {
      const next = snaps.find((s) => s.year > year);
      return (next || snaps[snaps.length - 1]).year;
    }
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i].year < year) return snaps[i].year;
    }
    return snaps[0].year;
  }

  async loadSnapshot(snapItem) {
    if (!snapItem) return [];
    if (this.cache.has(snapItem.filename)) {
      return this.cache.get(snapItem.filename);
    }
    const promise = fetch(`./data/world/snapshots/${snapItem.filename}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
        return res.json();
      })
      .then((geo) => this._prepareFeatures(geo))
      .catch((err) => {
        this.cache.delete(snapItem.filename);
        throw err;
      });
    this.cache.set(snapItem.filename, promise);
    if (this.cache.size > 50) {
      const oldest = this.cache.keys().next().value;
      this.cache.delete(oldest);
    }
    return promise;
  }

  _prepareFeatures(geo) {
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
      f._center = d3.geoCentroid(f);
      f._bounds = d3.geoBounds(f);
      f._region = regionForCoord(f._center);
      f._rawName = hasFeatureName(f) ? f.properties.NAME.trim() : '';
      f._zhName = f._rawName ? translatePolityName(f._rawName) : '';
      f._tint = f._rawName ? polityTint(f.properties.SUBJECTO || f._rawName) : '#eae6dc';
      out.push(f);
    }
    return out.sort((a, b) => b._area - a._area);
  }

  findFeatureAt(features, lng, lat) {
    const d3 = this.d3;
    // Test smaller specific polities before huge cultural overlays
    for (let i = features.length - 1; i >= 0; i -= 1) {
      const f = features[i];
      if (!f._rawName) continue;
      const [[w, s], [e, n]] = f._bounds;
      if (lat < s - 1 || lat > n + 1) continue;
      if (w <= e && (lng < w - 1 || lng > e + 1)) continue;
      if (d3.geoContains(f, [lng, lat])) return f;
    }
    return null;
  }

  resolvePlace(query, activeFeatures = []) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    for (const city of WORLD_CITIES) {
      const hit =
        city.key === q ||
        city.nameZh.toLowerCase().includes(q) ||
        city.nameEn.toLowerCase().includes(q) ||
        city.aliases.some((a) => a.toLowerCase() === q || a.toLowerCase().includes(q));
      if (hit) {
        return {
          kind: 'city',
          nameZh: city.nameZh,
          modernZh: city.modernZh,
          coord: city.coord,
          zoom: 3.4,
          city,
        };
      }
    }
    for (const pass of WORLD_PASSES) {
      if (
        pass.key === q ||
        pass.nameZh.toLowerCase().includes(q) ||
        pass.nameEn.toLowerCase().includes(q)
      ) {
        return {
          kind: 'pass',
          nameZh: pass.nameZh,
          modernZh: pass.modernZh,
          coord: pass.coord,
          zoom: 3.8,
          pass,
        };
      }
    }
    for (const f of activeFeatures) {
      if (!f._rawName) continue;
      if (f._zhName.toLowerCase().includes(q) || f._rawName.toLowerCase().includes(q)) {
        return {
          kind: 'polity',
          nameZh: f._zhName,
          modernZh: f._rawName,
          coord: f._center,
          zoom: 2.6,
          feature: f,
        };
      }
    }
    return null;
  }

  async buildCoordinateGenealogy(lng, lat) {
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
      const km = greatCircleKm([lng, lat], p.coord);
      if (km < 160) {
        nearPass = p;
        break;
      }
    }

    const timeline = await Promise.all(
      WORLD_ERAS.map(async (era) => {
        const snapMeta = this.snapshotFor(era.focusYear);
        const feats = await this.loadSnapshot(snapMeta).catch(() => []);
        const hit = this.findFeatureAt(feats, lng, lat);
        const localEvents = era.milestones.filter(
          (m) => Array.isArray(m.coord) && greatCircleKm([lng, lat], m.coord) < 420
        );
        const isCap = Boolean(
          nearCity &&
            Array.isArray(nearCity.capitals) &&
            nearCity.capitals.some((cy) => cy >= era.fromYear && cy <= era.toYear)
        );
        return {
          era,
          snapYear: snapMeta ? snapMeta.year : era.focusYear,
          polityZh: hit ? hit._zhName : '地方社群 / 未设政权记录',
          polityRaw: hit ? hit._rawName : '',
          subjectTo:
            hit && hit.properties.SUBJECTO && hit.properties.SUBJECTO !== hit._rawName
              ? translatePolityName(hit.properties.SUBJECTO)
              : '',
          isCapital: isCap,
          events: localEvents,
        };
      })
    );

    const reg = this.regionMap.get(regionForCoord([lng, lat])) || WORLD_REGIONS[0];
    const inChinaBounds = lng >= 73 && lng <= 136 && lat >= 18 && lat <= 54;
    return {
      coord: [lng, lat],
      region: reg,
      nearCity,
      nearPass,
      inChinaBounds,
      era: findWorldEra(1500),
      timeline,
    };
  }
}
