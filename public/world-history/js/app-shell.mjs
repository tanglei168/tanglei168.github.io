// Unified YaYa-forest Shell orchestrating World Global (2D + 3D Globe) & China Detail (2D + 3D Topographic Sandbox).

import { installChinaBridge } from './china-bridge.mjs?v=20261246';
import { WorldAtlasController } from './world-controller.mjs?v=20261246';
import { mountBookmarksPopover, mountFeaturedToursPopover } from './featured-tours.mjs?v=20261246';
import { mountChinaSearchDock, resolveInitialDimension } from './shell-layout.mjs?v=20261246';
import { createShellLocaleController } from './shell-locale.mjs?v=20261246';
import { bindCrossScopeOmniSearch } from './shell-omni-search.mjs?v=20261246';
import { isDinoCardFullscreen, setDinoCardFullscreen } from './world-dino-stage-ui.mjs?v=20261246';
import {
  ensureWorldEnLoaded,
  formatWorldYearI18n,
  getWorldLocale,
  isWorldEn,
  setWorldLocale,
} from './world-i18n.mjs?v=20261246';

const POPOVER_IDS = ['uc-featured-popover', 'uc-bookmark-popover', 'uc-tools-popover', 'w-layers-popover'];

function resolveInitialScope(q) {
  if (q.get('scope') === 'china' || q.get('view') === 'china') return 'china';
  if (q.get('scope') === 'world') return 'world';
  if (q.has('hover') || q.has('trace') || q.has('polity') || q.has('journey')) return 'china';
  return 'world';
}

const bootParams = new URLSearchParams(location.search);
let activeScope = resolveInitialScope(bootParams);
let activeDim = resolveInitialDimension(bootParams);
window.__WORLD_CULTURE_SCOPE = activeScope;

let worldCtrl = null;
let shellApiRef = null;
let bmCtrlRef = null;
let toastTimer = null;

const chinaBridge = installChinaBridge();

async function applyRuntimeLocale(locale) {
  const norm = setWorldLocale(locale);
  if (norm === 'en') {
    await ensureWorldEnLoaded();
    if (getWorldLocale() !== 'en') return;
  }
  if (shellApiRef) mountFeaturedToursPopover(shellApiRef);
  if (bmCtrlRef) bmCtrlRef.refresh();
  if (worldCtrl) await worldCtrl.refreshLocale();
  chinaBridge.refresh();
}

const localeCtrl = createShellLocaleController({
  getScope: () => activeScope,
  onAfterApply: (locale) => { applyRuntimeLocale(locale); },
});

function showToast(msg) {
  const el = document.getElementById('uc-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('is-hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('is-hidden'), 2400);
}

function syncPopoverTriggerAria() {
  const toolsOpen = !document.getElementById('uc-tools-popover')?.classList.contains('is-hidden');
  const settingsOpen = !document.getElementById('w-layers-popover')?.classList.contains('is-hidden');
  document.getElementById('uc-tools-btn')?.setAttribute('aria-expanded', toolsOpen ? 'true' : 'false');
  document.getElementById('w-act-layers')?.setAttribute('aria-expanded', settingsOpen ? 'true' : 'false');
}

function closeAllShellPopovers() {
  for (const pid of POPOVER_IDS) document.getElementById(pid)?.classList.add('is-hidden');
  syncPopoverTriggerAria();
}

function syncShellButtons() {
  document.getElementById('world-workspace').classList.toggle('is-active', activeScope === 'world');
  document.getElementById('china-workspace').classList.toggle('is-active', activeScope === 'china');
  document.getElementById('uc-scope-world').classList.toggle('is-active', activeScope === 'world');
  document.getElementById('uc-scope-china').classList.toggle('is-active', activeScope === 'china');
  document.getElementById('uc-dim-2d').classList.toggle('is-active', activeDim === '2d');
  document.getElementById('uc-dim-3d').classList.toggle('is-active', activeDim === '3d');
  document.getElementById('world-svg')?.classList.toggle('is-3d-hidden', activeDim === '3d');
  document.getElementById('svg-stage-wrap')?.classList.toggle('is-3d-hidden', activeDim === '3d');
  document.getElementById('uc-world-layers-sec')?.classList.toggle('is-hidden', activeScope !== 'world');
  document.getElementById('uc-china-layers-sec')?.classList.toggle('is-hidden', activeScope !== 'china');
  localeCtrl.refreshScopeLabels();
}

