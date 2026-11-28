import { CURRICULUM_BY_TRACK, normalizeTrackKey } from './catalogGenerators';

export interface SimulationStep {
  title: string;
  description: string;
  highlightCode: string;
  stateSummary: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GeneratedLesson {
  theory: string;
  code: string;
  visualType: string;
  simulationSpec: SimulationStep[];
  quiz: QuizQuestion[];
}

function inferVisualType(topicName: string, explicitType?: string): string {
  if (explicitType) return explicitType;
  const lower = topicName.toLowerCase();
  if (
    lower.includes('list') ||
    lower.includes('array') ||
    lower.includes('queue') ||
    lower.includes('stack') ||
    lower.includes('buffer')
  ) {
    return 'collections_animation';
  }
  if (
    lower.includes('loop') ||
    lower.includes('while') ||
    lower.includes('thread') ||
    lower.includes('task') ||
    lower.includes('scheduler')
  ) {
    return 'loops_animation';
  }
  return 'basics_animation';
}

/**
 * Looks up the curated, topic-specific lesson inside CURRICULUM_BY_TRACK
 * so every chapter and topic renders its own dedicated theory, code, simulation steps, and quiz.
 */
export function generateDynamicLesson(
  track: string,
  chapterNum: number,
  chapterName: string,
  topicId: string,
  topicName: string,
  topicDesc: string
): GeneratedLesson {
  const cleanTrack = normalizeTrackKey(track);
  const chapters = CURRICULUM_BY_TRACK[cleanTrack] || CURRICULUM_BY_TRACK.python;

  for (const chap of chapters) {
    const found = chap.topics.find((t) => t.id === topicId || t.name === topicName);
    if (found) {
      return {
        theory: found.theory,
        code: found.code,
        visualType: inferVisualType(found.name, found.visualType),
        simulationSpec: found.simulationSpec,
        quiz: found.quiz,
      };
    }
  }

  // Fallback only if an unknown topicId is requested
  const fallbackTopic = chapters[0]?.topics[0];
  if (fallbackTopic) {
    return {
      theory: fallbackTopic.theory,
      code: fallbackTopic.code,
      visualType: inferVisualType(fallbackTopic.name, fallbackTopic.visualType),
      simulationSpec: fallbackTopic.simulationSpec,
      quiz: fallbackTopic.quiz,
    };
  }

  return {
    theory: `### Chapter ${chapterNum}: ${chapterName}\n#### ${topicName}\n\n${topicDesc}`,
    code: `// Study module: ${topicName}\n`,
    visualType: 'basics_animation',
    simulationSpec: [
      {
        title: `1. Initialize ${topicName}`,
        description: topicDesc,
        highlightCode: '// Initialize topic state',
        stateSummary: 'State: Ready',
      },
    ],
    quiz: [
      {
        question: `What is the main focus of "${topicName}"?`,
        options: [topicDesc, 'Unrelated boilerplate', 'Hardware fault injection', 'None of the above'],
        correctIndex: 0,
        explanation: topicDesc,
      },
    ],
  };
}
