# Public website: how it is built and deployed

The same code makes two sites:

| | PC site (default) | Public site |
|---|---|---|
| Build flag | none | `NEXT_PUBLIC_SITE_MODE=public` |
| Notes | read live from `NOTES_DIR` (`D:\UPSC\UPSC_Calude`) | bundled into `./content` before the build |
| Progress, notepad, doubts | files beside the notes (`_data/progress.json`, `my-notes/`, `_data/doubts.json`) | the visitor's browser, synced to their own account when signed in |
| Sign-in | none | Google, or a 6-digit code by email (Supabase) |
| PC-only parts | updater, Update button, `/__update`, note checker, PYQ PDF reader and uploads | off: `/checker` is 404, `/pyq` goes to `/pyq/questions`, `/api/pyq/*`, `/api/progress`, `/api/mynotes`, `/api/doubts` are 404 on the server |
| Copy guard | none | built, OFF until `NEXT_PUBLIC_COPY_GUARD=on` (components/CopyGuard.js) |

With the flag unset, nothing changes for the PC: the updater, `start.bat` and the phone link work as before.

## Pieces
- `lib/siteMode.js`: the switch (`IS_PUBLIC`, `COPY_GUARD`, `pcOnlyResponse`).
- `scripts/bundle-notes.mjs`: copies the allowlisted notes into `./content` and scans them (personal info, copyright notices, named commercial sources). `--strict` stops on anything that must not go public. Private paths can be listed in `UPSC_Calude/_data/public-exclude.txt`.
- `lib/publicApi.js`: in the browser, answers `/api/mynotes`, `/api/doubts` (localStorage `upsc.mynotes.v1`, `upsc.doubts.v1`) and `/api/progress` (the account), so NotePad, Doubts and sync work unchanged.
- `lib/cloud.js`: Supabase sign-in and the `user_kv` table. The library is only downloaded once someone signs in.
- `lib/sync.js`: unchanged merge rules; adds `rejoin()` (merge this browser into the account after sign-in) and `leave()` (sign out, optionally clearing a shared device).
- `supabase/schema.sql`: the table, row-level security (each account sees only its own rows), `put_kv` (newer change wins, 5 MB per account), `delete_my_account`.
- `components/PublicBoot.js`, `AccountChip.js`, `AccountPage.js`, `PublicNotes.js`, `CopyGuard.js`; pages `/account`, `/privacy`.

## One-time setup (needs the owner's accounts: do not do this without their go-ahead)
1. **Supabase** (free plan): new project, region Mumbai (ap-south-1). SQL editor: run `supabase/schema.sql`.
   - Auth > Providers: Email on, Google on (client id/secret from Google Cloud console, OAuth consent screen "External", scopes email + profile only).
   - Google button on our own page (v53): set NEXT_PUBLIC_AUTH_GOOGLE=on and NEXT_PUBLIC_GOOGLE_CLIENT_ID=<web client id>. The site then uses Google Identity Services + signInWithIdToken (Google shows this site, not supabase.co). In Google Cloud add the site origin(s) to "Authorized JavaScript origins"; in Supabase add the same client id under Google > Client IDs and keep "Skip nonce checks" OFF. Without the client id, or if Google's script is blocked, it falls back to the redirect flow.
   - Auth > Email templates > Magic link: put `{{ .Token }}` in the body so the email carries a 6-digit code.
   - Auth > SMTP: a free sender (e.g. Brevo, 300 emails/day). The built-in sender only mails the project's own team, 2 per hour.
   - Auth > URL configuration: Site URL = the public address; add it to Redirect URLs (`https://<site>/account`).
2. **GitHub**: a private repository holding this source plus the bundled `content/` folder.
3. **Vercel** (Hobby, free): import the repository. Environment variables:
   - `NEXT_PUBLIC_SITE_MODE=public`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the publishable key; never the service-role key)
   - optional `NEXT_PUBLIC_CONTACT_EMAIL` (shown on /privacy)
   - Build command `npm run build` (the bundle is already committed, see below).

## Publishing notes (first time and every monthly current-affairs run)
On the PC, from the public repository folder:
```
node scripts/bundle-notes.mjs D:\UPSC\UPSC_Calude --strict
git add content && git commit -m "Notes update <date>" && git push
```
Vercel rebuilds on the push (about 2 minutes). The monthly current-affairs run adds one step at its end: run the two lines above after the notes are saved.

## Free-plan limits worth knowing (checked 2026-12-18)
- Supabase free: 50,000 monthly active users, 500 MB database, 5 GB egress, project pauses after 1 week with no activity. A typical student's records are 20-100 KB, so 500 MB holds roughly 5,000-25,000 active students. Pro is $25/month if it ever fills.
- Vercel Hobby: 1M function calls, 4 CPU-hours, 100 GB transfer a month; over the limit the feature stops until the 30 days pass. Hobby is meant for non-commercial use, which fits a free site with no ads.
- Phone OTP is left out: every SMS costs money and Indian SMS needs DLT registration.

## Testing a public build locally
```
node scripts/bundle-notes.mjs <notes folder>
NEXT_PUBLIC_SITE_MODE=public npm run build && NEXT_PUBLIC_SITE_MODE=public npx next start -p 3300
```
Without the Supabase variables the site works fully, with "Sign in" hidden and progress kept in the browser.

## "Buy us a chai" support page (optional, v48, renamed v50)
Set `NEXT_PUBLIC_UPI_ID` (for example `name@bank`) and optionally `NEXT_PUBLIC_UPI_NAME` (payee name shown on the page; defaults to the site name) in the host's environment, then redeploy. Without `NEXT_PUBLIC_UPI_ID` there is no Donate button, no footer link and /support returns 404. The PC site never shows it.
