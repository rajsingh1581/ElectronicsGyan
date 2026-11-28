import { NextRequest } from 'next/server';
import { getRequestOrigin } from '@/lib/siteConfig';
import { renderPageMarkdown } from '@/lib/markdownRenderer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  const rawPath = req.nextUrl.searchParams.get('path') || '/';
  const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;

  const markdown = renderPageMarkdown(safePath, origin);

  return new Response(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      Link: `</llms.txt>; rel="alternate"; type="text/markdown", </.well-known/mcp/server-card.json>; rel="service-meta"; type="application/json"`,
      'Access-Control-Allow-Origin': '*',
    },
  });
}
