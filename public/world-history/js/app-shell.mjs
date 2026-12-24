// Unified Daylight Shell orchestrating World Global (2D + 3D Globe) & China Detail (2D + 3D Topographic Sandbox).

import { installChinaBridge } from './china-bridge.mjs?v=20261223';
import { WorldAtlasController } from './world-controller.mjs?v=20261223';
import { formatWorldYear } from './world-data-service.mjs?v=20261223';
import { mountBookmarksPopover, mountFeaturedToursPopover } from './featured-tours.mjs?v=20261223';

function resolveInitialScope(q) {
  if (q.get('scope') === 'china' || q.get('view') === 'china') return 'china';
  if (q.get('scope') === 'world') return 'world';
  if (q.has('hover') || q.has('trace') || q.has('polity') || q.has('journey')) return 'china';
  return 'world';
}

const bootParams = new URLSearchParams(location.search);
let activeScope = resolveInitialScope(bootParams);
let activeDim = bootParams.get('dim') === '3d' ? '3d' : '2d';
window.__WORLD_CULTURE_SCOPE = activeScope;

const chinaBridge = installChinaBridge();
let worldCtrl = null;
let toastTimer = null;

function showToast(msg) {
  const el = document.getElementById('uc-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('is-hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('is-hidden'), 2400);
}

function syncShellButtons() {
  document.getElementById('world-workspace').classList.toggle('is-active', activeScope === 'world');
  document.getElementById('china-workspace').classList.toggle('is-active', activeScope === 'china');
  document.getElementById('uc-scope-world').classList.toggle('is-active', activeScope === 'world');
  document.getElementById('uc-scope-china').classList.toggle('is-active', activeScope === 'china');
  document.getElementById('uc-dim-2d').classList.toggle('is-active', activeDim === '2d');
  document.getElementById('uc-dim-3d').classList.toggle('is-active', activeDim === '3d');
  const lbl3d = document.getElementById('uc-dim-3d-label');
  if (lbl3d) lbl3d.textContent = activeScope === 'china' ? '3D 山河沙盘' : '3D 地球';
}

