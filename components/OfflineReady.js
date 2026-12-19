'use client';
// Registers public/sw.js for offline reading, only where browsers allow it (localhost / HTTPS).
import { useEffect } from 'react';
export default function OfflineReady() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
