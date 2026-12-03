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
      title: p.title,
      description: p.summary,
      publishedTime: p.date,
      authors: [SITE.name],
      tags: p.tags,
      ...(p.cover ? { images: [{ url: p.cover, alt: p.title }] } : {}),
    },
  };
}
