import { SITE } from '@/content/site';
import { SITE_LD, ldJson } from '@/lib/json-ld';
import { Footer } from './Footer';
import { AnalyticsInit } from './interactive';
import { Nav } from './Nav';

/** The public site's frame: nav, footer, the first-visit splash and analytics. */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="splash" aria-hidden="true">
        <p className="hand">oh, hey! you found me 👋</p>
      </div>
      <Nav resume={SITE.resume} socials={SITE.socials} />
      <main id="main">{children}</main>
      <Footer />
      <AnalyticsInit />
      <script type="application/ld+json" dangerouslySetInnerHTML={ldJson(SITE_LD)} />
    </>
  );
}
