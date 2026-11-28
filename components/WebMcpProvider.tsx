'use client';

import { useEffect } from 'react';
import { getTrackTopicsCatalog, getTrackCurriculumStats } from '@/lib/catalogGenerators';
import { generateDynamicLesson } from '@/lib/lessonGenerator';

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool: (tool: WebMcpToolDefinition) => void;
    unregisterTool?: (name: string) => void;
  };
}

const TRACK_KEYS = ['rtos', 'stm32', 'arduino', 'raspberry-pi', 'python', 'c', 'cpp'] as const;

export default function WebMcpProvider() {
  useEffect(() => {
    const nav = navigator as NavigatorWithModelContext;
    const modelContext = nav?.modelContext;
    if (!modelContext || typeof modelContext.registerTool !== 'function') {
      return;
    }

    const registeredNames: string[] = [];

    const tools: WebMcpToolDefinition[] = [
      {
        name: 'list_tutorial_tracks',
        description:
          'List all engineering tutorial tracks available on Electronics Gyan along with chapter counts, topic counts, and URLs.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
        execute: async () => {
          const tracks = TRACK_KEYS.map((track) => ({
            track,
            url: `${window.location.origin}/tutorial/${track}`,
            ...getTrackCurriculumStats(track),
          }));
          return {
            content: [{ type: 'text', text: JSON.stringify(tracks, null, 2) }],
          };
        },
      },
      {
        name: 'get_track_curriculum',
        description:
          'Retrieve chapters and topic summaries for a specific Electronics Gyan tutorial track (rtos, stm32, arduino, raspberry-pi, python, c, cpp).',
        inputSchema: {
          type: 'object',
          properties: {
            track: {
              type: 'string',
              enum: [...TRACK_KEYS],
              description: 'Tutorial track slug',
            },
          },
          required: ['track'],
        },
        execute: async (args) => {
          const track = typeof args.track === 'string' ? args.track : 'rtos';
          const catalog = getTrackTopicsCatalog(track);
          return {
            content: [{ type: 'text', text: JSON.stringify(catalog, null, 2) }],
          };
        },
      },
      {
        name: 'get_lesson_details',
        description:
          'Fetch full engineering theory, runnable code snippet, simulation trace, and quiz questions for a topic in a tutorial track.',
        inputSchema: {
          type: 'object',
          properties: {
            track: {
              type: 'string',
              enum: [...TRACK_KEYS],
              description: 'Tutorial track slug',
            },
            topicQuery: {
              type: 'string',
              description: 'Topic ID (e.g., rtos_arch_t1) or topic title keyword',
            },
          },
          required: ['track', 'topicQuery'],
        },
        execute: async (args) => {
          const track = typeof args.track === 'string' ? args.track : 'rtos';
          const q = typeof args.topicQuery === 'string' ? args.topicQuery.toLowerCase() : '';
          const catalog = getTrackTopicsCatalog(track);
          for (const chap of catalog) {
            const match = chap.topics.find(
              (t) => t.id.toLowerCase() === q || t.name.toLowerCase().includes(q)
            );
            if (match) {
              const lesson = generateDynamicLesson(track, chap.number, chap.name, match.id, match.name, match.desc);
              return {
                content: [
                  {
                    type: 'text',
                    text: JSON.stringify({ track, chapter: chap.name, topic: match.name, ...lesson }, null, 2),
                  },
                ],
              };
            }
          }
          return {
            content: [{ type: 'text', text: `No topic matching "${q}" found in track "${track}".` }],
          };
        },
      },
      {
        name: 'search_electronics_knowledge',
        description:
          'Search Electronics Gyan components, circuit pinouts, STM32/RTOS/Arduino concepts, and project datasheets.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Engineering topic, part number, or circuit question',
            },
          },
          required: ['query'],
        },
        execute: async (args) => {
          const query = typeof args.query === 'string' ? args.query.trim() : '';
          if (!query) {
            return { content: [{ type: 'text', text: 'Query parameter is required.' }] };
          }
          const res = await fetch('/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query }),
          });
          const data = await res.json();
          return {
            content: [
              {
                type: 'text',
                text: res.ok ? data.text || 'No response generated.' : data.error || 'Search failed.',
              },
            ],
          };
        },
      },
      {
        name: 'compile_and_run_code',
        description: 'Compile and execute C, C++, or Python code in the Electronics Gyan browser sandbox.',
        inputSchema: {
          type: 'object',
          properties: {
            language: {
              type: 'string',
              enum: ['c', 'cpp', 'python'],
              description: 'Programming language',
            },
            code: {
              type: 'string',
              description: 'Source code to compile and execute',
            },
            stdin: {
              type: 'string',
              description: 'Optional standard input passed to the program',
            },
          },
          required: ['language', 'code'],
        },
        execute: async (args) => {
          const res = await fetch('/api/compiler/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              language: args.language || 'cpp',
              code: args.code || '',
              stdin: args.stdin || '',
              engine: 'turbo',
            }),
          });
          const data = await res.json();
          return {
            content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          };
        },
      },
    ];

    for (const tool of tools) {
      try {
        modelContext.registerTool(tool);
        registeredNames.push(tool.name);
      } catch (err) {
        console.debug(`WebMCP tool registration skipped for ${tool.name}:`, err);
      }
    }

    return () => {
      if (typeof modelContext.unregisterTool === 'function') {
        for (const name of registeredNames) {
          try {
            modelContext.unregisterTool(name);
          } catch {
            // ignore cleanup error
          }
        }
      }
    };
  }, []);

  return null;
}
