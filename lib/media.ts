// The whole media catalogue, for pages while they're being built. 'server-only' stops the
// build if a 'use client' file imports it, because every visitor would download the lot.
// What the browser needs is in lib/media-view.ts.
import 'server-only';
import media from '@/content/media.json';
import { WORKS, type Work } from '@/content/works';
import { smallSrc, type Shape, type WorkView } from './media-view';

// Videos and PDFs live on the server volume under /media (see server/index.js).
// Photos, posters and YouTube thumbnails ship with the site under /img.
// Every URL carries a short content hash, so browsers can cache it for a year.
const MEDIA_BASE = process.env.NEXT_PUBLIC_MEDIA_BASE ?? '/media';

// thumb: the widths of the small and the normal poster (or photo, or thumbnail). Pictures from
// before there were small copies don't have it: `npm run media:encode -- --small` makes them.
type VideoMeta = { w: number; h: number; duration: number; bytes: number; audio: boolean; v: string; original?: boolean; thumb?: number[] };
type ImageMeta = { w: number; h: number; v: string; thumb?: number[] };
type FileMeta = { ext: string; bytes: number; v: string };
type YtMeta = { w: number; h: number; short: boolean; v?: string; thumb?: number[] };

const videos = media.videos as Record<string, VideoMeta>;
const images = media.images as Record<string, ImageMeta>;
const files = media.files as Record<string, FileMeta>;
const youtube = media.youtube as Record<string, YtMeta>;

export const imageMeta = (id: string): ImageMeta | undefined => images[id];

export function videoSrc(id: string) {
  const m = videos[id];
  return m ? `${MEDIA_BASE}/v/${id}.mp4?v=${m.v}` : undefined;
}

export function previewSrc(id: string) {
  const m = videos[id];
  return m ? `${MEDIA_BASE}/p/${id}.mp4?v=${m.v}` : undefined;
}

export function posterSrc(id: string) {
  const m = videos[id];
  return m ? `/img/poster/${id}.webp?v=${m.v}` : undefined;
}

/** The small poster (or the normal one, if there's no small copy): for a <video>, which can't have a srcset. */
export function smallPosterSrc(id: string) {
  const src = posterSrc(id);
  return src && videos[id].thumb ? smallSrc(src) : src;
}

export function photoSrc(id: string, width: 640 | 1280 = 1280) {
  const m = images[id];
  return m ? `/img/photo/${id}-${width}.webp?v=${m.v}` : undefined;
}

export function photoSrcSet(id: string) {
  const m = images[id];
  if (!m) return undefined;
  // Photos are never upscaled, so a narrow one's files are all as wide as the photo: list each width once.
  const widths = new Map<number, number>();
  for (const size of m.thumb ? [320, 640, 1280] : [640, 1280]) {
    const real = Math.min(size, m.w);
    if (!widths.has(real)) widths.set(real, size);
  }
  return [...widths].map(([real, size]) => `/img/photo/${id}-${size}.webp?v=${m.v} ${real}w`).join(', ');
}

export function fileSrc(id: string) {
  const m = files[id];
  return m ? `${MEDIA_BASE}/files/${id}${m.ext}?v=${m.v}` : undefined;
}

export function ytThumb(youtubeId: string) {
  const m = youtube[youtubeId];
  if (!m) return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
  return `/img/yt/${youtubeId}.webp${m.v ? `?v=${m.v}` : ''}`;
}

export const ytThumbWidths = (youtubeId: string) => youtube[youtubeId]?.thumb;

const shapeOf = (w: number, h: number): Shape => (h > w * 1.1 ? 'tall' : w > h * 1.1 ? 'wide' : 'square');

export function viewOf(work: Work): WorkView {
  if (work.kind === 'video') {
    const m = videos[work.id];
    return { ...work, thumb: posterSrc(work.id), thumbW: m?.thumb, preview: previewSrc(work.id), full: videoSrc(work.id), w: m?.w ?? 9, h: m?.h ?? 16, shape: m ? shapeOf(m.w, m.h) : 'tall', duration: m?.duration };
  }
  if (work.kind === 'image') {
    const m = images[work.id];
    return { ...work, thumb: photoSrc(work.id, 640), thumbW: m?.thumb, full: photoSrc(work.id, 1280), w: m?.w ?? 16, h: m?.h ?? 9, shape: m ? shapeOf(m.w, m.h) : 'wide' };
  }
  if (work.kind === 'youtube' && work.youtubeId) {
    const short = Boolean(work.short);
    return { ...work, thumb: ytThumb(work.youtubeId), thumbW: ytThumbWidths(work.youtubeId), w: short ? 9 : 16, h: short ? 16 : 9, shape: short ? 'tall' : 'wide' };
  }
  return { ...work, w: 16, h: 9, shape: 'wide' };
}

/** Works that exist (videos must have been encoded), in content order. */
export const ALL_WORK: WorkView[] = WORKS.filter((w) => w.kind !== 'video' || videos[w.id]).map(viewOf);

export const workById = (id: string) => ALL_WORK.find((w) => w.id === id);

/** A piece of work, or any photo/clip from content/media.json, ready for a polaroid + the player. */
export function rollItem(id: string, caption?: string): (WorkView & { caption?: string }) | undefined {
  const work = workById(id);
  if (work) return { ...work, caption: caption ?? work.title };
  const title = caption ?? id;
  if (videos[id]) return { ...viewOf({ id, title, category: 'youtube', kind: 'video' }), caption };
  if (images[id]) return { ...viewOf({ id, title, category: 'youtube', kind: 'image' }), caption };
  return undefined;
}
