// World Atlas runtime localization state, lazy zero-bloat English bundle loader,
// BCE/CE/ka/Ma chronology formatters, K12 polity/continent display names, and UI dictionary.

import { formatWorldYear, resolveChinaSyncInfo } from './world-geo-utils.mjs?v=20261247';
import { CORE_WORLD_NAMES, getPolityLexicon, translatePolityName } from './world-polity-names.mjs?v=20261247';

const DEFAULT_EN_URL = './data/world/world-i18n-en.json?v=20261247';
const HANT_SET = new Set(['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant', 'hant', 'tw', 'hk', 'mo']);
const CJK_RE = /[\u4e00-\u9fff]/;
const STATIC_ZH_TO_EN = Object.freeze({
  中华人民共和国: "People's Republic of China", 中华民国: 'Republic of China', 中国: 'China',
  东周列国: 'Eastern Zhou (Warring States)', 战国秦国: 'State of Qin (Warring States)', 秦朝: 'Qin Empire',
  汉朝: 'Han Empire', 西汉: 'Western Han', 东汉: 'Eastern Han', 三国: 'Three Kingdoms', 晋朝: 'Jin Empire',
  北魏: 'Northern Wei', 隋朝: 'Sui Empire', 唐朝: 'Tang Empire', 宋朝: 'Song Empire', 南宋: 'Southern Song',
  元朝: 'Yuan Empire', '大元·蒙古大汗国': 'Great Yuan & Mongol Khaganate', 明朝: 'Ming Empire',
  明乌思藏都司: 'Ming U-Tsang Commission', 清朝: 'Qing Empire', 中国台湾: 'Taiwan, China',
  中国香港: 'Hong Kong, China', 中国澳门: 'Macao, China', 中国西藏: 'Tibet, China', 中国新疆: 'Xinjiang, China',
  '中国（抗战光复南海诸岛）': 'China (Post-WWII Recovery of South China Sea Islands)',
  沙特: 'Saudi Arabia', 印尼: 'Indonesia', 印度尼西亚: 'Indonesia', 南非: 'South Africa', 伊朗: 'Iran',
  土耳其: 'Turkey', 埃及: 'Egypt', 意大利: 'Italy', 西班牙: 'Spain', 加拿大: 'Canada', 墨西哥: 'Mexico',
  巴西: 'Brazil', 阿根廷: 'Argentina', 秘鲁: 'Peru', 澳大利亚: 'Australia', 尼日利亚: 'Nigeria',
  埃塞俄比亚: 'Ethiopia', 俄罗斯: 'Russia', 苏联: 'Soviet Union', 美国: 'United States', 英国: 'United Kingdom',
  法国: 'France', 德国: 'Germany', 日本: 'Japan', 印度: 'India', 未命名文化区: 'Unnamed Cultural Zone',
  无主荒原与自然生境: 'Unincorporated Natural Habitat', '未建制域 / 自然聚落生境': 'Unincorporated Realm / Natural Habitat',
});
const CONTINENTS_MAP = Object.freeze({
  asia: ['Asia', 'Asia', '亚洲', '亚洲'], europe: ['Europe', 'Europe', '欧洲', '欧洲'], africa: ['Africa', 'Africa', '非洲', '非洲'],
  northAmerica: ['North America', 'N. America', '北美洲', '北美'], southAmerica: ['South America', 'S. America', '南美洲', '南美'],
  oceania: ['Oceania', 'Oceania', '大洋洲', '大洋洲'], antarctica: ['Antarctica', 'Antarctica', '南极洲', '南极'],
  paleo: ['Paleocontinents', 'Paleo', '古大陆', '古陆'], eastAsia: ['East & Southeast Asia', 'E. & SE Asia', '东亚与东南亚', '东亚'],
  southAsia: ['South Asian Subcontinent', 'South Asia', '南亚次大陆', '南亚'], westAsia: ['West, Central & North Asia', 'W. & C. Asia', '西亚·中亚·北亚', '西亚中亚'],
});
const UI_TABLE = Object.freeze({
  stageHeader: ['{badge} · Stage {cur}/{total} ({from} – {to})', '{badge} · 阶段 {cur}/{total} ({from}—{to})'],
  collapse: ['Collapse', '收起'], prevPage: ['Previous page', '上一页'], nextPage: ['Next page', '下一页'],
  expandMorePolities: ['Show {count} more polities in {name}', '展开{name}其余 {count} 个政权与文化区'],
  unfocusPolityTip: ['{name} · Click to clear focus', '{name} · 点击取消聚焦'], focusPolityTip: ['{name} · Hover to highlight · Click to focus', '{name} · 悬停高亮疆域 · 点击聚焦定位'],
  unfocusContTip: ['Click to clear {name} focus', '点击取消{name}聚焦'], focusContTip: ['Hover to highlight {name} · Click to focus ({count})', '悬停高亮{name}区域 · 点击定位聚焦{name}（共 {count} 项）'],
  nationalTreasureTag: ['[National Treasure] {name}', '[国宝] {name}'], chinaTag: ['[China] {name}', '[中国] {name}'],
  lineRoad: ['Amber line: Overland Silk & Historical Trade Routes', '琥珀线：陆上丝路与历史商道'], lineSea: ['Indigo line: Maritime Silk & Transoceanic Routes', '靛青线：海上丝路与跨洋航道'],
  lineRed: ['Vermilion line: Statutory Chinese Borders & 10-Dash Line', '朱红线：中国法定国界与十段线'], lineGhost: ['Dashed line: Previous Snapshot Frontier Comparison', '棕灰虚线：上期政权疆域对比'],
  zoomWindowReset: ['Window {zoom}× · Reset', '时间窗 {zoom}× · 复位'], macroAll: ['All Time (230 Ma – 2026)', '全时空（2.3亿年—2026）'], macroAllShort: ['All Time', '全时空'],
  macroMesozoic: ['Mesozoic Dinosaurs (230 – 66 Ma)', '恐龙中生代（2.3亿—6600万年前）'], macroMesozoicShort: ['Mesozoic Dinos', '恐龙纪元'],
  macroPrehistory: ['Human Prehistory (70 – 5 ka)', '人类史前（7万—5000年前）'], macroPrehistoryShort: ['Prehistory', '人类史前'],
  macroCiv: ['5000-Year Civilizations (3000 BCE – 2026)', '世界文明五千年（前3000—2026）'], macroCivShort: ['5000-Yr Civs', '文明五千年'],
  chinaSameYearBtn: ['China Detail ↗', '同年详图 ↗'], chinaDynastiesBtn: ['18-Dynasty China ↗', '十八朝详图 ↗'],
  chinaDrillTitle: ['Open {year} China Historical Detail', '进入 {year} 中国历史详图'], citePrefix: ['Source: {src}', '据 {src}'],
  backToEraOverview: ['Back to Era Overview', '返回时期总览'], suzerainPart: [' · Suzerain: {name}', ' · 统属：{name}'],
  borderSoft: [' · Cultural / Nomadic Sphere', ' · 柔化文化/游牧辐射带'], borderFirm: [' · Sovereign / Administrative Border', ' · 实线主权/行政疆域'],
  dossierMetaProf: ['Span: {span} · Snapshot: {year}{subj}{prec}', '国祚纪年：{span} · 当前快照：{year}{subj}{prec}'],
  dossierMetaRaw: ['Snapshot: {year} · Map Label: {raw}{subj}{prec}', '当前快照：{year} · 原标注：{raw}{subj}{prec}'],
  coreCapitals: ['Core Capitals: {val}', '核心都城：{val}'], institutionsTech: ['Institutions & Tech: {val}', '制度与技艺：{val}'],
  primaryHistoriography: ['Primary Historiography & Sources', '学术史料出处'], viewCoordinateGenealogy: ['View Multi-Era Genealogy at Core Coordinate ›', '查看该核心坐标多时期政权与大事沿革 ›'],
  fourqHeading: ['Four Guiding Historical Questions', '时代四问精讲导读'], fourqSpatial: ['Spatial Pattern', '空间大势'], fourqLegacy: ['Institutions & Tech', '制度科技'],
  fourqTurning: ['Turning Points', '转折现场'], fourqMirror: ['China & World Mirror', '中外镜鉴'],
  quickDinosHeading: ['3D Mesozoic Specimens · {count}', '当期 3D 古生物模型 · {count} 种'], quickPeopleHeading: ['Historical Journeys & Contemporaries · {count}', '时代人物行迹与同频群像 · {count} 位'],
  noNamedPersons: ['No named historical figures in this deep-time era', '当前深时阶段暂无具名历史人物'], journeyPrefix: ['Route · {name}', '行迹 · {name}'], dualPrefix: ['Parallel · {name}', '同频 · {name}'],
  dualKicker: ['East-West Historical Parallels · {year}', '中外同频人物镜鉴 · {year}'], eastBtn: ['East: {name} ↗', '东方：{name} ↗'], westBtn: ['West: {name} ↗', '西方：{name} ↗'],
  sourceRef: ['Primary Sources: {src}', '史源参照：{src}'], personKicker: ['World Historical Biography · {role}', '世界历史人物志 · {role}'],
  personMeta: ['Active / Lifespan: {span} | Polity: {polity}', '生卒活跃：{span} ｜ 所属文明/政体：{polity}'],
  quoteSummaryPrefix: ['Historical Evidence: {quote} — {src}', '史料与实证提要：{quote} — {src}'], quotePrimaryPrefix: ['"{quote}" — {src}', '“{quote}” — {src}'],
  journeyKicker: ['Historical Route · {role}Approx. {km} km', '点人溯事 · {role}全程约 {km} km'], modernLoc: ['Modern {name}', '今 {name}'],
  prevStop: ['‹ Prev Stop', '‹ 上一站'], nextStop: ['Next Stop ›', '下一站 ›'], pauseTour: ['Pause Route', '暂停巡礼'], autoTour: ['Auto-Tour', '自动巡礼'],
  chinaRouteBtn: ['China Detail Route ↗', '中国详图行迹 ↗'], focusRegionBtn: ['Focus ↗', '聚焦 ↗'], noPolityAtYear: ['No distinct polity in {year}', '{year} 无单列政权'],
  worldCoordFallback: ['World Historical Coordinate', '世界历史坐标'], capitalErasCount: ['{loc} · Capital in {count} Eras', '{loc} · 图中 {count} 期核心都城'],
  eventsCountPill: ['Key Events · {count}', '史事纪要 · {count}'], sovereignIslandBadge: ['Statutory Chinese Sovereign Territory · {group}', '中国法定领土主权岛礁 · {group}'],
  statutoryBasis: ['Statutory & Historical Basis: {src}', '规范依据：{src}'], chokepointBadge: ['Strategic Chokepoint · {range}', '战略咽喉 · {range}'],
  dynasticCapitalBadge: ['Capital', '王朝都城'], suzerainShort: [' · Suzerain: {name}', ' · 统属 {name}'],
  showAllEras: ['Show All Eras', '显示全部时期'], onlyEventEras: ['Only Eras with Events / Capitals', '仅看有纪事/建都时期'],
  drillChinaGenealogy: ['Open 18-Dynasty China Prefectural Genealogy ↗', '进入中国十八朝州郡沿革 ↗'], unincorporatedRealm: ['Unincorporated Realm / Natural Habitat', '未建制域 / 自然聚落生境'],
  dinoKickerChina: ['Chinese National Treasure · 1:1 3D Paleontology Inspector', '中国国宝恐龙 · 3D 等比例古生物检视台'],
  dinoKickerGlobal: ['Global Reference Taxon · 1:1 3D Paleontology Inspector', '全球代表性恐龙 · 3D 等比例古生物检视台'],
  evidenceBasisLabel: ['Reconstruction Basis:', '复原依据：'], dinoPeriodDiet: ['Geological Age: {period} | Diet & Clade: {diet}', '地质年代：{period} ｜ 食性类群：{diet}'],
  dinoHorizon: ['Locality & Horizon: {loc} ({form})', '出土层位：{loc}（{form}）'], dinoDiscoverer: ['Described By: {who}', '科学命名：{who}'],
  dinoCoords: ['Paleo-Coord: {plat}°, {plon}° | Discovery Coord: {mlat}°, {mlon}°', '古大陆坐标：{plat}°, {plon}° ｜ 今发掘坐标：{mlat}°, {mlon}°'],
  dinoLoading: ['Loading 3D dinosaur specimen…', '正在载入 3D 恐龙标本…'], dinoScaleTag: ['1.70m Human Scale Reference', '1.70m 人体等比例参照'],
  dinoSpinBtn: ['360° Spin', '360° 旋转'], dinoHumanBtn: ['1.70m Human', '1.70m 人类参照'], dinoGridBtn: ['1m Scale Grid', '1m 标尺网格'],
  dinoResetBtn: ['Reset Camera', '复位视角'], dinoFossilBtn: ['Life / Fossil', '复原 / 化石'],
  dinoProcCredit: ['Model: Parametric Anatomical Reconstruction', '模型：古生物解剖参数化复原'], dinoHotspotHint: ['Click a numbered pin to inspect anatomy', '点击序号查看解剖特征'],
  quizTitle: ['Atlas Locate', '寰宇寻址'], quizFinished: ['10 Rounds Complete', '十题完卷'], quizStep: ['Round {cur} / {total}', '第 {cur} / {total} 题'],
  quizScore: ['Score {score}', '得分 {score}'], quizRankPrefix: ['Rank Awarded: {rank}', '授封官阶：{rank}'],
  quizSummary: ['Total {score} / 1000 · Mean Great-Circle Error {avg} km', '总分 {score} / 1000 · 平均球面误差 {avg} 公里'], quizReplay: ['Play Another Challenge', '再开一局挑战'],
  quizPrompt: ['Pin "{target}" ({year}) on the 2D Map or 3D Globe', '请在舆图或 3D 地球上标定【{year}】的「{target}」'], quizClue: ['Historical Clue: {clue}', '史事形势线索：{clue}'],
  quizConfirm: ['Confirm Pin & Score', '确认落针判分'], quizClickHint: ['Click the map or rotate the 3D globe to place your pin', '点击地图或旋转 3D 地球落针预览'],
  quizVerdict: ['Error {km} km (+{pts} pts) · Answer: {target} ({modern})', '误差 {km} km（+{pts} 分）· 答案：{target}（今 {modern}）'],
  quizViewRank: ['View Final Rank ›', '查看封号成绩 ›'], quizNext: ['Next Round ›', '下一题 ›'],
  quizRank1: ['Grand Historiographer · Master Cartographer', '寰宇太史令 · 万国舆图大家'], quizRank2: ['Astrolabe Navigator · Scholar of Continents', '星海领航使 · 博通五洲'],
  quizRank3: ['Imperial Geographer · Keeper of Realms', '万国职方郎中 · 熟谙山海'], quizRank4: ['Maritime Chronicler · Global Explorer', '远洋书记官 · 初识寰球'],
  quizRank5: ['Apprentice Navigator · First Voyage', '新晋航海学徒 · 待启新程'],
  bookmarksEmpty: ['No bookmarks yet. Click above to save the current World/China 2D or 3D view.', '暂无书签。点击上方按钮可收藏当前世界/中国 2D 或 3D 视图坐标。'],
  bookmarkDelete: ['Delete', '删除'], bookmarkSavedToast: ['Saved current spatiotemporal view bookmark', '已收藏当前时空视图书签'],
  scopeChinaShort: ['China', '中国'], scopeWorldShort: ['World', '世界'],
});

