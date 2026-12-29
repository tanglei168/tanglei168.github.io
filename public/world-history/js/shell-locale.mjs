// Unified shell locale bridge ('zh' | 'zh-tw' | 'en') across topbar, popovers, World & China.

const HANT_CODES = new Set(['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant', 'hant', 'tw', 'hk', 'mo']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'];
const MANAGED_ROOT_IDS = [
  'uc-topbar', 'world-workspace', 'uc-tools-popover', 'uc-featured-popover',
  'uc-bookmark-popover', 'w-layers-popover', 'uc-about-dialog', 'uc-toast',
];
const EXTRA_CHROME_IDS = ['cn-inline-world-btn'];
const LANG_BTN_SPECS = [['uc-lang-zh', 'zh', '简体'], ['uc-lang-hant', 'zh-tw', '繁體'], ['uc-lang-en', 'en', 'English']];
const LANG_BTN_IDS = new Set(LANG_BTN_SPECS.map((s) => s[0]));
const CHINA_LAYER_IDS = new Set([
  'txt-layer-grp-hist', 'lbl-polities', 'lbl-prefectures', 'lbl-settlements', 'lbl-corridors',
  'lbl-milestones', 'txt-layer-grp-mod', 'lbl-terrain-chk', 'lbl-provinces', 'lbl-prov-names',
]);
const DOC_TITLE_EN = 'Shanhai Atlas · Deep-Time, 5000-Year World & 18-Dynasty China 2D/3D Historical Atlas';

export const SHELL_EN_TEXT = Object.freeze({
  'uc-seal': 'Shanhai', 'uc-brand-h1': 'World & China Historical Atlas',
  'uc-brand-sub': '230M-Yr 3D Dinos · 70ka Migration · 5000-Yr World × 18-Dynasty China 3D',
  'uc-scope-world-lbl': 'World Atlas', 'uc-scope-china-lbl': 'China Detail',
  'uc-featured-btn': 'Tours ▾', 'uc-bookmark-btn': 'Bookmarks', 'uc-tools-btn': 'Tools ▾', 'uc-settings-btn-lbl': 'Settings',
  'uc-tools-title': 'Study & Utility Tools', 'uc-tools-grp-study': 'Interactive Study',
  'uc-quiz-title': 'Atlas Locate Quiz', 'uc-quiz-sub': '10-round historical capital & landmark pinpoint challenge',
  'uc-compare-title': 'Meanwhile Compare', 'uc-compare-sub': 'Parallel comparison across 8 world civilization zones',
  'uc-tools-grp-share': 'Share & Provenance',
  'uc-share-title': 'Copy Deep Link', 'uc-share-sub': 'Copy URL for current year & map camera view',
  'uc-about-item-title': 'About & Sources', 'uc-about-item-sub': 'Academic historiography & statutory cartography notes',
  'uc-settings-title': 'View, Language & Map Layers', 'uc-lbl-dim-group': 'View Mode',
  'uc-dim-2d': '2D Flat Map', 'uc-lbl-lang-group': 'Language',
  'uc-lbl-world-layers': 'World Historical & Reference Layers',
  'w-lbl-polities': 'Historical Realms', 'w-lbl-labels': 'Polity Labels', 'w-lbl-cities': 'Ancient Cities',
  'w-lbl-corridors': 'Straits & Silk Roads', 'w-lbl-milestones': 'Key Milestones', 'w-lbl-terrain': 'Terrain Relief',
  'w-lbl-modern': 'Modern Borders', 'w-lbl-modern-names': 'Modern Country Names',
  'txt-layer-grp-hist': 'Historical Map Layers', 'lbl-polities': 'Historical Realms', 'lbl-prefectures': 'Admin Divisions',
  'lbl-settlements': 'Historical Places', 'lbl-corridors': 'Passes & Silk Road', 'lbl-milestones': 'Major Events',
  'txt-layer-grp-mod': 'Terrain & Modern Reference', 'lbl-terrain-chk': 'Terrain & Rivers',
  'lbl-provinces': 'Modern Provinces', 'lbl-prov-names': 'Province Names',
  'uc-feat-title': 'Featured 3D Terrain & World Historical Tours',
  'uc-bm-title': 'Saved Spatiotemporal Views', 'uc-save-bookmark': '+ Bookmark Current View',
  'w-loading': 'Loading historical territory snapshot…',
  'w-reset-lbl': 'Reset View', 'w-toggle-pane-lbl': 'Map',
  'w-gen-kicker': 'Coordinate Genealogy · Multi-Era Polities & Primary Sources',
  'w-compare-title': 'Parallel Comparison Across 8 World Civilization Zones',
  'w-era-china-btn': 'China Detail ↗', 'cn-inline-world-btn': 'World Atlas ↗',
  'w-ms-heading': 'Major Events', 'w-ms-sub-hint': 'Click to jump year · Drill into China',
  'w-seat-tag': 'Hub', 'w-year-unit': 'yr', 'w-zoom-reset': '1× Reset', 'w-macro-trigger': 'All Time ▾',
  'w-gesture-guide': 'Wheel to zoom map/timeline · Drag to pan · Click city or double-click for genealogy · Arrows step events · Space play',
  'w-academic-provenance': 'Chinese territorial boundaries strictly conform to The Historical Atlas of China and MNR Public Map Content Specifications · See "Tools -> About & Sources" for full provenance.',
  'uc-about-title': 'About Shanhai · Deep-Time & World Historical Atlas',
  'uc-about-p1-h': 'China Detail & Statutory Cartographic Baseline (2D Historical Atlas + 3D Topographic Relief)',
  'uc-about-p1-b': ': Spans 18 historical eras from Warring States (403 BCE) to the present, 186 territorial snapshots, 6 Yellow River course shifts, 20 strategic passes, 124 biographical routes, and WebGL 3D relief; modern Chinese boundaries are strictly verified against The Historical Atlas of China, CHGIS V6, DataV.GeoAtlas, and MNR Public Map Content Specifications (2023), presenting South Tibet, Aksai Chin, Taiwan, Diaoyu Dao, South China Sea Islands, and the Ten-Dash Line.',
  'uc-about-p2-h': 'Mesozoic Paleocontinents & 3D Dinosaur Inspector (230 Ma - 66 Ma)',
  'uc-about-p2-b': ': Integrates 4 GPlates PALEOMAP continental reconstructions and 17 representative dinosaurs (including five Chinese National Treasures: Lufengosaurus, Mamenchisaurus, Yangchuanosaurus, Sinosauropteryx, and Tsintaosaurus) across an interactive 3D Paleoglobe and 360° 1:1 Museum Turntable with a 1.70m human scale reference.',
  'uc-about-p3-h': '70,000-Year Human Migration & 5,000-Year World Civilizations (60 Snapshots)',
  'uc-about-p3-b': ': Traces Out-of-Africa dispersal, Zhoukoudian Tianyuan Cave, Beringia, dual Rice-Millet agricultural origins, and 3,054 historical polities with Four Guiding Questions across 15 eras, 105 primary-source polity dossiers, 72 multi-stop journeys, 179 biographies, and 20 East-West parallels.',
  'uc-about-close': 'Close',
});

export const SHELL_EN_SELECTORS = Object.freeze({
  'uc-seal': '#uc-topbar .uc-seal', 'uc-brand-h1': '#uc-topbar .uc-brand-text h1', 'uc-brand-sub': '#uc-topbar .uc-brand-text small',
  'uc-scope-world-lbl': '#uc-scope-world span', 'uc-scope-china-lbl': '#uc-scope-china span', 'uc-settings-btn-lbl': '#w-act-layers span',
  'uc-tools-title': '#uc-tools-popover .uc-pop-head strong',
  'uc-quiz-title': '#w-act-quiz strong', 'uc-quiz-sub': '#w-act-quiz small',
  'uc-compare-title': '#w-act-compare strong', 'uc-compare-sub': '#w-act-compare small',
  'uc-share-title': '#uc-share-btn strong', 'uc-share-sub': '#uc-share-btn small',
  'uc-about-item-title': '#uc-about-btn strong', 'uc-about-item-sub': '#uc-about-btn small',
  'uc-settings-title': '#w-layers-popover .uc-pop-head strong', 'uc-lbl-dim-group': '#w-layers-popover .uc-settings-sec .uc-tool-group-label',
  'uc-lbl-lang-group': '#uc-lang-sec .uc-tool-group-label', 'uc-lbl-world-layers': '#uc-world-layers-sec .uc-tool-group-label',
  'w-lbl-polities': '#w-chk-polities + span', 'w-lbl-labels': '#w-chk-labels + span', 'w-lbl-cities': '#w-chk-cities + span',
  'w-lbl-corridors': '#w-chk-corridors + span', 'w-lbl-milestones': '#w-chk-milestones + span', 'w-lbl-terrain': '#w-chk-terrain + span',
  'w-lbl-modern': '#w-chk-modern + span', 'w-lbl-modern-names': '#w-chk-modern-names + span',
  'uc-feat-title': '#uc-featured-popover .uc-pop-head strong', 'uc-bm-title': '#uc-bookmark-popover .uc-pop-head strong',
  'w-reset-lbl': '#w-act-reset span', 'w-toggle-pane-lbl': '#w-act-toggle-pane .tp-label',
  'w-gen-kicker': '#w-genealogy-card .w-kicker', 'w-compare-title': '#w-compare-drawer .uc-pop-head strong',
  'w-ms-heading': '#world-workspace .w-ms-heading', 'w-ms-sub-hint': '#world-workspace .w-ms-sub-hint',
  'w-seat-tag': '#world-workspace .w-seat-tag', 'w-year-unit': '#world-workspace .w-year-unit',
  'w-academic-provenance': '#world-workspace .w-caveat-foot',
});

export const SHELL_EN_ATTRS = Object.freeze({
  'uc-center-switches': Object.freeze({ 'aria-label': 'Atlas scope switch' }),
  'uc-scope-group': Object.freeze({ 'aria-label': 'Atlas scope' }),
  'w-act-layers': Object.freeze({ title: 'View mode (2D/3D), language & map layers' }),
  'uc-tools-popover': Object.freeze({ 'aria-label': 'Study & Sharing Tools' }),
  'uc-tools-close': Object.freeze({ 'aria-label': 'Close' }),
  'w-layers-popover': Object.freeze({ 'aria-label': 'View, Language & Map Layers' }),
  'w-layers-close': Object.freeze({ 'aria-label': 'Close' }),
  'uc-dim-switch-row': Object.freeze({ 'aria-label': '2D and 3D view mode' }),
  'uc-lang-switch-row': Object.freeze({ 'aria-label': 'Interface language' }),
  'uc-featured-popover': Object.freeze({ 'aria-label': 'Featured Tours' }),
  'uc-feat-close': Object.freeze({ 'aria-label': 'Close' }),
  'uc-bookmark-popover': Object.freeze({ 'aria-label': 'Spatiotemporal Bookmarks' }),
  'uc-bm-close': Object.freeze({ 'aria-label': 'Close' }),
  'world-workspace': Object.freeze({ 'aria-label': 'World Historical Atlas' }),
  'world-svg': Object.freeze({ 'aria-label': 'Interactive World Historical Map' }),
  'world-3d-canvas': Object.freeze({ 'aria-label': '3D Interactive World Historical Globe' }),
  'w-search-box': Object.freeze({ 'aria-label': 'Search world and Chinese historical figures, cities, polities, dinosaurs, and eras' }),
  'w-inp-search': Object.freeze({ placeholder: 'Search people / cities / events / polities / 3D dinos / year', 'aria-label': 'Search world and Chinese historical elements' }),
  'w-zoom-pair': Object.freeze({ 'aria-label': 'Map zoom' }),
  'w-act-zoom-out': Object.freeze({ title: 'Zoom out' }),
  'w-act-zoom-in': Object.freeze({ title: 'Zoom in' }),
  'w-act-reset': Object.freeze({ title: 'Reset global view' }),
  'w-act-toggle-pane': Object.freeze({ title: 'Collapse or expand right chronicle sidebar (fullscreen map)', 'aria-label': 'Collapse or expand right chronicle sidebar' }),
  'w-genealogy-card': Object.freeze({ 'aria-label': 'Multi-era coordinate polity and event genealogy' }),
  'w-gen-close': Object.freeze({ 'aria-label': 'Close' }),
  'w-dino-card': Object.freeze({ 'aria-label': 'Mesozoic Dinosaur 3D Museum Inspector' }),
  'w-dino-modal': Object.freeze({ 'aria-label': 'Mesozoic Dinosaur 3D Museum Inspector' }),
  'w-person-card': Object.freeze({ 'aria-label': 'World Historical Biography & East-West Parallels' }),
  'w-journey-card': Object.freeze({ 'aria-label': 'Multi-Stop Historical Route' }),
  'w-challenge-card': Object.freeze({ 'aria-label': 'World Atlas Locate Challenge' }),
  'w-compare-drawer': Object.freeze({ 'aria-label': 'Parallel Comparison Across 8 World Civilization Zones' }),
  'w-compare-modal': Object.freeze({ 'aria-label': 'Parallel Comparison Across 8 World Civilization Zones' }),
  'w-compare-close': Object.freeze({ 'aria-label': 'Close' }),
  'w-chronicle-pane': Object.freeze({ 'aria-label': 'World Historical Era Chronicle' }),
  'w-era-quick-icons': Object.freeze({ 'aria-label': 'Era figures and four guiding questions' }),
  'w-btn-ico-people': Object.freeze({ title: 'Historical figures & 3D dinosaurs in this era' }),
  'w-btn-ico-fourq': Object.freeze({ title: 'Four Guiding Historical Questions' }),
  'w-era-summary': Object.freeze({ title: 'Click to expand or collapse full era overview' }),
  'w-scrubber-dock': Object.freeze({ 'aria-label': 'Zoomable deep-time and 5000-year world historical timeline' }),
  'w-act-autoplay': Object.freeze({ title: 'Autoplay / Pause (Space)', 'aria-label': 'Autoplay' }),
  'w-act-speed': Object.freeze({ title: 'Playback speed' }),
  'w-zoom-reset': Object.freeze({ title: 'Double-click timeline or click here to reset full time window' }),
  'w-macro-trigger': Object.freeze({ title: 'Switch macro time scale' }),
  'w-macro-epochs': Object.freeze({ 'aria-label': 'Macro-epoch quick switch' }),
  'w-scrubber-track': Object.freeze({ 'aria-label': 'World historical year slider (scroll wheel zooms time window)' }),
  'w-act-prev': Object.freeze({ title: 'Previous major event (←)' }),
  'w-inp-year': Object.freeze({ 'aria-label': 'Enter world year' }),
  'w-act-next': Object.freeze({ title: 'Next major event (→)' }),
  'cn-inline-world-btn': Object.freeze({ title: 'Switch to World Historical Atlas at current year' }),
});

export function normalizeShellLocale(raw) {
  const norm = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  return !norm ? 'zh' : (norm.startsWith('en') ? 'en' : (HANT_CODES.has(norm) || norm.startsWith('zh-hant-') ? 'zh-tw' : 'zh'));
}

export function translateZhText(zhText, locale, conv) {
  if (!zhText || typeof zhText !== 'string') return zhText;
  return locale === 'zh-tw' && conv && typeof conv.toHant === 'function' ? conv.toHant(zhText) : zhText;
}

export function formatDim3dLabel(scope, locale) {
  const loc = normalizeShellLocale(locale);
  const isChina = scope === 'china';
  return loc === 'en' ? (isChina ? '3D Relief' : '3D Globe') : (loc === 'zh-tw' ? (isChina ? '3D 山河沙盤' : '3D 地球') : (isChina ? '3D 山河沙盘' : '3D 地球'));
}

const readAttr = (el, name) => (typeof el.getAttribute === 'function' ? el.getAttribute(name) : (typeof el[name] === 'string' ? el[name] : null));
function writeAttr(el, name, val) {
  if (typeof el.setAttribute === 'function') { if (el.getAttribute(name) !== val) el.setAttribute(name, val); }
  else if (el[name] !== val) el[name] = val;
}

function resolveTarget(doc, id) {
  const byId = doc && typeof doc.getElementById === 'function' ? doc.getElementById(id) : null;
  if (byId) return byId;
  const sel = SHELL_EN_SELECTORS[id];
  return sel && doc && typeof doc.querySelector === 'function' ? doc.querySelector(sel) : null;
}

function findPrimaryTextChild(el) {
  let fallback = null;
  for (const child of el.childNodes || []) {
    if (child.nodeType !== 3) continue;
    if (!fallback) fallback = child;
    if (String(child.nodeValue || '').trim().length > 0) return child;
  }
  return fallback;
}

function isSkippedMutationNode(node) {
  for (let cur = node; cur; cur = cur.parentNode || null) {
    if (cur.nodeType !== 1) continue;
    const tag = String(cur.tagName || '').toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || cur.id === 'uc-dim-3d-label' || LANG_BTN_IDS.has(cur.id)) return true;
    if (cur.id === 'cn-inline-world-btn') return false;
    if (cur.id === 'china-workspace') return true;
  }
  return false;
}

