'use client';
// PUBLIC site only: sign in, see what is saved, sign out, download or delete your data.
// Reading never needs an account. An account only keeps your progress safe and on every device.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Section, Stack, Row } from './ui';
import { cloudConfigured, currentUser, onUser, signInWithGoogle, signInWithGoogleToken, sendEmailCode, verifyEmailCode, signOut, deleteAccount, deletionPending, onDeletion, restoreAccount, softDeleteAvailable } from '../lib/cloud';
import { leave, onStatus, syncable, rejoin } from '../lib/sync';
import { Icon } from './Icon';

function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email'); // email -> code
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async (f) => { setBusy(true); setMsg(''); try { await f(); } catch (e) { setMsg(e?.message || 'Something went wrong. Please try again.'); } setBusy(false); };

  if (!cloudConfigured) return <div className="auth-card"><p>Accounts are not switched on for this copy of the site yet. Your progress is still saved on this device.</p></div>;
  const google = process.env.NEXT_PUBLIC_AUTH_GOOGLE === 'on';
  return (
    <div className="auth-card">
      <Logo />
      {step === 'email' ? <>
        <h1 className="auth-title">Sign in to save your progress</h1>
        <p className="auth-sub">Create a free account or sign in. No password required.</p>
        {google && <>
          <GoogleSignIn busy={busy} run={run} />
          <div className="auth-or" role="separator"><span>or use your email</span></div>
        </>}
        <form className="auth-form" noValidate onSubmit={e => { e.preventDefault(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMsg('Enter your email address first, like name@gmail.com.'); return; } run(async () => { await sendEmailCode(email.trim()); setStep('code'); }); }}>
          <label htmlFor="acct-email" className="auth-label">Email address</label>
          <input id="acct-email" className="auth-inp" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="primary auth-btn" disabled={busy}>{busy ? 'Sending…' : 'Continue with email'}</button>
        </form>
      </> : <>
        <h1 className="auth-title">Check your email</h1>
        <p className="auth-sub">Enter the 6-digit code sent to <b>{email}</b>. It may take up to a minute to arrive.</p>
        <form className="auth-form" onSubmit={e => { e.preventDefault(); run(() => verifyEmailCode(email, code)); }}>
          <label htmlFor="acct-code" className="auth-label">6-digit code</label>
          <input id="acct-code" className="auth-inp auth-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required placeholder="••••••" value={code} onChange={e => setCode(e.target.value)} autoFocus />
          <button className="primary auth-btn" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
        </form>
        <p className="auth-hint">Not in your inbox? Check your Spam folder and mark the message &lsquo;Not spam&rsquo; so future codes arrive directly.</p>
        <button type="button" className="linkish auth-back" onClick={() => { setStep('email'); setCode(''); }}>← Use a different email</button>
      </>}
      {msg && <p className="acct-err" role="alert">{msg}</p>}
      <p className="auth-fine">Free with or without an account. By continuing, you agree to our <Link href="/terms">Terms of Use</Link> and acknowledge our <Link href="/privacy">Privacy Policy</Link>.</p>
    </div>
  );
}

// Google Identity Services button when a client ID is set; the redirect flow stays as the fallback
// (no client ID, script blocked, or slow network). The script loads only here, on the sign-in card.
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    const t = setTimeout(() => fail(new Error('timeout')), 8000);
    s.onload = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); fail(new Error('blocked')); };
    document.head.appendChild(s);
  });
}
function GoogleSignIn({ busy, run }) {
  const box = useRef(null);
  const runRef = useRef(run); runRef.current = run;
  const [mode, setMode] = useState(GOOGLE_CLIENT_ID ? 'loading' : 'redirect');
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let live = true, onResize = null, ro = null;
    (async () => {
      try {
        await loadGsi();
        const raw = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
        const hashed = await sha256hex(raw);
        if (!live || !box.current) return;
        window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, nonce: hashed, use_fedcm_for_prompt: true, callback: r => runRef.current(() => signInWithGoogleToken(r.credential, raw)) });
        let lastW = 0;
        const draw = () => {
          // Google draws its button a few px wider than asked: size it from the box itself, with a margin, so it never clips
          const w = Math.floor(Math.min(400, Math.max(200, (box.current?.clientWidth || 280) - 8)));
          if (!box.current || w === lastW) return; lastW = w; box.current.innerHTML = '';
          window.google.accounts.id.renderButton(box.current, { type: 'standard', theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width: w });
        };
        draw(); setMode('gsi');
        let t = 0; onResize = () => { clearTimeout(t); t = setTimeout(draw, 150); };
        window.addEventListener('resize', onResize);
        if (window.ResizeObserver && box.current) { ro = new ResizeObserver(() => draw()); ro.observe(box.current); }
      } catch { if (live) setMode('redirect'); }
    })();
    return () => { live = false; if (ro) ro.disconnect(); if (onResize) window.removeEventListener('resize', onResize); };
  }, []);
  return <>
    {GOOGLE_CLIENT_ID && <div ref={box} className="auth-gsi" hidden={mode !== 'gsi'} />}
    {mode === 'loading' && <div className="auth-google auth-gsi-wait" aria-hidden><GoogleG /> Continue with Google</div>}
    {mode === 'redirect' && <button className="auth-google" disabled={busy} onClick={() => run(() => signInWithGoogle('/account'))}><GoogleG /> Continue with Google</button>}
  </>;
}

function Logo() {
  return <span className="auth-logo"><img className="brand-logo light" src="/brand/logo.svg" width="172" height="40" alt="IAMIAS" /><img className="brand-logo dark" src="/brand/logo-dark.svg" width="172" height="40" alt="IAMIAS" /></span>;
}
function GoogleG() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;
}

