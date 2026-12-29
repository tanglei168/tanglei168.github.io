// Curated Featured Tours across World 2D/3D Globe & China 3D Topographic Sandbox + Cloud/Local Bookmarks.

import { formatWorldYear } from './world-data-service.mjs?v=20261245';

export const FEATURED_TOURS = Object.freeze([
  {
    id: 'prc-modern-3d',
    title: '中国 3D 沙盘 · 现代中国法定版图与山河地形',
    sub: '2026年 · 34省级政区、藏南/阿克赛钦、台湾钓鱼岛与南海十段线精准对齐',
    scope: 'china',
    dim: '3d',
    year: 2026,
  },
  {
    id: 'jurassic-mamenchi-3d',
    title: '世界 3D 古地球 · 晚侏罗世四川合川马门溪龙',
    sub: '1.60亿年前 · 3D 裂解古大陆与 360° 恐龙博物馆检视台（含1.70m人体参照）',
    scope: 'world',
    dim: '3d',
    year: -160000000,
    dino: 'mamenchisaurus',
  },
  {
    id: 'cretaceous-jehol-3d',
    title: '世界 3D 古地球 · 辽西热河中华龙鸟与华丽羽王龙',
    sub: '1.25亿年前 · 改写鸟类起源教科书的中国带羽毛恐龙圣地',
    scope: 'world',
    dim: '3d',
    year: -125000000,
    dino: 'sinosauropteryx',
  },
  {
    id: 'out-of-africa-70ka',
    title: '世界 3D 地球 · 七万年前智人走出非洲与田园洞',
    sub: '约7万—4万年前 · 东非裂谷经曼德海峡至北京周口店田园洞迁徙走廊',
    scope: 'world',
    dim: '3d',
    year: -45000,
    person: 'out_of_africa_pioneers',
  },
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
    id: 'zhenghe-globe-3d',
    title: '世界 3D 地球 · 郑和七下西洋远航东非',
    sub: '1405—1433 · 南京龙江至满剌加、忽鲁谟斯、木骨都束',
    scope: 'world',
    dim: '3d',
    person: 'zhenghe',
  },
  {
    id: 'zheng-chenggong-taiwan',
    title: '中国 3D 沙盘 · 1662年郑成功驱荷收复中国台湾',
    sub: '厦门—澎湖—鹿耳门—赤嵌—热兰遮城受降复台全线',
    scope: 'china',
    dim: '3d',
    year: 1662,
    person: 'zhengchenggong',
  },
  {
    id: 'xuanzang-eurasia-3d',
    title: '中国 3D 沙盘 · 玄奘万里西行求法',
    sub: '627—645 · 长安越葱岭至撒马尔罕、那烂陀寺与曲女城',
    scope: 'china',
    dim: '3d',
    year: 629,
    person: 'xuanzang',
  },
  {
    id: 'classical-empires-2d',
    title: '世界 2D 舆图 · 汉与罗马双雄并立八大区对照',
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

async function fetchBookmarks(clientKey) {
  try {
    const res = await fetch(`/api/atlas/bookmarks?clientKey=${encodeURIComponent(clientKey)}`);
    if (!res.ok) throw new Error('API error');
    const json = await res.json();
    return Array.isArray(json.items) ? json.items : [];
  } catch (_) {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_BM_FALLBACK) || '[]');
    } catch (_e) {
      return [];
    }
  }
}

async function createBookmark(payload) {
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
    const fallback = { ...payload, id: Date.now() };
    const prev = await fetchBookmarks(payload.clientKey);
    localStorage.setItem(LOCAL_BM_FALLBACK, JSON.stringify([fallback, ...prev].slice(0, 30)));
    return fallback;
  }
}

async function deleteBookmark(clientKey, id) {
  try {
    const url = `/api/atlas/bookmarks?clientKey=${encodeURIComponent(clientKey)}&id=${encodeURIComponent(id)}`;
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) throw new Error('API error');
  } catch (_) {
    const prev = await fetchBookmarks(clientKey);
    localStorage.setItem(
      LOCAL_BM_FALLBACK,
      JSON.stringify(prev.filter((item) => Number(item.id) !== Number(id)))
    );
  }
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