function runGuarded(state, fn) {
  state.isApplying = true;
  try { fn(); if (state.observer && typeof state.observer.takeRecords === 'function') state.observer.takeRecords(); }
  finally { state.isApplying = false; }
}

function getOrCreateAttrCache(state, el) {
  let cache = state.origAttrMap.get(el);
  if (!cache) { cache = new Map(); state.origAttrMap.set(el, cache); }
  return cache;
}

function syncElementAttrs(state, el, targetLocale, conv, allowSeed = true) {
  for (const attr of TRANSLATABLE_ATTRS) {
    const cur = readAttr(el, attr);
    if (!cur) continue;
    const cache = getOrCreateAttrCache(state, el);
    const hansAttr = el[`_hansAttr_${attr}`];
    if (!cache.has(attr) && (allowSeed || typeof hansAttr === 'string')) {
      cache.set(attr, typeof hansAttr === 'string' ? hansAttr : cur);
    }
    if (targetLocale !== 'en' && cache.has(attr)) {
      const zhOrig = cache.get(attr);
      writeAttr(el, attr, targetLocale === 'zh-tw' ? translateZhText(zhOrig, 'zh-tw', conv) : zhOrig);
    }
  }
}

function walkLocaleSubtree(state, node, targetLocale, conv, shouldSkipChinaLayers, allowSeed = true) {
  if (!node) return;
  if (node.nodeType === 3) {
    const cur = node.nodeValue ?? node.textContent ?? '';
    if (!cur) return;
    const seed = typeof node._hansText === 'string' ? node._hansText : cur;
    if (!state.origTextMap.has(node) && !state.enTextNodes.has(node) && (allowSeed || typeof node._hansText === 'string')) {
      state.origTextMap.set(node, seed);
    }
    if (!state.origTextMap.has(node) || targetLocale === 'en') return;
    const nextVal = targetLocale === 'zh-tw' ? translateZhText(state.origTextMap.get(node), 'zh-tw', conv) : state.origTextMap.get(node);
    if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
    state.enTextNodes.delete(node);
    return;
  }
  if (node.nodeType !== 1) return;
  const tag = String(node.tagName || '').toUpperCase();
  if (tag === 'SCRIPT' || tag === 'STYLE' || node.id === 'uc-dim-3d-label' || node.id === 'china-workspace' || LANG_BTN_IDS.has(node.id)) return;
  if (shouldSkipChinaLayers && node.id === 'uc-china-layers-sec') return;
  syncElementAttrs(state, node, targetLocale, conv, allowSeed);
  for (const child of node.childNodes || []) walkLocaleSubtree(state, child, targetLocale, conv, shouldSkipChinaLayers, allowSeed);
}