const PERKS = [
  ['phone', 'Sync across devices', 'Continue on any phone or computer, exactly where you left off.'],
  ['shield', 'Never lose progress', 'Your work stays safe even if you clear your browser or change phones.'],
  ['chart', 'Everything in one place', 'Chapters, scores, notes and doubts.'],
];

const longDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
// Signed in to an account that is set to be deleted: nothing syncs until the person picks one.
function PendingDelete({ user, when }) {
  const [busy, setBusy] = useState(false);
  const restore = async () => { setBusy(true); try { await restoreAccount(); await rejoin(); } catch (e) { alert(e?.message || 'Could not restore. Please try again.'); } setBusy(false); };
  const keep = async () => { setBusy(true); await signOut(); leave({ clearDevice: false }); setBusy(false); };
  return (
    <div className="acct-in">
      <div className="auth-card acct-profile">
        <Logo />
        <p><b>{user.email}</b></p>
        <p>Your account is set to be deleted on <b>{longDate(when)}</b>.</p>
        <Row><button className="primary" disabled={busy} onClick={restore}>Restore account</button><button disabled={busy} onClick={keep}>Keep it deleted</button></Row>
      </div>
    </div>
  );
}

function SignedIn({ user }) {
  const [status, setStatus] = useState('starting');
  const [pending, setPendingDel] = useState(deletionPending());
  useEffect(() => onDeletion(setPendingDel), []);
  const [soft, setSoftDel] = useState(false);
  useEffect(() => { softDeleteAvailable().then(setSoftDel).catch(() => {}); }, []);
  
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [wipe, setWipe] = useState(false);
  useEffect(() => onStatus(setStatus), []);
  // signing out never removes progress; clearing this device is a separate, deliberate choice for shared computers
  const out = async (clearDevice = false) => { setBusy(true); await signOut(); leave({ clearDevice }); setBusy(false); };
  const download = () => {
    const data = {};
    for (const k of Object.keys(localStorage)) if (syncable(k)) data[k] = localStorage.getItem(k);
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), email: user.email, records: data }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'iamias-my-data.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  const del = async () => { setBusy(true); try { await deleteAccount(); leave({ clearDevice: true }); } catch (e) { alert(e?.message || 'Could not delete. Please try again.'); } setBusy(false); };
  if (pending) return <PendingDelete user={user} when={pending} />;
  return (
    <div className="acct-in">
      <div className="auth-card acct-profile">
        <Logo />
        <div className="acct-who">
          <span className="acct-avatar" aria-hidden>{(user.email || '?')[0].toUpperCase()}</span>
          <span><b>{user.email}</b><small>{user.provider === 'google' ? 'Signed in with Google' : 'Signed in with email'}</small></span>
        </div>
        <Stack>
          <p className="muted">{status === 'synced' ? '● All your progress, highlights, notes, doubts and test results are synced to this account.' : status === 'offline' ? '○ You are offline. Changes are saved on this device and will sync when you reconnect.' : '○ Syncing…'}</p>
          <p className="muted small">Sign in with this account on any device to continue where you left off.</p>
        </Stack>
      </div>
      <Section title="Account">
        <Stack>
          <Row><button disabled={busy} onClick={() => out(false)}>Sign out</button></Row>
          <p className="muted small">Signing out keeps all your progress on this device.</p>
        </Stack>
      </Section>
      <Section title="Your data">
        <Stack>
          <Row><button onClick={download}>Download my data</button></Row>
          <details className="acct-more">
            <summary>Remove my progress from this device</summary>
            <p className="muted small">For shared or public computers. This clears your study records from this browser and signs you out here. Everything stays safe in your account.</p>
            <Row>{wipe
              ? <><button disabled={busy} onClick={() => out(true)}>Yes, remove from this device</button><button onClick={() => setWipe(false)}>Cancel</button></>
              : <button onClick={() => setWipe(true)}>Remove from this device</button>}</Row>
          </details>
          <details className="acct-more">
            <summary>Delete account</summary>
            <p className="muted small">{soft ? 'Your account and study records are hidden at once and erased for good after 30 days. Sign in again before then to restore it.' : 'This erases your email address and all study records from your account, and cannot be undone.'}</p>
            <Row>
              <label className="sr-only" htmlFor="acct-del">Type DELETE to confirm</label>
              <input id="acct-del" className="inp acct-inp" placeholder="Type DELETE to confirm" value={confirm} onChange={e => setConfirm(e.target.value)} />
              <button disabled={busy || confirm !== 'DELETE'} onClick={del}>Delete my account</button>
            </Row>
          </details>
        </Stack>
      </Section>
    </div>
  );
}

export default function AccountPage() {
  const [u, setU] = useState(undefined);
  useEffect(() => { setU(currentUser()); return onUser(setU); }, []);
  if (u === undefined) return <div className="auth-wrap"><div className="auth-card auth-skel" aria-hidden /></div>;
  if (u) return <SignedIn user={u} />;
  return (
    <div className="auth-wrap">
      <SignIn />
      <section className="auth-pitch" aria-labelledby="why-h">
        <p className="auth-kicker">Why create an account</p>
        <h2 id="why-h">Your preparation, saved securely and available everywhere.</h2>
        <ul className="auth-perks">
          {PERKS.map(([i, t, d]) => <li key={t}><span className="auth-perk-i" aria-hidden><Icon name={i} size={20} /></span><span><b>{t}</b><small>{d}</small></span></li>)}
        </ul>
        <p className="auth-free">✓ Free forever &nbsp; ✓ No advertising &nbsp; ✓ Your data is never sold</p>
      </section>
    </div>
  );
}
