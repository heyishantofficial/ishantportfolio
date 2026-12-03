import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostArticle } from '@/components/PostArticle';
import { isProject } from '@/content/writing';
import { postMetadata } from '@/lib/post-meta';
import { getAiProjects, getPost } from '@/lib/posts';

// A side project's own page: what it is, then a button to the real thing.
export const dynamicParams = false;

// A static export needs at least one page per dynamic route. With none yet,
// build a placeholder that 404s (the site never links to it).
const EMPTY = '_none';

const find = (slug: string) => {
  const p = getPost(slug);
  return p && isProject(p.kind) ? p : undefined;
};

export function generateStaticParams() {
  const posts = getAiProjects();
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: EMPTY }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = find((await params).slug);
  return p ? postMetadata(p) : {};
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = find((await params).slug);
  if (!p) notFound();
  return <PostArticle p={p} />;
}
