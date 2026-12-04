'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { track } from '@/lib/analytics';
import {
  atRest,
  CLIP_REST,
  clipTransform,
  coverTransform,
  glare,
  mix,
  motionAt,
  placeTransform,
  PRINT_TOP,
  PRINT_X,
  printTransform,
  printWidth,
  simulate,
  SPINE,
  STACK,
  TRIP,
  trip,
  tripStart,
  type Motion,
  type Place,
  type Run,
} from '@/lib/folder-motion';
import type { WorkView } from '@/lib/media';
import { Lightbox } from './Lightbox';
import { Tile } from './WorkGrid';

export interface Folder {
  id: string;
  label: string;
  items: WorkView[];
}

/** How each folder lies on the shelf when it's closed. */
const TILT = [-1.6, 1.1, -0.7, 1.7, -1.2];
/** Prints that fly. The rest are below the fold, so they're simply there. */
const MAX_FLYING = 18;
/** Open cover and back panel side by side, and how far the cover reaches left of the folder (of its width). */
const SPREAD = 1.9;
const REACH = 0.86;

/** `clock` is one of the run's own animations: the browser knows best how far along it is. */
type Flight = { run: Run; clock: Animation | null; tiles: HTMLElement[] };
type View = { open: string | null; leaving: string[] };

const NONE: WorkView[] = [];

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * The work page: one folder per category. Opening one takes its clip off, swings the
 * cover round and slides its files out over the table, where each opens in the player.
 *
 * At rest everything is plain CSS (app/(site)/work/folders.css) and works without
 * script. A click plays the springs in lib/folder-motion.ts out in one go and hands
 * the browser the keyframes; when they finish, they're dropped and the CSS is left.
 */