const PRE_WARRING_SYNC_EN = [
  ['许氏禄丰龙', 'East Asian Blocks · Lufengosaurus, Mamenchisaurus & Yangchuanosaurus Fauna'], ['热河生物群', 'East Asian Blocks · Jehol Feathered Dinosaurs & Tsintaosaurus'],
  ['田园洞人', 'Paleolithic Homo sapiens · Zhoukoudian Tianyuan (40 ka) & Upper Cave'], ['南稻北粟', 'Dual Rice-Millet Cradles · Hemudu, Yangshao & Hongshan Jade'],
  ['良渚古城', '5000-Yr Civilization · Liangzhu Hydraulic City & Longshan Era'], ['夏朝', 'Xia Dynasty (Erlitou Royal Capital Era)'],
  ['商朝', 'Shang Dynasty (Anyang Yinxu Bronze & Oracle Bones)'], ['西周', 'Western Zhou Dynasty (Fenghao Ritual-Music Order)'],
  ['东周', 'Eastern Zhou · Spring and Autumn States & Axial Age'],
];

const CHINA_SPANS_EN = [
  [-145000000, 'East Asian Blocks · Lufengosaurus & Mamenchisaurus Fauna'], [-65000000, 'East Asian Blocks · Jehol Feathered Dinosaurs & Tsintaosaurus'],
  [-12001, 'Paleolithic Homo sapiens · Zhoukoudian Tianyuan & Upper Cave'], [-3001, 'Dual Rice-Millet Cradles · Hemudu, Yangshao & Hongshan'],
  [-2071, '5000-Yr Civilization · Liangzhu & Longshan Era'], [-1601, 'Xia Dynasty (Erlitou Royal Capital)'], [-1047, 'Shang Dynasty (Anyang Yinxu Bronze & Oracle Bones)'],
  [-771, 'Western Zhou Dynasty'], [-404, 'Eastern Zhou · Spring and Autumn Period'], [-403, 'Warring States · King Weilie'], [-222, 'Eastern Zhou · Warring States'],
  [-207, 'Qin Dynasty'], [8, 'Western Han Dynasty'], [24, 'Xin Interregnum'], [220, 'Eastern Han Dynasty'], [280, 'Three Kingdoms'], [420, 'Jin Dynasty'],
  [588, 'Northern & Southern Dynasties'], [617, 'Sui Dynasty'], [906, 'Tang Dynasty'], [959, 'Five Dynasties & Ten Kingdoms'], [1126, 'Northern Song Dynasty'],
  [1278, 'Southern Song & Jin'], [1367, 'Yuan Dynasty'], [1643, 'Ming Dynasty'], [1911, 'Qing Dynasty'], [1948, 'Republic of China (1912–1949)'],
];

