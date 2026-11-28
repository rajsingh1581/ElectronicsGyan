import { NextRequest } from 'next/server';
import { getRequestOrigin } from '@/lib/siteConfig';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);

  const body = [
    'User-agent: *',
    'Allow: /',
    'Allow: /api/markdown',
    'Allow: /api/mcp',
    'Disallow: /api/',
    'Disallow: /signin',
    'Content-Signal: search=yes, ai-train=no',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
