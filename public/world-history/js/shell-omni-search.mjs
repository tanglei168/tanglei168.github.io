// Jiangshan-mode Top-Left Floating Cross-Scope Omni-Search Dropdown
// Supports empty-focus curated discovery groups, right-aligned category/time badges,
// keyboard ArrowUp / ArrowDown / Enter / Escape navigation, and cross-scope World <-> China dispatch.

import { formatWorldYear } from './world-data-service.mjs?v=20261238';
import { getCuratedWorldSearchSuggestions } from './world-search-locate.mjs?v=20261238';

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
    const chinaRaw = window.atlasApp ? window.atlasApp._queryQuickSearch(q).slice(0, 5) : [];
    const chinaHits = chinaRaw.map((item) => ({
      badge: '中国详图',
      timeLabel: item.year !== null && item.year !== undefined ? formatWorldYear(item.year) : '',
      label: item.titleZh || item.titleEn,
      sub: item.subZh || item.modernZh || '进入中国十八朝州郡与行迹详图',
      action: async () => {
        await switchScope('china');
        window.atlasApp._selectSearchResult(item);
      },
    }));
    const merged = [...worldHits, ...chinaHits];
    if (merged.length === 0) {
      const empty = document.createElement('div');
      empty.style.padding = '8px 10px';
      empty.style.fontSize = '12px';
      empty.style.color = 'var(--ink-2)';
      empty.textContent = '未找到匹配政权、古都、海峡、恐龙或人物行迹';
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
