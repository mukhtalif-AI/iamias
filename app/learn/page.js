import { permanentRedirect } from 'next/navigation';

// Learn and Dashboard became one home page, "Today" (/).
export default function Learn() { permanentRedirect('/'); }
