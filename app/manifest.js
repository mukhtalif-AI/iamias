import { IS_PUBLIC, SITE_NAME } from '../lib/siteMode';
// Install-to-home-screen details (public site). Served at /manifest.webmanifest.
export default function manifest() {
  return {
    name: SITE_NAME, short_name: SITE_NAME.length > 12 ? 'UPSC' : SITE_NAME,
    description: 'Free UPSC CSE notes and practice, works on any phone, even offline.',
    start_url: '/', display: 'standalone', background_color: '#f7f9fa', theme_color: '#0d7480',
    icons: IS_PUBLIC
      ? [{ src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/brand/icon.svg', sizes: 'any', type: 'image/svg+xml' }]
      : [],
  };
}
