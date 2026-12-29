// Unified shell locale bridge ('zh' | 'zh-tw' | 'en') across topbar, popovers, World & China.

const HANT_CODES = new Set(['zh-tw', 'zh-hk', 'zh-mo', 'zh-hant', 'hant', 'tw', 'hk', 'mo']);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'];
const MANAGED_ROOT_IDS = ['uc-topbar', 'world-workspace', 'uc-tools-popover', 'uc-featured-popover', 'uc-bookmark-popover', 'w-layers-popover', 'uc-about-dialog', 'uc-toast'];
const EXTRA_CHROME_IDS = ['cn-inline-world-btn'];
const LANG_BTN_SPECS = [['uc-lang-zh', 'zh', '简体'], ['uc-lang-hant', 'zh-tw', '繁體'], ['uc-lang-en', 'en', 'English']];
const LANG_BTN_IDS = new Set(LANG_BTN_SPECS.map((s) => s[0]));
export const SHELL_EN_TEXT = Object.freeze({
  'uc-seal': 'Shanhai', 'uc-brand-h1': 'World & China Historical Atlas',
  'uc-brand-sub': '230M-Yr 3D Dinos · 70ka Migration · 5000-Yr World × 18-Dynasty China 3D',
  'uc-scope-world-lbl': 'World Atlas', 'uc-scope-china-lbl': 'China Detail',
  'uc-featured-btn': 'Tours ▾', 'uc-bookmark-btn': 'Bookmarks', 'uc-tools-btn': 'Tools ▾', 'uc-settings-btn-lbl': 'Settings',
  'uc-settings-title': 'View, Language & Map Layers', 'uc-lbl-dim-group': 'View Mode', 'uc-dim-2d': '2D Flat Map', 'uc-lbl-lang-group': 'Language',
  'uc-lbl-world-layers': 'World Historical & Reference Layers',
  'w-lbl-polities': 'Historical Realms', 'w-lbl-labels': 'Polity Labels', 'w-lbl-cities': 'Ancient Cities', 'w-lbl-corridors': 'Straits & Silk Roads',
  'w-lbl-milestones': 'Key Milestones', 'w-lbl-terrain': 'Terrain Relief', 'w-lbl-modern': 'Modern Borders', 'w-lbl-modern-names': 'Modern Country Names',
  'w-reset-lbl': 'Reset View', 'w-toggle-pane-lbl': 'Map', 'w-era-china-btn': 'China Detail ↗', 'cn-inline-world-btn': 'World Atlas ↗',
  'w-ms-heading': 'Major Events', 'w-ms-sub-hint': 'Click to jump year · Drill into China', 'w-seat-tag': 'Hub', 'w-year-unit': 'yr',
  'w-gesture-guide': 'Wheel to zoom map/timeline · Drag to pan · Click city or double-click for genealogy · Arrows step events · Space play',
  'uc-save-bookmark': '+ Bookmark Current View', 'uc-about-close': 'Close',
});
const SHELL_EN_SELECTORS = Object.freeze({
  'uc-seal': '#uc-topbar .uc-seal', 'uc-brand-h1': '#uc-topbar .uc-brand-text h1', 'uc-brand-sub': '#uc-topbar .uc-brand-text small',
  'uc-scope-world-lbl': '#uc-scope-world span', 'uc-scope-china-lbl': '#uc-scope-china span', 'uc-settings-btn-lbl': '#w-act-layers span',
  'uc-settings-title': '#w-layers-popover .uc-pop-head strong', 'uc-lbl-dim-group': '#w-layers-popover .uc-settings-sec .uc-tool-group-label',
  'uc-lbl-lang-group': '#uc-lang-sec .uc-tool-group-label', 'uc-lbl-world-layers': '#uc-world-layers-sec .uc-tool-group-label',
  'w-lbl-polities': '#w-chk-polities + span', 'w-lbl-labels': '#w-chk-labels + span', 'w-lbl-cities': '#w-chk-cities + span', 'w-lbl-corridors': '#w-chk-corridors + span',
  'w-lbl-milestones': '#w-chk-milestones + span', 'w-lbl-terrain': '#w-chk-terrain + span', 'w-lbl-modern': '#w-chk-modern + span', 'w-lbl-modern-names': '#w-chk-modern-names + span',
  'w-reset-lbl': '#w-act-reset span', 'w-toggle-pane-lbl': '#w-act-toggle-pane .tp-label',
  'w-ms-heading': '#world-workspace .w-ms-heading', 'w-ms-sub-hint': '#world-workspace .w-ms-sub-hint', 'w-seat-tag': '#world-workspace .w-seat-tag', 'w-year-unit': '#world-workspace .w-year-unit',
});
export const SHELL_EN_ATTRS = Object.freeze({
  'w-inp-search': Object.freeze({ placeholder: 'Search people / cities / events / polities / 3D dinos / year' }),
  'w-act-layers': Object.freeze({ title: 'View mode (2D/3D), language & map layers' }), 'w-act-reset': Object.freeze({ title: 'Reset global view' }),
  'w-act-autoplay': Object.freeze({ title: 'Autoplay / Pause (Space)' }), 'w-act-speed': Object.freeze({ title: 'Playback speed' }),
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
function syncElementAttrs(state, el, targetLocale, conv) {
  for (const attr of TRANSLATABLE_ATTRS) {
    const cur = readAttr(el, attr);
    if (!cur) continue;
    const cache = getOrCreateAttrCache(state, el);
    const hansAttr = el[`_hansAttr_${attr}`];
    if (!cache.has(attr)) cache.set(attr, typeof hansAttr === 'string' ? hansAttr : cur);
    if (targetLocale !== 'en') {
      const zhOrig = cache.get(attr);
      writeAttr(el, attr, targetLocale === 'zh-tw' ? translateZhText(zhOrig, 'zh-tw', conv) : zhOrig);
    }
  }
}
function walkLocaleSubtree(state, node, targetLocale, conv, shouldSkipChinaLayers) {
  if (!node) return;
  if (node.nodeType === 3) {
    const cur = node.nodeValue ?? node.textContent ?? '';
    if (!cur) return;
    const seed = typeof node._hansText === 'string' ? node._hansText : cur;
    if (!state.origTextMap.has(node) && !state.enTextNodes.has(node)) state.origTextMap.set(node, seed);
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
  syncElementAttrs(state, node, targetLocale, conv);
  for (const child of node.childNodes || []) walkLocaleSubtree(state, child, targetLocale, conv, shouldSkipChinaLayers);
}
function walkManagedRoots(state, targetLocale, shouldSkipChinaLayers) {
  if (!state.doc || typeof state.doc.getElementById !== 'function') return;
  const conv = state.win?.ZH_HANT_CONV || globalThis.ZH_HANT_CONV;
  for (const id of [...MANAGED_ROOT_IDS, ...EXTRA_CHROME_IDS]) {
    const root = state.doc.getElementById(id);
    if (root) walkLocaleSubtree(state, root, targetLocale, conv, shouldSkipChinaLayers);
  }
}
function ensureInitialCapture(state) {
  if (state.hasCapturedInitial) return;
  if (state.win?.atlasApp && state.win.atlasApp.locale !== 'zh') {
    state.win.atlasApp.locale = 'zh';
    if (typeof state.win.atlasApp.applyLocale === 'function') state.win.atlasApp.applyLocale();
  }
  walkManagedRoots(state, 'zh', false);
  state.hasCapturedInitial = true;
}
function applyEnglishChrome(state) {
  for (const [id, enText] of Object.entries(SHELL_EN_TEXT)) {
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
    const el = state.doc?.getElementById?.(id);
    if (!el) continue;
    syncElementAttrs(state, el, 'en', null);
    for (const [attrName, enVal] of Object.entries(attrs)) writeAttr(el, attrName, enVal);
  }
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
        for (const added of m.addedNodes) if (!isSkippedMutationNode(added)) walkLocaleSubtree(state, added, 'zh-tw', conv, false);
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
  state.locale = normalizeShellLocale(next);
  runGuarded(state, () => {
    ensureInitialCapture(state);
    if (state.win?.atlasApp) {
      state.win.atlasApp.locale = state.locale;
      if (typeof state.win.atlasApp.applyLocale === 'function') state.win.atlasApp.applyLocale();
    }
    if (state.locale === 'en') { walkManagedRoots(state, 'zh', Boolean(state.win?.atlasApp)); applyEnglishChrome(state); }
    else walkManagedRoots(state, state.locale, false);
    const lbl = state.doc?.getElementById?.('uc-dim-3d-label');
    if (lbl) lbl.textContent = formatDim3dLabel(state.getScope(), state.locale);
    syncButtonsAndUrl(state, true);
  });
  if (state.onAfterApply) state.onAfterApply(state.locale);
}
export function createShellLocaleController(opts = {}) {
  const doc = opts.doc !== undefined ? opts.doc : globalThis.document;
  const win = opts.win !== undefined ? opts.win : globalThis.window;
  const state = {
    doc, win,
    getScope: typeof opts.getScope === 'function' ? opts.getScope : () => 'world',
    onAfterApply: typeof opts.onAfterApply === 'function' ? opts.onAfterApply : null,
    locale: normalizeShellLocale(new URLSearchParams(win?.location?.search || '').get('lang')),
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
    if (state.locale !== 'zh') setLocale(state.locale);
    else { runGuarded(state, () => syncButtonsAndUrl(state, false)); refreshScopeLabels(); }
  };
  return { getLocale: () => state.locale, setLocale, refreshScopeLabels, mount };
}
