import { CurriculumChapter, CurriculumTopic, CurriculumSimStep, CurriculumQuiz } from './types';
import { ARDUINO_CATEGORIES, ARDUINO_LESSONS, ArduinoTopic } from '@/app/tutorial/arduino/arduinoData';

function extractCodeLines(code: string): string[] {
  return code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('/*') && !l.startsWith('*') && !l.startsWith('//') && l !== '{' && l !== '}');
}

function buildArduinoSimulation(lesson: ArduinoTopic): CurriculumSimStep[] {
  const lines = extractCodeLines(lesson.code);
  const line1 = lines[0] || 'void setup() {';
  const line2 = lines[Math.min(2, lines.length - 1)] || 'Serial.begin(115200);';
  const line3 = lines[Math.min(4, lines.length - 1)] || 'digitalWrite(13, HIGH);';
  const line4 = lines[lines.length - 1] || 'delay(500);';

  return [
    {
      title: `1. Boot & Sketch Declarations (${lesson.name})`,
      description: `${lesson.visualDesc}. Defining pin constants, hardware libraries, and global state for ${lesson.name}.`,
      highlightCode: line1,
      stateSummary: `Board: Arduino / AVR / ESP32 | Stage: Declarations`
    },
    {
      title: '2. One-Time setup() Hardware Initialization',
      description: `Configuring pin directions, serial UART baud rates, and peripheral modes in setup().`,
      highlightCode: line2,
      stateSummary: `setup() Executed Once | Clocks & Serial Active`
    },
    {
      title: '3. Active loop() Hardware Interaction',
      description: `${lesson.summary}`,
      highlightCode: line3,
      stateSummary: `Visual Focus: ${lesson.visualDesc}`
    },
    {
      title: '4. Continuous Cycle & Timing Regulation',
      description: `Completing iteration and repeating loop() reliably for ${lesson.name}.`,
      highlightCode: line4,
      stateSummary: `Loop Cycle Complete | Hardware State Stable`
    }
  ];
}

function buildArduinoQuiz(lesson: ArduinoTopic): CurriculumQuiz[] {
  return [
    {
      question: `What is the core objective of "${lesson.name}" in Arduino development?`,
      options: [
        lesson.summary,
        'Installing a full desktop Linux kernel onto an 8-bit ATmega328P.',
        'Bypassing setup() and executing code strictly inside EEPROM.',
        'Disabling all GPIO pins permanently.'
      ],
      correctIndex: 0,
      explanation: `${lesson.name} covers: ${lesson.summary}`
    },
    {
      question: `Which hardware concept or simulation applies directly to "${lesson.name}"?`,
      options: [
        lesson.visualDesc,
        'Desktop GPU shader compilation.',
        '64-bit virtual memory paging.',
        'PCIe Gen5 server lanes.'
      ],
      correctIndex: 0,
      explanation: `The visual model for ${lesson.name} demonstrates: ${lesson.visualDesc}.`
    },
    {
      question: `In every standard Arduino sketch, how do setup() and loop() behave?`,
      options: [
        'setup() runs once at power-on/reset to initialize pins and buses, while loop() repeats continuously.',
        'loop() runs once and setup() repeats forever.',
        'Both run simultaneously on two separate threads on Arduino Uno.',
        'Neither function is required to compile an Arduino sketch.'
      ],
      correctIndex: 0,
      explanation: 'Arduino’s Wiring framework invokes setup() once after boot, then repeatedly calls loop() indefinitely.'
    }
  ];
}

export const ARDUINO_CURRICULUM: CurriculumChapter[] = ARDUINO_CATEGORIES.map((cat, cIdx) => {
  const catLessons = ARDUINO_LESSONS.filter((l) => l.category === cat.id);
  const topics: CurriculumTopic[] = catLessons.map((lesson, tIdx) => ({
    id: `arduino_${cat.id}_t${tIdx + 1}`,
    name: lesson.name,
    desc: lesson.summary,
    theory: `${lesson.theory}\n\n> **Hardware Setup Visual:** ${lesson.visualDesc}`,
    code: lesson.code,
    visualType: lesson.visualType,
    simulationSpec: buildArduinoSimulation(lesson),
    quiz: buildArduinoQuiz(lesson)
  }));

  return {
    id: cat.id,
    number: cIdx + 1,
    name: cat.name.replace(/^\d+\.\s*/, ''),
    summary: catLessons.map((l) => l.name.replace('Arduino - ', '')).slice(0, 4).join(', ') + (catLessons.length > 4 ? '...' : ''),
    topics
  };
});
