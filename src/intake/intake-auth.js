// intake-auth.js - Founder login for the intake page (intake.html).
//
// Founders get their own token under their own localStorage key. This module
// never reads or writes the advisor keys (noblereach_access_token /
// noblereach_user_role), so a founder session on a shared computer cannot
// replace an advisor's session in the RL Tool or the Qualification Tool.
//
// The proxy only issues a 'founder' token when the login says app=intake, and
// the advisor login (src/auth.js) rejects founder tokens.
//
// Login and verify go by POST (proxy-client.postJSON), so the access code and
// the token never travel in a URL (plan 2026-12-11).

import { postJSON } from '../proxy-client.js';

const TOKEN_KEY = 'nr_founder_access_token';
const ROLE_KEY = 'nr_founder_role';

// The founder password, or the internal password for staff testing.
const INTAKE_ROLES = ['founder', 'internal'];

// Shown for any login the proxy turns down, whatever error text it sends.
const WRONG_CODE = "That access code didn't match. Check your invitation; capital letters matter.";

// The role this page load is working under: the one the proxy verified (or
// issued at login). Only when the proxy can't be reached does it fall back to
// the stored role. The staff view reads this, never localStorage directly.
let sessionRole = null;
// The token, kept in memory too, so a browser that refuses storage still has a
// session until the page is closed.
let sessionToken = '';

function storedRole() {
  try { return localStorage.getItem(ROLE_KEY) || ''; } catch (e) { return ''; }
}

export const IntakeAuth = {
  getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || sessionToken; } catch (e) { return sessionToken; }
  },

  /**
   * True when NobleReach staff signed in with the internal password. Staff
   * see the reviewer result and pre-call brief on the thank-you screen.
   * Reflects the role the proxy verified in this page load, not the stored value.
   */
  isStaff() {
    return sessionRole === 'internal';
  },

  clear() {
    sessionRole = null;
    sessionToken = '';
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ROLE_KEY);
    } catch (e) { /* storage unavailable */ }
  },

  /**
   * True when a valid founder (or staff) session exists.
   * Offline grace: if the proxy can't be reached, a stored token is accepted.
   */
  async checkAccess() {
    const token = this.getToken();
    if (!token) { sessionRole = null; return false; }
    let result;
    try {
      result = await postJSON({ action: 'verify', token }, { timeoutMs: 20000 });
      // A reply that isn't a verify answer (a proxy that doesn't take verify by
      // POST, an error page) is no verdict on the token: treat it as unreachable.
      if (!result || typeof result.valid !== 'boolean') throw new Error((result && result.error) || 'no verify answer');
    } catch (e) {
      console.warn('[Intake] Verify failed, allowing cached access:', e.message);
      const role = storedRole();
      sessionRole = INTAKE_ROLES.includes(role) ? role : null;
      return sessionRole != null;
    }
    if (result.valid && INTAKE_ROLES.includes(result.role)) {
      sessionRole = result.role;
      try { localStorage.setItem(ROLE_KEY, result.role); } catch (e) { /* storage unavailable */ }
      return true;
    }
    this.clear();
    return false;
  },

  /**
   * Returns { success, error? }.
   */
  async login(password) {
    let data;
    try {
      data = await postJSON({ action: 'auth', password, app: 'intake' });
      // A proxy that doesn't take logins by POST isn't saying the code is wrong.
      if (!data || /^Unknown action/.test(String(data.error || ''))) throw new Error('no login answer');
    } catch (e) {
      return { success: false, error: 'Unable to connect. Please try again.' };
    }
    if (data && data.success && data.token && INTAKE_ROLES.includes(data.role)) {
      sessionRole = data.role;
      sessionToken = data.token;
      try {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(ROLE_KEY, data.role);
      } catch (e) { /* storage unavailable: the session lasts until the page is closed */ }
      return { success: true };
    }
    return { success: false, error: WRONG_CODE };
  }
};