function walkManagedRoots(state, targetLocale, shouldSkipChinaLayers, allowSeed = true) {
  if (!state.doc || typeof state.doc.getElementById !== 'function') return;
  const conv = state.win?.ZH_HANT_CONV || globalThis.ZH_HANT_CONV;
  for (const id of [...MANAGED_ROOT_IDS, ...EXTRA_CHROME_IDS]) {
    const root = state.doc.getElementById(id);
    if (root) walkLocaleSubtree(state, root, targetLocale, conv, shouldSkipChinaLayers, allowSeed);
  }
}

function ensureInitialCapture(state) {
  if (state.hasCapturedInitial) return;
  if (typeof state.doc?.title === 'string' && state.doc.title) state.origDocTitle = state.doc.title;
  if (state.win?.atlasApp && state.win.atlasApp.locale !== 'zh') {
    state.win.atlasApp.locale = 'zh';
    if (typeof state.win.atlasApp.applyLocale === 'function') state.win.atlasApp.applyLocale();
  }
  walkManagedRoots(state, 'zh', false, true);
  state.hasCapturedInitial = true;
}

function applyEnglishChrome(state) {
  const hasAtlasApp = Boolean(state.win?.atlasApp);
  for (const [id, enText] of Object.entries(SHELL_EN_TEXT)) {
    if (hasAtlasApp && CHINA_LAYER_IDS.has(id)) continue;
    const el = resolveTarget(state.doc, id);
    if (!el) continue;
    const tn = findPrimaryTextChild(el);
    if (tn) {
      if (!state.origTextMap.has(tn) && !state.enTextNodes.has(tn)) {
        state.origTextMap.set(tn, typeof tn._hansText === 'string' ? tn._hansText : (tn.nodeValue ?? ''));
      }
      state.enTextNodes.add(tn);
      if (tn.nodeValue !== enText) tn.nodeValue = enText;
    } else if (el.textContent !== enText) el.textContent = enText;
  }
  for (const [id, attrs] of Object.entries(SHELL_EN_ATTRS)) {
    const el = resolveTarget(state.doc, id);
    if (!el) continue;
    syncElementAttrs(state, el, 'en', null, true);
    for (const [attrName, enVal] of Object.entries(attrs)) writeAttr(el, attrName, enVal);
  }
  if (state.origDocTitle) state.doc.title = DOC_TITLE_EN;
}