export function WorkFolders({ folders }: { folders: Folder[] }) {
  const [view, setView] = useState<View>({ open: null, leaving: [] });
  const [playing, setPlaying] = useState<number | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  // What's going on right now, for code that runs outside a render.
  const now = useRef({ open: null as string | null, flights: new Map<number, Flight>(), anims: [] as Animation[], turn: 0, width: 0, warm: new Set<number>() });

  const shells = () => [...(shelf.current?.children ?? [])] as HTMLElement[];
  const gridOf = useCallback((i: number) => files.current?.querySelector<HTMLElement>(`#files-${folders[i].id}`) ?? null, [folders]);

  /** Where every folder belongs, as an offset from its own spot in the layout. */
  const places = useCallback((open: number): { compact: boolean; rests: Place[]; height: number | null } => {
    const els = shells();
    const box = shelf.current!;
    const w = els[0].offsetWidth;
    const h = els[0].offsetHeight;
    const spots = els.map((el) => ({ x: el.offsetLeft, y: el.offsetTop }));
    const compact = spots.some((s) => s.y !== spots[0].y);
    const shut = (i: number): Place => ({ x: 0, y: 0, s: 1, r: TILT[i % TILT.length], o: 1 });
    if (open < 0) return { compact, rests: els.map((_, i) => shut(i)), height: null };

    const left = spots[0].x;
    if (compact) {
      // Phones and tablets: the open folder has the row to itself.
      const inner = box.clientWidth - left * 2;
      const rests = els.map((_, i): Place =>
        i === open ? { x: left + (inner - SPREAD * w) / 2 + REACH * w - spots[i].x, y: spots[0].y - spots[i].y, s: 1, r: 0, o: 1 } : { ...shut(i), o: 0 },
      );
      return { compact, rests, height: spots[0].y + h + parseFloat(getComputedStyle(box).paddingBottom) };
    }
    // One row: the others shrink and shuffle along to make room for the cover.
    const gap = 22;
    const others = els.length - 1;
    const total = spots[others].x + w - left;
    const s = Math.min(0.86, (total - SPREAD * w - gap * others) / (others * w));
    let x = left + (total - SPREAD * w - others * (s * w + gap)) / 2;
    const rests = els.map((_, i): Place => {
      if (i === open) {
        const at = x + REACH * w;
        x += SPREAD * w + gap;
        return { x: at - spots[i].x, y: 0, s: 1, r: 0, o: 1 };
      }
      const at = x;
      x += s * w + gap;
      return { x: at - spots[i].x - (w * (1 - s)) / 2, y: (h * (1 - s)) / 2, s, r: TILT[i % TILT.length] * 0.6, o: 1 };
    });
    return { compact, rests, height: null };
  }, []);

  /** Put the folders where they belong, without any motion. */
  const settle = useCallback(
    (open: number) => {
      const p = places(open);
      shells().forEach((el, i) => {
        el.style.transform = placeTransform(p.rests[i]);
        el.style.opacity = String(p.rests[i].o);
        el.style.visibility = p.rests[i].o ? '' : 'hidden';
      });
      shelf.current!.style.height = p.height === null ? '' : px(p.height);
      return p;
    },
    [places],
  );

  /** Pack the files of a grid: each takes as many of its thin rows as it's tall, so the gaps close up. */
  const pack = useCallback((grid: HTMLElement | null) => {
    if (!grid) return;
    const style = getComputedStyle(grid);
    const gap = parseFloat(style.columnGap) || 16;
    const heights = [...grid.children].map((el) => (el.firstElementChild as HTMLElement).offsetHeight);
    grid.dataset.packed = '';
    [...grid.children].forEach((el, i) => ((el as HTMLElement).style.gridRowEnd = `span ${Math.ceil((heights[i] + gap) / 4)}`));
  }, []);

  const finish = useCallback(() => {
    const s = now.current;
    s.turn++;
    flushSync(() => setView({ open: s.open, leaving: [] }));
    for (const a of s.anims) a.cancel();
    s.anims = [];
    for (const f of s.flights.values()) for (const t of f.tiles) t.style.zIndex = '';
    s.flights.clear();
    root.current?.classList.remove('is-moving');
    if (files.current) files.current.style.top = '';
  }, []);

  const show = useCallback(
    (id: string | null) => {
      const s = now.current;
      if (id === s.open || !root.current || !shelf.current || !files.current) return;
      const prev = folders.findIndex((f) => f.id === s.open);
      const next = folders.findIndex((f) => f.id === id);
      const els = shells();
      const turn = ++s.turn;
      s.open = id;
      setPlaying(null);
      history.replaceState(null, '', id ? `#${id}` : window.location.pathname + window.location.search);
      if (id) track('folder_open', { folder: id });

      const still = reduced();

      // 1. Where is everything this very moment? A click halfway through starts from there.
      const seen = els.map((el): Place => {
        const c = getComputedStyle(el);
        const m = new DOMMatrixReadOnly(c.transform === 'none' ? '' : c.transform);
        return { x: m.e, y: m.f, s: Math.hypot(m.a, m.b), r: (Math.atan2(m.b, m.a) * 180) / Math.PI, o: Number(c.opacity) };
      });
      const movers = new Map<number, { motion: Motion; tiles: HTMLElement[] } | null>();
      for (const [i, f] of s.flights) movers.set(i, { motion: motionAt(f.run, Number(f.clock?.currentTime ?? 0)), tiles: f.tiles });
      for (const i of [prev, next]) if (i >= 0 && !movers.has(i)) movers.set(i, null);
      const filesTop = files.current.offsetTop;
      const rootTop = root.current.getBoundingClientRect().top;
      const rootHeight = root.current.offsetHeight;
      for (const a of s.anims) a.cancel();
      s.anims = [];
      for (const f of s.flights.values()) for (const tile of f.tiles) tile.style.zIndex = '';
      s.flights.clear();

      // 2. The page as it will be once everything has landed. Held at its old height while it's
      // rearranged: a page that's short for a moment would lose its scroll position.
      root.current.style.minHeight = px(rootHeight);
      const leaving = still ? [] : [...movers.keys()].filter((i) => i !== next).map((i) => folders[i].id);
      flushSync(() => setView({ open: id, leaving }));
      const { rests, compact } = settle(next);
      if (next >= 0) pack(gridOf(next));
      // Packing up, the files lift out of the page so the folders can have their room back.
      files.current.style.top = next < 0 && !still ? px(filesTop) : '';

      // 3. The shelf goes under the nav: gently from above, at once from deep down in the files.
      const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64;
      const goal = Math.max(0, shelf.current.getBoundingClientRect().top + window.scrollY - nav - 4);
      const away = window.scrollY - goal;
      let top = window.scrollY;
      if (next < 0 && !still) {
        // The footer follows the last file up instead of jumping.
        const settledHeight = shelf.current.offsetHeight;
        const cut = Math.max(settledHeight, Math.min(rootHeight, window.innerHeight - (away > 120 ? rootTop + away : rootTop)));
        s.anims.push(root.current.animate({ minHeight: [px(cut), px(settledHeight)] }, { duration: 620, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', delay: 160, fill: 'both' }));
      }
      if (away > 120) window.scrollTo({ top: (top = goal), behavior: 'instant' });
      else if (next >= 0 && away < -8) {
        window.scrollTo({ top: goal, behavior: still ? 'instant' : 'smooth' });
        top = goal;
      }
      root.current.style.minHeight = '';
      if (still) return;
      root.current.classList.add('is-moving');

      // 4. Measure once: the shelf, the folders, and the files that will be on screen.
      const box = shelf.current.getBoundingClientRect();
      const w = els[0].offsetWidth;
      const h = els[0].offsetHeight;
      const spots = els.map((el) => ({ x: box.left + el.offsetLeft + w / 2, y: box.top + el.offsetTop + h / 2 }));
      const shift = top - window.scrollY;
      const flights = new Map<number, Flight & { rects: DOMRect[] }>();
      for (const [i, was] of movers) {
        const tiles = [...(gridOf(i)?.children ?? [])] as HTMLElement[];
        let flying = was?.tiles;
        let rects: DOMRect[];
        if (flying) rects = flying.map((el) => el.getBoundingClientRect());
        else {
          const all = tiles.slice(0, MAX_FLYING + 6).map((el) => ({ el, rect: el.getBoundingClientRect() }));
          const inView = all.filter(({ rect }) => rect.top - shift < window.innerHeight + 30 && rect.bottom - shift > 0).slice(0, MAX_FLYING);
          flying = inView.map((v) => v.el);
          rects = inView.map((v) => v.rect);
        }
        for (const el of tiles) el.toggleAttribute('data-fly', flying.includes(el));
        const run = simulate(was?.motion ?? atRest(flying.length, i !== next), i === next);
        flights.set(i, { run, clock: null, tiles: flying, rects });
      }

      // 5. Turn the springs into keyframes.
      const lead = flights.get(next >= 0 ? next : prev) ?? [...flights.values()][0];
      const leave = tripStart(lead.run);
      const start = seen.map((p, i): Place =>
        // On a phone the next folder slides in from the side, not from its hidden spot further down.
        compact && i === next && p.o < 0.05 ? { ...rests[i], x: rests[i].x + box.width * 0.5, r: 7, o: 0 } : p,
      );
      // …and the last one slides out the other way.
      const end = rests.map((p, i): Place => (compact && next >= 0 && i !== next && seen[i].o > 0.05 && movers.has(i) ? { ...seen[i], x: seen[i].x - box.width * 0.4, r: -5, o: 0 } : p));
      const placeAt = (i: number, ms: number) => mix(start[i], end[i], trip(ms - leave));
      const play = (el: Element | null | undefined, frames: PropertyIndexedKeyframes, duration: number) => {
        if (!el) return null;
        const a = el.animate(frames, { duration, easing: 'linear', fill: 'both' });
        s.anims.push(a);
        return a;
      };

      const steps = Math.ceil((leave + TRIP) / 20);
      els.forEach((el, i) => {
        const own = flights.get(i);
        const ticks = Array.from({ length: steps + 1 }, (_, k) => placeAt(i, (k / steps) * (leave + TRIP)));
        const frames: PropertyIndexedKeyframes = { transform: ticks.map(placeTransform) };
        if (ticks[0].o !== 1 || end[i].o !== 1) {
          frames.opacity = ticks.map((p) => p.o.toFixed(3));
          frames.visibility = ticks.map(() => 'visible');
        }
        play(el, frames, leave + TRIP);
        if (!own) return;

        const { samples, duration } = own.run;
        const part = (name: string) => el.querySelector(`.wf-${name}`);
        own.clock = play(part('cover'), { transform: samples.map(coverTransform) }, duration);
        play(part('clip'), { transform: samples.map((m) => clipTransform(m, w)) }, duration);
        play(part('glare'), { opacity: samples.map(glare) }, duration);
        play(part('shade'), { opacity: samples.map(glare) }, duration);
        // While the cover is edge-on its two faces swap, and so do the prints inside and the files on the table.
        const shut = samples.map((m) => (m.cover > 0.5 ? 0 : 1));
        for (const name of ['front', 'pin', 'peeks']) play(part(name), { opacity: shut, easing: 'step-end' }, duration);
        play(part('inside'), { opacity: shut.map((v) => 1 - v), easing: 'step-end' }, duration);

        own.tiles.forEach((tile, n) => {
          const rect = own.rects[n];
          const k = STACK[n % STACK.length];
          const ratio = rect.height / rect.width;
          const width = printWidth(ratio) * w;
          const inside = { x: (PRINT_X + k.dx) * w - w / 2, y: (PRINT_TOP + k.dy) * w + (width * ratio) / 2 - h / 2 };
          const spot = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          const transform: string[] = [];
          const opacity: string[] = [];
          samples.forEach((m, f) => {
            const at = placeAt(i, (f / (samples.length - 1)) * duration);
            transform.push(
              printTransform(m, n, { x: spots[i].x + at.x + inside.x * at.s - spot.x, y: spots[i].y + at.y + inside.y * at.s - spot.y, s: (width * at.s) / rect.width, r: k.r }),
            );
            const out = m.cover > 0.5 || m.prints[n] > 0.02;
            opacity.push(out ? Math.max(at.o, Math.min(1, m.prints[n] * 3)).toFixed(3) : '0');
          });
          tile.style.zIndex = String(own.tiles.length - n);
          play(tile, { transform, opacity }, duration);
        });
      });

      for (const [i, f] of flights) s.flights.set(i, f);
      const ends = s.anims.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0));
      s.anims[ends.indexOf(Math.max(...ends))].onfinish = () => now.current.turn === turn && finish();
    },
    [finish, folders, gridOf, pack, settle],
  );

  // A link like /work#ai opens that folder once the page is up.
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (folders.some((f) => f.id === id)) show(id);
    };
    const timer = window.setTimeout(fromHash, 450);
    window.addEventListener('hashchange', fromHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', fromHash);
    };
  }, [folders, show]);

  // A new width means new places for everything: drop any motion and lay it out again.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const s = now.current;
    const layout = () => {
      const i = folders.findIndex((f) => f.id === s.open);
      if (i < 0) return;
      settle(i);
      pack(gridOf(i));
    };
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === s.width) return;
      const first = s.width === 0;
      s.width = el.clientWidth;
      if (first) return;
      if (s.anims.length) finish();
      if (s.open) layout();
      else settle(-1);
    });
    ro.observe(el);
    // Titles may wrap differently once the fonts are in.
    void document.fonts?.ready.then(() => {
      if (!s.anims.length) layout();
    });
    return () => {
      ro.disconnect();
      for (const a of s.anims) a.cancel();
      s.anims = [];
      s.flights.clear();
    };
  }, [finish, folders, gridOf, pack, settle]);

  const { open } = view;

  const shut = useCallback(() => {
    const i = folders.findIndex((f) => f.id === now.current.open);
    const inFiles = files.current?.contains(document.activeElement);
    show(null);
    // The button or file that had the focus is going away: hand it to the folder.
    if (inFiles && i >= 0) shells()[i].querySelector('button')?.focus({ preventScroll: true });
  }, [folders, show]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Esc in the player only closes the player.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) shut();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, shut]);

  // On a phone the row of names scrolls sideways: keep the open one in view.
  useEffect(() => {
    const row = chips.current;
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !on || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' });
  }, [open]);

  /** Fetch the first pictures as soon as someone reaches for a folder. */
  const warm = (i: number) => {
    const done = now.current.warm;
    if (done.has(i)) return;
    done.add(i);
    for (const it of folders[i].items.slice(0, 10)) if (it.thumb) new Image().src = it.thumb;
  };

  // A closed folder turns towards the pointer and a sheen follows it across the plastic.
  const lean = (e: PointerEvent<HTMLButtonElement>, on: boolean) => {
    if (e.pointerType !== 'mouse') return;
    const rig = e.currentTarget.firstElementChild as HTMLElement;
    const sheen = rig.querySelector<HTMLElement>('.wf-sheen');
    if (!on || e.currentTarget.getAttribute('aria-expanded') === 'true' || reduced()) {
      rig.style.transform = '';
      if (sheen) sheen.style.transform = '';
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    rig.style.transform = `perspective(700px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg)`;
    if (sheen) sheen.style.transform = `translate(${(x * 28).toFixed(1)}%, ${(y * 24).toFixed(1)}%)`;
  };

  const busy = open !== null || view.leaving.length > 0;

  return (
    <div ref={root} className="wf-root" style={{ '--clip-rest': `translate(${CLIP_REST.x * 100}cqw, ${CLIP_REST.y * 100}cqw) rotate(${CLIP_REST.r}deg)`, '--spine': `${SPINE * 100}%` } as CSSProperties}>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <Metal id="wf-wire" stops={WIRE} slant />
        <Metal id="wf-jaw" stops={JAW} />
      </svg>

      <div ref={shelf} className="wf-shelf">
        {folders.map((f, i) => {
          const isOpen = open === f.id;
          return (
            <h2
              key={f.id}
              className={`wf wf-${f.id}${isOpen ? ' is-open' : ''}${view.leaving.includes(f.id) ? ' is-leaving' : ''}`}
              style={{ '--i': i, transform: `rotate(${TILT[i % TILT.length]}deg)` } as CSSProperties}
            >
              <button
                type="button"
                className="wf-btn"
                aria-expanded={isOpen}
                aria-controls={`files-${f.id}`}
                onClick={(e) => {
                  (e.currentTarget.firstElementChild as HTMLElement).style.transform = '';
                  show(isOpen ? null : f.id);
                }}
                onPointerEnter={() => warm(i)}
                onPointerDown={() => warm(i)}
                onFocus={() => warm(i)}
                onPointerMove={(e) => lean(e, true)}
                onPointerLeave={(e) => lean(e, false)}
              >
                <span className="wf-rig">
                  <span className="wf-back" />
                  <span className="wf-tab" />
                  <span className="wf-paper" />
                  <span className="wf-paper wf-ruled">
                    <span className="hand" aria-hidden="true">
                      all out on
                      <br />
                      the table ↓
                    </span>
                  </span>
                  <Prints items={f.items} className="wf-peeks" />
                  <span className="wf-cover">
                    <span className="wf-front">
                      <Prints items={f.items} className="wf-ghost" />
                      <span className="wf-tint" />
                      <span className="wf-sheen" />
                      <span className="wf-words">
                        <span className="wf-no" aria-hidden="true">
                          File 0{i + 1}
                        </span>
                        <span className="px wf-name">{f.label}</span>
                        <span className="sr-only">, </span>
                        <span className="hand wf-count">
                          {f.items.length} {f.items.length === 1 ? 'piece' : 'pieces'}
                        </span>
                      </span>
                      <span className="wf-glare" />
                    </span>
                    <span className="wf-inside" aria-hidden="true">
                      <span className="wf-label">
                        <span className="px">{f.label}</span>
                        <span className="wf-no">{f.items.length} inside</span>
                      </span>
                      <span className="wf-shade" />
                    </span>
                    <svg className="wf-pin" viewBox="0 0 24 94" aria-hidden="true">
                      <path d="M9 26V72a4.5 4.5 0 0 0 9 0V12a8 8 0 0 0-16 0V80a10 10 0 0 0 20 0V30" fill="none" stroke="url(#wf-wire)" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="wf-spine" />
                  <svg className="wf-clip" viewBox="0 0 120 64" aria-hidden="true">
                    <path d="M79 10h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H79z" fill="#191510" opacity=".22" />
                    <path d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49" fill="none" stroke="#4d5256" strokeWidth="4.4" strokeLinecap="round" />
                    <path d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49" fill="none" stroke="url(#wf-wire)" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" fill="url(#wf-jaw)" />
                  </svg>
                </span>
              </button>
            </h2>
          );
        })}
      </div>

      <div ref={files} className={`wf-files${busy ? ' is-on' : ''}${busy && !open ? ' is-packing' : ''}`}>
        <div className="wf-bar">
          <div ref={chips} className="wf-chips" role="group" aria-label="Folders">
            {folders.map((f) => (
              <button key={f.id} type="button" className="filter-chip" aria-pressed={open === f.id} onPointerEnter={() => warm(folders.indexOf(f))} onClick={() => (open === f.id ? shut() : show(f.id))}>
                {f.label} <span className="count">{f.items.length}</span>
              </button>
            ))}
          </div>
          <button type="button" className="filter-chip wf-shut" onClick={shut} aria-label="Close the folder">
            ✕ <span>Close</span>
          </button>
        </div>
        <div className="wf-grids">
          {folders.map((f) => (
            <Files key={f.id} folder={f} state={open === f.id ? 'is-open' : view.leaving.includes(f.id) ? 'is-leaving' : ''} onPlay={setPlaying} />
          ))}
        </div>
      </div>

      <Lightbox items={folders.find((f) => f.id === open)?.items ?? NONE} index={playing} onIndex={setPlaying} onClose={() => setPlaying(null)} />
    </div>
  );
}

const WIRE = ['#8f9498 0', '#f7f9fa .3', '#7d8387 .52', '#eef1f2 .74', '#6d7377 1'];
const JAW = ['#3a3733 0', '#12100d .3', '#57534d .55', '#14120f .75', '#26231f 1'];

/** The gradients for the clips, shared by all the folders. */
function Metal({ id, stops, slant = false }: { id: string; stops: string[]; slant?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2={slant ? '1' : '0'}>
      {stops.map((s) => {
        const [color, offset] = s.split(' ');
        return <stop key={offset} offset={offset} stopColor={color} />;
      })}
    </linearGradient>
  );
}

/** A folder's files on the table. Only the ones that open or close render again. */
const Files = memo(function Files({ folder, state, onPlay }: { folder: Folder; state: string; onPlay: (n: number) => void }) {
  return (
    <ul id={`files-${folder.id}`} className={`wf-grid ${state}`} aria-label={folder.label}>
      {folder.items.map((item, n) => (
        <li key={item.id} className="wf-file">
          <Tile item={item} onOpen={() => onPlay(n)} />
        </li>
      ))}
    </ul>
  );
});

/** The top three prints as they lie in the folder: once for real, once blurred as seen through the plastic. */
const Prints = memo(function Prints({ items, className }: { items: WorkView[]; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {items
        .slice(0, 3)
        .map((it, i) => {
          const k = STACK[i];
          const ratio = it.h / it.w;
          const width = printWidth(ratio * 0.92 + 0.19);
          return (
            <span
              key={it.id}
              className="wf-print"
              style={{ left: `${((PRINT_X + k.dx - width / 2) * 100).toFixed(2)}cqw`, top: `${((PRINT_TOP + k.dy) * 100).toFixed(2)}cqw`, width: `${(width * 100).toFixed(2)}cqw`, rotate: `${k.r}deg`, '--n': i } as CSSProperties}
            >
              {it.thumb ? <img src={it.thumb} alt="" decoding="async" draggable={false} style={{ aspectRatio: `${it.w} / ${it.h}` }} /> : <span style={{ aspectRatio: `${it.w} / ${it.h}` }} />}
            </span>
          );
        })
        .reverse()}
    </span>
  );
});
