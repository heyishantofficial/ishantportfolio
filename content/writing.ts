// The Journal page (/journal): blog posts, written case studies and dream campaigns.
// AI projects are posts too, but they're listed on the Playground page, not here.
// The posts themselves are Markdown files in content/posts/ (README: "Posting on the Journal").
// This file holds the page's own words and how each kind of post looks.

import type { StickerColor } from './site';

export type PostKind = 'blog' | 'case-study' | 'dream-campaign' | 'ai-project';

export const POST_KINDS: Record<PostKind, { label: string; plural: string; icon: string; color: StickerColor; brandWord: string }> = {
  blog: { label: 'blog', plural: 'Blog', icon: '✎', color: 'sky', brandWord: 'about' },
  'case-study': { label: 'case study', plural: 'Case studies', icon: '◼', color: 'mint', brandWord: 'with' },
  'dream-campaign': { label: 'dream campaign', plural: 'Dream campaigns', icon: '✦', color: 'blush', brandWord: 'for' },
  'ai-project': { label: 'side project', plural: 'Side projects', icon: '⚡', color: 'yellow', brandWord: 'for' },
};

export const isProject = (kind: PostKind) => kind === 'ai-project';

/** Where a post's page lives: side projects under /playground, everything else under /journal. */
export const postPath = (p: { kind: PostKind; slug: string }) => `${isProject(p.kind) ? '/playground' : '/journal'}/${p.slug}`;

/** The side projects list on /playground (posts of kind "ai project"). */
export const AI_PROJECTS = {
  title: 'Side projects',
  live: 'live',
  idea: 'idea',
  open: 'open it ↗',
  look: 'take a look →',
  readIdea: 'read the idea →',
  empty: 'Nothing here yet. The first one is cooking.',
};

export const WRITING = {
  hand: 'thoughts, cases & dreams',
  title: 'Journal',
  lede: "Notes on content, brands and AI. Case studies that go past the reel. And dream campaigns: ideas I'd love to make for brands that haven't asked me (yet).",
  empty: 'Nothing here yet. The first post is in the oven.',
  /** Sits at the top of every dream campaign, so nobody mistakes it for a real brief. */
  dreamNote: (brand: string) => `A dream campaign: an idea I'd love to make for ${brand}. ${brand} didn't ask for it, pay for it or approve it. Yet.`,
  /** The sign-off note at the end of every post. */
  cta: {
    hand: 'got a brief?',
    text: "If this is the kind of thinking you need, let's talk.",
    dream: (brand: string) => `Work at ${brand}? Let's make this one real.`,
  },
};

/** What the list page needs from each post (no body). */
export interface PostSummary {
  slug: string;
  kind: PostKind;
  title: string;
  summary: string;
  /** YYYY-MM-DD */
  date: string;
  /** "27 Nov 2026" */
  dateLabel: string;
  minutes: number;
  brand?: string;
  cover?: string;
  tags: string[];
  /** AI projects: where it lives (resolved to a URL). None means it's still an idea. */
  link?: string;
  /** True when the post has a write-up (a body), so there's a page worth opening. */
  hasStory: boolean;
  draft: boolean;
}
