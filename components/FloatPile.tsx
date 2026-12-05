'use client';

import { useState, type CSSProperties } from 'react';
import { Lightbox } from '@/components/Lightbox';
import { srcSetOf, type WorkView } from '@/lib/media-view';

export type FloatItem = WorkView & { caption?: string };
/** Where one polaroid floats: x/y in % of the pile, width in px, tilt in degrees. */
export type FloatSpot = { x: number; y: number; w: number; r: number };
/** On phones the pile is a row: up to `upTo` px wide, each photo is drawn `size` wide. */
export type PhoneRow = { upTo: number; size: string };

// The Journey's opening row: a third of the page, less the 7px frame.
const INTRO_ROW: PhoneRow = { upTo: 819, size: 'calc(34vw - 26px)' };

const TAPES = ['', 'tape-blue', 'tape-pink', 'tape-mint'];

/** Photos and clips that drift about the page; tap one to open it. */
export function FloatPile({ items, spots, phone = INTRO_ROW, className = '' }: { items: FloatItem[]; spots: FloatSpot[]; phone?: PhoneRow; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <>
      <div className={`float-pile ${className}`}>
        {items.map((item, i) => {
          const s = spots[i % spots.length];
          return (
            <button
              key={item.id}
              type="button"
              className="float-item"
              onClick={() => setOpen(i)}
              aria-label={`Open ${item.caption ?? item.title}`}
              style={
                {
                  '--x': `${s.x}%`,
                  '--y': `${s.y}%`,
                  '--w': `${s.w}px`,
                  '--r': `${s.r}deg`,
                  '--dur': `${6 + ((i * 7) % 5)}s`,
                  '--delay': `${-((i * 1.7) % 6)}s`,
                  '--depth': [0.6, 1.25, 0.9][i % 3],
                  '--i': i,
                } as CSSProperties
              }
            >
              <figure className={`polaroid tape ${TAPES[i % TAPES.length]}`} style={{ '--ratio': item.shape === 'wide' ? '4 / 3' : '4 / 5' } as CSSProperties}>
                {item.thumb ? <img src={item.thumb} srcSet={srcSetOf(item.thumb, item.thumbW)} sizes={`(max-width: ${phone.upTo}px) ${phone.size}, ${s.w - 14}px`} alt="" loading="lazy" decoding="async" /> : null}
                {item.kind === 'video' || item.kind === 'youtube' ? (
                  <span className="play-badge" aria-hidden="true" style={{ bottom: 34 }}>
                    <span>▶</span>
                  </span>
                ) : null}
                <figcaption>{item.caption ?? item.title}</figcaption>
              </figure>
            </button>
          );
        })}
      </div>
      <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </>
  );
}
