'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The road on the journey map, and everything that moves as you scroll it.
//
// The server renders a rough road (in % units, stretched over the stops) so the page
// reads fine without JavaScript. Once mounted, this measures where each film (or each
// phone pin) really sits and redraws the road through them in pixels, which lets it
// draw itself exactly as far as you've scrolled, with a little traveller at the tip.
//
// It also drives the other scroll effects by setting classes and one CSS variable:
//   .jmap-live          on the wrapper: motion is on (not set for reduced motion)
//   .is-in              on a stop once it scrolls into view: it slides in
//   .is-reached         on a stop while the road has reached it: its shapes pop
//   --vp                on each stop and on the intro: where it sits in the viewport,
//                       −1 (above) … 0 (centre) … 1 (below), for parallax and spin
//
// It gives each film its poster shortly before it scrolls into view (they wait in data-poster).
// And it watches the films: .is-watching on the wrapper and .is-playing on the stop
// clear the decorations off the picture while one plays.

type Pt = { x: number; y: number };
type Geo = { d: string; w: number; h: number; stops: number[] };

const TIP = 0.62; // the road's tip follows this point down the viewport

/** The fallback desktop road, in % units: 100 per stop, films at x 25 / 75. */
function roughWide(n: number) {
  const pts = Array.from({ length: n }, (_, i) => ({ x: i % 2 ? 75 : 25, y: 100 * i + 50 }));
  return widePath(pts, 100, 100 * n);
}

