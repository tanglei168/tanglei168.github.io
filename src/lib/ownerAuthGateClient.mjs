// Browser gate entry bundled to /public/js/owner-auth-gate.js for all standalone education pages.

import { createClient } from '@supabase/supabase-js';
import {
  SUPABASE_ANON_KEY,
  SUPABASE_PROJECT_URL,
  describeAuthUser,
  isOwnerUser,
} from './ownerAuth.mjs';

const LOCK_CLASS = 'owner-gate-locked';
const OVERLAY_ID = 'owner-auth-gate-overlay';
const STYLE_ID = 'owner-auth-gate-ui-style';
const STORAGE_KEY = 'sb-wsryruizqwowvoazfkqm-auth-token';

function ensureGateStyles() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
html.${LOCK_CLASS}, html.${LOCK_CLASS} body {
  overflow: hidden !important;
  background: #f6f2e8 !important;
}
html.${LOCK_CLASS} body > *:not(#${OVERLAY_ID}) {
  display: none !important;
}
#${OVERLAY_ID} {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at 50% 24%, #fbf8f1 0%, #efe7d6 100%);
  color: #241f1a;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
}
#${OVERLAY_ID} .oag-card {
  width: 100%;
  max-width: 440px;
  background: #fffdf8;
  border: 1px solid #dfd3bc;
  border-radius: 16px;
  padding: 32px 28px;
  box-shadow: 0 18px 48px rgba(45, 34, 20, 0.12);
  text-align: center;
}
#${OVERLAY_ID} .oag-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: #9e2a2b;
  color: #fffdf8;
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 14px;
  letter-spacing: 0.04em;
}
#${OVERLAY_ID} h1 {
  margin: 0 0 10px;
  font-size: 20px;
  font-weight: 700;
  color: #1f1a16;
}
#${OVERLAY_ID} p {
  margin: 0 0 22px;
  font-size: 14px;
  line-height: 1.7;
  color: #5d5348;
}
#${OVERLAY_ID} .oag-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
#${OVERLAY_ID} .oag-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  height: 42px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid #d4c7af;
  background: #ffffff;
  color: #241f1a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.1s ease;
}
#${OVERLAY_ID} .oag-btn:hover {
  background: #f7f1e3;
  border-color: #9e2a2b;
}
#${OVERLAY_ID} .oag-btn-primary {
  background: #241f1a;
  border-color: #241f1a;
  color: #fffdf8;
}
#${OVERLAY_ID} .oag-btn-primary:hover {
  background: #3a322a;
  border-color: #3a322a;
}
#${OVERLAY_ID} .oag-btn-ghost {
  background: transparent;
  border-color: transparent;
  color: #6b6054;
  font-weight: 500;
  height: 36px;
}
#${OVERLAY_ID} .oag-btn-ghost:hover {
  background: rgba(158, 42, 43, 0.06);
  color: #9e2a2b;
}
#${OVERLAY_ID} .oag-status {
  font-size: 13px;
  color: #7c7062;
}
`;
    (document.head || document.documentElement).appendChild(st);
  }
}

let isUnlocked = false;
let renderSeq = 0;

function lockPage() {
  isUnlocked = false;
  ensureGateStyles();
  document.documentElement.classList.add(LOCK_CLASS);
}

function unlockPage() {
  isUnlocked = true;
  renderSeq += 1;
  document.documentElement.classList.remove(LOCK_CLASS);
  document.documentElement.dataset.ownerAuthed = 'true';
  const ov = document.getElementById(OVERLAY_ID);
  if (ov) ov.remove();
  requestAnimationFrame(() => {
    const lateOv = document.getElementById(OVERLAY_ID);
    if (lateOv) lateOv.remove();
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new CustomEvent('owner-auth:unlocked'));
  });
}

function withBody(cb) {
  if (document.body) {
    cb(document.body);
    return;
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (document.body) cb(document.body);
  }, { once: true });
}

function renderOverlay(mode, client, extraUser = null) {
  const mySeq = ++renderSeq;
  lockPage();
  withBody((body) => {
    if (isUnlocked || mySeq !== renderSeq) return;
    let ov = document.getElementById(OVERLAY_ID);
    if (!ov) {
      ov = document.createElement('div');
      ov.id = OVERLAY_ID;
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      body.appendChild(ov);
    }
    ov.replaceChildren();

    const card = document.createElement('div');
    card.className = 'oag-card';

    const seal = document.createElement('div');
    seal.className = 'oag-seal';
    seal.textContent = '专';
    card.appendChild(seal);

    const h1 = document.createElement('h1');
    const p = document.createElement('p');
    const actions = document.createElement('div');
    actions.className = 'oag-actions';

    if (mode === 'checking') {
      h1.textContent = '正在核验站长访问权限…';
      p.className = 'oag-status';
      p.textContent = '请稍候，正在确认您的登录会话。';
      card.append(h1, p);
      ov.appendChild(card);
      return;
    }

    const redirectTo = window.location.href;

    if (mode === 'forbidden') {
      h1.textContent = '教育板块 · 仅限站长本人访问';
      p.textContent = `当前登录账号（${describeAuthUser(extraUser)}）无访问权限。教育板块仅对站长本人账号开放，请退出后使用站长账号登录。`;

      const switchBtn = document.createElement('button');
      switchBtn.type = 'button';
      switchBtn.className = 'oag-btn oag-btn-primary';
      switchBtn.textContent = '退出当前账号并重新登录';
      switchBtn.onclick = async () => {
        await client.auth.signOut();
        renderOverlay('guest', client);
      };
      actions.appendChild(switchBtn);
    } else {
      h1.textContent = '教育板块 · 需站长账号登录';
      p.textContent = '本教育探索空间为站长私人学习板块，仅限站长本人账号登录后查看。';

      const ghBtn = document.createElement('button');
      ghBtn.type = 'button';
      ghBtn.className = 'oag-btn oag-btn-primary';
      ghBtn.textContent = '使用 GitHub 站长账号登录';
      ghBtn.onclick = () => {
        client.auth.signInWithOAuth({
          provider: 'github',
          options: { redirectTo },
        });
      };

      const ggBtn = document.createElement('button');
      ggBtn.type = 'button';
      ggBtn.className = 'oag-btn';
      ggBtn.textContent = '使用 Google 站长账号登录';
      ggBtn.onclick = () => {
        client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        });
      };

      actions.append(ghBtn, ggBtn);
    }

    const homeLink = document.createElement('a');
    homeLink.href = '/';
    homeLink.className = 'oag-btn oag-btn-ghost';
    homeLink.textContent = '← 返回个人网站首页';
    actions.appendChild(homeLink);

    card.append(h1, p, actions);
    ov.appendChild(card);
  });
}

async function verifyOwnerSession(client, session) {
  if (!session || !session.user) return { allowed: false, mode: 'guest', user: null };
  if (!isOwnerUser(session.user)) {
    return { allowed: false, mode: 'forbidden', user: session.user };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at && Number(session.expires_at) < nowSec - 30) {
    // Expired token must refresh/verify online
    try {
      const { data, error } = await client.auth.getUser();
      if (error || !data?.user) return { allowed: false, mode: 'guest', user: null };
      return isOwnerUser(data.user)
        ? { allowed: true, mode: 'owner', user: data.user }
        : { allowed: false, mode: 'forbidden', user: data.user };
    } catch (_) {
      return { allowed: false, mode: 'guest', user: null };
    }
  }

  // Online server-side token verification with short timeout fallback for offline owner sessions
  try {
    const userRes = await Promise.race([
      client.auth.getUser(),
      new Promise((resolve) => setTimeout(() => resolve({ timeout: true }), 3500)),
    ]);
    if (userRes && userRes.timeout) {
      return { allowed: true, mode: 'owner', user: session.user };
    }
    const { data, error } = userRes;
    if (error) {
      // Network error vs auth rejection
      const msg = String(error.message || '').toLowerCase();
      if (msg.includes('fetch') || msg.includes('network')) {
        return { allowed: true, mode: 'owner', user: session.user };
      }
      return { allowed: false, mode: 'guest', user: null };
    }
    if (!data?.user) return { allowed: false, mode: 'guest', user: null };
    return isOwnerUser(data.user)
      ? { allowed: true, mode: 'owner', user: data.user }
      : { allowed: false, mode: 'forbidden', user: data.user };
  } catch (_) {
    return { allowed: true, mode: 'owner', user: session.user };
  }
}

function hasOAuthUrlCallback() {
  const combined = `${window.location.hash || ''}&${window.location.search || ''}`;
  return /(?:access_token=|refresh_token=|code=|error_description=)/.test(combined);
}

function readCachedStoredSession() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed.currentSession || parsed : null;
  } catch (_) {
    return null;
  }
}

function bootOwnerGate() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  lockPage();

  const client = createClient(SUPABASE_PROJECT_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      lock: async (_name, _acquireTimeout, fn) => await fn(),
    },
  });

  const cachedSession = readCachedStoredSession();
  const isCallback = hasOAuthUrlCallback();

  if (!cachedSession && !isCallback) {
    renderOverlay('guest', client);
  } else if (cachedSession && cachedSession.user && !isOwnerUser(cachedSession.user) && !isCallback) {
    renderOverlay('forbidden', client, cachedSession.user);
  } else {
    renderOverlay('checking', client);
  }

  let checkSeq = 0;
  const evaluate = async (session) => {
    const seq = ++checkSeq;
    const verdict = await verifyOwnerSession(client, session);
    if (seq !== checkSeq) return;
    if (verdict.allowed) {
      unlockPage();
    } else {
      renderOverlay(verdict.mode, client, verdict.user);
    }
  };

  Promise.race([
    client.auth.getSession(),
    new Promise((resolve) =>
      setTimeout(() => resolve({ data: { session: readCachedStoredSession() }, timedOut: true }), 2500)
    ),
  ])
    .then((res) => {
      evaluate(res?.data?.session ?? null);
    })
    .catch(() => {
      evaluate(readCachedStoredSession());
    });

  client.auth.onAuthStateChange((_event, session) => {
    evaluate(session);
  });
}

bootOwnerGate();
