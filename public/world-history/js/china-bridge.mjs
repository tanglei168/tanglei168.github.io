// Bridge attaching China3DSandboxEngine and unified World-China hooks onto HistoricalAtlasController.

import { China3DSandboxEngine } from './china-3d-engine.mjs?v=20261242';

export function installChinaBridge(onChinaStateChange) {
  let engine = null;
  let dimension = '2d';

  function queue3DSync(ghostSnap = null) {
    if (!engine || dimension !== '3d') return;
    engine.requestSync(ghostSnap);
  }

  function wrapProtoMethod(Proto, methodName, afterFn) {
    const orig = Proto[methodName];
    if (typeof orig !== 'function') return;
    Proto[methodName] = function wrappedMethod(...args) {
      const res = orig.apply(this, args);
      afterFn.call(this, args, res);
      return res;
    };
  }

  function attachHooksToController(ControllerClass) {
    if (!ControllerClass || ControllerClass.__chinaBridgeInstalled) return;
    ControllerClass.__chinaBridgeInstalled = true;
    const Proto = ControllerClass.prototype;

    wrapProtoMethod(Proto, 'jumpToYear', function afterJump() {
      queue3DSync();
      if (typeof onChinaStateChange === 'function') {
        onChinaStateChange({ year: this.year, dynasty: this.dynasties[this.dynastyIdx] });
      }
    });

    wrapProtoMethod(Proto, '_renderPolitiesAndPrefectures', function afterPolities() {
      queue3DSync();
    });

    wrapProtoMethod(Proto, '_hydrateSnapshots', function afterHydrate() {
      queue3DSync();
    });

    wrapProtoMethod(Proto, '_renderGhostDiff', function afterGhost(args) {
      queue3DSync(args[0] || null);
    });

    for (const mName of [
      'openGenealogyAt',
      'closeGenealogyCard',
      'openPersonChronicle',
      '_clearActivePerson',
      'selectPersonEvent',
      '_drawCustomRouteOverlay',
      'clearCustomRoute',
      'selectCustomRouteStop',
      '_setPolityFocus',
      'toggleTerrainMode',
      'applyLocale',
      'startChallenge',
      'stopChallenge',
      'presentChallengeRound',
      '_previewLocatePin',
      '_evaluateLocateClick',
    ]) {
      wrapProtoMethod(Proto, mName, function afterOverlayChange(args) {
        queue3DSync();
        if (mName === 'openGenealogyAt' && engine && dimension === '3d' && !args[3]?.fromYearSync) {
          engine.flyToGeo(args[0], args[1], 2.7);
        }
        if (mName === 'selectPersonEvent' && engine && dimension === '3d') {
          const ev = this.activePerson && this.activePerson.events?.[this.activePersonEventIdx];
          if (ev && Array.isArray(ev.coord)) engine.flyToGeo(ev.coord[0], ev.coord[1], null);
        }
        if (mName === 'selectCustomRouteStop' && engine && dimension === '3d') {
          const st = this.activeCustomRoute?.[this.customRouteStopIdx];
          if (st && Array.isArray(st.coord)) engine.flyToGeo(st.coord[0], st.coord[1], null);
        }
        if ((mName === 'openPersonChronicle' || mName === '_drawCustomRouteOverlay') && engine && dimension === '3d') {
          const ev = this.activePerson && this.activePersonEventIdx >= 0
            ? this.activePerson.events?.[this.activePersonEventIdx]
            : null;
          if (ev && Array.isArray(ev.coord)) engine.flyToGeo(ev.coord[0], ev.coord[1], null);
          else engine.frameActiveRouteOrDefault(false);
        }
      });
    }

    // Respect unified scope & dimension in URL sync
    const origUrlParams = Proto._urlStateParams;
    Proto._urlStateParams = function bridgedUrlParams() {
      const p = origUrlParams.call(this);
      p.set('scope', 'china');
      p.set('dim', dimension);
      return p;
    };

    const origWriteUrl = Proto._writeUrlState;
    Proto._writeUrlState = function bridgedWriteUrl() {
      if (window.__WORLD_CULTURE_SCOPE && window.__WORLD_CULTURE_SCOPE !== 'china') return;
      origWriteUrl.call(this);
    };

    const origRestoreQuery = Proto._restoreFromQuery;
    if (typeof origRestoreQuery === 'function') {
      Proto._restoreFromQuery = function bridgedRestoreQuery() {
        if (window.__WORLD_CULTURE_SCOPE && window.__WORLD_CULTURE_SCOPE !== 'china') return;
        origRestoreQuery.call(this);
      };
    }
  }

  if (window.HistoricalAtlasController) {
    attachHooksToController(window.HistoricalAtlasController);
  } else {
    window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || [];
    window.__ATLAS_MIXINS.push(attachHooksToController);
  }

  function bindLayerCheckboxes() {
    for (const id of [
      'chk-polities',
      'chk-prefectures',
      'chk-settlements',
      'chk-corridors',
      'chk-milestones',
      'chk-terrain',
      'chk-provinces',
      'chk-prov-names',
    ]) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => queue3DSync());
    }
    for (const resetId of ['act-reset-camera', 'act-home']) {
      const btn = document.getElementById(resetId);
      if (btn) {
        btn.addEventListener('click', () => {
          if (engine && dimension === '3d') engine.resetView(true);
        });
      }
    }
  }

  return {
    initEngine() {
      const app = window.atlasApp;
      const host = document.getElementById('viewport-frame');
      if (!app || !host) return null;
      if (window.HistoricalAtlasController) {
        attachHooksToController(window.HistoricalAtlasController);
      }
      if (!engine) {
        engine = new China3DSandboxEngine(host, app);
        bindLayerCheckboxes();
      }
      return engine;
    },
    async setDimension(nextDim) {
      dimension = nextDim === '3d' ? '3d' : '2d';
      const inst = this.initEngine();
      const svgWrap = document.getElementById('svg-stage-wrap');
      if (svgWrap) svgWrap.classList.toggle('is-3d-hidden', dimension === '3d');
      if (inst) await inst.setActive(dimension === '3d');
      if (window.atlasApp && window.__WORLD_CULTURE_SCOPE === 'china') {
        window.atlasApp._writeUrlState();
      }
      return dimension;
    },
    getDimension() {
      return dimension;
    },
    getEngine() {
      return engine;
    },
    refresh() {
      queue3DSync();
      if (engine && dimension === '3d') engine.resize();
    },
  };
}
