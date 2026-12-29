// Jiangshan-mode Top-Left Floating Cross-Scope Omni-Search Dropdown
// Supports empty-focus curated discovery groups, right-aligned category/time badges,
// keyboard ArrowUp / ArrowDown / Enter / Escape navigation, and cross-scope World <-> China dispatch.

import {
  formatWorldYearI18n,
  getWorldLocale,
  isWorldEn,
  polityDisplayName,
} from './world-i18n.mjs?v=20261247';
import { getCuratedWorldSearchSuggestions } from './world-search-locate.mjs?v=20261247';

const CJK_RE = /[\u4e00-\u9fff]/;

function toZhVariant(text, app) {
  if (!text) return '';
  if (typeof app?._zh === 'function' && getWorldLocale() === 'zh-tw') return app._zh(text);
  if (getWorldLocale() === 'zh-tw' && typeof globalThis.ZH_HANT_CONV?.toHant === 'function') {
    return globalThis.ZH_HANT_CONV.toHant(text);
  }
  return text;
}

function stripCjkSegments(text) {
  if (!text) return '';
  const parts = String(text)
    .split(/\s*(?:·|\|)\s*/)
    .map((p) => p.trim())
    .filter((p) => p && !CJK_RE.test(p));
  return parts.join(' · ');
}

export function formatChinaOmniSearchHit(item, app, switchScope) {
  if (!item) return null;
  const en = isWorldEn() || app?.locale === 'en';
  const timeLabel =
    item.year !== null && item.year !== undefined ? formatWorldYearI18n(item.year) : '';

  if (en) {
    let label =
      item.personProfile?.en ||
      item.titleEn ||
      (item.titleZh && typeof app?.trTerm === 'function' ? app.trTerm(item.titleZh) : '') ||
      item.titleZh ||
      '';
    if (CJK_RE.test(label)) {
      const fallback = polityDisplayName(label);
      label = fallback && !CJK_RE.test(fallback) && fallback !== 'Unnamed Cultural Zone' ? fallback : '';
    }
    if (!label || CJK_RE.test(label)) return null;

    const rawSub =
      item.subEn ||
      (item.modernEn ? `Modern ${item.modernEn}` : '') ||
      (item.subZh && typeof app?.trTerm === 'function' ? app.trTerm(item.subZh) : '') ||
      '';
    const cleanedSub = CJK_RE.test(rawSub) ? stripCjkSegments(rawSub) : String(rawSub).trim();
    const sub = cleanedSub || (item.modernEn && !CJK_RE.test(item.modernEn) ? `Modern ${item.modernEn}` : 'Open 18-Dynasty China Historical Detail');

    return {
      badge: 'China Detail',
      timeLabel,
      label,
      sub,
      action: async () => {
        await switchScope('china');
        app?._selectSearchResult?.(item);
      },
    };
  }

  return {
    badge: toZhVariant('中国详图', app),
    timeLabel,
    label: toZhVariant(item.titleZh || item.titleEn || '', app),
    sub: toZhVariant(item.subZh || item.modernZh || '进入中国十八朝州郡与行迹详图', app),
    action: async () => {
      await switchScope('china');
      app?._selectSearchResult?.(item);
    },
  };
}

function queryChinaQuickSearch(app, q, onAsyncDictLoaded) {
  if (!app || typeof app._queryQuickSearch !== 'function') return [];
  const en = isWorldEn() || app.locale === 'en';
  if (en && typeof app._hasEnDict === 'function') {
    if (!app._hasEnDict() && typeof app._ensureEnDict === 'function') {
      app._ensureEnDict()
        .then(() => {
          app.searchIndex = null;
          onAsyncDictLoaded?.();
        })
        .catch((err) => console.warn('[omni-search] China EN dict load skipped:', err?.message || err));
    } else if (app._hasEnDict() && app.searchIndex && !app.searchIndex._builtWithEnDict) {
      app.searchIndex = null;
      const rebuilt = app._ensureSearchIndex?.();
      if (rebuilt) rebuilt._builtWithEnDict = true;
    }
  }
  return app._queryQuickSearch(q).slice(0, 5);
}

