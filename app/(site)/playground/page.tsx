import type { Metadata } from 'next';
import { LoopVideo } from '@/components/interactive';
import { PlaygroundMat, type Piece } from '@/components/PlaygroundMat';
import { ProjectList } from '@/components/ProjectList';
import { Polaroid } from '@/components/Polaroid';
import { SITE } from '@/content/site';
import { AI_PROJECTS } from '@/content/writing';
import { getAiProjects, summaryOf } from '@/lib/posts';
import { previewSrc, smallPosterSrc } from '@/lib/media';

export const metadata: Metadata = {
  title: 'Playground',
  description: 'Set designs, AI experiments, side projects and a few stupid ideas.',
  alternates: { canonical: '/playground' },
};

function Clip({ id, caption, r }: { id: string; caption: string; r: number }) {
  const src = previewSrc(id);
  if (!src) return null;
  return (
    <figure className="polaroid tape tape-blue" style={{ ['--r' as string]: `${r}deg`, width: 230 }}>
      <LoopVideo src={src} poster={smallPosterSrc(id)} label={caption} style={{ aspectRatio: '16 / 9' }} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** A photo on the mat: its width less the 10px frame, shrunk by the zoom phones and tablets get. */
const matSizes = (w: number) => `(max-width: 599px) ${Math.ceil((w - 20) * 0.68)}px, (max-width: 899px) ${Math.ceil((w - 20) * 0.85)}px, ${w - 20}px`;

export default function PlaygroundPage() {
  // The board has three spots for stupid ideas.
  const [idea1, idea2, idea3] = SITE.stupidIdeas;
  const idea = (key: string, it: typeof idea1 | undefined, x: number, y: number, m: Piece['m'], r: number, bg?: string): Piece[] =>
    it ? [{ key, x, y, m, node: <div className="note-card" style={{ ['--r' as string]: `${r}deg`, ...(bg ? { background: bg } : {}) }}><span className="label">stupid idea {it.n}</span>{it.text}</div> }] : [];
  // x/y: the wide board, four loose columns. m: phones and tablets, two columns.
  const pieces: Piece[] = [
    { key: 'ai-street', x: 2, y: 2, m: { x: 3, y: 1.5 }, node: <div style={{ width: 200 }}><Polaroid sizes={matSizes(200)} id="ai-me-street" alt="AI-made picture of Ishant in the street with a coffee" caption="AI me, on a coffee run" r={-6} tape="pink" /></div> },
    ...idea('note-1', idea1, 27, 3, { x: 3, y: 24.5 }, 3),
    { key: 'set-main', x: 51, y: 4, m: { x: 50, y: 2.5 }, node: <Clip id="set-main" caption="the main set" r={4} /> },
    ...idea('note-2', idea2, 76, 6, { x: 3, y: 61.5 }, -4, 'var(--blush)'),
    { key: 'set-gc', x: 26, y: 28, m: { x: 49, y: 17.5 }, node: <div style={{ width: 250 }}><Polaroid sizes={matSizes(250)} id="set-gc" alt="A set design for a video shoot" caption="set design" r={-2} tape="mint" /></div> },
    { key: 'set-9', x: 3, y: 44, m: { x: 50, y: 33 }, node: <Clip id="set-9" caption="set test" r={-5} /> },
    { key: 'ai-sleep', x: 52, y: 31, m: { x: 4, y: 76 }, node: <div style={{ width: 210 }}><Polaroid sizes={matSizes(210)} id="ai-me-sleep" alt="AI-made picture of Ishant asleep on a keyboard" caption="AI me, after a deadline" r={-4} /></div> },
    { key: 'set-hog', x: 75, y: 35, m: { x: 49, y: 48 }, node: <div style={{ width: 230 }}><Polaroid sizes={matSizes(230)} id="set-hog" alt="The House of Growth set" caption="house of growth set" r={3} tape="pink" /></div> },
    { key: 'ai-retro', x: 27, y: 55, m: { x: 3, y: 39 }, node: <div style={{ width: 190 }}><Polaroid sizes={matSizes(190)} id="ai-me-retro" alt="AI-made picture of Ishant in front of old computer screens" caption="AI me, hacking (not really)" r={5} tape="blue" /></div> },
    ...idea('note-3', idea3, 77, 64, { x: 50, y: 69 }, 2, 'var(--mint)'),
  ];

  const projects = getAiProjects().map(summaryOf);

  return (
    <div className="container section-tight">
      <header className="sec-head">
        <h1 className="px t-1">Playground</h1>
        <p className="muted lede">AI experiments, side projects and a few stupid ideas.</p>
      </header>

      <section id="ai-projects" className="pg-section" aria-labelledby="ai-projects-title">
        <div className="sec-head">
          <h2 id="ai-projects-title" className="px t-2">
            {AI_PROJECTS.title}
          </h2>
        </div>
        <ProjectList projects={projects} />
      </section>

      <section className="pg-section" aria-labelledby="pinboard-title">
        <div className="sec-head">
          <h2 id="pinboard-title" className="px t-2">
            Pinboard
          </h2>
          {/* On a phone an up-and-down swipe still scrolls the page, so pieces move with a sideways slide. */}
          <p className="label muted" style={{ margin: 0 }}>
            <span className="hint-fine">drag anything around</span>
            <span className="hint-touch">slide a piece sideways to move it</span>
          </p>
        </div>
        <PlaygroundMat pieces={pieces} label="Playground collage. Drag pieces to move them." />
      </section>
    </div>
  );
}
