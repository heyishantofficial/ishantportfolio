import Link from 'next/link';
import type { CSSProperties } from 'react';
import { CaseCard } from '@/components/CaseCard';
import { CopyEmail, FolderStack, WatchingSmiley } from '@/components/interactive';
import { Polaroid } from '@/components/Polaroid';
import { PixelLetters, SOCIAL_BG, Sticker, Ticket, socialIcon } from '@/components/ui';
import { CASES } from '@/content/cases';
import { EPISODES } from '@/content/episodes';
import { SITE } from '@/content/site';
import { ALL_WORK } from '@/lib/media';

const v = (o: Record<string, string | number>) => o as CSSProperties;

function Hero() {
  return (
    <section className="hero container" aria-labelledby="hero-name">
      <div className="hero-inner">
        <Polaroid id="me-bw" className="hero-float left float-y" r={-6} caption="hi, it's me" alt="Ishant, black and white portrait" sizes={HERO_SIZES} eager />
        <Polaroid id="me-cat" className="hero-float right float-y late" r={5} tape="pink" caption="me & my manager" alt="Ishant pulling a face behind a cat" sizes={HERO_SIZES} eager />

        <p className="hand intro enter-rise" style={v({ '--i': 0 })}>
          my name is
        </p>
        <div className="name-row">
          <h1 id="hero-name" className="px hero-name">
            <span className="doodle enter-doodle">
              <PixelLetters text="Ishant" enter />
            </span>
            <span className="sr-only"> Chauhan, {SITE.role}</span>
          </h1>
        </div>
        <p className="label hero-role enter-rise" style={v({ '--i': 1 })} aria-hidden="true">
          {SITE.role}
        </p>
        <p className="hero-headline enter-rise" style={v({ '--i': 3 })}>
          {SITE.tagline}
        </p>
      </div>
    </section>
  );
}

function WhatsUp() {
  return (
    <section className="section container whatsup-sec" aria-label="About me">
      <div className="whatsup">
        <Polaroid id="ep02-200k" className="wp-a reveal" r={-4} caption="200K at house of growth" alt="The House of Growth team celebrating 200K followers" sizes={PAIR_SIZES} eager />
        <div className="whatsup-text reveal">
          <p className="hand big">{SITE.aboutShort.join(' ')}</p>
          <div className="tickets">
            {SITE.skills.map((s) => (
              <Ticket key={s.label} label={s.label} emoji={s.emoji} color={s.color} />
            ))}
          </div>
          <p className="label muted" style={{ margin: '10px 0 0' }}>
            i like to read about
          </p>
          <div className="reading">
            {SITE.readingList.map((t, i) => (
              <Sticker key={t} color={(['sand', 'mint', 'sky', 'blush'] as const)[i % 4]} r={[-3, 2, -1, 3][i % 4]}>
                {t}
              </Sticker>
            ))}
          </div>
          <Link className="btn btn-ghost" href="/journey" style={{ marginTop: 10 }}>
            follow the journey ↗
          </Link>
        </div>
        <Polaroid id="ep02-play-button" className="wp-b reveal" r={4} tape="blue" caption="the silver play button" alt="The House of Growth team holding the YouTube Silver Play Button" sizes={PAIR_SIZES} eager />
      </div>
    </section>
  );
}

function Featured() {
  return (
    <section id="work" className="section container" aria-labelledby="featured">
      <header className="sec-head">
        <span className="hand">explore my work!</span>
        <h2 id="featured" className="px t-1">
          Featured work
        </h2>
        <p className="muted lede">A few things I helped make: campaigns, channels and ads that had to perform.</p>
      </header>
      <FolderStack>
        {CASES.map((c, i) => (
          <CaseCard key={c.slug} c={c} i={i} />
        ))}
      </FolderStack>
      <div style={{ marginTop: 56, display: 'flex', justifyContent: 'center' }}>
        <Link className="btn" href="/work">
          see all {ALL_WORK.length} pieces ↗
        </Link>
      </div>
    </section>
  );
}

function JourneyStrip() {
  return (
    <section className="section-tight container ep-deal" aria-labelledby="journey-h">
      <header className="sec-head">
        <span className="hand">the story so far</span>
        <h2 id="journey-h" className="px t-2">
          The journey
        </h2>
        <p className="muted">Five episodes, from editing a friend&apos;s videos to AI-led creative for brands. Swipe through, or follow the map.</p>
      </header>
      <div className="ep-strip">
        {EPISODES.map((e, i) => (
          <Link key={e.slug} href={`/journey#${e.slug}`} className="ep-card" style={v({ '--r': `${[-1.5, 1, -0.5, 1.5, -1][i]}deg`, '--i': i })}>
            <span className="top">
              <span className="px num">EP {e.n}</span>
              <Sticker color={e.color} r={4}>
                {e.period.split(' – ')[0]}
              </Sticker>
            </span>
            <span className="label">{e.company}</span>
            <h3>{e.title}</h3>
            <p>{e.logline}</p>
            <span className="bar" aria-hidden="true">
              <i style={v({ '--p': `${((i + 1) / EPISODES.length) * 100}%` })} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function WorkedWith() {
  const tilt = [-2, 1.5, -1, 2, -1.5];
  const row = (hidden: boolean) =>
    SITE.brands.map((b, i) => (
      <span key={`${b}-${hidden}`} className="brand-sticker" style={v({ '--r': `${tilt[i % tilt.length]}deg` })} aria-hidden={hidden || undefined}>
        {b}
      </span>
    ));
  return (
    <section className="section-tight brands-sec" aria-labelledby="brands-h">
      <div className="container" style={{ textAlign: 'center', marginBottom: 12 }}>
        <h2 id="brands-h" className="hand" style={{ fontSize: '1.8rem', margin: 0, color: 'var(--orange)' }}>
          worked with
        </h2>
      </div>
      <div className="marquee">
        <div className="marquee-track">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}

function LetsTalk() {
  return (
    <section className="section container" aria-labelledby="talk-h">
      <div className="talk reveal">
        <WatchingSmiley />
        <h2 id="talk-h" className="px t-giant talk-big" style={{ margin: 0 }}>
          Let&apos;s talk
        </h2>
        <p className="hand" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', maxWidth: '28ch', margin: 0 }}>
          Got a brand problem, a weird idea, or just want to say hi? Send it over.
        </p>
        <CopyEmail email={SITE.email} where="home" />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {SITE.socials.map((s) => (
            <a key={s.id} className="social-dot" style={{ background: SOCIAL_BG[s.id], width: 44, height: 44 }} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.label} ${s.handle}`}>
              {socialIcon(s.id)}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

// How wide the photos are drawn (photo only, without the 10px frame), so phones and
// tablets fetch the smaller copy. Hero: 132px on phones, else clamp(130px, 13vw, 180px).
const HERO_SIZES = '(max-width: 659px) 112px, (max-width: 999px) 110px, (max-width: 1384px) calc(13vw - 20px), 160px';
// The pair under "what's up": two columns, at most 220px.
const PAIR_SIZES = '(max-width: 499px) calc(50vw - 50px), 200px';

export default function Home() {
  return (
    <>
      <div className="scroll-progress" aria-hidden="true" />
      <Hero />
      <WhatsUp />
      <Featured />
      <JourneyStrip />
      <WorkedWith />
      <hr className="divider" />
      <LetsTalk />
    </>
  );
}
