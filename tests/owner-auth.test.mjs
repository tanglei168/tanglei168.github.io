import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('ownerAuth allows only verified owner GitHub (tanglei168 / 14051269) and Google (shtangzenglei@gmail.com) accounts', async () => {
  const mod = await import('../src/lib/ownerAuth.mjs');
  const { isOwnerUser, describeAuthUser } = mod;

  // 1. Null / anonymous / malformed inputs rejected
  assert.equal(isOwnerUser(null), false);
  assert.equal(isOwnerUser(undefined), false);
  assert.equal(isOwnerUser({}), false);

  // 2. Owner GitHub OAuth session (username + provider_id)
  assert.equal(
    isOwnerUser({
      id: 'uuid-owner-gh',
      app_metadata: { provider: 'github', providers: ['github'] },
      user_metadata: { user_name: 'tanglei168', provider_id: '14051269', name: '汤磊' },
      identities: [
        {
          provider: 'github',
          id: '14051269',
          identity_data: { user_name: 'tanglei168', sub: '14051269' },
        },
      ],
    }),
    true
  );

  // 3. Owner GitHub OAuth session (case-insensitive username, lightweight JWT payload without identities)
  assert.equal(
    isOwnerUser({
      id: 'uuid-owner-gh-jwt',
      app_metadata: { provider: 'github' },
      user_metadata: { preferred_username: 'TangLei168' },
    }),
    true
  );

  // 4. Owner Google OAuth session (confirmed email shtangzenglei@gmail.com)
  assert.equal(
    isOwnerUser({
      id: 'uuid-owner-google',
      email: 'shtangzenglei@gmail.com',
      email_confirmed_at: '2026-02-10T08:00:00Z',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { email: 'shtangzenglei@gmail.com', email_verified: true, full_name: 'Tang Lei' },
    }),
    true
  );

  // 5. Other logged-in GitHub user (e.g. blog commenter) MUST be rejected
  const otherGithub = {
    id: 'uuid-other-gh',
    email: 'visitor@example.com',
    email_confirmed_at: '2026-05-01T00:00:00Z',
    app_metadata: { provider: 'github', providers: ['github'] },
    user_metadata: { user_name: 'somevisitor', provider_id: '99999999', name: 'Visitor' },
    identities: [
      {
        provider: 'github',
        id: '99999999',
        identity_data: { user_name: 'somevisitor', sub: '99999999' },
      },
    ],
  };
  assert.equal(isOwnerUser(otherGithub), false);
  assert.equal(describeAuthUser(otherGithub), 'somevisitor');

  // 6. Other logged-in Google user MUST be rejected
  assert.equal(
    isOwnerUser({
      id: 'uuid-other-google',
      email: 'someoneelse@gmail.com',
      email_confirmed_at: '2026-05-01T00:00:00Z',
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: { email: 'someoneelse@gmail.com', email_verified: true },
    }),
    false
  );

  // 7. Spoofed user_metadata on non-GitHub unconfirmed email signup MUST be rejected
  assert.equal(
    isOwnerUser({
      id: 'uuid-spoof',
      email: 'attacker@example.com',
      email_confirmed_at: null,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: { user_name: 'tanglei168', provider_id: '14051269' },
    }),
    false
  );
  assert.equal(
    isOwnerUser({
      id: 'uuid-unconfirmed-email',
      email: 'shtangzenglei@gmail.com',
      email_confirmed_at: null,
      confirmed_at: null,
      app_metadata: { provider: 'email' },
      user_metadata: { email_verified: false },
    }),
    false
  );
});

test('injectOwnerGateHtml injects early head lock and /js/owner-auth-gate.js idempotently', async () => {
  const { injectOwnerGateHtml } = await import('../scripts/prepare-owner-auth-gate.mjs');
  const rawHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>Test Education Page</title>
</head>
<body>
  <main>Secret Education Content</main>
</body>
</html>`;

  const once = injectOwnerGateHtml(rawHtml);
  assert.match(once, /owner-auth-gate-style/);
  assert.match(once, /owner-gate-locked/);
  assert.match(once, /<script src="\/js\/owner-auth-gate\.js"><\/script>/);

  // Idempotent on re-run
  const twice = injectOwnerGateHtml(once);
  assert.equal(twice, once);
  assert.equal((twice.match(/owner-auth-gate\.js/g) || []).length, 1);
});

test('Header, Homepage, and all static education pages enforce owner-only visibility', () => {
  const headerSrc = fs.readFileSync(path.resolve('src/components/Header.astro'), 'utf8');
  const indexSrc = fs.readFileSync(path.resolve('src/pages/index.astro'), 'utf8');

  // Education nav link and homepage education section must carry data-owner-only and default hidden
  assert.match(headerSrc, /data-owner-only/);
  assert.match(indexSrc, /data-owner-only/);

  // Built gate script must use distinct UI style ID (not colliding with inline head lock style)
  const gatePath = path.resolve('public/js/owner-auth-gate.js');
  assert.equal(fs.existsSync(gatePath), true);
  const gateBundle = fs.readFileSync(gatePath, 'utf8');
  assert.match(gateBundle, /owner-auth-gate-ui-style/);

  for (const rel of [
    'public/k1-k12/index.html',
    'public/k1-k12/tongjiang-lab/index.html',
    'public/k1-k12/human-body/index.html',
    'public/k1-k12/human-body/zh/index.html',
    'public/world-history/index.html',
    'public/china-map/index.html',
    'public/jiangshan-map/index.html',
    'public/ai-quests/intl/zh_cn/index.html',
  ]) {
    const html = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.match(html, /\/js\/owner-auth-gate\.js/, `Expected ${rel} to include /js/owner-auth-gate.js`);
  }
});
