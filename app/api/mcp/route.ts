import { NextRequest, NextResponse } from 'next/server';
import { getTrackTopicsCatalog, getTrackCurriculumStats } from '@/lib/catalogGenerators';
import { generateDynamicLesson } from '@/lib/lessonGenerator';
import { electronicsProjectsList } from '@/lib/electronicsProjects';
import { mechanicalProjectsList } from '@/lib/mechanicalProjects';
import { softwareProjectsList } from '@/lib/softwareProjects';
import { instrumentationProjectsList } from '@/lib/instrumentationProjects';
import { buildLlmsTxt } from '@/lib/markdownRenderer';
import { SITE_INFO, getRequestOrigin } from '@/lib/siteConfig';

const TRACK_KEYS = ['rtos', 'stm32', 'arduino', 'raspberry-pi', 'python', 'c', 'cpp'] as const;

const MCP_TOOLS = [
  {
    name: 'list_tutorial_tracks',
    description: 'List all engineering tutorial tracks available on Electronics Gyan with chapter and topic counts.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_track_topics',
    description: 'List chapters and topic summaries for a specific Electronics Gyan tutorial track.',
    inputSchema: {
      type: 'object',
      properties: {
        track: {
          type: 'string',
          enum: [...TRACK_KEYS],
          description: 'Tutorial track identifier',
        },
      },
      required: ['track'],
    },
  },
  {
    name: 'get_lesson_content',
    description: 'Fetch the theory, code snippet, simulation trace, and quiz for a specific topic in a track.',
    inputSchema: {
      type: 'object',
      properties: {
        track: {
          type: 'string',
          enum: [...TRACK_KEYS],
          description: 'Tutorial track identifier',
        },
        topicId: {
          type: 'string',
          description: 'Exact topic ID (e.g., rtos_arch_t1) or partial topic title',
        },
      },
      required: ['track', 'topicId'],
    },
  },
  {
    name: 'search_projects',
    description: 'Search Electronics Gyan engineering project titles across electronics, mechanical, instrumentation, and software categories.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keyword to filter project titles',
        },
        category: {
          type: 'string',
          enum: ['all', 'electronics', 'mechanical', 'instrumentation', 'software'],
          description: 'Optional engineering category filter',
        },
      },
      required: ['query'],
    },
  },
];

function jsonRpcResult(id: unknown, result: unknown) {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id: id ?? null,
      result,
    },
    {
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    }
  );
}

function jsonRpcError(id: unknown, code: number, message: string, status = 200) {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code, message },
    },
    {
      status,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    }
  );
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
    },
  });
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  return NextResponse.json({
    name: `${SITE_INFO.name} MCP Server`,
    version: '1.0.0',
    protocol: 'modelcontextprotocol',
    transport: 'streamable-http',
    serverCard: `${origin}/.well-known/mcp/server-card.json`,
    tools: MCP_TOOLS.map((t) => t.name),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, method, params } = body || {};
    const origin = getRequestOrigin(req.headers);

    if (method === 'initialize') {
      return jsonRpcResult(id, {
        protocolVersion: '2025-03-26',
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: {
          name: 'electronics-gyan-mcp',
          version: '1.0.0',
        },
      });
    }

    if (method === 'notifications/initialized') {
      return new Response(null, { status: 204 });
    }

    if (method === 'ping') {
      return jsonRpcResult(id, {});
    }

    if (method === 'tools/list') {
      return jsonRpcResult(id, { tools: MCP_TOOLS });
    }

    if (method === 'resources/list') {
      return jsonRpcResult(id, {
        resources: [
          {
            uri: 'electronicsgyan://llms.txt',
            name: 'Electronics Gyan Agent Guide (llms.txt)',
            mimeType: 'text/markdown',
          },
          {
            uri: 'electronicsgyan://tracks',
            name: 'Curated Engineering Tracks Summary',
            mimeType: 'application/json',
          },
        ],
      });
    }

    if (method === 'resources/read') {
      const uri = params?.uri;
      if (uri === 'electronicsgyan://llms.txt') {
        return jsonRpcResult(id, {
          contents: [
            {
              uri,
              mimeType: 'text/markdown',
              text: buildLlmsTxt(origin),
            },
          ],
        });
      }
      if (uri === 'electronicsgyan://tracks') {
        const tracks = TRACK_KEYS.map((track) => ({
          track,
          url: `${origin}/tutorial/${track}`,
          ...getTrackCurriculumStats(track),
        }));
        return jsonRpcResult(id, {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(tracks, null, 2),
            },
          ],
        });
      }
      return jsonRpcError(id, -32602, `Unknown resource URI: ${uri}`);
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const args = (params?.arguments || {}) as Record<string, string>;

      if (toolName === 'list_tutorial_tracks') {
        const tracks = TRACK_KEYS.map((track) => ({
          track,
          url: `${origin}/tutorial/${track}`,
          ...getTrackCurriculumStats(track),
        }));
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(tracks, null, 2) }],
        });
      }

      if (toolName === 'list_track_topics') {
        const track = (args.track || 'rtos').toLowerCase();
        const catalog = getTrackTopicsCatalog(track);
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(catalog, null, 2) }],
        });
      }

      if (toolName === 'get_lesson_content') {
        const track = (args.track || 'rtos').toLowerCase();
        const query = (args.topicId || '').toLowerCase();
        const catalog = getTrackTopicsCatalog(track);
        for (const chap of catalog) {
          const match = chap.topics.find(
            (t) => t.id.toLowerCase() === query || t.name.toLowerCase().includes(query)
          );
          if (match) {
            const lesson = generateDynamicLesson(
              track,
              chap.number,
              chap.name,
              match.id,
              match.name,
              match.desc
            );
            return jsonRpcResult(id, {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      track,
                      chapter: chap.name,
                      topic: match.name,
                      ...lesson,
                    },
                    null,
                    2
                  ),
                },
              ],
            });
          }
        }
        return jsonRpcResult(id, {
          isError: true,
          content: [{ type: 'text', text: `No topic matching "${args.topicId}" found in track "${track}".` }],
        });
      }

      if (toolName === 'search_projects') {
        const q = (args.query || '').toLowerCase().trim();
        const category = (args.category || 'all').toLowerCase();
        const buckets: Record<string, string[]> = {
          electronics: electronicsProjectsList,
          mechanical: mechanicalProjectsList,
          instrumentation: instrumentationProjectsList,
          software: softwareProjectsList,
        };
        const results: Array<{ category: string; title: string }> = [];
        for (const [cat, items] of Object.entries(buckets)) {
          if (category !== 'all' && category !== cat) continue;
          for (const title of items) {
            if (!q || title.toLowerCase().includes(q)) {
              results.push({ category: cat, title });
            }
          }
        }
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(results.slice(0, 30), null, 2) }],
        });
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid JSON-RPC request';
    return jsonRpcError(null, -32700, message, 400);
  }
}
