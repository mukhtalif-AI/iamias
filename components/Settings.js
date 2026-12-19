'use client';
import { useEffect, useState } from 'react';
import { exportAll, importAll, resetCards } from '../lib/progress';
import { Page, PageHead, Section, Tabs } from './ui';
import { SIZES, applyTextSize } from './TextSize';
import { Icon } from './Icon';
import TargetPicker from './TargetPicker';
import TrackingSetting from './TrackingSetting';
import ProfileAsk from './ProfileAsk';

function TextSizePicker() {
  const [v, setV] = useState(1);
  useEffect(() => { try { setV(+localStorage.getItem('upsc.textsize') || 1); } catch {} }, []);
  return <Tabs label="Reading text size" value={String(v)} items={[...SIZES].sort((a, b) => a.v - b.v).map(s => ({ id: String(s.v), label: s.label, onClick: () => { applyTextSize(s.v); setV(s.v); } }))} />;
}

export default function Settings({ exam }) {
  const [msg, setMsg] = useState('');
  const download = () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `upsc-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setMsg('Backup downloaded.');
  };
  const upload = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { importAll(await f.text()); setMsg('Progress restored from ' + f.name); }
    catch { setMsg('That file could not be read as a progress backup.'); }
  };
  return (
    <Page>
      <PageHead icon={<Icon name="settings" size={30} />} title="Settings" lead="Your target year, reading text size, and backups of your progress." />
      <Section title="Target attempt year" note="sets your plan's pace and countdowns">
        <TargetPicker exam={exam} compact />
      </Section>
      <Section title="Reading text size" note="for this device">
        <TextSizePicker />
      </Section>
      <TrackingSetting />
      <ProfileAsk settings />
      <Section title="Backup progress">
        <p className="muted">Your progress lives in this browser. Download a backup to move it.</p>
      <div className="row wrap">
        <button className="primary" onClick={download}>Download backup</button>
        <label className="btn">Restore from backup<input type="file" accept="application/json" onChange={upload} hidden /></label>
        <button onClick={() => { if (confirm('Reset all flashcard schedules? Study status stays.')) { resetCards(); setMsg('Flashcard schedule reset.'); } }}>Reset flashcards</button>
      </div>
      {msg && <p className="ok">{msg}</p>}
      </Section>
    </Page>
  );
}
