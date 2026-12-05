import Link from 'next/link';
import type { CSSProperties } from 'react';
import { DraftNote, Sticker } from '@/components/ui';
import { WorkGrid } from '@/components/WorkGrid';
import { SITE } from '@/content/site';
import { AI_PROJECTS, POST_KINDS, WRITING, isProject, postPath } from '@/content/writing';
import { IS_DRAFT } from '@/lib/draft';
import { AUTHOR, breadcrumbs, ldJson } from '@/lib/json-ld';
import type { WorkView } from '@/lib/media-view';
import { getPosts, type Post } from '@/lib/posts';

const NOTE_COLORS = ['var(--yellow)', 'var(--mint)', 'var(--sky)', 'var(--blush)', 'var(--sand)'];
const TILT = [-1.5, 1, -0.5, 1.5, -1, 0.5];

/** `sizes` for the pieces in a post: one alone is as wide as the text (or 300px if it's upright), else two or three across. */
const workSizes = (items: WorkView[]) =>
  items.length === 1 ? (items[0].shape === 'wide' ? '(max-width: 820px) 90vw, 740px' : '300px') : items.length === 2 ? '(max-width: 820px) 45vw, 360px' : '(max-width: 699px) 45vw, 235px';

/** How a project's link reads: a PDF is a deck, anything else is the site by name. */
function visitLabel(href: string) {
  if (/\.pdf(\?|$)/i.test(href)) return 'open the deck (PDF) ↗';
  try {
    return `visit ${new URL(href).hostname.replace(/^www\./, '')} ↗`;
  } catch {
    return AI_PROJECTS.open;
  }
}