let activeLocale = 'zh', enBundle = null, inFlightPromise = null, cachedReverseLex = null, cachedLexRef = null;
const toZhVariant = (s) => (activeLocale === 'zh-tw' && typeof globalThis.ZH_HANT_CONV?.toHant === 'function' ? globalThis.ZH_HANT_CONV.toHant(s) : s);
const cleanRawName = (raw) => String(raw || '').trim().replace(/^\[+/, '').replace(/^\(([^()]+)\)$/, '$1').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const chinaPeriodEnByYear = (y) => (CHINA_SPANS_EN.find(([maxY]) => y <= maxY) || [0, "People's Republic of China"])[1];
export const getWorldLocale = () => activeLocale;
export const isWorldEn = () => activeLocale === 'en';
export const getWorldEnBundle = () => enBundle;
export function setWorldLocale(locale) {
  const norm = String(locale || '').trim().toLowerCase().replace(/_/g, '-');
  activeLocale = norm.startsWith('en') ? 'en' : HANT_SET.has(norm) || norm.startsWith('zh-hant-') ? 'zh-tw' : 'zh';
  return activeLocale;
}
export function setWorldEnBundleForTest(bundle) { enBundle = bundle && typeof bundle === 'object' ? bundle : null; inFlightPromise = null; }

export function ensureWorldEnLoaded(url = DEFAULT_EN_URL, fetchImpl = globalThis.fetch) {
  if (activeLocale !== 'en' || enBundle) return Promise.resolve(enBundle);
  if (inFlightPromise) return inFlightPromise;
  if (typeof fetchImpl !== 'function') return Promise.resolve(null);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  let req;
  try { req = Promise.resolve(fetchImpl(url, { signal: ctrl.signal })); }
  catch (err) { clearTimeout(timer); console.warn('[world-i18n] fetch failed:', err?.message || err); return Promise.resolve(null); }
  inFlightPromise = req
    .then((res) => (res && res.ok ? res.json() : null))
    .then((json) => { if (json && typeof json === 'object') enBundle = json; return enBundle; })
    .catch((err) => { console.warn('[world-i18n] bundle load skipped:', err?.message || err); return null; })
    .finally(() => { clearTimeout(timer); inFlightPromise = null; });
  return inFlightPromise;
}

export function trUi(key, params = {}) {
  const pair = UI_TABLE[key];
  const tpl = pair ? (activeLocale === 'en' ? pair[0] : pair[1]) : key;
  const out = tpl.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : ''));
  return activeLocale === 'en' ? out : toZhVariant(out);
}

