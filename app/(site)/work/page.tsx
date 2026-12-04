import type { Metadata } from 'next';
import { WorkFolders } from '@/components/WorkFolders';
import { CATEGORIES } from '@/content/works';
import { ALL_WORK } from '@/lib/media';
import './folders.css';

export const metadata: Metadata = {
  title: 'Work',
  description: 'Campaigns, brand content, YouTube, AI-led ads and set design by Ishant Chauhan.',
  alternates: { canonical: '/work' },
};

// One folder per category, in order. An empty category has no folder.
const FOLDERS = CATEGORIES.map((c) => ({ ...c, items: ALL_WORK.filter((w) => w.category === c.id) })).filter((f) => f.items.length > 0);

export default function WorkPage() {
  return (
    <div className="container section-tight">
      <header className="sec-head">
        <h1 className="px t-1">All work</h1>
        <p className="muted lede">Open a folder, then tap anything to play it.</p>
      </header>
      <WorkFolders folders={FOLDERS} />
      {/* Without script nothing can open a folder, so everything is already out on the table. */}
      <noscript>
        <style>{'.wf-files,.wf-grid{display:grid!important}.wf-grid{margin-bottom:48px!important}.wf-bar{display:none!important}'}</style>
      </noscript>
    </div>
  );
}
