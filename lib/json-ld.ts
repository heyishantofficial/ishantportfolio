import { SITE } from '@/content/site';

// Structured data for search engines: who this is, and where each page sits.

const ME = `${SITE.url}/#ishant`;
export const AUTHOR = { '@type': 'Person', '@id': ME, name: SITE.name, url: SITE.url };

export const SITE_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      ...AUTHOR,
      jobTitle: SITE.role,
      description: SITE.description,
      worksFor: { '@type': 'Organization', name: SITE.company },
      email: `mailto:${SITE.email}`,
      sameAs: SITE.socials.map((s) => s.href),
    },
    { '@type': 'WebSite', '@id': `${SITE.url}/#site`, name: SITE.name, url: SITE.url, inLanguage: 'en-IN', publisher: { '@id': ME } },
  ],
};

/** Home › Work › This page. The last one is the page itself. */
export const breadcrumbs = (...trail: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '' }, ...trail].map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${SITE.url}${t.path}` })),
});

/** For dangerouslySetInnerHTML: a "</script>" in someone's text can't end the tag early. */
export const ldJson = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });
