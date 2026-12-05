import type { CSSProperties } from 'react';
import { imageMeta, photoSrc, photoSrcSet } from '@/lib/media';

/** A taped polaroid of one of the site's photos (content/media.json). */
export function Polaroid({
  id,
  alt,
  caption,
  r = -3,
  tape = 'yellow',
  className = '',
  sizes = '(max-width: 700px) 45vw, 220px',
  eager = false,
  style,
}: {
  id: string;
  alt: string;
  caption?: string;
  r?: number;
  tape?: 'yellow' | 'blue' | 'pink' | 'mint' | 'none';
  className?: string;
  sizes?: string;
  eager?: boolean;
  style?: CSSProperties;
}) {
  const m = imageMeta(id);
  if (!m) return null;
  const tapeClass = tape === 'none' ? '' : `tape ${tape === 'yellow' ? '' : `tape-${tape}`}`;
  return (
    <figure className={`polaroid ${tapeClass} ${className}`} style={{ '--r': `${r}deg`, '--ratio': `${m.w} / ${m.h}`, ...style } as CSSProperties}>
      <img
        src={photoSrc(id, 640)}
        srcSet={photoSrcSet(id)}
        sizes={sizes}
        alt={alt}
        width={m.w}
        height={m.h}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
      />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
