import { SITE_INFO, SITE_PAGES } from './siteConfig';
import { getTrackTopicsCatalog, getTrackCurriculumStats } from './catalogGenerators';
import { electronicsProjectsList } from './electronicsProjects';
import { mechanicalProjectsList } from './mechanicalProjects';
import { softwareProjectsList } from './softwareProjects';
import { instrumentationProjectsList } from './instrumentationProjects';

const TRACK_KEYS = ['rtos', 'stm32', 'arduino', 'raspberry-pi', 'python', 'c', 'cpp'] as const;

export function buildLlmsTxt(origin: string): string {
  const trackLines = TRACK_KEYS.map((track) => {
    const { chapters, topics } = getTrackCurriculumStats(track);
    const labelMap: Record<string, string> = {
      rtos: 'RTOS (Real-Time Operating Systems)',
      stm32: 'STM32 (ARM Cortex-M)',
      arduino: 'Arduino (AVR & ESP32)',
      'raspberry-pi': 'Raspberry Pi & RP2040 Pico',
      python: 'Python Internals & Automation',
      c: 'C Language (Systems & Embedded)',
      cpp: 'C++ Language (Modern OOP & Concurrency)',
    };
    return `- [${labelMap[track]}](${origin}/tutorial/${track}): ${chapters} chapters, ${topics} topic-specific lessons with runnable code, trace simulations, and quizzes.`;
  }).join('\n');

  return `# ${SITE_INFO.name}

> ${SITE_INFO.description}

Operated by ${SITE_INFO.legalName} in ${SITE_INFO.address.addressLocality}, ${SITE_INFO.address.addressCountry}. Contact: ${SITE_INFO.email} | ${SITE_INFO.telephone}.

## Key Pages

- [Home](${origin}/): Engineering tutorials, global component search, project categories, and sandbox compiler access.
- [About Electronics Gyan](${origin}/about): Organization background, engineering mission, curriculum philosophy, and lab contact details.
- [Projects Hub](${origin}/projects): Electronics (${electronicsProjectsList.length}), Mechanical (${mechanicalProjectsList.length}), Instrumentation (${instrumentationProjectsList.length}), and Software (${softwareProjectsList.length}) engineering projects.
- [Online Compilers](${origin}/compiler): Interactive C, C++, and Python browser compiler sandbox.
- [Contact](${origin}/contact): Direct engineering inquiry form, email (${SITE_INFO.email}), WhatsApp, and office address.
- [Partner With Us](${origin}/partner): Technical partnerships, sponsorships, and educational collaboration.
- [Terms of Service](${origin}/terms): Platform usage terms for tutorials, source code, and online compiler.
- [Privacy Policy](${origin}/privacy): Data handling and local browser progress storage details.

## Engineering Tutorial Tracks

- [All Tutorials Directory](${origin}/tutorial)
${trackLines}

## Machine-Readable Endpoints & Agent Discovery

- [Sitemap XML](${origin}/sitemap.xml)
- [Robots Policy](${origin}/robots.txt)
- [MCP Server Card (SEP-1649)](${origin}/.well-known/mcp/server-card.json)
- [MCP Streamable HTTP Endpoint](${origin}/api/mcp)
- Markdown content negotiation: Send \`Accept: text/markdown\` to any page URL or fetch \`${origin}/api/markdown?path=/\`.
`;
}