/** Through each film: loop out below it, cross between the rows, drop into the next. */
function widePath(pts: Pt[], w: number, h: number) {
  if (!pts.length) return '';
  const u = w / 100;
  const f = (v: number) => Math.round(v * 10) / 10;
  const p0 = pts[0];
  let d = `M${f(w / 2)} 0 C${f(w / 2)} ${f(p0.y * 0.44)} ${f(p0.x)} ${f(p0.y * 0.36)} ${f(p0.x)} ${f(p0.y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const t = b.y - a.y;
    const s = Math.sign(b.x - a.x) || 1;
    const mid = (a.x + b.x) / 2;
    d += ` C${f(a.x)} ${f(a.y + 0.3 * t)} ${f(a.x - s * 14 * u)} ${f(a.y + 0.28 * t)} ${f(a.x - s * 13 * u)} ${f(a.y + 0.4 * t)}`;
    d += ` S${f(mid - s * 14 * u)} ${f(a.y + 0.5 * t)} ${f(mid)} ${f(a.y + 0.5 * t)}`;
    d += ` S${f(b.x + s * 13 * u)} ${f(a.y + 0.48 * t)} ${f(b.x + s * 13 * u)} ${f(a.y + 0.62 * t)}`;
    d += ` S${f(b.x)} ${f(a.y + 0.7 * t)} ${f(b.x)} ${f(b.y)}`;
  }
  const l = pts[pts.length - 1];
  const t = h - l.y;
  d += ` C${f(l.x)} ${f(l.y + 0.6 * t)} ${f(w / 2)} ${f(l.y + 0.48 * t)} ${f(w / 2)} ${f(h)}`;
  return d;
}

/** The phone road: a wiggle down the left edge, through each pin. */
function phonePath(pts: Pt[], h: number) {
  const x = 24;
  let d = `M${x} 0`;
  let prev = 0;
  [...pts.map((p) => p.y), h].forEach((y, i) => {
    const t = y - prev;
    const b = i % 2 ? -16 : 16;
    d += ` C${x + b} ${Math.round(prev + 0.3 * t)} ${x + b} ${Math.round(y - 0.3 * t)} ${x} ${Math.round(y)}`;
    prev = y;
  });
  return d;
}

/** An element's centre inside `root`, from layout offsets (ignores transforms, so slide-ins don't move the road). */
function centreIn(el: HTMLElement, root: HTMLElement): Pt {
  let x = el.offsetWidth / 2;
  let y = el.offsetHeight / 2;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function JourneyRoad({ n }: { n: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);

  // Measure the stops and build the road in pixels; redo it whenever the layout changes.
  useIsoLayoutEffect(() => {
    const wrap = svgRef.current?.parentElement;
    if (!wrap) return;
    const wide = window.matchMedia('(min-width: 820px)');
    const measure = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const els = [...wrap.querySelectorAll<HTMLElement>(wide.matches ? '.jmap-frame' : '.jmap-dot')];
      const pts = els.map((el) => centreIn(el, wrap));
      if (!w || !h || pts.length !== n) return;
      setGeo({ d: wide.matches ? widePath(pts, w, h) : phonePath(pts, h), w, h, stops: pts.map((p) => p.y) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    wide.addEventListener('change', measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro.disconnect();
      wide.removeEventListener('change', measure);
    };
  }, [n]);

  // Scroll: draw the road up to the tip, move the traveller, and set the stops' classes.
  useEffect(() => {
    const svg = svgRef.current;
    const line = lineRef.current;
    const wrap = svg?.parentElement;
    if (!geo || !svg || !line || !wrap) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = line.getTotalLength();
    line.style.strokeDasharray = `${total}`;
    if (calm) {
      line.style.strokeDashoffset = '0';
      return;
    }
    wrap.classList.add('jmap-live');

    // Sample the road once so finding "how much road is above the tip" is a quick scan.
    const N = 400;
    const ys = new Float32Array(N + 1);
    const xs = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const p = line.getPointAtLength((total * i) / N);
      xs[i] = p.x;
      ys[i] = p.y;
    }
    const stops = [...wrap.querySelectorAll<HTMLElement>('.jmap-stop')];
    const end = wrap.parentElement?.querySelector<HTMLElement>('.jmap-end');
    const intro = document.querySelector<HTMLElement>('.journey-intro');
    const marks = [...document.querySelectorAll<HTMLElement>('.timeline-marks a')];

    let raf = 0;
    const frame = () => {
      raf = 0;
      const vh = window.innerHeight;
      // Measure everything first, then change it. Mixed together, every stop would
      // make the browser lay out the page again, on every frame of a scroll.
      const box = wrap.getBoundingClientRect();
      const rects = stops.map((li) => li.getBoundingClientRect());
      const introRect = intro?.getBoundingClientRect();
      const vp = (r: DOMRect) => (((r.top + r.height / 2 - vh / 2) / vh) || 0).toFixed(3);

      const tipY = vh * TIP - box.top;
      let i = 0;
      while (i < N && ys[i] < tipY) i++;
      const drawn = (total * i) / N;
      line.style.strokeDashoffset = `${total - drawn}`;
      const tip = tipRef.current;
      if (tip) {
        tip.style.transform = `translate(${xs[i]}px, ${ys[i]}px)`;
        tip.style.opacity = i > 0 && i < N ? '1' : '0';
      }
      let current = -1;
      stops.forEach((li, k) => {
        const r = rects[k];
        li.style.setProperty('--vp', vp(r));
        if (r.top < vh * 0.86) li.classList.add('is-in');
        const reached = tipY >= geo.stops[k] - 4;
        li.classList.toggle('is-reached', reached);
        if (reached) current = k;
      });
      marks.forEach((m, k) => m.classList.toggle('is-on', k === current));
      if (end) end.classList.toggle('is-in', i >= N);
      if (intro && introRect) intro.style.setProperty('--vp', vp(introRect));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    frame();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [geo]);

  // Posters load as you get near them. Each is as big as a photo, and a <video> can't lazy-load its own.
  useEffect(() => {
    const films = [...(svgRef.current?.parentElement?.querySelectorAll<HTMLVideoElement>('video[data-poster]') ?? [])];
    const show = (v: HTMLVideoElement) => (v.poster = v.dataset.poster!);
    if (typeof IntersectionObserver === 'undefined') return films.forEach(show);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          show(e.target as HTMLVideoElement);
        }
      },
      { rootMargin: '900px 0px' },
    );
    films.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, []);

  // One film at a time, with nothing on top of it. Media events don't bubble, so listen on the way down.
  useEffect(() => {
    const wrap = svgRef.current?.parentElement;
    if (!wrap) return;
    const films = [...wrap.querySelectorAll<HTMLVideoElement>('.jmap-video')];
    const sync = (e: Event) => {
      if (!films.includes(e.target as HTMLVideoElement)) return;
      if (e.type === 'play') films.forEach((f) => f !== e.target && f.pause());
      films.forEach((f) => f.closest('.jmap-stop')?.classList.toggle('is-playing', !f.paused));
      wrap.classList.toggle('is-watching', films.some((f) => !f.paused));
    };
    wrap.addEventListener('play', sync, true);
    wrap.addEventListener('pause', sync, true);
    return () => {
      wrap.removeEventListener('play', sync, true);
      wrap.removeEventListener('pause', sync, true);
    };
  }, []);

  if (!geo) {
    const pinYs = Array.from({ length: n }, (_, i) => ({ x: 24, y: 100 * i + 50 }));
    return (
      <>
        <svg ref={svgRef} className="jmap-road jmap-road-rough jmap-road-wide" viewBox={`0 0 100 ${100 * n}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={roughWide(n)} />
        </svg>
        <svg className="jmap-road jmap-road-rough jmap-road-phone" viewBox={`0 0 48 ${100 * n}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={phonePath(pinYs, 100 * n)} />
        </svg>
      </>
    );
  }
  return (
    <>
      <svg ref={svgRef} className="jmap-road" viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
        <path className="jmap-road-ghost" d={geo.d} />
        <path ref={lineRef} className="jmap-road-line" d={geo.d} />
      </svg>
      {/* The traveller rides above the films, so it never disappears behind one, and steps aside while one plays. */}
      <div ref={tipRef} className="jmap-traveller" style={{ opacity: 0 }} aria-hidden="true">
        <svg viewBox="-20 -20 40 40">
          <circle className="jmap-traveller-ring" r="16" />
          <circle r="15" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="2.5" />
          <circle cx="-5" cy="-3" r="2" fill="var(--ink)" />
          <circle cx="5" cy="-3" r="2" fill="var(--ink)" />
          <path d="M-6 4 Q0 10 6 4" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    </>
  );
}