function syncButtonsAndUrl(state, shouldUpdateUrl) {
  for (const [btnId, code, fixedLabel] of LANG_BTN_SPECS) {
    const btn = state.doc?.getElementById?.(btnId);
    if (!btn) continue;
    const tn = findPrimaryTextChild(btn);
    if (tn) { if (tn.nodeValue !== fixedLabel) tn.nodeValue = fixedLabel; }
    else if (btn.textContent !== fixedLabel) btn.textContent = fixedLabel;
    const isActive = state.locale === code;
    if (btn.classList) { if (isActive) btn.classList.add('is-active'); else btn.classList.remove('is-active'); }
    writeAttr(btn, 'aria-pressed', isActive ? 'true' : 'false');
  }
  if (state.doc?.documentElement) state.doc.documentElement.lang = state.locale === 'en' ? 'en' : state.locale === 'zh-tw' ? 'zh-Hant' : 'zh-CN';
  if (!shouldUpdateUrl || !state.win?.location || typeof state.win?.history?.replaceState !== 'function') return;
  const pathPart = state.win.location.pathname || '/';
  const fallback = `http://localhost${pathPart.startsWith('/') ? '' : '/'}${pathPart}${state.win.location.search || ''}${state.win.location.hash || ''}`;
  const url = new URL(state.win.location.href || fallback, 'http://localhost');
  if (state.locale === 'zh') url.searchParams.delete('lang');
  else url.searchParams.set('lang', state.locale);
  state.win.history.replaceState(state.win.history.state ?? null, '', `${url.pathname}${url.search}${url.hash}`);
}

