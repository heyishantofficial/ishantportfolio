'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { formatDuration, ytEmbedUrl, ytWatchUrl, type WorkView } from '@/lib/media-view';

type Swipe = { x: number; y: number; dx: number; dy: number };

/**
 * Full-screen player on a native <dialog>: focus stays inside, Esc closes,
 * ← and → move through the list. On a phone, swipe sideways to move and
 * down to close. Media mounts only while open, so nothing downloads until
 * someone asks for it.
 *
 * A touch that lands on a YouTube embed never reaches this page, so on a touch
 * screen a YouTube piece is its thumbnail (swipeable) until it's tapped.
 */
export function Lightbox({ items, index, onIndex, onClose }: { items: WorkView[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const swipe = useRef<Swipe | null>(null);
  const item = index === null ? null : items[index];
  // The YouTube piece that was tapped to play. Moving on or closing forgets it.
  const [playing, setPlaying] = useState<string | null>(null);
  const embed = item?.kind === 'youtube' && (playing === item.id || !window.matchMedia('(hover: none)').matches);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  const go = useCallback(
    (step: number) => {
      if (index === null) return;
      setPlaying(null);
      // Websites have nothing to show in here, so step over them.
      let next = index;
      do next = (next + step + items.length) % items.length;
      while (items[next].kind === 'link' && next !== index);
      onIndex(next);
    },
    [index, items, onIndex],
  );
  const close = () => {
    setPlaying(null);
    onClose();
  };

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, go]);

  // The stage follows the finger a little, then springs back (or the next piece takes its place).
  const follow = (dx: number, dy: number) => {
    const el = body.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.style.transition = 'none';
    el.style.transform = dy > 0 && dy > Math.abs(dx) ? `translateY(${dy * 0.5}px)` : `translateX(${dx * 0.45}px)`;
    el.style.opacity = dy > 0 && dy > Math.abs(dx) ? String(Math.max(0.35, 1 - dy / 500)) : '1';
  };
  const settle = () => {
    const el = body.current;
    if (!el) return;
    el.style.transition = 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease';
    el.style.transform = '';
    el.style.opacity = '';
  };

  const onTouchStart = (e: React.TouchEvent) => {
    swipe.current = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    // Leave the video's own controls bar alone (scrubbing is a sideways drag too).
    const video = (e.target as HTMLElement).closest('video');
    if (video && t.clientY > video.getBoundingClientRect().bottom - 72) return;
    swipe.current = { x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = swipe.current;
    if (!s) return;
    // A second finger means a pinch: not a swipe.
    if (e.touches.length !== 1) {
      swipe.current = null;
      settle();
      return;
    }
    s.dx = e.touches[0].clientX - s.x;
    s.dy = e.touches[0].clientY - s.y;
    follow(items.length > 1 ? s.dx : 0, s.dy);
  };
  const onTouchEnd = () => {
    const s = swipe.current;
    swipe.current = null;
    settle();
    if (!s) return;
    const { dx, dy } = s;
    if (items.length > 1 && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
    else if (dy > 110 && dy > Math.abs(dx) * 1.3) close();
  };

  useEffect(() => {
    if (!item) return;
    track(item.kind === 'youtube' ? 'youtube_open' : item.kind === 'video' ? 'video_play' : 'image_open', { id: item.id, title: item.title, case: item.caseSlug });
  }, [item]);

  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label={item ? item.title : 'Player'}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => {
        swipe.current = null;
        settle();
      }}
    >
      {item ? (
        <div ref={body} className="lb-body" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className={`lb-stage ${item.shape}`} key={item.id}>
            {item.kind === 'video' && item.full ? (
              <video src={item.full} poster={item.thumb} controls autoPlay playsInline />
            ) : item.kind === 'youtube' && item.youtubeId && !embed ? (
              <button type="button" className="lb-poster" onClick={() => setPlaying(item.id)} aria-label={`Play ${item.title}`}>
                {item.thumb ? <img src={item.thumb} alt="" draggable={false} /> : null}
                <span className="play-badge" aria-hidden="true">
                  <span>▶</span>
                </span>
              </button>
            ) : item.kind === 'youtube' && item.youtubeId ? (
              <iframe
                src={ytEmbedUrl(item.youtubeId)}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : item.kind === 'image' && item.full ? (
              <img src={item.full} alt={item.title} />
            ) : null}
          </div>
          <div className="lb-meta">
            <span className="title">{item.title}</span>
            {item.brand ? <span className="label">{item.brand}</span> : null}
            {item.duration ? <span className="label">{formatDuration(item.duration)}</span> : null}
            {item.kind === 'youtube' && item.youtubeId ? (
              <a href={ytWatchUrl(item.youtubeId, item.short)} target="_blank" rel="noopener noreferrer" className="label">
                Watch on YouTube ↗
              </a>
            ) : null}
            {item.href && item.href.includes('instagram.com') ? (
              <a href={item.href} target="_blank" rel="noopener noreferrer" className="label">
                See the post on Instagram ↗
              </a>
            ) : null}
            <span className="label" style={{ opacity: 0.6 }}>
              {index! + 1} / {items.length}
            </span>
          </div>
        </div>
      ) : null}
      <button type="button" className="lb-btn lb-close" onClick={close} aria-label="Close">
        ✕
      </button>
      {items.length > 1 ? (
        <>
          <button type="button" className="lb-btn lb-prev" onClick={() => go(-1)} aria-label="Previous">
            ←
          </button>
          <button type="button" className="lb-btn lb-next" onClick={() => go(1)} aria-label="Next">
            →
          </button>
          <span className="lb-hint" aria-hidden="true">
            swipe for more
          </span>
        </>
      ) : null}
    </dialog>
  );
}
