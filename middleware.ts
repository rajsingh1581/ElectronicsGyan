import { NextRequest, NextResponse } from 'next/server';

const SKIP_PREFIXES = ['/_next', '/api', '/assets', '/favicon.ico', '/icon.svg'];
const SKIP_FILES = ['/robots.txt', '/sitemap.xml', '/llms.txt'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Serve SEP-1649 MCP Server Card at /.well-known/mcp/server-card.json
  if (pathname === '/.well-known/mcp/server-card.json') {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/api/mcp/server-card';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Skip internal Next.js assets, APIs, and machine-discovery files
  if (
    SKIP_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    SKIP_FILES.includes(pathname) ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const accept = (req.headers.get('accept') || '').toLowerCase();
  const isRscOrPrefetch =
    req.headers.has('rsc') ||
    req.headers.has('next-router-prefetch') ||
    req.headers.has('next-router-state-tree');

  const markdownAltUrl = `/api/markdown?path=${encodeURIComponent(pathname || '/')}`;
  const linkHeader = [
    '</llms.txt>; rel="alternate"; type="text/markdown"; title="llms.txt"',
    `<${markdownAltUrl}>; rel="alternate"; type="text/markdown"`,
    '</.well-known/mcp/server-card.json>; rel="service-meta"; type="application/json"',
  ].join(', ');

  // 2. Serve Markdown when agents send Accept: text/markdown
  if ((req.method === 'GET' || req.method === 'HEAD') && !isRscOrPrefetch && accept.includes('text/markdown')) {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = '/api/markdown';
    rewriteUrl.searchParams.set('path', pathname || '/');
    const res = NextResponse.rewrite(rewriteUrl);
    res.headers.set('Link', linkHeader);
    res.headers.set('Vary', 'Accept');
    return res;
  }

  // 3. Emit RFC 8288 Link headers on normal HTML page responses
  const response = NextResponse.next();
  response.headers.set('Link', linkHeader);
  response.headers.set('Vary', 'Accept');
  return response;
}

export const config = {
  matcher: ['/.well-known/mcp/server-card.json', '/((?!_next/static|_next/image).*)'],
};