async function applyChinaOptions(opts = {}) {
  const app = window.atlasApp;
  if (!app) return;
  if (typeof opts.year === 'number' && !Number.isNaN(opts.year)) {
    app.jumpToYear(Math.max(-403, Math.min(2026, Math.round(opts.year))));
  }
  await chinaBridge.setDimension(activeDim);
  if (opts.person) {
    await app._ensureFullSnapshots();
    app.openPersonChronicle(opts.person, typeof opts.stop === 'number' ? opts.stop : -1);
  } else if (opts.place) {
    await app.locate({ year: opts.year ?? app.year, place: opts.place });
  } else if (Array.isArray(opts.coord)) {
    app.openGenealogyAt(opts.coord[0], opts.coord[1]);
  }
  if (opts.preset && activeDim === '3d') {
    const eng = chinaBridge.getEngine();
    if (eng) eng.applyPreset(opts.preset);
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
  if (opts.person) {
    worldCtrl.gameplay.openPerson(opts.person, typeof opts.stop === 'number' ? opts.stop : 0);
  } else if (opts.place) {
    await worldCtrl.locate({ year: opts.year ?? worldCtrl.year, place: opts.place });
  } else if (Array.isArray(opts.coord)) {
    await worldCtrl.openGenealogy(opts.coord[0], opts.coord[1]);
  }
  if (opts.compare) {
    worldCtrl.panels.toggleCompare(true);
    worldCtrl.panels.renderMeanwhileModal(
      worldCtrl.features,
      worldCtrl.snapshot ? worldCtrl.snapshot.year : worldCtrl.year
    );
  }
  worldCtrl.resize();
  worldCtrl._syncUrl();
}

async function switchScope(nextScope, opts = {}) {
  const target = nextScope === 'china' ? 'china' : 'world';
  const prevScope = activeScope;
  if (opts.dim === '2d' || opts.dim === '3d') activeDim = opts.dim;
  if (prevScope === 'world' && worldCtrl) worldCtrl.stopAutoplay();
  if (prevScope === 'china' && window.atlasApp && window.atlasApp.isPlaying) {
    window.atlasApp.toggleAutoplay(false);
  }

  let syncedYear = opts.year;
  if (syncedYear === undefined) {
    if (target === 'china' && worldCtrl) syncedYear = Math.max(-403, worldCtrl.year);
    else if (target === 'world' && window.atlasApp) syncedYear = window.atlasApp.year;
  }

  activeScope = target;
  window.__WORLD_CULTURE_SCOPE = activeScope;
  syncShellButtons();

  if (target === 'china') {
    await applyChinaOptions({ ...opts, year: syncedYear });
  } else {
    await applyWorldOptions({ ...opts, year: syncedYear });
  }
}

async function switchDimension(nextDim) {
  activeDim = nextDim === '3d' ? '3d' : '2d';
  syncShellButtons();
  if (activeScope === 'china') {
    await chinaBridge.setDimension(activeDim);
  } else if (worldCtrl) {
    await worldCtrl.setDimension(activeDim);
  }
}

function bindCrossScopeOmniSearch() {
  const inp = document.getElementById('w-inp-search');
  const box = document.getElementById('w-search-results');
  if (!inp || !box) return;

  const renderResults = (raw) => {
    const q = String(raw || '').trim();
    if (!q) {
      box.classList.add('is-hidden');
      box.replaceChildren();
      return;
    }
    const worldHits = worldCtrl ? worldCtrl.searchCatalog(q).slice(0, 8) : [];
    const chinaRaw = window.atlasApp ? window.atlasApp._queryQuickSearch(q).slice(0, 6) : [];
    const chinaHits = chinaRaw.map((item) => ({
      label: `[中国详图] ${item.titleZh || item.titleEn}`,
      sub: item.subZh || item.modernZh || '进入中国十八朝州郡与行迹详图',
      action: async () => {
        await switchScope('china');
        window.atlasApp._selectSearchResult(item);
      },
    }));
    const merged = [...worldHits, ...chinaHits];
    box.replaceChildren();
    if (merged.length === 0) {
      const empty = document.createElement('div');
      empty.style.padding = '8px 10px';
      empty.style.fontSize = '12px';
      empty.style.color = 'var(--ink-2)';
      empty.textContent = '未找到匹配政权、古都、海峡或人物行迹';
      box.appendChild(empty);
    } else {
      for (const hit of merged) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-sr-btn';
        const st = document.createElement('strong');
        st.textContent = hit.label;
        const sm = document.createElement('small');
        sm.textContent = hit.sub;
        btn.append(st, sm);
        btn.onclick = () => {
          box.classList.add('is-hidden');
          inp.value = '';
          hit.action();
        };
        box.appendChild(btn);
      }
    }
    box.classList.remove('is-hidden');
  };

  inp.addEventListener('input', () => renderResults(inp.value));
  inp.addEventListener('focus', () => {
    if (inp.value.trim()) renderResults(inp.value);
  });
}

function injectChinaBackToWorldButton() {
  const brandGroup = document.querySelector('#china-workspace #nav-bar .brand-group');
  if (brandGroup && !brandGroup.querySelector('.cn-back-world-btn')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cn-back-world-btn';
    btn.textContent = '← 同年世界全局';
    btn.title = '带着当前年份与 2D/3D 模式切换到世界全局历史地图';
    btn.onclick = () => switchScope('world', { year: window.atlasApp ? window.atlasApp.year : 1500 });
    brandGroup.prepend(btn);
  }
  const homeLink = document.getElementById('act-home');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.atlasApp) window.atlasApp.resetCamera();
    });
  }
  const ucBrand = document.querySelector('#uc-topbar .uc-brand');
  if (
    ucBrand &&
    location.pathname !== '/' &&
    location.pathname !== '/index.html' &&
    !ucBrand.querySelector('.uc-site-home')
  ) {
    const backSite = document.createElement('a');
    backSite.href = '/';
    backSite.className = 'uc-btn uc-site-home';
    backSite.style.height = '30px';
    backSite.style.padding = '0 10px';
    backSite.style.textDecoration = 'none';
    backSite.textContent = '← 首页';
    ucBrand.prepend(backSite);
  }
}

function describeCurrentState() {
  const year =
    activeScope === 'china' && window.atlasApp
      ? window.atlasApp.year
      : worldCtrl
        ? worldCtrl.year
        : 1500;
  const scopeName = activeScope === 'china' ? '中国详图' : '世界全局';
  const label = `${scopeName} · ${formatWorldYear(year)}`;
  const deepLink = `${location.pathname}${location.search || `?scope=${activeScope}&year=${year}`}`;
  return { scope: activeScope, dim: activeDim, year, label, deepLink };
}

