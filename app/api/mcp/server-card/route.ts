import { NextRequest } from 'next/server';
import { SITE_INFO, getRequestOrigin } from '@/lib/siteConfig';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);

  const serverCard = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server-card.schema.json',
    name: 'com.electronicsgyan/mcp-server',
    title: `${SITE_INFO.name} MCP Server`,
    version: '1.0.0',
    description:
      'Model Context Protocol server for Electronics Gyan exposing curated RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ curriculum lookup, project catalogs, and educational docs.',
    homepage: origin,
    endpoint: `${origin}/api/mcp`,
    transport: {
      type: 'streamable-http',
      endpoint: `${origin}/api/mcp`,
    },
    serverInfo: {
      name: 'electronics-gyan-mcp',
      version: '1.0.0',
      title: `${SITE_INFO.name} MCP Server`,
    },
    capabilities: {
      tools: {
        listChanged: false,
      },
      resources: {
        subscribe: false,
        listChanged: false,
      },
    },
    tools: [
      {
        name: 'list_tutorial_tracks',
        description: 'List all engineering tutorial tracks with chapter and topic counts.',
      },
      {
        name: 'list_track_topics',
        description: 'List chapters and curated topics for a given track (rtos, stm32, arduino, raspberry-pi, python, c, cpp).',
      },
      {
        name: 'get_lesson_content',
        description: 'Retrieve full lesson theory, code example, simulation trace, and quiz for a specific topic.',
      },
      {
        name: 'search_projects',
        description: 'Search electronics, mechanical, instrumentation, and software engineering project catalogs.',
      },
    ],
    documentationUrl: `${origin}/llms.txt`,
    contact: {
      name: SITE_INFO.legalName,
      email: SITE_INFO.email,
      url: `${origin}/contact`,
    },
  };

  return new Response(JSON.stringify(serverCard, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
