// Which kind of site this build is.
//   pc     (default): the home-PC site. Reads notes live from NOTES_DIR, keeps progress, notes and
//                     doubts in files beside the notes, has the updater, note checker and PYQ reader.
//   public          : the internet site. Notes are bundled at build time, reading is open to all,
//                     progress stays in the browser and syncs to the visitor's own account when signed in.
// Set at build time with NEXT_PUBLIC_SITE_MODE=public (see DEPLOY.md). Unset = pc, exactly as before.
export const SITE_MODE = process.env.NEXT_PUBLIC_SITE_MODE === 'public' ? 'public' : 'pc';
export const IS_PUBLIC = SITE_MODE === 'public';

// Paths that only make sense on the home PC. The public build hides them (404).
export const PC_ONLY_PAGES = ['/checker', '/pyq'];          // /pyq/questions stays: it is question text, not PDFs
export const isPcOnlyPage = p => PC_ONLY_PAGES.some(x => p === x);

// For PC-only API routes: answer 404 on the public build (the browser store in lib/publicApi.js
// handles /api/progress, /api/mynotes and /api/doubts there instead).
export const pcOnlyResponse = () => new Response('Not available on the public site', { status: 404 });

// Copy guard on the public site (components/CopyGuard.js). OFF by default (user, 2026-12-18:
// "build it without these, we will think about that later"). Turn on with NEXT_PUBLIC_COPY_GUARD=on.
export const COPY_GUARD = IS_PUBLIC && process.env.NEXT_PUBLIC_COPY_GUARD === 'on';

// Site name (public build sets NEXT_PUBLIC_SITE_NAME=IAMIAS; the PC site keeps "Mission UPSC 2027").
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || (IS_PUBLIC ? 'IAMIAS' : 'Mission UPSC 2027');
export const SITE_SHORT = SITE_NAME.replace(/\s*\d{4}$/, '');

// Donations (public site only): shown only when a UPI ID is configured. No pop-ups, no nags:
// one Donate button in the top bar, a footer link and the /support page.
export const UPI_ID = IS_PUBLIC ? (process.env.NEXT_PUBLIC_UPI_ID || '').trim() : '';
export const UPI_NAME = (process.env.NEXT_PUBLIC_UPI_NAME || SITE_NAME).trim();
export const SHOW_DONATE = !!UPI_ID;