function handleMutations(state, mutations) {
  if (state.isApplying || state.locale !== 'zh-tw') return;
  const conv = state.win?.ZH_HANT_CONV || globalThis.ZH_HANT_CONV;
  if (!conv) return;
  runGuarded(state, () => {
    for (const m of mutations) {
      if (m.type === 'childList' && m.addedNodes) {
        for (const added of m.addedNodes) if (!isSkippedMutationNode(added)) walkLocaleSubtree(state, added, 'zh-tw', conv, false, true);
      } else if (m.type === 'characterData' && m.target && !isSkippedMutationNode(m.target)) {
        const cur = m.target.nodeValue ?? '';
        const prevZh = state.origTextMap.get(m.target);
        if (prevZh !== undefined && cur === translateZhText(prevZh, 'zh-tw', conv)) continue;
        state.origTextMap.set(m.target, cur);
        m.target.nodeValue = translateZhText(cur, 'zh-tw', conv);
      } else if (m.type === 'attributes' && m.target && TRANSLATABLE_ATTRS.includes(m.attributeName) && !isSkippedMutationNode(m.target)) {
        const cur = readAttr(m.target, m.attributeName);
        if (!cur) continue;
        const cache = getOrCreateAttrCache(state, m.target);
        const prevZh = cache.get(m.attributeName);
        if (prevZh !== undefined && cur === translateZhText(prevZh, 'zh-tw', conv)) continue;
        cache.set(m.attributeName, cur);
        writeAttr(m.target, m.attributeName, translateZhText(cur, 'zh-tw', conv));
      }
    }
  });
}