export function formatWorldYearI18n(year, compact = false) {
  const y = Math.round(Number(year) || 0);
  if (activeLocale !== 'en') {
    if (!compact) return toZhVariant(formatWorldYear(y));
    if (y >= 2025) return toZhVariant('今');
    if (y <= -1000000) { const yi = Math.abs(y) / 1e8; return toZhVariant(yi >= 1 ? `${yi.toFixed(1).replace(/\.0$/, '')}亿前` : `${Math.round(Math.abs(y) / 1e4)}万前`); }
    if (y <= -10000) return toZhVariant(`${(Math.abs(y) / 1e4).toFixed(1).replace(/\.0$/, '')}万前`);
    return y < 0 ? toZhVariant(`前${Math.abs(y)}`) : String(y);
  }
  if (y <= -1000000) return `${(Math.abs(y) / 1e6).toFixed(1).replace(/\.0$/, '')} Ma`;
  if (y <= -10000) return `${(Math.abs(y) / 1e3).toFixed(1).replace(/\.0$/, '')} ka`;
  if (y < 0) return `${Math.abs(y)} BCE`;
  if (compact && y >= 2025) return 'Now';
  if (compact && y >= 1000) return String(y);
  return y >= 1900 ? String(y) : `${y} CE`;
}

export function formatChinaSyncI18n(syncInfo, includePrefix = true) {
  if (activeLocale !== 'en') {
    const zhBody = typeof syncInfo === 'number' ? resolveChinaSyncInfo(syncInfo).label
      : syncInfo?.label || [syncInfo?.period, syncInfo?.reignZh].filter(Boolean).join(' · ') || '中国历代纪年';
    return toZhVariant(includePrefix ? `同期中国：${zhBody}` : zhBody);
  }
  let body = typeof syncInfo === 'number' ? chinaPeriodEnByYear(syncInfo) : '';
  if (!body && syncInfo && typeof syncInfo === 'object') {
    const lbl = typeof syncInfo.label === 'string' ? syncInfo.label.trim() : '';
    const preHit = lbl ? PRE_WARRING_SYNC_EN.find(([needle]) => lbl.includes(needle)) : null;
    if (syncInfo.en) body = syncInfo.reignEn ? `${syncInfo.en} · ${syncInfo.reignEn}` : syncInfo.en;
    else if (preHit) body = preHit[1];
    else if (Number.isFinite(syncInfo.chinaYear) && syncInfo.chinaYear >= 1949 && syncInfo.canDrill) body = "People's Republic of China";
    else if (lbl) {
      const stripped = syncInfo.dynastyTitle && lbl.startsWith(`${syncInfo.dynastyTitle} · `) ? lbl.slice(syncInfo.dynastyTitle.length + 3).trim() : lbl;
      if (stripped && !CJK_RE.test(stripped)) body = stripped;
    }
    if (!body && Number.isFinite(syncInfo.year)) body = chinaPeriodEnByYear(syncInfo.year);
    if (!body && Number.isFinite(syncInfo.chinaYear)) body = chinaPeriodEnByYear(syncInfo.chinaYear);
  }
  const resolved = body || "People's Republic of China";
  return includePrefix ? `China: ${resolved}` : resolved;
}

