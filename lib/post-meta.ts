import type { Metadata } from 'next';
import { SITE } from '@/content/site';
import { postPath } from '@/content/writing';
import type { Post } from '@/lib/posts';

/** Title, description and link previews for one post's page. */
export function postMetadata(p: Post): Metadata {
  return {
    title: p.title,
    description: p.summary,
    alternates: { canonical: postPath(p) },
    openGraph: {
      type: 'article',
      url: postPath(p),
      siteName: SITE.name,
      locale: 'en_IN',
      title: p.title,
      description: p.summary,
      publishedTime: p.date,
      authors: [SITE.name],
      tags: p.tags,
      // A page's own openGraph replaces the site's, so without a cover it needs the site's picture again.
      images: p.cover ? [{ url: p.cover, alt: p.title }] : [{ url: '/og.png', width: 1200, height: 630, alt: `${SITE.name}, ${SITE.role}` }],
    },
  };
}