export function renderPageMarkdown(pathname: string, origin: string): string {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (cleanPath === '/') {
    const trackList = TRACK_KEYS.map((track) => {
      const { chapters, topics } = getTrackCurriculumStats(track);
      return `- [${track.toUpperCase()}](${origin}/tutorial/${track}) — ${chapters} chapters, ${topics} topics`;
    }).join('\n');

    return `# ${SITE_INFO.name}

> ${SITE_INFO.description}

- **Canonical URL**: ${origin}/
- **Legal Entity**: ${SITE_INFO.legalName}
- **Email**: ${SITE_INFO.email}
- **Phone**: ${SITE_INFO.telephone}
- **Location**: ${SITE_INFO.address.streetAddress}, ${SITE_INFO.address.addressLocality}, ${SITE_INFO.address.addressRegion} ${SITE_INFO.address.postalCode}, ${SITE_INFO.address.addressCountry}

## Core Engineering Domains

1. **Electronics & IoT**: Microcontrollers, sensor interfacing, PCB design, and connected hardware.
2. **Embedded Systems**: RTOS determinism, ARM Cortex-M bare-metal programming, and DMA pipelines.
3. **Software & Cloud**: Python automation, C/C++ systems code, and backend integration.
4. **Mechanical & CAD**: Robotics kinematics, structural analysis, and industrial mechanisms.

## Interactive Tutorial Syllabi

${trackList}

## Online Sandbox Compilers

- [Online C, C++ & Python Compiler](${origin}/compiler)

## Featured Projects

- **Smart Home Environmental Monitor** (IoT & Embedded)
- **Brushless Motor Driver Design** (Analog Circuits)
- **Automated Robotic Arm with OpenCV** (Robotics)
- Explore all tracks at [Projects Hub](${origin}/projects)

## Navigation & Legal

- [About](${origin}/about)
- [Contact](${origin}/contact)
- [Partner With Us](${origin}/partner)
- [Terms of Service](${origin}/terms)
- [Privacy Policy](${origin}/privacy)
- [llms.txt](${origin}/llms.txt)
- [MCP Server Card](${origin}/.well-known/mcp/server-card.json)
`;
  }

  if (cleanPath === '/about') {
    return `# About ${SITE_INFO.name}

**Operated by**: ${SITE_INFO.legalName}
**URL**: ${origin}/about

## Mission

Electronics Gyan bridges the gap between theoretical engineering concepts and practical hardware/software execution. We provide curated tutorials, verifiable code examples, circuit design guidance, and an interactive online compiler for C, C++, and Python.

## Curriculum Philosophy

Every lesson across RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ is authored around a concrete engineering topic with:
- Architecture and register-level theory
- Topic-specific runnable source code
- Step-by-step execution trace simulations
- Knowledge verification quizzes

## Contact & Location

- **Email**: ${SITE_INFO.email}
- **Phone**: ${SITE_INFO.telephone}
- **Address**: ${SITE_INFO.address.streetAddress}, ${SITE_INFO.address.addressLocality}, ${SITE_INFO.address.addressRegion} ${SITE_INFO.address.postalCode}, ${SITE_INFO.address.addressCountry}
- **Contact Page**: ${origin}/contact
`;
  }

  if (cleanPath === '/projects') {
    const sample = (items: string[]) => items.slice(0, 12).map((item) => `  - ${item}`).join('\n');
    return `# Engineering Projects Hub

**URL**: ${origin}/projects

## Categories

- **Electronics Projects** (${electronicsProjectsList.length} projects)
${sample(electronicsProjectsList)}

- **Mechanical Projects** (${mechanicalProjectsList.length} projects)
${sample(mechanicalProjectsList)}

- **Instrumentation Projects** (${instrumentationProjectsList.length} projects)
${sample(instrumentationProjectsList)}

- **Software Projects** (${softwareProjectsList.length} projects)
${sample(softwareProjectsList)}
`;
  }

  if (cleanPath === '/tutorial') {
    const blocks = TRACK_KEYS.map((track) => {
      const catalog = getTrackTopicsCatalog(track);
      const total = catalog.reduce((sum, c) => sum + c.topics.length, 0);
      return `### [${track.toUpperCase()}](${origin}/tutorial/${track}) (${catalog.length} Chapters, ${total} Topics)\n` +
        catalog.map((c) => `- Chapter ${c.number}: ${c.name} — ${c.summary}`).join('\n');
    }).join('\n\n');

    return `# Engineering Tutorials Directory\n\n**URL**: ${origin}/tutorial\n\n${blocks}\n`;
  }

  if (cleanPath.startsWith('/tutorial/')) {
    const trackKey = cleanPath.replace('/tutorial/', '').toLowerCase();
    if ((TRACK_KEYS as readonly string[]).includes(trackKey)) {
      const catalog = getTrackTopicsCatalog(trackKey);
      const total = catalog.reduce((sum, c) => sum + c.topics.length, 0);
      const chaptersMd = catalog
        .map(
          (chap) =>
            `## Chapter ${chap.number}: ${chap.name}\n\n${chap.summary}\n\n` +
            chap.topics.map((t) => `- **${t.name}**: ${t.desc}`).join('\n')
        )
        .join('\n\n');

      return `# ${trackKey.toUpperCase()} Masterclass Syllabus\n\n**URL**: ${origin}${cleanPath}\n**Coverage**: ${catalog.length} Chapters, ${total} Curated Topics\n\n${chaptersMd}\n`;
    }
  }

  if (cleanPath === '/compiler') {
    return `# Online C, C++ & Python Compilers

**URL**: ${origin}/compiler

Compile and run C (C11), C++ (C++20), and Python 3 snippets in the browser with custom standard input (\`stdin\`), execution timing, and diagnostics.
`;
  }

  if (cleanPath === '/contact') {
    return `# Contact ${SITE_INFO.name}

**URL**: ${origin}/contact

- **Email**: ${SITE_INFO.email}
- **Phone / WhatsApp**: ${SITE_INFO.telephone} (${SITE_INFO.whatsappUrl})
- **Address**: ${SITE_INFO.address.streetAddress}, ${SITE_INFO.address.addressLocality}, ${SITE_INFO.address.addressRegion} ${SITE_INFO.address.postalCode}, ${SITE_INFO.address.addressCountry}
- **Google Maps**: ${SITE_INFO.mapsUrl}
`;
  }

  if (cleanPath === '/partner') {
    return `# Partner With ${SITE_INFO.name}

**URL**: ${origin}/partner

Collaborate with Electronics Gyan (${SITE_INFO.legalName}) on sponsored hardware tutorials, educational workshops, and engineering community programs. Contact ${SITE_INFO.email}.
`;
  }

  if (cleanPath === '/terms') {
    return `# Terms of Service — ${SITE_INFO.name}

**URL**: ${origin}/terms
**Operator**: ${SITE_INFO.legalName}

By accessing ${origin}, you agree to use our tutorials, hardware reference schematics, example code, and online compiler responsibly for lawful educational and engineering purposes. Example firmware and circuits are provided "as-is" without warranty for safety-critical or medical deployments unless independently certified. Contact ${SITE_INFO.email} for licensing inquiries.
`;
  }

  if (cleanPath === '/privacy') {
    return `# Privacy Policy — ${SITE_INFO.name}

**URL**: ${origin}/privacy
**Operator**: ${SITE_INFO.legalName}

Electronics Gyan stores tutorial completion state locally in your browser via \`localStorage\`. Information submitted through Contact or Partnership forms is used solely to respond to engineering and collaboration inquiries at ${SITE_INFO.email}.
`;
  }

  const matched = SITE_PAGES.find((p) => p.path === cleanPath);
  if (matched) {
    return `# ${matched.title}\n\n**URL**: ${origin}${matched.path}\n\n${matched.description}\n`;
  }

  return `# ${SITE_INFO.name}\n\nPage \`${cleanPath}\` is part of ${SITE_INFO.name} (${origin}). See [llms.txt](${origin}/llms.txt) for all available pages.\n`;
}
