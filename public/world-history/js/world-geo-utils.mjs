// Pure chronology, great-circle distance, macro-region classification, palette, capital rules, and China era sync helpers.

const DEG_TO_RAD = Math.PI / 180;
const EARTH_R_KM = 6371.0088;

const PALETTE = [
  '#e6c69e',
  '#c7d9bd',
  '#d6c7df',
  '#eac4b8',
  '#bdd4db',
  '#e2dab2',
  '#d6ceba',
  '#c4d0e2',
  '#ddbc9c',
  '#c1d7ca',
];

const PALEO_PALETTE = ['#c9b38c', '#b7c49e', '#d2bc9a', '#aebfa8', '#c5a882', '#bdbfa0'];

export function greatCircleKm(a, b) {
  const dLat = (b[1] - a[1]) * DEG_TO_RAD;
  const dLng = (b[0] - a[0]) * DEG_TO_RAD;
  const h =
    Math.sin(dLat * 0.5) ** 2 +
    Math.cos(a[1] * DEG_TO_RAD) * Math.cos(b[1] * DEG_TO_RAD) * Math.sin(dLng * 0.5) ** 2;
  return 2 * EARTH_R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatWorldYear(year) {
  const y = Math.round(Number(year) || 0);
  if (y <= -100000000) {
    const yi = (Math.abs(y) / 1e8).toFixed(2).replace(/\.?0+$/, '');
    return `约 ${yi} 亿年前`;
  }
  if (y <= -1000000) {
    return `约 ${Math.round(Math.abs(y) / 1e4)} 万年前`;
  }
  if (y <= -10000) {
    const wan = (Math.abs(y) / 1e4).toFixed(1).replace(/\.0$/, '');
    return `约 ${wan} 万年前`;
  }
  return y < 0 ? `公元前 ${Math.abs(y)} 年` : `公元 ${y} 年`;
}

export function normalizeWorldYear(val, fallback = 2026) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const y = Math.max(-250000000, Math.min(2026, Math.round(n)));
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

export function continentForCoord(coord) {
  if (!Array.isArray(coord) || coord.length < 2) return 'asia';
  const [lon, lat] = coord;
  if (lat <= -60) return 'antarctica';
  const isWestPapua = lon >= 131 && lon < 141 && lat <= 1 && lat >= -10.5;
  const isEastPolynesia = lon < -104 && lon >= -125 && lat <= -18 && lat >= -32;
  if (
    isWestPapua ||
    isEastPolynesia ||
    (lon >= 112 && lat <= -10.5) ||
    (lon >= 141 && lat < 15) ||
    (lon >= 155 && lat < 45) ||
    (lon < -125 && lat < 24)
  ) {
    return 'oceania';
  }
  if (lon < -26) {
    if (lon < -77.2) return lat >= 7.2 ? 'northAmerica' : 'southAmerica';
    return lat >= 12.2 ? 'northAmerica' : 'southAmerica';
  }
  const isRedSeaWest = lat < 30.2 && lon < 32.6 + (30.2 - lat) * 0.62;
  if (
    lon >= -26 &&
    ((lon <= 11.6 && lat < 35.8) ||
      (lon >= -2 && lon <= 11.6 && lat < 37.4) ||
      (lon > 11.6 && lon <= 34.2 && lat < 33.0) ||
      (lon <= 52.5 && isRedSeaWest) ||
      (lat < 12.2 && lon <= 52.5) ||
      (lat < 0 && lon < 65))
  ) {
    return 'africa';
  }
  const isAnatoliaOrLevant = lon >= 26.4 && lat < 41.0;
  const isSouthCaucasusOrSteppe = (lon >= 40.0 && lat < 43.6) || (lon >= 50.5 && lat < 51.5);
  if (lon >= -26 && lon < 60 && lat >= 34.8 && !isAnatoliaOrLevant && !isSouthCaucasusOrSteppe) {
    return 'europe';
  }
  return 'asia';
}

export function continentForFeature(feature, overrides = null) {
  if (!feature) return 'asia';
  const zh = feature._zhName || '';
  if (overrides && zh && overrides[zh]) return overrides[zh];
  return continentForCoord(feature._center);
}

export function unifyFeatureContinents(features, overrides = null) {
  if (!Array.isArray(features) || features.length === 0) return features;
  const primaryByRaw = new Map();
  for (const f of features) {
    if (!f || !f._rawName) continue;
    const area = f._area || 0;
    const prev = primaryByRaw.get(f._rawName);
    if (!prev || area > prev.area) {
      primaryByRaw.set(f._rawName, {
        area,
        continent: continentForFeature(f, overrides),
      });
    }
  }
  for (const f of features) {
    if (!f || !f._rawName) continue;
    const hit = primaryByRaw.get(f._rawName);
    if (hit) f._continent = hit.continent;
  }
  return features;
}

export function evaluateFeatureFocusState(feature, state = {}, isPaleo = false) {
  const { focusedPolity = null, focusedContinent = null, focusedRegion = null } = state || {};
  if (focusedPolity) {
    const isFocused = Boolean(feature?._rawName && feature._rawName === focusedPolity);
    return { hasFocus: true, isFocused, isDim: !isFocused };
  }
  if (!isPaleo && focusedContinent) {
    const contId = feature?._continent || continentForCoord(feature?._center);
    const isFocused = Boolean(feature?._rawName && contId === focusedContinent);
    return { hasFocus: true, isFocused, isDim: !isFocused };
  }
  if (!isPaleo && focusedRegion) {
    const isFocused = Boolean(feature?._rawName && feature._region === focusedRegion);
    return { hasFocus: true, isFocused, isDim: !isFocused };
  }
  return { hasFocus: false, isFocused: false, isDim: false };
}

export function polityTint(rawName, isPaleo = false) {
  const key = String(rawName || '');
  if (!isPaleo && (key === "People's Republic of China" || key === 'China')) return '#e4b2a6';
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  const bank = isPaleo ? PALEO_PALETTE : PALETTE;
  return bank[Math.abs(hash) % bank.length];
}

export function hasFeatureName(f) {
  return Boolean(f?.properties && typeof f.properties.NAME === 'string' && f.properties.NAME.trim());
}

export function isCityActiveCapital(city, year) {
  if (!city) return false;
  if (city.key === 'taipei') return false;
  if (city.isChinaLink) {
    if (year >= 1949) return city.key === 'beijing';
    if (year >= 1927) return city.key === 'nanjing';
    if (year >= 1421) return city.key === 'beijing';
    if (year >= 1368) return city.key === 'nanjing';
    if (year >= 1271) return city.key === 'beijing';
    if (year >= 1129) return city.key === 'liangzhu' || city.key === 'beijing';
    return Boolean(city.capitals?.some((cy) => cy < 1129 && Math.abs(cy - year) <= 150));
  }
  return Boolean(city.capitals?.some((cy) => Math.abs(cy - year) <= 220));
}

export function resolveChinaSyncInfo(year) {
  const y = Number(year);
  if (y <= -145000000) {
    return { label: '东亚古陆 · 云南许氏禄丰龙与四川合川马门溪龙/永川龙动物群', canDrill: false, chinaYear: -403 };
  }
  if (y <= -65000000) {
    return { label: '东亚古陆 · 辽西热河生物群带羽恐龙（中华龙鸟/华丽羽王龙）与山东青岛龙', canDrill: false, chinaYear: -403 };
  }
  if (y <= -12001) {
    return { label: '旧石器智人 · 北京周口店田园洞人（4万年前）与山顶洞人迁徙走廊', canDrill: false, chinaYear: -403 };
  }
  if (y <= -3001) {
    return { label: '南稻北粟双摇篮 · 仙人洞/上山/河姆渡万年稻作与贾湖骨笛/仰韶/红山玉礼', canDrill: false, chinaYear: -403 };
  }
  if (y < -2070) return { label: '五千年文明实证 · 良渚古城水利系统与龙山万邦时代', canDrill: false, chinaYear: -403 };
  if (y < -1600) return { label: '夏朝（洛阳二里头广域王权都邑时期）', canDrill: false, chinaYear: -403 };
  if (y < -1046) return { label: '商朝（盘庚迁殷 · 安阳殷墟甲骨青铜文明）', canDrill: false, chinaYear: -403 };
  if (y < -770) return { label: '西周（丰镐分封宗法与礼乐文明时期）', canDrill: false, chinaYear: -403 };
  if (y < -403) return { label: '东周 · 春秋列国争霸与老子孔子轴心时代', canDrill: false, chinaYear: -403 };

  if (y >= 1949) {
    return { label: '中华人民共和国', dynastyTitle: '中华人民共和国', canDrill: true, chinaYear: Math.min(2026, y) };
  }

  const app = globalThis.window?.atlasApp;
  if (app && Array.isArray(app.dynasties)) {
    const idx = typeof app._findDynastyIndex === 'function' ? app._findDynastyIndex(y) : -1;
    const dyn = app.dynasties[idx];
    if (dyn) {
      const era = typeof app.formatEraLabel === 'function' ? app.formatEraLabel(y, dyn) : '';
      const cleanLabel = era && era !== dyn.title && !era.startsWith(dyn.title) ? `${dyn.title} · ${era}` : dyn.title;
      return {
        label: cleanLabel,
        dynastyTitle: dyn.title,
        canDrill: true,
        chinaYear: Math.max(-403, Math.min(2026, y)),
      };
    }
  }
  if (y >= 1912) return { label: '中华民国（1912—1949）', canDrill: true, chinaYear: y };
  return { label: '中国历代纪年', canDrill: true, chinaYear: Math.max(-403, Math.min(2026, y)) };
}
