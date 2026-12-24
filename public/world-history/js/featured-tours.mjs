// Curated Featured Tours across World 2D/3D Globe & China 3D Topographic Sandbox + Cloud/Local Bookmarks.

import { formatWorldYear } from './world-data-service.mjs?v=20261223';

export const FEATURED_TOURS = Object.freeze([
  {
    id: 'tang-guanzhong-3d',
    title: '中国 3D 沙盘 · 盛唐长安与关中四塞',
    sub: '公元741年开元极盛 · 3D 俯瞰秦岭崤函地形与十道州郡',
    scope: 'china',
    dim: '3d',
    year: 741,
    place: '长安',
    preset: 'guanzhong',
  },
  {
    id: 'han-hexi-3d',
    title: '中国 3D 沙盘 · 汉武帝河西走廊与玉门关',
    sub: '前121年霍去病收河西 · 祁连雪峰夹峙丝路咽喉',
    scope: 'china',
    dim: '3d',
    year: -121,
    place: '玉门关',
    preset: 'hexi',
  },
  {
    id: 'dufu-three-gorges-3d',
    title: '中国 3D 沙盘 · 杜甫出峡下襄洛路线',
    sub: '公元763年《闻官军收河南河北》 · 即从巴峡穿巫峡',
    scope: 'china',
    dim: '3d',
    year: 763,
    place: '剑外,巴峡,巫峡,襄阳,洛阳',
    preset: 'shudao',
  },
  {
    id: 'sushi-chronicle-3d',
    title: '中国 3D 沙盘 · 苏轼宦海万里贬谪行迹',
    sub: '北宋眉山—汴京—黄州—杭州—惠州—儋州 3D 抛物弧线',
    scope: 'china',
    dim: '3d',
    person: 'sushi',
  },
  {
    id: 'zhenghe-globe-3d',
    title: '世界 3D 地球 · 郑和七下西洋远航东非',
    sub: '1405—1433 · 南京龙江至马六甲、霍尔木兹、摩加迪沙',
    scope: 'world',
    dim: '3d',
    person: 'zhenghe',
  },
  {
    id: 'magellan-globe-3d',
    title: '世界 3D 地球 · 麦哲伦人类首次环球航行',
    sub: '1519—1522 · 跨大西洋穿麦哲伦海峡横渡太平洋归航',
    scope: 'world',
    dim: '3d',
    person: 'magellan',
  },
  {
    id: 'xuanzang-eurasia-3d',
    title: '世界 3D 地球 · 玄奘万里西行求法',
    sub: '627—645 · 长安越葱岭至撒马尔罕、那烂陀寺与曲女城',
    scope: 'world',
    dim: '3d',
    person: 'xuanzang',
  },
  {
    id: 'marcopolo-silkroad-3d',
    title: '世界 3D 地球 · 马可·波罗横跨欧亚陆海',
    sub: '1271—1295 · 威尼斯—忽里模子—上都大都—刺桐归威尼斯',
    scope: 'world',
    dim: '3d',
    person: 'marcopolo',
  },
  {
    id: 'classical-empires-2d',
    title: '世界 2D 舆图 · 汉与罗马双雄并立对照',
    sub: '公元100年 · 东汉、罗马帝国、贵霜与安息丝路贯通',
    scope: 'world',
    dim: '2d',
    year: 100,
    compare: true,
  },
]);

const CLIENT_KEY_STORAGE = 'wc_atlas_client_key';
const LOCAL_BM_FALLBACK = 'wc_atlas_bookmarks_v1';

export function getOrCreateClientKey() {
  try {
    const existing = localStorage.getItem(CLIENT_KEY_STORAGE);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const next = `wc_${rand}`;
    localStorage.setItem(CLIENT_KEY_STORAGE, next);
    return next;
  } catch (_) {
    return 'guest-local';
  }
}

export function mountFeaturedToursPopover(shellApi) {
  const host = document.getElementById('uc-featured-list');
  if (!host) return;
  host.replaceChildren();
  for (const tour of FEATURED_TOURS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'uc-tour-item';
    const strong = document.createElement('strong');
    strong.textContent = tour.title;
    const small = document.createElement('small');
    small.textContent = tour.sub;
    btn.append(strong, small);
    btn.onclick = () => {
      document.getElementById('uc-featured-popover').classList.add('is-hidden');
      shellApi.runTour(tour);
    };
    host.appendChild(btn);
  }
}

function isStaticPagesHost() {
  return typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname);
}

function readLocalBookmarks() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_BM_FALLBACK) || '[]');
  } catch (_) {
    return [];
  }
}

async function fetchBookmarks(clientKey) {
  if (isStaticPagesHost()) return readLocalBookmarks();
  try {
    const res = await fetch(`/api/atlas/bookmarks?clientKey=${encodeURIComponent(clientKey)}`);
    if (!res.ok) throw new Error('API error');
    const json = await res.json();
    return Array.isArray(json.items) ? json.items : [];
  } catch (_) {
    return readLocalBookmarks();
  }
}

async function createBookmark(payload) {
  if (!isStaticPagesHost()) {
    try {
      const res = await fetch('/api/atlas/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('API error');
      const json = await res.json();
      return json.item;
    } catch (_) {
      // Fall through to local storage
    }
  }
  const fallback = { ...payload, id: Date.now() };
  const prev = readLocalBookmarks();
  localStorage.setItem(LOCAL_BM_FALLBACK, JSON.stringify([fallback, ...prev].slice(0, 30)));
  return fallback;
}

async function deleteBookmark(clientKey, id) {
  if (!isStaticPagesHost()) {
    try {
      const url = `/api/atlas/bookmarks?clientKey=${encodeURIComponent(clientKey)}&id=${encodeURIComponent(id)}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (res.ok) return;
    } catch (_) {
      // Fall through to local storage
    }
  }
  const prev = readLocalBookmarks();
  localStorage.setItem(
    LOCAL_BM_FALLBACK,
    JSON.stringify(prev.filter((item) => Number(item.id) !== Number(id)))
  );
}

export function mountBookmarksPopover(shellApi) {
  const clientKey = getOrCreateClientKey();
  const listEl = document.getElementById('uc-bookmark-list');
  const saveBtn = document.getElementById('uc-save-bookmark');
  if (!listEl || !saveBtn) return { refresh: () => {} };

  async function renderList() {
    const items = await fetchBookmarks(clientKey);
    listEl.replaceChildren();
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.style.fontSize = '12.5px';
      empty.style.color = 'var(--ink-2)';
      empty.textContent = '暂无书签。点击上方按钮可收藏当前世界/中国 2D 或 3D 视图坐标。';
      listEl.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'uc-bm-row';
      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'uc-bm-go';
      const scopeBadge = item.scope === 'china' ? '中国' : '世界';
      const dimBadge = String(item.dim || '2d').toUpperCase();
      goBtn.textContent = `[${scopeBadge}·${dimBadge}] ${item.label || formatWorldYear(item.year)}`;
      goBtn.onclick = () => {
        document.getElementById('uc-bookmark-popover').classList.add('is-hidden');
        shellApi.openDeepLink(item.deep_link || item.deepLink);
      };
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'uc-bm-del';
      delBtn.textContent = '删除';
      delBtn.onclick = async () => {
        await deleteBookmark(clientKey, item.id);
        renderList();
      };
      row.append(goBtn, delBtn);
      listEl.appendChild(row);
    }
  }

  saveBtn.onclick = async () => {
    const snap = shellApi.describeCurrentState();
    await createBookmark({ clientKey, ...snap });
    shellApi.toast('已收藏当前时空视图书签');
    renderList();
  };

  return { refresh: renderList };
}
