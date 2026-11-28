import { NextRequest } from 'next/server';
import { getRequestOrigin } from '@/lib/siteConfig';
import { buildLlmsTxt } from '@/lib/markdownRenderer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  const content = buildLlmsTxt(origin);

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
