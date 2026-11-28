import { NextRequest } from 'next/server';
import { SITE_PAGES, getRequestOrigin } from '@/lib/siteConfig';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  const lastmod = new Date().toISOString().split('T')[0];

  const urls = SITE_PAGES.map(
    (page) => `  <url>
    <loc>${origin}${page.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${page.changeFrequency}</changefreq>
    <priority>${page.priority.toFixed(1)}</priority>
  </url>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