function reverseLookupZhToEn(zh) {
  const lex = getPolityLexicon();
  if (lex !== cachedLexRef) {
    cachedLexRef = lex;
    cachedReverseLex = new Map();
    for (const [enKey, zhVal] of Object.entries({ ...CORE_WORLD_NAMES, ...lex })) {
      if (zhVal && !CJK_RE.test(enKey) && !cachedReverseLex.has(zhVal)) cachedReverseLex.set(zhVal, cleanRawName(enKey));
    }
  }
  return cachedReverseLex?.get(zh) || '';
}

export function polityDisplayName(featureOrRaw, fallbackZh = '') {
  let raw = '';
  let zh = String(fallbackZh || '').trim();
  if (featureOrRaw && typeof featureOrRaw === 'object') {
    raw = String(featureOrRaw._rawName ?? featureOrRaw.raw ?? featureOrRaw.properties?.NAME ?? '').trim();
    zh = String(featureOrRaw._zhName ?? featureOrRaw.zh ?? zh).trim();
  } else if (typeof featureOrRaw === 'string') {
    if (CJK_RE.test(featureOrRaw)) zh = zh || featureOrRaw.trim();
    else raw = featureOrRaw.trim();
  }
  if (activeLocale !== 'en') {
    if (zh === '中华人民共和国' || raw === "People's Republic of China") return toZhVariant('中华人民共和国');
    return toZhVariant(zh || (raw ? translatePolityName(raw) : '未命名文化区'));
  }
  if (zh === '中华人民共和国' || raw === "People's Republic of China") return "People's Republic of China";
  if (zh && enBundle?.polityNames?.[zh]) return enBundle.polityNames[zh];
  if (raw && enBundle?.polityNames?.[raw]) return enBundle.polityNames[raw];
  if (zh && enBundle?.polityProfiles?.[zh]?.enName) return enBundle.polityProfiles[zh].enName;
  if (zh && STATIC_ZH_TO_EN[zh]) return STATIC_ZH_TO_EN[zh];
  if (raw && /^unclaimed$/i.test(raw)) return 'Unincorporated Habitat';
  if (raw && !CJK_RE.test(raw)) return cleanRawName(raw);
  return (zh && reverseLookupZhToEn(zh)) || cleanRawName(raw) || 'Unnamed Cultural Zone';
}

