import type { Metadata } from 'next';
import { WorkFolders, type Folder } from '@/components/WorkFolders';
import { CATEGORIES } from '@/content/works';
import { ALL_WORK } from '@/lib/media';
import './folders.css';

export const metadata: Metadata = {
  title: 'Work',
  description: 'Campaigns, brand content, YouTube, AI-led ads and set design by Ishant Chauhan.',
  alternates: { canonical: '/work' },
};

// One folder per category, in order. An empty category has no folder.
const KINDS: Folder[] = CATEGORIES.map((c) => ({ ...c, items: ALL_WORK.filter((w) => w.category === c.id) })).filter((f) => f.items.length > 0);

// The last folder has everything, dealt out one of each kind at a time, so it doesn't start as a copy of the first.
const rounds = Math.max(0, ...KINDS.map((f) => f.items.length));
const everything = Array.from({ length: rounds }, (_, n) => KINDS.flatMap((f) => f.items[n] ?? [])).flat();
const FOLDERS: Folder[] = [...KINDS, { id: 'all', label: 'All', items: everything, copies: true }];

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
        <style>{'.wf-files,.wf-grid{display:grid!important}.wf-grid{margin-bottom:48px!important}.wf-shut,.wf-grid:empty{display:none!important}'}</style>
      </noscript>
    </div>
  );
}
