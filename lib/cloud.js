'use client';
// Accounts and cloud sync for the PUBLIC site only (lib/siteMode.js). Never loaded on the PC site.
//
// Supabase does sign-in (Google, or a 6-digit code by email) and keeps one small table per user:
// user_kv(user_id, key, value, ts), the same upsc.* records the PC keeps in _data/progress.json.
// Row-level security means a signed-in visitor can only ever read and write their own rows
// (supabase/schema.sql). The Supabase library is loaded only when it is needed, so visitors
// who just read never download it.
//
// Settings (public, safe to ship in the browser; set in the hosting dashboard, see DEPLOY.md):
//   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (the "publishable" key, never the service key)

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const cloudConfigured = !!(URL_ && KEY);

let clientP = null;
export function client() {
  if (!cloudConfigured) return Promise.resolve(null);
  if (!clientP) {
    clientP = import('@supabase/supabase-js').then(({ createClient }) => {
      const c = createClient(URL_, KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      c.auth.onAuthStateChange((event, session) => setUser(session?.user || null, event));
      return c;
    });
  }
  return clientP;
}

// ---- who is signed in (readable without loading the library) ----
// supabase-js keeps the session in localStorage as sb-<project>-auth-token; reading it lets every page
// show "signed in" instantly and skip loading the library for visitors who never signed in.
function storedUser() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!/^sb-.+-auth-token$/.test(k)) continue;
      const s = JSON.parse(localStorage.getItem(k) || 'null');
      const u = s?.user || s?.currentSession?.user;
      if (u?.id) return u;
    }
  } catch {}
  return null;
}
let user, userKnown = false;
const listeners = new Set();
function setUser(u, event) {
  const before = user?.id || null;
  user = u ? { id: u.id, email: u.email || '', provider: u.app_metadata?.provider || 'email' } : null;
  userKnown = true;
  if ((user?.id || null) !== before || event === 'SIGNED_OUT') listeners.forEach(f => f(user, event));
}
export function currentUser() {
  if (!userKnown && typeof window !== 'undefined') { const u = storedUser(); user = u ? { id: u.id, email: u.email || '', provider: u.app_metadata?.provider || 'email' } : null; userKnown = true; }
  return user;
}
export function onUser(f) { listeners.add(f); return () => listeners.delete(f); }
// Wakes the library when a session is stored (so tokens refresh) or when we come back from Google.
export async function startAuth() {
  if (!cloudConfigured || typeof window === 'undefined') return null;
  const back = /[?&]code=/.test(location.search) || /access_token=/.test(location.hash);
  if (!currentUser() && !back) return null;
  const c = await client();
  const { data } = await c.auth.getSession();
  setUser(data.session?.user || null, back && data.session ? 'SIGNED_IN' : undefined);
  if (back) history.replaceState(null, '', location.pathname);
  return user;
}