async function applyChinaOptions(opts = {}) {
  const app = window.atlasApp;
  if (!app) return;
  const clampedYear =
    typeof opts.year === 'number' && !Number.isNaN(opts.year)
      ? Math.max(-403, Math.min(2026, Math.round(opts.year)))
      : null;
  if (clampedYear !== null) app.jumpToYear(clampedYear);
  await chinaBridge.setDimension(activeDim);
  if (opts.person) {
    await app._ensureFullSnapshots();
    app.openPersonChronicle(opts.person, typeof opts.stop === 'number' ? opts.stop : -1);
    if (opts.explicitYear && clampedYear !== null && typeof opts.stop !== 'number') {
      app.jumpToYear(clampedYear);
    }
  } else if (opts.place) {
    await app.locate({ year: opts.year ?? app.year, place: opts.place });
  } else if (Array.isArray(opts.coord)) {
    app.openGenealogyAt(opts.coord[0], opts.coord[1]);
  }
  if (opts.preset && activeDim === '3d') {
    chinaBridge.getEngine()?.applyPreset(opts.preset);
  }
  chinaBridge.refresh();
  app._writeUrlState();
}

async function applyWorldOptions(opts = {}) {
  if (!worldCtrl) return;
  if (typeof opts.year === 'number' && !Number.isNaN(opts.year)) {
    await worldCtrl.jumpToYear(opts.year, false);
  }
  await worldCtrl.setDimension(activeDim);
  if (opts.dino) {
    const hit = worldCtrl.data.resolvePlace(opts.dino, worldCtrl.features);
    if (hit?.dino) await worldCtrl.openDinosaur(hit.dino);
  } else if (opts.person) {
    worldCtrl.gameplay.openPerson(opts.person, typeof opts.stop === 'number' ? opts.stop : 0);
  } else if (opts.place) {
    await worldCtrl.locate({ year: opts.year ?? worldCtrl.year, place: opts.place });
  } else if (Array.isArray(opts.coord)) {
    await worldCtrl.openGenealogy(opts.coord[0], opts.coord[1]);
  }
  if (opts.compare) {
    worldCtrl.panels.toggleCompare(true);
    worldCtrl.panels.renderMeanwhileModal(worldCtrl.features, worldCtrl.year);
  }
  worldCtrl.resize();
  worldCtrl._syncUrl();
}

async function switchScope(nextScope, opts = {}) {
  const target = nextScope === 'china' ? 'china' : 'world';
  const prevScope = activeScope;
  if (opts.dim === '2d' || opts.dim === '3d') activeDim = opts.dim;
  if (prevScope === 'world') {
    if (isDinoCardFullscreen()) setDinoCardFullscreen(false);
    if (worldCtrl) worldCtrl.stopAutoplay();
  }
  if (prevScope === 'china' && window.atlasApp?.isPlaying) window.atlasApp.toggleAutoplay(false);

  const explicitYear = typeof opts.year === 'number' && !Number.isNaN(opts.year);
  let syncedYear = opts.year;
  if (syncedYear === undefined) {
    if (target === 'china' && worldCtrl) syncedYear = Math.max(-403, worldCtrl.year);
    else if (target === 'world' && window.atlasApp) syncedYear = window.atlasApp.year;
  }

  activeScope = target;
  window.__WORLD_CULTURE_SCOPE = activeScope;
  syncShellButtons();

  if (target === 'china') await applyChinaOptions({ ...opts, year: syncedYear, explicitYear });
  else await applyWorldOptions({ ...opts, year: syncedYear });
}

async function switchDimension(nextDim) {
  activeDim = nextDim === '3d' ? '3d' : '2d';
  syncShellButtons();
  if (activeScope === 'china') await chinaBridge.setDimension(activeDim);
  else if (worldCtrl) await worldCtrl.setDimension(activeDim);
}

