import type { Metadata } from 'next';
import Link from 'next/link';
import { FloatPile, type FloatItem, type FloatSpot } from '@/components/FloatPile';
import { JourneyMap, STOP_SPOTS } from '@/components/JourneyMap';
import { Sticker } from '@/components/ui';
import { EPISODES } from '@/content/episodes';
import { rollItem } from '@/lib/media';

export const metadata: Metadata = {
  title: 'The Journey',
  description: 'Five episodes, five short films: from editing a friend’s YouTube videos to AI-led creative at Emami.',
  alternates: { canonical: '/journey' },
};

// Photos that don't fit beside their own stop drift around the intro instead.
const INTRO_SPOTS: FloatSpot[] = [
  { x: 2, y: 6, w: 132, r: -5 },
  { x: 16, y: 34, w: 124, r: 3 },
  { x: 30, y: 2, w: 128, r: -2 },
  { x: 44, y: 30, w: 120, r: 4 },
  { x: 58, y: 4, w: 130, r: -3.5 },
  { x: 72, y: 32, w: 118, r: 2.5 },
  { x: 85, y: 6, w: 124, r: -1.5 },
  { x: 8, y: 62, w: 120, r: 5 },
];

export default function JourneyPage() {
  const rolls: FloatItem[][] = EPISODES.map((e) =>
    e.cameraRoll.map((r) => rollItem(r.id, r.caption)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
  );
  const perStop = rolls.map((r) => r.slice(0, STOP_SPOTS.length));
  const extra = rolls.flatMap((r) => r.slice(STOP_SPOTS.length)).slice(0, INTRO_SPOTS.length);

  return (
    <>
      <div className="timeline">
        <div className="container timeline-inner">
          <span className="label">season 1</span>
          <span className="timeline-track" aria-hidden="true">
            <span className="timeline-fill" />
          </span>
          <nav className="timeline-marks" aria-label="Episodes">
            {EPISODES.map((e) => (
              <a key={e.slug} href={`#${e.slug}`}>
                EP{e.n}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <header className="container section-tight journey-intro">
        <div className="sec-head" style={{ marginBottom: 24 }}>
          <span className="hand">the story so far</span>
          <h1 className="px t-giant">The journey</h1>
        </div>
        <FloatPile className="intro-float" items={extra} spots={INTRO_SPOTS} />
      </header>

      <JourneyMap episodes={EPISODES} rolls={perStop}>
        <Sticker color="pink" r={-3}>
          EP 06 · coming soon
        </Sticker>
        <p className="hand" style={{ fontSize: '1.9rem', margin: 0 }}>
          maybe it&apos;s with you?
        </p>
        <Link className="btn" href="/contact">
          let&apos;s talk ↗
        </Link>
      </JourneyMap>
    </>
  );
}
