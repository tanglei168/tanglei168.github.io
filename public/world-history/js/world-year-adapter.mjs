// Year-Exact K12 Territorial & Chinese Historical Regime Chronology Adapter
// Eliminates discrete-snapshot step lag across regime transitions (especially the strict K12 redline:
// targetYear >= 1949 MUST ALWAYS render statutory People's Republic of China and NEVER Republic of China).

import { POLITY_CONTINENT_OVERRIDES, POLITY_LABEL_ANCHORS } from './world-polity-names.mjs?v=20261245';
import { continentForFeature, polityTint, regionForCoord } from './world-geo-utils.mjs?v=20261245';

const CHINA_LEGACY_RAW_RE =
  /^(?:Republic of China|People's Republic of China|China|Qing Empire|Taiwan \(Japanese-occupied.*\))$/i;

const HISTORICAL_DYNASTY_OVERRIDES = [
  {
    matchYear: (y, sy) => y >= 1912 && y <= 1948 && sy < 1912,
    fromZh: new Set(['清朝']),
    toRaw: 'Republic of China',
    toZh: '中华民国',
  },
  {
    matchYear: (y, sy) => y >= 1644 && y < 1650 && sy < 1644,
    fromZh: new Set(['明朝', '明乌思藏都司']),
    toRaw: 'Qing Empire',
    toZh: '清朝',
  },
  {
    matchYear: (y, sy) => y >= 1368 && y < 1400 && sy < 1368,
    fromZh: new Set(['大元·蒙古大汗国']),
    toRaw: 'Ming Chinese Empire',
    toZh: '明朝',
  },
  {
    matchYear: (y, sy) => y >= 960 && y < 1000 && sy < 960,
    fromZh: new Set(['唐朝']),
    toRaw: 'Song Empire',
    toZh: '宋朝',
  },
  {
    matchYear: (y, sy) => y >= 618 && y < 700 && sy < 618,
    fromZh: new Set(['隋朝']),
    toRaw: 'Tang Empire',
    toZh: '唐朝',
  },
  {
    matchYear: (y, sy) => y >= -202 && y < -1 && sy < -202,
    fromZh: new Set(['战国秦国', '东周列国', '秦朝']),
    toRaw: 'Han',
    toZh: '汉朝',
  },
  {
    matchYear: (y, sy) => y >= -221 && y <= -207 && sy < -221,
    fromZh: new Set(['战国秦国', '东周列国']),
    toRaw: 'Qin Empire',
    toZh: '秦朝',
  },
];

function cloneWithPolity(feat, toRaw, toZh) {
  const center = POLITY_LABEL_ANCHORS[toZh] || feat._center;
  const next = {
    ...feat,
    properties: {
      ...(feat.properties || {}),
      NAME: toRaw,
      SUBJECTO: toRaw,
    },
    _rawName: toRaw,
    _zhName: toZh,
    _center: center,
    _tint: polityTint(toRaw, false),
  };
  next._continent = continentForFeature(next, POLITY_CONTINENT_OVERRIDES);
  return next;
}

function buildStatutoryPrcFeature(d3, chinaModernFeature, fallbackChinaFeat) {
  const srcGeom = chinaModernFeature?.geometry || fallbackChinaFeat?.geometry;
  if (!srcGeom) return null;
  const fixRings = (coords) => {
    if (!d3?.geoArea) return coords;
    const poly = { type: 'Polygon', coordinates: coords };
    return d3.geoArea(poly) > 2 * Math.PI ? coords.map((r) => [...r].reverse()) : coords;
  };
  const geometry = {
    type: srcGeom.type,
    coordinates:
      srcGeom.type === 'Polygon'
        ? fixRings(srcGeom.coordinates)
        : srcGeom.coordinates.map(fixRings),
  };
  const rawName = "People's Republic of China";
  const zhName = '中华人民共和国';
  const f = {
    type: 'Feature',
    properties: {
      NAME: rawName,
      ABBREVN: rawName,
      SUBJECTO: rawName,
      PARTOF: rawName,
      BORDERPRECISION: 3,
    },
    geometry,
  };
  f._area = d3?.geoArea ? d3.geoArea(f) : fallbackChinaFeat?._area || 0.25;
  f._rawName = rawName;
  f._zhName = zhName;
  f._center = POLITY_LABEL_ANCHORS[zhName] || (d3?.geoCentroid ? d3.geoCentroid(f) : [104.2, 35.8]);
  f._bounds = d3?.geoBounds ? d3.geoBounds(f) : [[73.4, 3.8], [135.1, 53.6]];
  f._region = regionForCoord(f._center);
  f._continent = continentForFeature(f, POLITY_CONTINENT_OVERRIDES);
  f._borderPrecision = 3;
  f._tint = polityTint(rawName, false);
  return f;
}

export function adaptWorldFeaturesForYear(d3, chinaModernFeature, baseFeatures, snapYear, targetYear) {
  if (!Array.isArray(baseFeatures) || baseFeatures.length === 0) return baseFeatures || [];
  const y = Math.round(Number(targetYear) || 0);
  const sy = Math.round(Number(snapYear) || 0);

  // 1. Strict K12 Redline: every year >= 1949 MUST render statutory PRC and ZERO Republic of China
  if (y >= 1949) {
    let fallbackChina = null;
    const out = [];
    for (const f of baseFeatures) {
      if (
        CHINA_LEGACY_RAW_RE.test(f._rawName || '') ||
        f._zhName === '中华民国' ||
        f._zhName === '中华人民共和国' ||
        f._zhName === '清朝'
      ) {
        if (!fallbackChina) fallbackChina = f;
        continue;
      }
      if (sy < 1960 && f._rawName === 'British Raj' && y >= 1947) {
        out.push(cloneWithPolity(f, 'India', '印度'));
        continue;
      }
      if (sy < 1960 && /^(?:Dutch East Indies|Netherlands Indies)$/i.test(f._rawName || '') && y >= 1949) {
        out.push(cloneWithPolity(f, 'Indonesia', '印度尼西亚'));
        continue;
      }
      out.push(f);
    }
    const prcFeat = buildStatutoryPrcFeature(d3, chinaModernFeature, fallbackChina);
    if (prcFeat) out.push(prcFeat);
    return out.sort((a, b) => b._area - a._area);
  }

  // 2. Historical Chinese dynasty founding transitions between discrete snapshots
  const rule = HISTORICAL_DYNASTY_OVERRIDES.find((r) => r.matchYear(y, sy));
  if (!rule) return baseFeatures;

  return baseFeatures.map((f) => {
    if (rule.fromZh.has(f._zhName)) {
      return cloneWithPolity(f, rule.toRaw, rule.toZh);
    }
    return f;
  });
}
