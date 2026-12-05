'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type CSSProperties } from 'react';
import type { SiteContent } from '@/content/site';
import { track } from '@/lib/analytics';
import { SOCIAL_BG, SmileyFace, socialIcon } from './ui';

const TABS = [
  { href: '/', label: 'Home', icon: '★' },
  { href: '/work', label: 'Work', icon: '▶' },
  { href: '/journal', label: 'Journal', icon: '¶' },
  { href: '/journey', label: 'Journey', icon: '✎' },
  { href: '/playground', label: 'Playground', icon: '◆' },
];

const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

/** The links come in as props: importing the site's text here would put all of it in every page's JavaScript. */
export function Nav({ resume, socials }: Pick<SiteContent, 'resume' | 'socials'>) {
  const path = usePathname() || '/';
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (next: boolean) => setOpenOn(next ? path : null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // The menu covers the page, so Tab and screen readers shouldn't wander into it.
    const covered = document.querySelectorAll('#main, .footer');
    covered.forEach((el) => el.setAttribute('inert', ''));
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      covered.forEach((el) => el.removeAttribute('inert'));
    };
  }, [open]);

  const navSocials = socials.filter((s) => ['instagram', 'linkedin', 'youtube'].includes(s.id));

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link href="/" className="brand-mark" aria-label="Ishant, home">
            <SmileyFace className="smiley smiley-sm" />
            <span className="px">ishant</span>
          </Link>

          <nav aria-label="Main">
            <div className="nav-tabs">
              {TABS.map((t) => (
                <Link key={t.href} href={t.href} aria-current={isActive(path, t.href) ? 'page' : undefined}>
                  <span aria-hidden="true">{t.icon}</span>
                  {t.label}
                </Link>
              ))}
            </div>
          </nav>

          <div className="nav-right">
            <div className="socials">
              {navSocials.map((s) => (
                <a
                  key={s.id}
                  className="social-dot"
                  style={{ background: SOCIAL_BG[s.id] }}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  onClick={() => track('social_click', { network: s.id, where: 'nav' })}
                >
                  {socialIcon(s.id)}
                </a>
              ))}
            </div>
            <a className="btn btn-ghost btn-sm nav-resume" href={resume} target="_blank" rel="noopener" onClick={() => track('resume_download', { where: 'nav' })}>
              Resume ↓
            </a>
            <Link className="btn btn-sm" href="/contact" style={{ boxShadow: '3px 3px 0 var(--yellow)' }}>
              ♥ Contact
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm menu-btn"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(!open)}
            >
              {open ? 'Close' : 'Menu'}
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Menu">
          {TABS.map((t, i) => (
            <Link key={t.href} href={t.href} className="big" style={{ '--i': i } as CSSProperties} aria-current={isActive(path, t.href) ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
          <Link href="/contact" className="big" style={{ '--i': TABS.length } as CSSProperties} aria-current={path === '/contact' ? 'page' : undefined}>
            Contact
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
            <a className="btn btn-ghost btn-sm" href={resume} target="_blank" rel="noopener" onClick={() => track('resume_download', { where: 'menu' })}>
              Resume ↓
            </a>
            {socials.map((s) => (
              <a key={s.id} className="social-dot" style={{ background: SOCIAL_BG[s.id], width: 40, height: 40 }} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                {socialIcon(s.id)}
              </a>
            ))}
          </div>
        </nav>
      ) : (
        /* Phones and tablets: the same tabs, always in reach at the bottom of the screen.
           Outside the header, whose blur would pin a fixed child to it. */
        <nav className="deck" aria-label="Pages">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={isActive(path, t.href) ? 'page' : undefined}
              // Already here: back to the top, as in any app.
              onClick={() => path === t.href && window.scrollTo({ top: 0 })}
            >
              {/* U+FE0E: draw the symbol as text, never as an emoji. */}
              <span aria-hidden="true">{`${t.icon}\uFE0E`}</span>
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