function bindChinaInlineWorldButton() {
  const inlineBtn = document.getElementById('cn-inline-world-btn');
  if (inlineBtn) {
    inlineBtn.onclick = (e) => {
      e.stopPropagation();
      switchScope('world', { year: window.atlasApp ? window.atlasApp.year : 1500 });
    };
  }
  const homeLink = document.getElementById('act-home');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.atlasApp) window.atlasApp.resetCamera();
    });
  }
}

function describeCurrentState() {
  const year = activeScope === 'china' && window.atlasApp ? window.atlasApp.year : worldCtrl ? worldCtrl.year : 1500;
  const scopeName = isWorldEn()
    ? (activeScope === 'china' ? 'China Detail' : 'World Atlas')
    : (activeScope === 'china' ? '中国详图' : '世界全局');
  const label = `${scopeName} · ${formatWorldYearI18n(year)}`;
  const deepLink = `${location.pathname}${location.search || `?scope=${activeScope}&year=${year}`}`;
  return { scope: activeScope, dim: activeDim, year, label, deepLink };
}

function openDeepLink(deepLink) {
  try {
    const u = new URL(deepLink, location.origin);
    const q = u.searchParams;
    switchScope(resolveInitialScope(q), {
      dim: resolveInitialDimension(q),
      year: q.has('year') ? Number(q.get('year')) : undefined,
      person: q.get('person') || undefined,
      place: q.get('place') || undefined,
    });
  } catch (err) {
    console.warn('Bookmark link parse failed:', err?.message || err);
    showToast(isWorldEn() ? 'Failed to parse bookmark link' : '书签链接解析失败');
  }
}

function installPublicApis(shellApi) {
  const prevApi = window.atlasAPI || {};
  const unified = {
    ...prevApi,
    getScope: () => activeScope,
    getDimension: () => activeDim,
    getLocale: () => localeCtrl.getLocale(),
    setScope: (scope, opts = {}) => switchScope(scope, opts),
    setDimension: (dim) => switchDimension(dim),
    setLocale: (loc) => localeCtrl.setLocale(loc),
    runTour: (tour) => shellApi.runTour(tour),
    applyChinaPreset: async (presetId) => {
      await switchScope('china', { dim: '3d', preset: presetId });
      return presetId;
    },
    locate: async (opts = {}) => {
      const sc = opts.scope || activeScope;
      if (sc !== activeScope) await switchScope(sc, { dim: opts.dim });
      return sc === 'china' ? window.atlasApp.locate(opts) : worldCtrl.locate(opts);
    },
    openPerson: async (who, idx = 0, scopeHint = null) => {
      const sc = scopeHint || activeScope;
      if (sc !== activeScope) await switchScope(sc);
      return sc === 'china'
        ? window.atlasApp.openPersonChronicle(who, idx)
        : worldCtrl.gameplay.openPerson(who, idx);
    },
    search: (q) => ({
      world: worldCtrl ? worldCtrl.searchCatalog(q) : [],
      china: window.atlasApp ? window.atlasApp._queryQuickSearch(q) : [],
    }),
  };
  window.atlasAPI = unified;
  window.worldCultureAPI = unified;
}

