import { CurriculumChapter } from './curriculum/types';
import { RTOS_CURRICULUM } from './curriculum/rtos';
import { STM32_CURRICULUM } from './curriculum/stm32';
import { ARDUINO_CURRICULUM } from './curriculum/arduino';
import { RASPBERRY_PI_CURRICULUM } from './curriculum/raspberryPi';
import { PYTHON_CURRICULUM } from './curriculum/python';
import { C_CURRICULUM } from './curriculum/cLang';
import { CPP_CURRICULUM } from './curriculum/cpp';

export interface CatalogTopic {
  id: string;
  name: string;
  desc: string;
}

export interface CatalogChapter {
  id: string;
  number: number;
  name: string;
  summary: string;
  topics: CatalogTopic[];
}

export const CURRICULUM_BY_TRACK: Record<string, CurriculumChapter[]> = {
  rtos: RTOS_CURRICULUM,
  stm32: STM32_CURRICULUM,
  arduino: ARDUINO_CURRICULUM,
  'raspberry-pi': RASPBERRY_PI_CURRICULUM,
  python: PYTHON_CURRICULUM,
  c: C_CURRICULUM,
  cpp: CPP_CURRICULUM,
};

export function normalizeTrackKey(track: string): string {
  const lower = track.toLowerCase();
  return lower === 'raspberry-pi' ? 'raspberry-pi' : lower;
}

/**
 * Returns the curated, topic-specific chapters and lessons for a track.
 * Every topic has unique theory, runnable code, simulation trace, and quiz.
 */
export function getTrackTopicsCatalog(track: string): CatalogChapter[] {
  const cleanTrack = normalizeTrackKey(track);
  const chapters = CURRICULUM_BY_TRACK[cleanTrack] || CURRICULUM_BY_TRACK.python;

  return chapters.map((chap) => ({
    id: chap.id,
    number: chap.number,
    name: chap.name,
    summary: chap.summary,
    topics: chap.topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      desc: topic.desc,
    })),
  }));
}

export function getTrackCurriculumStats(track: string): { chapters: number; topics: number } {
  const catalog = getTrackTopicsCatalog(track);
  const topics = catalog.reduce((sum, ch) => sum + ch.topics.length, 0);
  return { chapters: catalog.length, topics };
}
