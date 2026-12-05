// What the browser needs to show a piece of work: its shape, and small helpers.
// lib/media.ts builds these on the server from the whole catalogue, which must
// stay out of the JavaScript every visitor downloads.

import type { Work } from '@/content/works';

export type Shape = 'tall' | 'wide' | 'square';

/** Everything a tile or the lightbox needs to show one piece of work. */
export interface WorkView extends Work {
  thumb?: string;
  /** Widths of the thumbnail's small copy and of the thumbnail itself. None: there's only the one. */
  thumbW?: number[];
  preview?: string;
  full?: string;
  w: number;
  h: number;
  shape: Shape;
  duration?: number;
}

/** The small copy of a picture: /img/poster/x.webp → /img/poster/sm/x.webp, /img/photo/x-640.webp → /img/photo/x-320.webp. */
export const smallSrc = (src: string) =>
  src.startsWith('/img/photo/') ? src.replace('-640.webp', '-320.webp') : src.replace(/^\/img\/(poster|yt)\//, '/img/$1/sm/');

/** srcset for a thumbnail, so a phone-sized tile doesn't download a poster three times its size. */
export function srcSetOf(src: string | undefined, widths: number[] | undefined) {
  if (!src || !widths || widths[0] >= widths[1]) return undefined;
  return `${smallSrc(src)} ${widths[0]}w, ${src} ${widths[1]}w`;
}

/** `sizes` for a tile in the work grid and the folders: two, three, then four across. */
export const TILE_SIZES = '(max-width: 699px) 45vw, (max-width: 1099px) 30vw, 265px';

export const ytWatchUrl = (id: string, short?: boolean) =>
  short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;

export const ytEmbedUrl = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

export const formatDuration = (s?: number) => {
  if (!s) return undefined;
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
