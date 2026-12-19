'use client';
// Settings > "Usage statistics" (public site only): lets a visitor turn the tracker off on this device.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IS_PUBLIC } from '../lib/siteMode';
import { trackingOff, setTrackingOff } from '../lib/track';
import { Section, Tabs } from './ui';

export default function TrackingSetting() {
  const [off, setOff] = useState(null);
  useEffect(() => { setOff(trackingOff()); }, []);
  if (!IS_PUBLIC || off === null) return null;
  const forced = (typeof navigator !== 'undefined' && (navigator.globalPrivacyControl || navigator.doNotTrack === '1'));
  return (
    <Section title="Usage statistics" note="for this device">
      <p className="muted">Helps us see how the site is used so we can make it better. <Link href="/privacy">Privacy Policy</Link>.</p>
      {forced
        ? <p className="muted">Off on this device, because your browser asks sites not to track.</p>
        : <Tabs label="Usage statistics" value={off ? 'off' : 'on'} items={[
            { id: 'on', label: 'On', onClick: () => { setTrackingOff(false); setOff(false); } },
            { id: 'off', label: 'Off', onClick: () => { setTrackingOff(true); setOff(true); } },
          ]} />}
    </Section>
  );
}
