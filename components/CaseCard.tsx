import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { CaseStudy } from '@/content/cases';
import { previewSrc, smallPosterSrc, ytThumb, ytThumbWidths } from '@/lib/media';
import { srcSetOf } from '@/lib/media-view';
import { PhoneVideo } from './interactive';
import { Polaroid } from './Polaroid';

/** `large` is the case's own page, where the cover is the first thing on screen; on the home page it's further down. */
export function CaseCover({ c, large = false }: { c: CaseStudy; large?: boolean }) {
  const cover = c.cover;
  if (cover.kind === 'video') {
    return <PhoneVideo src={previewSrc(cover.id)} poster={smallPosterSrc(cover.id)} label={`${c.title}, muted preview`} />;
  }
  if (cover.kind === 'youtube') {
    return (
      <div className="frame-wide" style={large ? { width: 560 } : undefined}>
        <img
          src={ytThumb(cover.id)}
          srcSet={srcSetOf(ytThumb(cover.id), ytThumbWidths(cover.id))}
          sizes={large ? '(max-width: 600px) 90vw, 560px' : '(max-width: 479px) 82vw, (max-width: 1086px) 46vw, 500px'}
          alt={`${c.title}, video thumbnail`}
          loading={large ? 'eager' : 'lazy'}
          fetchPriority={large ? 'high' : undefined}
          decoding="async"
        />
        <span className="play-badge" aria-hidden="true">
          <span>▶</span>
        </span>
      </div>
    );
  }
  return (
    <div className={large ? undefined : 'folder-photo'} style={large ? { width: 340, maxWidth: '100%' } : undefined}>
      <Polaroid id={cover.id} alt={c.title} caption={c.brand.toLowerCase()} r={4} tape="blue" eager={large} sizes={large ? '320px' : '(max-width: 599px) 112px, 192px'} />
    </div>
  );
}

export function ResultSticker({ c }: { c: CaseStudy }) {
  const first = c.results?.[0];
  if (first) {
    return (
      <span className="result-sticker">
        <b>{first.value}</b>
        <small>{first.label}</small>
      </span>
    );
  }
  return null;
}

/** A folder on the home page: the heading and the media, nothing else. The heading's
 *  link is stretched over the whole folder, media included (.folder-link::after). */
export function CaseCard({ c, i }: { c: CaseStudy; i: number }) {
  // A wide film goes under the heading on a phone; anything upright sits to its right.
  const wide = c.cover.kind === 'youtube';
  return (
    <article className={`folder c-${c.color} ${wide ? 'is-wide' : 'is-tall'}`} style={{ '--i': i } as CSSProperties}>
      <span className="tab">✦ {c.tab}</span>
      <h3 className="px">
        <Link className="folder-link" href={`/work/${c.slug}`}>
          {c.title}
        </Link>
      </h3>
      <div className="folder-media">
        <CaseCover c={c} />
        <ResultSticker c={c} />
      </div>
    </article>
  );
}
