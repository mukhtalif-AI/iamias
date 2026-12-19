/** @type {import('next').NextConfig} */
const PUBLIC = process.env.NEXT_PUBLIC_SITE_MODE === 'public';

const nextConfig = {
  // PC: notes are read from the notes folder at request time.
  // Public: notes are bundled into ./content before the build (scripts/bundle-notes.mjs) and shipped with every server function.
  turbopack: { root: import.meta.dirname },
  devIndicators: false,
  ...(PUBLIC && {
    outputFileTracingIncludes: { '/**': ['./content/**/*', './data/**/*'] },
    // Server functions never read these (static files are served by the host), so keep them out of each function.
    outputFileTracingExcludes: { '/**': ['./public/**/*', './scripts/**/*', './supabase/**/*', './package-lock.json'] },
    poweredByHeader: false,
    async headers() {
      return [{
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      }];
    },
  }),
};
export default nextConfig;
