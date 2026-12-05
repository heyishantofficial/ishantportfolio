import type { CSSProperties, ReactNode } from 'react';
import type { Episode } from '@/content/episodes';
import { JourneyRoad } from '@/components/JourneyRoad';
import { FloatPile, type FloatItem, type FloatSpot, type PhoneRow } from '@/components/FloatPile';
import { posterSrc, videoSrc } from '@/lib/media';

// The Journey as a winding road: one stop per episode, each with its short film.
// The road itself, and the scroll effects, live in JourneyRoad.tsx.
// On phones the road runs down a narrow strip on the left instead.

const DECOR: { shape: Shape; color: string; spark: string }[] = [
  { shape: 'burst', color: 'var(--orange)', spark: 'var(--yellow)' },
  { shape: 'petals', color: 'var(--green)', spark: 'var(--ink)' },
  { shape: 'asterisk', color: 'var(--yellow)', spark: 'var(--blue)' },
  { shape: 'burst', color: 'var(--blue)', spark: 'var(--green)' },
  { shape: 'petals', color: 'var(--pink)', spark: 'var(--orange)' },
];

type Shape = 'burst' | 'petals' | 'asterisk';

function ShapeArt({ shape, color }: { shape: Shape; color: string }) {
  if (shape === 'burst') {
    const rays = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const r1 = 22;
      const r2 = 48;
      return (
        <line
          key={i}
          x1={50 + Math.cos(a) * r1}
          y1={50 + Math.sin(a) * r1}
          x2={50 + Math.cos(a) * r2}
          y2={50 + Math.sin(a) * r2}
          stroke={color}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      );
    });
    return <svg viewBox="0 0 100 100">{rays}</svg>;
  }
  if (shape === 'petals') {
    return (
      <svg viewBox="0 0 100 100" fill={color}>
        <path d="M50 50 V2 A48 48 0 0 1 98 50 Z" />
        <path d="M50 50 H2 A48 48 0 0 0 50 98 Z" />
        <path d="M50 50 H2 A48 48 0 0 1 50 2 Z" opacity="0.55" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" fill={color}>
      {[0, 45, 90, 135].map((r) => (
        <rect key={r} x="40" y="4" width="20" height="92" rx="10" transform={`rotate(${r} 50 50)`} />
      ))}
    </svg>
  );
}

const Spark = ({ color }: { color: string }) => (
  <svg viewBox="0 0 100 100" fill={color}>
    <path d="M50 0 C54 36 64 46 100 50 C64 54 54 64 50 100 C46 64 36 54 0 50 C36 46 46 36 50 0 Z" />
  </svg>
);

const CARD: Record<Episode['color'], string> = {
  yellow: 'var(--yellow)',
  mint: 'var(--mint)',
  pink: 'var(--blush)',
  sky: 'var(--sky)',
  sand: 'var(--sand)',
};

/** The clips on each card's little editing timeline (relative lengths). */
const CUTS = [
  [3, 1, 2, 4, 1, 2],
  [2, 4, 1, 1, 3, 2],
  [1, 2, 2, 5, 1, 1],
  [4, 1, 3, 1, 2, 1],
];

/** The first film's poster is on screen at once. The others' wait in data-poster until you get near (JourneyRoad.tsx). */
function Film({ e, first }: { e: Episode; first: boolean }) {
  const src = e.film ? videoSrc(e.film) : undefined;
  if (src) {
    const poster = posterSrc(e.film!);
    return (
      <video className="jmap-video" src={src} poster={first ? poster : undefined} data-poster={first ? undefined : poster} controls preload="none" playsInline aria-label={`EP ${e.n} · ${e.title}`} />
    );
  }
  // No film yet: a title card from the edit. No play button, because there's nothing to play.
  return (
    <div className="jmap-card" style={{ '--card': CARD[e.color] } as CSSProperties}>
      <span className="label">EP {e.n} · film in the edit</span>
      <span className="px jmap-card-title balance" aria-hidden="true">
        {e.title}
      </span>
      <span className="jmap-cut" aria-hidden="true">
        {CUTS[Number(e.n) % CUTS.length].map((w, i) => (
          <i key={i} style={{ flexGrow: w }} />
        ))}
        <b />
      </span>
    </div>
  );
}

const startYear = (period: string) => period.match(/\d{4}/)?.[0] ?? '';

/** Up to three photos float beside each stop, in the space past the text. */
export const STOP_SPOTS: FloatSpot[] = [
  { x: 4, y: -2, w: 124, r: -4 },
  { x: 34, y: 34, w: 114, r: 3.5 },
  { x: 0, y: 70, w: 118, r: -2 },
];
// On phones a stop's photos are a third of its column, and never wider than their spot's own size.
const STOP_ROW: PhoneRow = { upTo: 467, size: 'calc(34vw - 47px)' };

export function JourneyMap({ episodes, rolls, children }: { episodes: Episode[]; rolls: FloatItem[][]; children?: ReactNode }) {
  const n = episodes.length;
  return (
    <section className="jmap container" aria-label="Episodes">
      <div className="jmap-road-wrap" style={{ '--stops': n } as CSSProperties}>
        <JourneyRoad n={n} />

        <ol className="jmap-stops">
          {episodes.map((e, i) => {
            const d = DECOR[i % DECOR.length];
            return (
              <li key={e.slug} id={e.slug} className={`jmap-stop ${i % 2 ? 'is-right' : 'is-left'}`}>
                <div className="jmap-media">
                  <span className="jmap-shape" aria-hidden="true">
                    <ShapeArt shape={d.shape} color={d.color} />
                  </span>
                  <span className="jmap-spark" aria-hidden="true">
                    <Spark color={d.spark} />
                  </span>
                  <div className="jmap-frame">
                    <Film e={e} first={i === 0} />
                  </div>
                </div>
                {/* The phone road's pin. A child of the stop, not of the text: the text
                    slides in with a transform, which would carry the pin along with it. */}
                <span className="jmap-dot" aria-hidden="true" />
                <div className="jmap-text">
                  <p className="label jmap-ep">EP {e.n}</p>
                  <p className="px jmap-year">{startYear(e.period)}</p>
                  <h2 className="jmap-title">{e.title}</h2>
                  <p className="jmap-line">{e.logline}</p>
                  <p className="label muted jmap-meta">
                    {e.company} · {e.period}
                  </p>
                </div>
                <FloatPile className="jmap-float" items={rolls[i] ?? []} spots={STOP_SPOTS} phone={STOP_ROW} />
              </li>
            );
          })}
        </ol>
      </div>

      {children ? <div className="jmap-end">{children}</div> : null}
    </section>
  );
}
