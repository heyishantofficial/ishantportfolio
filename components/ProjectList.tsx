import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AI_PROJECTS, postPath, type PostSummary } from '@/content/writing';
import { Sticker } from './ui';

const TILT = [-0.8, 0.7, -0.4, 1, -1.1, 0.5];

/**
 * Side projects as index cards (the same cards as Writing). Every card opens the
 * project's own page on this site; a live project's page then links out to it.
 */
export function ProjectList({ projects }: { projects: PostSummary[] }) {
  if (!projects.length) return <p className="hand muted">{AI_PROJECTS.empty}</p>;
  return (
    <div className="post-grid">
      {projects.map((p, i) => {
        const live = Boolean(p.link);
        const page = postPath(p);
        return (
          <article key={p.slug} className="post-card project-post" style={{ '--r': `${TILT[i % TILT.length]}deg` } as CSSProperties}>
            <div className="post-card-top">
              <Sticker color={live ? 'mint' : 'blush'} r={-2}>
                {live ? `● ${AI_PROJECTS.live}` : `✦ ${AI_PROJECTS.idea}`}
              </Sticker>
              {p.draft ? (
                <Sticker color="orange" r={2}>
                  draft
                </Sticker>
              ) : null}
              <span className="label muted">
                <time dateTime={p.date}>{p.dateLabel}</time>
              </span>
            </div>
            <div className="post-card-text">
              <h3 className="px post-card-title balance">
                <Link href={page}>{p.title}</Link>
              </h3>
              <p className="post-card-summary">{p.summary}</p>
              {p.tags.length ? (
                <div className="chip-row">
                  {p.tags.map((t) => (
                    <span key={t} className="chip">
                      {t}
                    </span>
                  ))}
                </div>
              ) : null}
              <span className="post-card-more" aria-hidden="true">
                {live ? AI_PROJECTS.look : AI_PROJECTS.readIdea}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