function applyControllerLocale(state, next) {
  const prevLocale = state.locale;
  state.locale = normalizeShellLocale(next);
  const conv = state.win?.ZH_HANT_CONV || globalThis.ZH_HANT_CONV;
  runGuarded(state, () => {
    ensureInitialCapture(state);
    if (state.win?.atlasApp) {
      state.win.atlasApp.locale = state.locale;
      if (typeof state.win.atlasApp.applyLocale === 'function') state.win.atlasApp.applyLocale();
    }
    const allowSeed = prevLocale !== 'en';
    if (state.locale === 'en') {
      walkManagedRoots(state, 'zh', Boolean(state.win?.atlasApp), allowSeed);
      applyEnglishChrome(state);
    } else {
      walkManagedRoots(state, state.locale, false, allowSeed);
      if (state.origDocTitle) state.doc.title = state.locale === 'zh-tw' ? translateZhText(state.origDocTitle, 'zh-tw', conv) : state.origDocTitle;
    }
    const lbl = state.doc?.getElementById?.('uc-dim-3d-label');
    if (lbl) lbl.textContent = formatDim3dLabel(state.getScope(), state.locale);
    syncButtonsAndUrl(state, true);
  });
  if (state.onAfterApply) state.onAfterApply(state.locale);
}

export function createShellLocaleController(opts = {}) {
  const doc = opts.doc !== undefined ? opts.doc : globalThis.document;
  const win = opts.win !== undefined ? opts.win : globalThis.window;
  const initialLocale = normalizeShellLocale(new URLSearchParams(win?.location?.search || '').get('lang'));
  const state = {
    doc, win,
    getScope: typeof opts.getScope === 'function' ? opts.getScope : () => 'world',
    onAfterApply: typeof opts.onAfterApply === 'function' ? opts.onAfterApply : null,
    locale: 'zh', origDocTitle: '',
    isApplying: false, isMounted: false, hasCapturedInitial: false, observer: null,
    origTextMap: new WeakMap(), origAttrMap: new WeakMap(), enTextNodes: new WeakSet(),
  };
  const setLocale = (next) => applyControllerLocale(state, next);
  const refreshScopeLabels = () => {
    const lbl = doc?.getElementById?.('uc-dim-3d-label');
    if (lbl) runGuarded(state, () => { lbl.textContent = formatDim3dLabel(state.getScope(), state.locale); });
  };
  const mount = () => {
    if (state.isMounted) return;
    state.isMounted = true;
    runGuarded(state, () => ensureInitialCapture(state));
    for (const [btnId, code] of LANG_BTN_SPECS) {
      const btn = doc?.getElementById?.(btnId);
      if (btn && typeof btn.addEventListener === 'function') btn.addEventListener('click', () => setLocale(code));
    }
    const ObserverCtor = win?.MutationObserver || globalThis.MutationObserver;
    if (typeof ObserverCtor === 'function' && doc?.getElementById) {
      state.observer = new ObserverCtor((records) => handleMutations(state, records));
      const obsOpts = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TRANSLATABLE_ATTRS };
      for (const id of MANAGED_ROOT_IDS) { const r = doc.getElementById(id); if (r) state.observer.observe(r, obsOpts); }
    }
    if (initialLocale !== 'zh') setLocale(initialLocale);
    else { runGuarded(state, () => syncButtonsAndUrl(state, false)); refreshScopeLabels(); }
  };
  return { getLocale: () => state.locale, setLocale, refreshScopeLabels, mount };
}
