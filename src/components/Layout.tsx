import { jsx } from 'hono/jsx';

const SITE_URL = 'https://thedalfdojo.com';
const DEFAULT_DESCRIPTION = 'Original DALF C1 exam-style practice with criterion-based AI feedback and transparent progress tracking.';

type LayoutProps = {
  children: any;
  title?: string;
  description?: string;
  canonicalPath?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
};

export function Layout(props: LayoutProps) {
  const {
    children,
    title = 'DALF C1 Practice',
    description = DEFAULT_DESCRIPTION,
    canonicalPath,
    noindex = false,
    jsonLd,
  } = props;
  const canonicalUrl = canonicalPath ? `${SITE_URL}${canonicalPath}` : null;
  const socialImage = `${SITE_URL}/logo.png`;

  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {noindex && <meta name="robots" content="noindex,follow" />}
        {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}
        {canonicalUrl && <meta property="og:type" content="website" />}
        {canonicalUrl && <meta property="og:site_name" content="The DALF Dojo" />}
        {canonicalUrl && <meta property="og:title" content={title} />}
        {canonicalUrl && <meta property="og:description" content={description} />}
        {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
        {canonicalUrl && <meta property="og:image" content={socialImage} />}
        {canonicalUrl && <meta property="og:image:alt" content="The DALF Dojo" />}
        {canonicalUrl && <meta name="twitter:card" content="summary" />}
        <link rel="icon" type="image/png" href="/logo.png" />
        <link rel="stylesheet" href="/static/style.css?v=11" />
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: `
          window.addEventListener('scroll', () => {
            const header = document.querySelector('.site-header');
            if (header) {
              if (window.scrollY > 50) header.classList.add('nav-scrolled');
              else header.classList.remove('nav-scrolled');
            }
          });
        `}} />
        {children}
      </body>
    </html>
  );
}