/** One post's page. Journal posts live at /journal/<slug>, side projects at /playground/<slug>. */
export function PostArticle({ p }: { p: Post }) {
  const k = POST_KINDS[p.kind];
  const project = isProject(p.kind);
  // "Keep reading" stays on the same shelf: side projects with side projects, writing with writing.
  const all = getPosts().filter((x) => isProject(x.kind) === project);
  const home = project ? { href: '/playground#ai-projects', label: '← playground' } : { href: '/journal', label: '← the journal' };
  const next = all.length > 1 ? all[(all.findIndex((x) => x.slug === p.slug) + 1) % all.length] : undefined;
  const dream = p.kind === 'dream-campaign' && p.brand;

  const notes = [
    p.brand && { k: p.kind === 'dream-campaign' ? 'For' : 'Brand', v: p.brand },
    p.role && { k: 'Role', v: p.role },
    { k: 'Posted', v: p.dateLabel },
    { k: 'Read', v: `${p.minutes} min` },
  ].filter(Boolean) as { k: string; v: string }[];

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': p.kind === 'blog' ? 'BlogPosting' : 'Article',
        headline: p.title,
        description: p.summary,
        datePublished: p.date,
        author: AUTHOR,
        mainEntityOfPage: `${SITE.url}${postPath(p)}`,
        ...(p.cover ? { image: new URL(p.cover, SITE.url).href } : {}),
      },
      breadcrumbs(project ? { name: 'Playground', path: '/playground' } : { name: WRITING.title, path: '/journal' }, { name: p.title, path: postPath(p) }),
    ],
  };

  return (
    <article className="container container-narrow">
      <p className="label" style={{ paddingTop: 28, margin: 0 }}>
        <Link href={home.href} className="link-underline">
          {home.label}
        </Link>
      </p>

      {project ? (
        <header className="proj-head">
          {/* A die-cut sticker: a script word over heavy caps, like a record-sleeve title. */}
          <h1 className="proj-title">
            <span className="proj-script">{p.link ? 'side project' : 'just an idea'}</span>
            <span className="proj-caps balance">{p.title}</span>
          </h1>
          <p className="proj-summary">{p.summary}</p>
          <p className="label muted proj-meta">
            <span className={p.link ? 'proj-dot live' : 'proj-dot'} aria-hidden="true" />
            {p.link ? AI_PROJECTS.live : AI_PROJECTS.idea} · <time dateTime={p.date}>{p.dateLabel}</time>
            {p.tags.length ? ` · ${p.tags.join(' · ')}` : ''}
          </p>
          {p.link ? (
            <p style={{ margin: 0 }}>
              <a className="btn" href={p.link} target="_blank" rel="noopener noreferrer">
                {visitLabel(p.link)}
              </a>
            </p>
          ) : null}
          {p.draft ? <DraftNote title="This is a draft" items={['It only shows on the preview site.', 'Delete the "draft: true" line to publish it.']} /> : null}
        </header>
      ) : (
      <header className="post-head">
        <div className="post-kicker">
          <Link href={project ? home.href : `/journal#${p.kind}`} style={{ textDecoration: 'none' }}>
            <Sticker color={k.color} r={-2}>
              {k.icon} {k.label}
            </Sticker>
          </Link>
          {p.draft ? (
            <Sticker color="orange" r={2}>
              draft · preview only
            </Sticker>
          ) : null}
        </div>
        <h1 className="px t-2 balance" style={{ margin: 0 }}>
          {p.title}
        </h1>
        <p className="lede" style={{ margin: 0 }}>
          {p.summary}
        </p>
        <div className="case-meta" style={{ marginTop: 6 }}>
          {notes.map((n, i) => (
            <div key={n.k} className="meta-note" style={{ background: NOTE_COLORS[i % NOTE_COLORS.length], '--r': `${TILT[i]}deg` } as CSSProperties}>
              <span className="label">{n.k}</span>
              <b>{n.v}</b>
            </div>
          ))}
        </div>
        {dream ? <p className="margin-note post-dream-note">{WRITING.dreamNote(p.brand!)}</p> : null}
        {p.draft ? (
          <DraftNote title="This post is a draft" items={['It only shows on the preview site.', 'Delete the "draft: true" line to publish it.']} />
        ) : null}
      </header>
      )}

      {p.cover ? (
        <figure className="post-cover tape">
          <img src={p.cover} alt="" decoding="async" />
        </figure>
      ) : null}

      {p.results.length ? (
        <section className="post-results" aria-label="Results">
          <div className="results">
            {p.results.map((r, i) => (
              <div key={r.label} className="result" style={{ background: NOTE_COLORS[i % NOTE_COLORS.length], '--r': `${[-1.5, 1.2, -0.8][i % 3]}deg` } as CSSProperties}>
                <b>{r.value}</b>
                <span className="label">{r.label}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="post-body">
        {p.blocks.map((b, i) =>
          b.type === 'html' ? (
            <div key={i} className="post-html" dangerouslySetInnerHTML={{ __html: b.html }} />
          ) : (
            <div key={i} className={`post-works n-${Math.min(b.items.length, 3)}${b.items.length === 1 ? ` ${b.items[0].shape}` : ''}`}>
              <WorkGrid items={b.items} sizes={workSizes(b.items)} />
            </div>
          ),
        )}
      </div>

      {project && !p.hasStory && IS_DRAFT ? (
        <DraftNote title="This page has no write-up yet" items={['Add what it is, why you built it and a few screenshots in /admin → Journal.', 'Until then it shows the summary and the link.']} />
      ) : null}

      {/* After a long write-up, the way out again (short pages have the button up top). */}
      {project && p.link && p.hasStory ? (
        <aside className="project-visit">
          <span className="hand">seen enough?</span>
          <a className="btn" href={p.link} target="_blank" rel="noopener noreferrer">
            {visitLabel(p.link)}
          </a>
        </aside>
      ) : null}

      {p.tags.length && !project ? (
        <div className="chip-row post-tags">
          {p.tags.map((t) => (
            <span key={t} className="chip">
              {t}
            </span>
          ))}
        </div>
      ) : null}

      {project ? null : (
      <aside className="post-cta">
        <span className="hand">{WRITING.cta.hand}</span>
        <p>{dream ? WRITING.cta.dream(p.brand!) : WRITING.cta.text}</p>
        <Link className="btn" href="/contact">
          say hi 👋
        </Link>
      </aside>
      )}

      {next ? (
        <Link href={postPath(next)} className="next-case" style={{ borderTop: '1.5px dashed var(--line)' }}>
          <span className="label muted">{project ? 'next project' : `keep reading · ${POST_KINDS[next.kind].label}`}</span>
          <span className="px t-3 balance">{next.title}&nbsp;→</span>
          <span className="muted">{next.summary}</span>
        </Link>
      ) : (
        <div style={{ height: 64 }} />
      )}

      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(ld)} />
    </article>
  );
}
