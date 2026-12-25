// Single source of truth for site owner authentication across Astro pages and standalone education apps.

export const SUPABASE_PROJECT_URL = 'https://wsryruizqwowvoazfkqm.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndzcnlydWl6cXdvd3ZvYXpma3FtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgxNTY0MjcsImV4cCI6MjA5MzczMjQyN30.TCUOHmjblTYxl6CwsJsreCYIk_Y3yKx6f3CMJMRiOnI';

export const OWNER_IDENTIFIERS = Object.freeze({
  githubLogins: Object.freeze(['tanglei168']),
  githubProviderIds: Object.freeze(['14051269']),
  emails: Object.freeze(['shtangzenglei@gmail.com']),
});

function norm(val) {
  return typeof val === 'string' ? val.trim().toLowerCase() : '';
}

function normId(val) {
  return val === null || val === undefined ? '' : String(val).trim();
}

function matchesGithubIdentityData(idObj, data = {}) {
  const pid = normId(idObj?.id || idObj?.provider_id || data?.provider_id || data?.sub);
  if (pid && OWNER_IDENTIFIERS.githubProviderIds.includes(pid)) {
    return true;
  }
  const login = norm(data?.user_name || data?.preferred_username || data?.login);
  if (login && OWNER_IDENTIFIERS.githubLogins.includes(login)) {
    return true;
  }
  return false;
}

function matchesVerifiedEmailData(emailVal, verifiedFlag) {
  const email = norm(emailVal);
  if (!email || !OWNER_IDENTIFIERS.emails.includes(email)) return false;
  return Boolean(verifiedFlag);
}

/**
 * Strictly determines whether a Supabase Auth user object belongs to the site owner.
 * Rejects guests (null) and any other authenticated GitHub/Google/email user.
 */
export function isOwnerUser(user) {
  if (!user || typeof user !== 'object') return false;

  const identities = Array.isArray(user.identities) ? user.identities : [];
  for (const ident of identities) {
    if (!ident || typeof ident !== 'object') continue;
    const provider = norm(ident.provider);
    const data = ident.identity_data && typeof ident.identity_data === 'object' ? ident.identity_data : {};
    if (provider === 'github' && matchesGithubIdentityData(ident, data)) {
      return true;
    }
    if ((provider === 'google' || provider === 'github') && data.email) {
      if (matchesVerifiedEmailData(data.email, data.email_verified !== false)) {
        return true;
      }
    }
  }

  const appMeta = user.app_metadata && typeof user.app_metadata === 'object' ? user.app_metadata : {};
  const userMeta = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
  const primaryProvider = norm(appMeta.provider);
  const providers = Array.isArray(appMeta.providers) ? appMeta.providers.map(norm) : [];
  const hasGithubProvider = primaryProvider === 'github' || providers.includes('github');
  const hasOAuthProvider =
    hasGithubProvider || primaryProvider === 'google' || providers.includes('google');

  if (hasGithubProvider && matchesGithubIdentityData(null, userMeta)) {
    return true;
  }

  const confirmedEmail = Boolean(
    user.email_confirmed_at ||
      user.confirmed_at ||
      (hasOAuthProvider && userMeta.email_verified !== false) ||
      userMeta.email_verified === true
  );
  if (matchesVerifiedEmailData(user.email || userMeta.email, confirmedEmail)) {
    return true;
  }

  return false;
}

/**
 * Human-readable display label for a logged-in user (e.g. when explaining lack of owner permission).
 */
export function describeAuthUser(user) {
  if (!user || typeof user !== 'object') return '未登录访客';
  const meta = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
  return (
    meta.user_name ||
    meta.preferred_username ||
    meta.full_name ||
    meta.name ||
    user.email ||
    '已登录访客'
  );
}

/**
 * Synchronizes visibility of all [data-owner-only] DOM elements in Astro pages.
 */
export function syncOwnerOnlyDom(isOwner) {
  if (typeof document === 'undefined') return;
  const allow = Boolean(isOwner);
  document.documentElement.dataset.ownerAuthed = allow ? 'true' : 'false';
  document.querySelectorAll('[data-owner-only]').forEach((el) => {
    if (allow) {
      el.removeAttribute('hidden');
      el.classList.remove('hidden');
    } else {
      el.setAttribute('hidden', '');
      el.classList.add('hidden');
    }
  });
}
