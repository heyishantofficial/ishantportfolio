'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { initAnalytics, pageview, track } from '@/lib/analytics';
import { SmileyFace } from './ui';

/** Starts analytics after the page is idle (production only, never localhost), and counts each page you visit. */
export function AnalyticsInit() {
  const path = usePathname();
  useEffect(() => initAnalytics(), []);
  useEffect(() => pageview(path), [path]);
  return null;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The big smiley: blinks on its own (CSS) and watches the pointer. On a touch screen it glances at each tap. */
export function WatchingSmiley({ className = 'smiley' }: { className?: string }) {
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el || reducedMotion()) return;
    const pupils = el.querySelector<SVGGElement>('.pupils');
    if (!pupils) return;
    const mouse = window.matchMedia('(hover: hover)').matches;
    let x = 0;
    let y = 0;
    let queued = false;
    let back = 0;
    const look = () => {
      queued = false;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.42;
      const a = Math.atan2(y - cy, x - cx);
      const d = Math.min(1, Math.hypot(x - cx, y - cy) / 280);
      // A CSS transform (in the SVG's own units) rather than the attribute, so it eases.
      pupils.style.transform = `translate(${(Math.cos(a) * 6 * d).toFixed(2)}px, ${(Math.sin(a) * 5 * d).toFixed(2)}px)`;
    };
    const onPoint = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!mouse) {
        // A glance, then back to looking at you.
        window.clearTimeout(back);
        back = window.setTimeout(() => (pupils.style.transform = ''), 1400);
      }
      if (queued) return;
      queued = true;
      requestAnimationFrame(look);
    };
    const type = mouse ? 'pointermove' : 'pointerdown';
    window.addEventListener(type, onPoint, { passive: true });
    return () => {
      window.removeEventListener(type, onPoint);
      window.clearTimeout(back);
    };
  }, []);
  return (
    <span ref={wrap} style={{ display: 'inline-block' }}>
      <SmileyFace className={className} />
    </span>
  );
}

/** Copies the email, with a small confetti burst. Falls back to selecting the text. */
export function CopyEmail({ email, where }: { email: string; where: string }) {
  const [copied, setCopied] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      track('email_copy', { where });
      if (!reducedMotion() && btn.current) {
        const r = btn.current.getBoundingClientRect();
        const { default: confetti } = await import('canvas-confetti');
        confetti({
          particleCount: 70,
          spread: 70,
          startVelocity: 32,
          scalar: 0.9,
          origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight },
          colors: ['#f7c948', '#ff4d8d', '#2b57d6', '#16b06a', '#ff6a35'],
        });
      }
    } catch {
      const chip = document.getElementById(`email-${where}`);
      if (chip) {
        const range = document.createRange();
        range.selectNodeContents(chip);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  };

  return (
    <span className="talk-actions">
      <span id={`email-${where}`} className="email-chip">
        {email}
      </span>
      <span style={{ position: 'relative', display: 'inline-block' }}>
        <button ref={btn} type="button" className="btn" onClick={onCopy}>
          {copied ? 'Copied ✓' : 'Copy email'}
        </button>
        {copied ? (
          <span className="copied-sticker sticker bg-mint" style={{ ['--r' as string]: '6deg' }} role="status">
            see you in my inbox
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** The featured folders, which stick and pile up as you scroll. Each folder's height
 *  goes into --h, so one taller than the screen sticks only once its bottom is in view
 *  (see .case-stack in globals.css) and none of it ends up hidden under the next. */
export function FolderStack({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stack = ref.current;
    if (!stack || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        el.style.setProperty('--h', `${Math.ceil(e.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight)}px`);
      }
    });
    for (const folder of stack.children) ro.observe(folder);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="case-stack">
      {children}
    </div>
  );
}

const savesData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** A muted loop that downloads and plays only while it's on screen. With reduced motion or data saver on, it stays a still. */
export function LoopVideo({ src, poster, label, style }: { src: string; poster?: string; label: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || reducedMotion() || savesData()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.4 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label} style={style} />;
}

/** A muted loop in a phone frame. */
export function PhoneVideo({ src, poster, label }: { src?: string; poster?: string; label: string }) {
  return (
    <div className="phone">
      <span className="notch" aria-hidden="true" />
      {src ? (
        <LoopVideo src={src} poster={poster} label={label} />
      ) : poster ? (
        <img src={poster} alt={label} loading="lazy" />
      ) : null}
    </div>
  );
}