function bindShellControls(bmCtrl) {
  document.getElementById('uc-scope-world').onclick = () => switchScope('world');
  document.getElementById('uc-scope-china').onclick = () => switchScope('china');
  document.getElementById('uc-dim-2d').onclick = () => switchDimension('2d');
  document.getElementById('uc-dim-3d').onclick = () => switchDimension('3d');

  const togglePop = (id, onOpen) => {
    for (const pid of POPOVER_IDS) {
      const el = document.getElementById(pid);
      if (!el) continue;
      if (pid === id) {
        const opening = el.classList.contains('is-hidden');
        el.classList.toggle('is-hidden', !opening);
        if (opening && onOpen) onOpen();
      } else el.classList.add('is-hidden');
    }
    syncPopoverTriggerAria();
  };

  document.getElementById('uc-featured-btn').onclick = () => togglePop('uc-featured-popover');
  document.getElementById('uc-bookmark-btn').onclick = () => togglePop('uc-bookmark-popover', () => bmCtrl.refresh());
  document.getElementById('uc-tools-btn').onclick = () => togglePop('uc-tools-popover');
  document.getElementById('w-act-layers').onclick = () => togglePop('w-layers-popover');

  document.getElementById('uc-tools-close')?.addEventListener('click', closeAllShellPopovers);
  document.getElementById('w-layers-close')?.addEventListener('click', closeAllShellPopovers);
  document.getElementById('uc-feat-close').onclick = closeAllShellPopovers;
  document.getElementById('uc-bm-close').onclick = closeAllShellPopovers;

  document.getElementById('w-act-quiz')?.addEventListener('click', (e) => {
    closeAllShellPopovers();
    if (activeScope === 'china' && window.atlasApp) {
      e.stopImmediatePropagation();
      if (window.atlasApp.challenge) window.atlasApp.stopChallenge();
      else window.atlasApp.startChallenge({ preferCurrentDynasty: true });
    }
  }, true);
  document.getElementById('w-act-compare')?.addEventListener('click', (e) => {
    closeAllShellPopovers();
    if (activeScope === 'china') {
      e.stopImmediatePropagation();
      switchScope('world', { compare: true });
    }
  }, true);

  document.getElementById('uc-share-btn').onclick = async () => {
    closeAllShellPopovers();
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast(isWorldEn() ? 'Copied spatiotemporal deep link to clipboard' : '已复制当前时空深链到剪贴板');
    } catch (_) { showToast(url); }
  };

  const dlg = document.getElementById('uc-about-dialog');
  document.getElementById('uc-about-btn').onclick = () => { closeAllShellPopovers(); dlg.showModal(); };
  document.getElementById('uc-about-close').onclick = () => dlg.close();

  document.addEventListener('pointerdown', (e) => {
    const sr = document.getElementById('w-search-results');
    if (sr && !e.target.closest('.w-search-box')) sr.classList.add('is-hidden');
    if (!e.target.closest('.uc-popover, #uc-featured-btn, #uc-bookmark-btn, #uc-tools-btn, #w-act-layers')) {
      closeAllShellPopovers();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (activeScope !== 'world' || !worldCtrl) return;
    if (e.key === '/' && !isDinoCardFullscreen() && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
      document.getElementById('w-inp-search')?.focus();
      return;
    }
    worldCtrl.handleKeydown(e);
  });
}

async function bootUnifiedShell() {
  syncShellButtons();
  bindChinaInlineWorldButton();

  const shellApi = {
    toast: showToast,
    describeCurrentState,
    openDeepLink,
    runTour: (tour) => switchScope(tour.scope, tour),
  };
  shellApiRef = shellApi;

  // Mount shell locale first on pristine static Chinese DOM so origTextMap captures clean zh baseline
  // and ?lang=en immediately starts ensureWorldEnLoaded() in parallel with worldCtrl.boot().
  localeCtrl.mount();

  worldCtrl = new WorldAtlasController({ switchScope: (sc, opts) => switchScope(sc, opts) });
  window.worldAtlasApp = worldCtrl;

  mountFeaturedToursPopover(shellApi);
  mountChinaSearchDock();
  bmCtrlRef = mountBookmarksPopover(shellApi);
  bindShellControls(bmCtrlRef);
  bindCrossScopeOmniSearch({ getWorldCtrl: () => worldCtrl, switchScope });

  const cnEng = chinaBridge.initEngine();
  await Promise.all([
    worldCtrl.boot(activeScope === 'world' ? bootParams : new URLSearchParams(`scope=world&dim=${activeDim}&year=1500`)),
    getWorldLocale() === 'en' ? ensureWorldEnLoaded() : Promise.resolve(null),
    cnEng ? cnEng.ensureLoaded() : Promise.resolve(null),
    window.atlasApp && typeof window.atlasApp._ensureFullSnapshots === 'function'
      ? window.atlasApp._ensureFullSnapshots().catch(() => null)
      : Promise.resolve(null),
  ]);
  if (activeScope === 'china') {
    if (activeDim === '3d') await chinaBridge.setDimension('3d');
    if (bootParams.get('preset')) chinaBridge.getEngine()?.applyPreset(bootParams.get('preset'));
  }
  if (getWorldLocale() !== 'zh') await applyRuntimeLocale(getWorldLocale());
  installPublicApis(shellApi);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => setTimeout(bootUnifiedShell, 0));
} else {
  setTimeout(bootUnifiedShell, 0);
}
