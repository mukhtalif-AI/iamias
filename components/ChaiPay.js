'use client';
// "Support us": pick an amount, then pay by UPI (QR, app button, or copy the UPI ID).
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import CopyText from './CopyText';

const CHIPS = [[50, 'A small thanks'], [100, 'Helps a lot'], [1000, 'Backs the team']];
const QR_LIMIT = 2000; // personal UPI QR scans are capped at ₹2,000

export default function ChaiPay({ upi, name, note }) {
  const [amt, setAmt] = useState(50);
  const [custom, setCustom] = useState('');
  const value = custom ? Math.max(1, Math.floor(+custom) || 0) : amt;
  const link = useMemo(() => {
    const q = new URLSearchParams({ pa: upi, pn: name, cu: 'INR', tn: note });
    if (value > 0) q.set('am', String(value));
    return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
  }, [upi, name, note, value]);
  const svg = useMemo(() => { const qr = qrcode(0, 'M'); qr.addData(link); qr.make(); return qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); }, [link]);
  const big = value > QR_LIMIT;
  return (
    <div className="chai">
      <div className="chai-chips" role="radiogroup" aria-label="Amount">
        {CHIPS.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={!custom && amt === v} className={!custom && amt === v ? 'on' : ''} onClick={() => { setAmt(v); setCustom(''); }}>
            <b>₹{v}</b><small>{l}</small>
          </button>
        ))}
        <label className={`chai-custom ${custom ? 'on' : ''}`}><span>₹</span><input inputMode="numeric" pattern="[0-9]*" placeholder="Other" value={custom} onChange={e => setCustom(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="Other amount in rupees" /></label>
      </div>
      {!big && <div className="sup-qr" role="img" aria-label={`UPI QR code for ₹${value}`} dangerouslySetInnerHTML={{ __html: svg }} />}
      {big && <p className="chai-big">Thank you! UPI QR codes stop at ₹2,000, so for ₹{value.toLocaleString('en-IN')} copy the UPI ID below into your UPI app and enter the amount there.</p>}
      <a className="btn primary sup-pay" href={link}>Pay ₹{value.toLocaleString('en-IN')} with a UPI app</a>
      <p className="sup-id">UPI ID: <CopyText text={upi} /></p>
      <p className="small muted">Scan with any UPI app, or copy the UPI ID.</p>
    </div>
  );
}
