'use client';
// Your placement result, kept with the rest of your progress (upsc.* keys sync to the PC).
import { useEffect, useState } from 'react';
export const PLACEMENT_KEY = 'upsc.placement.v1';
const EVT = 'upsc-placement-change';
export function readPlacement() {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem(PLACEMENT_KEY) || 'null'); } catch { return null; }
}
export function savePlacement(r) {
  try { localStorage.setItem(PLACEMENT_KEY, JSON.stringify(r)); } catch {}
  window.dispatchEvent(new Event(EVT));
}
// undefined while loading, null when there is no result yet
export function usePlacement() {
  const [v, setV] = useState(undefined);
  useEffect(() => {
    const on = () => setV(readPlacement());
    on();
    window.addEventListener(EVT, on); window.addEventListener('storage', on); window.addEventListener('upsc-synced', on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('storage', on); window.removeEventListener('upsc-synced', on); };
  }, []);
  return v;
}