// ---- signing in and out ----
export async function signInWithGoogle(next = '/account') {
  const c = await client(); if (!c) throw new Error('Sign-in is not set up on this site yet');
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + next } });
  if (error) throw error;
}
// Google's own "Sign in with Google" button (Identity Services) hands us an ID token, so Google's
// screen names this site instead of the auth server. The raw nonce goes to Supabase, its SHA-256 to Google.
export async function signInWithGoogleToken(credential, nonce) {
  const c = await client(); if (!c) throw new Error('Sign-in is not set up on this site yet');
  const { data, error } = await c.auth.signInWithIdToken({ provider: 'google', token: credential, nonce });
  if (error) { logSecurity('signin_failed', { detail: 'google: ' + error.message }); throw error; }
  setUser(data.user || data.session?.user || null, 'SIGNED_IN');
  logSecurity(signinKind(data.user), { detail: 'google' });
  return user;
}
export async function sendEmailCode(email) {
  const c = await client(); if (!c) throw new Error('Sign-in is not set up on this site yet');
  const { error } = await c.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  logSecurity('code_sent', { email: email.trim(), detail: error ? 'failed: ' + error.message : null });
  if (error) throw error;
}
export async function verifyEmailCode(email, code) {
  const c = await client();
  const { data, error } = await c.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s+/g, ''), type: 'email' });
  if (error) { logSecurity('signin_failed', { email: email.trim(), detail: error.message }); throw error; }
  setUser(data.user || data.session?.user || null, 'SIGNED_IN');
  logSecurity(signinKind(data.user), { detail: 'email code' });
  return user;
}
export async function signOut() {
  const c = await client();
  if (c && currentUser()) await logSecurity('signout');
  if (c) await c.auth.signOut({ scope: 'local' }).catch(() => {});
  setPending(null);
  setUser(null, 'SIGNED_OUT');
}
// "Delete my account" = 30-day grace (supabase/soft-delete.sql): the server marks the account, hides and
// freezes its records at once and erases them after 30 days. Signing in again before then offers Restore.
let pendingDel = null; const delListeners = new Set();
const setPending = d => { pendingDel = d || null; delListeners.forEach(f => f(pendingDel)); };
export const deletionPending = () => pendingDel;
export function onDeletion(f) { delListeners.add(f); return () => delListeners.delete(f); }
export async function deleteAccount() {
  const c = await client();
  await logSecurity('account_deleted');
  const { data, error } = await c.rpc('delete_my_account');
  if (error) throw error;
  await signOut();
  return data; // the date it will be erased
}
// null when the account is normal, else the date it will be erased. Sync stays off while it is set.
export async function myDeletion() {
  const c = await client(); if (!c || !currentUser()) return null;
  const { data, error } = await c.rpc('my_deletion');
  if (error) { if (missingFn(error)) setSoft(false); return null; }
  setSoft(true); setPending(data);
  return pendingDel;
}
// Is the 30-day grace live on the server (supabase/soft-delete.sql pasted)? Until it is, delete_my_account
// still erases at once, so the site must say so. Missing function = PostgREST PGRST202 / "could not find the function";
// any other answer (a date, null, or "permission denied" for visitors) means it exists.
const missingFn = e => e?.code === 'PGRST202' || /could not find the function/i.test(e?.message || '');
let soft = null; const softListeners = new Set();
function setSoft(v) { soft = v; try { sessionStorage.setItem('upsc.softdel', v ? '1' : '0'); } catch {} softListeners.forEach(f => f(v)); }
export async function softDeleteAvailable() {
  if (soft !== null) return soft;
  try { const v = sessionStorage.getItem('upsc.softdel'); if (v) return (soft = v === '1'); } catch {}
  const c = await client(); if (!c) return false;
  const { error } = await c.rpc('my_deletion');
  setSoft(!missingFn(error));
  return soft;
}
export async function restoreAccount() {
  const c = await client();
  const { error } = await c.rpc('restore_my_account');
  if (error) throw error;
  setPending(null);
  await logSecurity('account_restored');
}

// ---- security log (supabase/owner.sql: log_security) ----
// Sign-ins, sign-ups, sign-outs and failed codes go to the owner-only security log; the database adds the
// caller's IP and browser and keeps them 180 days (Privacy Policy, section 4). Never blocks sign-in.
async function logSecurity(kind, { email, detail } = {}) {
  try {
    const c = await client(); if (!c) return;
    await c.rpc('log_security', { kind, email: email || null, detail: detail ? String(detail).slice(0, 200) : null });
  } catch {}
}
// An account made in the last 2 minutes = a sign-up rather than a sign-in.
const signinKind = u => (u?.created_at && Date.now() - new Date(u.created_at).getTime() < 120000 ? 'signup' : 'signin');

// ---- the records ----
// Same shapes as /api/progress on the PC: { key: { value, ts } }.
export async function pullKeys() {
  const c = await client(); if (!c || !currentUser() || pendingDel) return null;
  const { data, error } = await c.from('user_kv').select('key,value,ts');
  if (error) throw error;
  return Object.fromEntries((data || []).map(r => [r.key, { value: r.value, ts: Number(r.ts) }]));
}
export async function pushChanges(changes) {
  const c = await client(); if (!c || !currentUser() || pendingDel) return null;
  const rows = Object.entries(changes).map(([key, ch]) => ({ key, value: ch.value ?? null, ts: Math.round(ch.ts) }));
  if (!rows.length) return {};
  const { error } = await c.rpc('put_kv', { rows });  // newer ts wins, per key, checked on the server
  if (error) throw error;
  return {};
}