export function bindCrossScopeOmniSearch({ getWorldCtrl, switchScope }) {
  const inp = document.getElementById('w-inp-search');
  const box = document.getElementById('w-search-results');
  if (!inp || !box) return;
  let activeItems = [];
  let hlIndex = -1;

  const syncHighlight = () => {
    const btns = box.querySelectorAll('.w-sr-btn');
    btns.forEach((b, idx) => {
      const hl = idx === hlIndex;
      b.classList.toggle('is-hl', hl);
      if (hl && typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest' });
    });
  };

  const chooseItem = (hit) => {
    if (!hit) return;
    box.classList.add('is-hidden');
    inp.value = '';
    inp.blur();
    hit.action();
  };

  const appendHitRow = (hit) => {
    const idx = activeItems.length;
    activeItems.push(hit);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-sr-btn';
    const main = document.createElement('div');
    main.className = 'w-sr-main';
    const st = document.createElement('strong');
    st.textContent = String(hit.label || '').replace(/^\[[^\]]+\]\s*/, '');
    const sm = document.createElement('small');
    sm.textContent = hit.sub || '';
    main.append(st, sm);
    btn.appendChild(main);
    if (hit.badge || hit.timeLabel) {
      const meta = document.createElement('div');
      meta.className = 'w-sr-meta';
      if (hit.badge) {
        const bg = document.createElement('span');
        bg.className = 'w-sr-badge';
        bg.textContent = hit.badge;
        meta.appendChild(bg);
      }
      if (hit.timeLabel) {
        const tm = document.createElement('span');
        tm.className = 'w-sr-time';
        tm.textContent = hit.timeLabel;
        meta.appendChild(tm);
      }
      btn.appendChild(meta);
    }
    btn.onpointerenter = () => {
      hlIndex = idx;
      syncHighlight();
    };
    btn.onclick = () => chooseItem(hit);
    box.appendChild(btn);
  };

  const renderResults = (raw) => {
    const worldCtrl = getWorldCtrl();
    const app = globalThis.window?.atlasApp || null;
    const q = String(raw || '').trim();
    box.replaceChildren();
    activeItems = [];
    hlIndex = -1;
    if (!q) {
      if (!worldCtrl) {
        box.classList.add('is-hidden');
        return;
      }
      for (const grp of getCuratedWorldSearchSuggestions(worldCtrl)) {
        const hd = document.createElement('div');
        hd.className = 'w-sr-group-title';
        hd.textContent = grp.title;
        box.appendChild(hd);
        for (const item of grp.items) appendHitRow(item);
      }
      box.classList.remove('is-hidden');
      return;
    }

    const worldHits = worldCtrl ? worldCtrl.searchCatalog(q).slice(0, 9) : [];
    const chinaRaw = queryChinaQuickSearch(app, q, () => {
      if (!box.classList.contains('is-hidden') && String(inp.value || '').trim() === q) renderResults(q);
    });
    const chinaHits = chinaRaw.map((item) => formatChinaOmniSearchHit(item, app, switchScope)).filter(Boolean);
    const merged = [...worldHits, ...chinaHits];
    if (merged.length === 0) {
      const empty = document.createElement('div');
      empty.style.padding = '8px 10px';
      empty.style.fontSize = '12px';
      empty.style.color = 'var(--ink-2)';
      empty.textContent = isWorldEn()
        ? 'No matching polity, city, strait, dinosaur, or historical figure'
        : toZhVariant('未找到匹配政权、古都、海峡、恐龙或人物行迹', app);
      box.appendChild(empty);
    } else {
      for (const hit of merged) appendHitRow(hit);
      hlIndex = 0;
      syncHighlight();
    }
    box.classList.remove('is-hidden');
  };

  inp.addEventListener('input', () => renderResults(inp.value));
  inp.addEventListener('focus', () => renderResults(inp.value));
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      box.classList.add('is-hidden');
      inp.blur();
      return;
    }
    if (box.classList.contains('is-hidden') || activeItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      hlIndex = (hlIndex + 1) % activeItems.length;
      syncHighlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      hlIndex = (hlIndex - 1 + activeItems.length) % activeItems.length;
      syncHighlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      chooseItem(activeItems[Math.max(0, hlIndex)]);
    }
  });
}
