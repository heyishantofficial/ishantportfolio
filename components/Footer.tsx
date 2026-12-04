import { SITE } from '@/content/site';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div style={{ display: 'grid', gap: 8, justifyItems: 'center', textAlign: 'center' }}>
          <p className="px t-3" style={{ margin: 0 }}>
            {SITE.name}
          </p>
          <p className="label muted" style={{ margin: 0 }}>
            {/* The year is set when the site is built, which happens on every deploy. */}
            {/* oxlint-disable-next-line react/purity */}
            © {new Date().getFullYear()} · {SITE.email}
          </p>
        </div>
      </div>
    </footer>
  );
}