function openDeepLink(deepLink) {
  try {
    const u = new URL(deepLink, location.origin);
    const q = u.searchParams;
    const sc = resolveInitialScope(q);
    const dm = q.get('dim') === '3d' ? '3d' : '2d';
    const yr = q.has('year') ? Number(q.get('year')) : undefined;
    switchScope(sc, {
      dim: dm,
      year: yr,
      person: q.get('person') || undefined,
      place: q.get('place') || undefined,
    });
  } catch (_) {
    showToast('书签链接解析失败');
  }
}

function installPublicApis(shellApi) {
  const prevApi = window.atlasAPI || {};
  const unified = {
    ...prevApi,
    getScope: () => activeScope,
    getDimension: () => activeDim,
    setScope: (scope, opts = {}) => switchScope(scope, opts),
    setDimension: (dim) => switchDimension(dim),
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

function bindShellControls(shellApi, bmCtrl) {
  document.getElementById('uc-scope-world').onclick = () => switchScope('world');
  document.getElementById('uc-scope-china').onclick = () => switchScope('china');
  document.getElementById('uc-dim-2d').onclick = () => switchDimension('2d');
  document.getElementById('uc-dim-3d').onclick = () => switchDimension('3d');

  const togglePop = (id, onOpen) => {
    for (const pid of ['uc-featured-popover', 'uc-bookmark-popover', 'w-layers-popover']) {
      const el = document.getElementById(pid);
      if (!el) continue;
      if (pid === id) {
        const opening = el.classList.contains('is-hidden');
        el.classList.toggle('is-hidden', !opening);
        if (opening && onOpen) onOpen();
      } else {
        el.classList.add('is-hidden');
      }
    }
  };

  document.getElementById('uc-featured-btn').onclick = () => togglePop('uc-featured-popover');
  document.getElementById('uc-bookmark-btn').onclick = () =>
    togglePop('uc-bookmark-popover', () => bmCtrl.refresh());
  document.getElementById('w-act-layers').onclick = () => togglePop('w-layers-popover');
  document.getElementById('uc-feat-close').onclick = () =>
    document.getElementById('uc-featured-popover').classList.add('is-hidden');
  document.getElementById('uc-bm-close').onclick = () =>
    document.getElementById('uc-bookmark-popover').classList.add('is-hidden');

  document.getElementById('uc-share-btn').onclick = async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('已复制当前时空深链到剪贴板');
    } catch (_) {
      showToast(url);
    }
  };

  const dlg = document.getElementById('uc-about-dialog');
  document.getElementById('uc-about-btn').onclick = () => dlg.showModal();
  document.getElementById('uc-about-close').onclick = () => dlg.close();

  document.addEventListener('pointerdown', (e) => {
    const sr = document.getElementById('w-search-results');
    if (sr && !e.target.closest('.w-search-box')) sr.classList.add('is-hidden');
  });

  window.addEventListener('keydown', (e) => {
    if (activeScope !== 'world' || !worldCtrl) return;
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
      document.getElementById('w-inp-search')?.focus();
      return;
    }
    worldCtrl.handleKeydown(e);
  });
}

async function bootUnifiedShell() {
  syncShellButtons();
  injectChinaBackToWorldButton();
  worldCtrl = new WorldAtlasController({
    switchScope: (sc, opts) => switchScope(sc, opts),
  });
  window.worldAtlasApp = worldCtrl;

  const shellApi = {
    toast: showToast,
    describeCurrentState,
    openDeepLink,
    runTour: (tour) => switchScope(tour.scope, tour),
  };

  mountFeaturedToursPopover(shellApi);
  const bmCtrl = mountBookmarksPopover(shellApi);
  bindShellControls(shellApi, bmCtrl);
  bindCrossScopeOmniSearch();

  const cnEng = chinaBridge.initEngine();
  await Promise.all([
    worldCtrl.boot(
      activeScope === 'world' ? bootParams : new URLSearchParams('scope=world&year=1500')
    ),
    cnEng ? cnEng.ensureLoaded() : Promise.resolve(null),
    window.atlasApp && typeof window.atlasApp._ensureFullSnapshots === 'function'
      ? window.atlasApp._ensureFullSnapshots().catch(() => null)
      : Promise.resolve(null),
  ]);
  if (activeScope === 'china') {
    if (activeDim === '3d') await chinaBridge.setDimension('3d');
    if (bootParams.get('preset')) chinaBridge.getEngine()?.applyPreset(bootParams.get('preset'));
  }
  installPublicApis(shellApi);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => setTimeout(bootUnifiedShell, 0));
} else {
  setTimeout(bootUnifiedShell, 0);
}