export function compactPolityLabelI18n(name) {
  const raw = String(name || '').trim();
  if (!raw) return '';
  if (CJK_RE.test(raw)) {
    if (raw.length <= 8) return raw;
    const stripped = raw.replace(/（[^）]{3,}）/g, '').trim();
    const base = stripped.length >= 2 ? stripped : raw;
    return base.length > 12 ? `${base.slice(0, 11)}…` : base;
  }
  if (raw === "People's Republic of China") return "People's Rep. of China";
  if (raw.length <= 24) return raw;
  const noParen = raw.replace(/\s*\([^)]{4,}\)/g, '').trim();
  if (noParen.length >= 4 && noParen.length <= 24) return noParen;
  const src = noParen.length >= 4 ? noParen : raw;
  let acc = '';
  for (const w of src.split(/\s+/)) {
    const next = acc ? `${acc} ${w}` : w;
    if (next.length > 23) break;
    acc = next;
  }
  const cleaned = acc.replace(/\s+(?:of|the|and|in|at|&)$/i, '').trim();
  if (cleaned.length >= 6) return `${cleaned}…`;
  const hyphIdx = src.slice(0, 23).lastIndexOf('-');
  return hyphIdx >= 6 ? `${src.slice(0, hyphIdx)}…` : `${src.slice(0, 23)}…`;
}

export function continentDisplayName(continentId, shortBadge = false) {
  const row = CONTINENTS_MAP[continentId] || CONTINENTS_MAP.asia;
  return activeLocale === 'en' ? (shortBadge ? row[1] : row[0]) : toZhVariant(shortBadge ? row[3] : row[2]);
}
