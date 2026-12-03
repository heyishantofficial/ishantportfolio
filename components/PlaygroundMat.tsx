'use client';

import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { track } from '@/lib/analytics';

export interface Piece {
  key: string;
  /** Start position as a percentage of the mat (top-left corner of the piece). */
  x: number;
  y: number;
  /** Start position on phones and tablets (under 900px), where the mat is a taller two-column board. */
  m?: { x: number; y: number };
  node: ReactNode;
}

type Pos = { x: number; y: number };

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The furthest each piece can sit (in % of the mat) and still be fully on it. */
function limits(mat: HTMLElement) {
  const box = mat.getBoundingClientRect();
  const out: Record<string, Pos> = {};
  for (const el of mat.querySelectorAll<HTMLElement>('[data-piece]')) {
    const r = el.getBoundingClientRect();
    out[el.dataset.piece!] = {
      x: Math.max(0, ((box.width - r.width) / box.width) * 100),
      y: Math.max(0, ((box.height - r.height) / box.height) * 100),
    };
  }
  return out;
}

/** A cutting mat where pieces can be dragged and thrown. Positions are kept as % so resizing keeps the layout. */
export function PlaygroundMat({ pieces, label }: { pieces: Piece[]; label: string }) {
  const mat = useRef<HTMLDivElement>(null);
  // Where the user has dragged pieces to. Until then each piece sits
  // at its planned spot, which CSS picks per screen size, so the first paint is right.
  const [pos, setPos] = useState<Record<string, Pos>>({});
  const [small, setSmall] = useState(false);
  const [order, setOrder] = useState<string[]>(() => pieces.map((p) => p.key));
  const dragged = useRef(false);
  const tracked = useRef(false);

  const [lim, setLim] = useState<Record<string, Pos>>({});

  const bringToFront = (key: string) => setOrder((o) => [...o.filter((k) => k !== key), key]);

  // The start positions are planned for a wide mat. Measure how far each piece
  // can go and show it no further, so on a narrow mat nothing hangs off the
  // edge. The planned position is kept, so the layout comes back when the mat
  // gets wider again.
  useLayoutEffect(() => {
    const m = mat.current;
    if (!m) return;
    const mq = window.matchMedia('(max-width: 899px)');
    const measure = () => {
      setSmall(mq.matches);
      if (m.clientWidth && m.clientHeight) setLim(limits(m));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(m);
    for (const el of m.querySelectorAll('[data-piece]')) ro.observe(el);
    mq.addEventListener('change', measure);
    return () => {
      ro.disconnect();
      mq.removeEventListener('change', measure);
    };
  }, []);

  const planned = (p: Piece): Pos => (small && p.m ? p.m : { x: p.x, y: p.y });
  /** Inline left/top once measured; before that, undefined lets the CSS defaults place the piece. */
  const shown = (p: Piece): Pos | undefined => {
    const l = lim[p.key];
    if (!l) return undefined;
    const at = pos[p.key] ?? planned(p);
    return { x: Math.min(at.x, l.x), y: Math.min(at.y, l.y) };
  };

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>, key: string) => {
    if (e.button !== 0 || !mat.current) return;
    const el = e.currentTarget;
    const box = mat.current.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const baseLeft = rect.left - box.left;
    const baseTop = rect.top - box.top;
    const maxX = box.width - rect.width;
    const maxY = box.height - rect.height;
    let dx = 0;
    let dy = 0;
    let last = { x: e.clientX, y: e.clientY, t: performance.now() };
    let vx = 0;
    let vy = 0;
    dragged.current = false;
    el.setPointerCapture(e.pointerId);
    el.classList.add('lifted');
    bringToFront(key);

    const clampDelta = (nx: number, ny: number) => ({
      x: Math.min(Math.max(nx, -baseLeft), maxX - baseLeft),
      y: Math.min(Math.max(ny, -baseTop), maxY - baseTop),
    });

    const move = (ev: PointerEvent) => {
      const c = clampDelta(ev.clientX - startX, ev.clientY - startY);
      dx = c.x;
      dy = c.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) dragged.current = true;
      const now = performance.now();
      const dt = Math.max(1, now - last.t);
      vx = ((ev.clientX - last.x) / dt) * 16;
      vy = ((ev.clientY - last.y) / dt) * 16;
      last = { x: ev.clientX, y: ev.clientY, t: now };
      el.style.transform = `translate(${dx}px, ${dy}px)`;
    };

    const commit = () => {
      el.style.transform = '';
      el.classList.remove('lifted');
      setPos((p) => ({ ...p, [key]: { x: ((baseLeft + dx) / box.width) * 100, y: ((baseTop + dy) / box.height) * 100 } }));
      if (dragged.current && !tracked.current) {
        tracked.current = true;
        track('playground_drag');
      }
    };

    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      // pointercancel means the browser took the gesture (a page scroll): just drop the piece.
      if (ev.type === 'pointercancel' || reduce() || Math.hypot(vx, vy) < 2) return commit();
      // Throw: keep sliding with friction until it stops.
      const glide = () => {
        vx *= 0.9;
        vy *= 0.9;
        const c = clampDelta(dx + vx, dy + vy);
        if (c.x !== dx + vx) vx *= -0.4; // bounce off the mat's edge
        if (c.y !== dy + vy) vy *= -0.4;
        dx = c.x;
        dy = c.y;
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        if (Math.hypot(vx, vy) > 0.4) requestAnimationFrame(glide);
        else commit();
      };
      requestAnimationFrame(glide);
    };

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }, []);

  // A drag shouldn't also count as a click on a link inside the piece.
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragged.current) {
      e.preventDefault();
      e.stopPropagation();
      dragged.current = false;
    }
  };

  return (
    <>
      <div ref={mat} className="mat" role="region" aria-label={label} onClickCapture={onClickCapture}>
        {pieces.map((p) => {
          const at = shown(p);
          return (
          <div
            key={p.key}
            data-piece={p.key}
            className="drag"
            style={{
              '--dx': `${p.x}%`,
              '--dy': `${p.y}%`,
              ...(p.m ? { '--mx': `${p.m.x}%`, '--my': `${p.m.y}%` } : {}),
              left: at ? `${at.x}%` : undefined,
              top: at ? `${at.y}%` : undefined,
              zIndex: order.indexOf(p.key) + 1,
            } as CSSProperties}
            onPointerDown={(e) => onPointerDown(e, p.key)}
          >
            {p.node}
          </div>
          );
        })}
      </div>
    </>
  );
}
