import { CurriculumChapter, CurriculumTopic, CurriculumSimStep, CurriculumQuiz } from './types';
import { STM32_CATEGORIES, STM32_LESSONS, Stm32Topic } from '@/app/tutorial/stm32/stm32Data';

function extractCodeLines(code: string): string[] {
  return code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('/*') && !l.startsWith('*') && !l.startsWith('//') && l !== '{' && l !== '}');
}

function buildStm32Simulation(lesson: Stm32Topic): CurriculumSimStep[] {
  const lines = extractCodeLines(lesson.code);
  const line1 = lines[0] || 'HAL_Init();';
  const line2 = lines[Math.min(2, lines.length - 1)] || 'SystemClock_Config();';
  const line3 = lines[Math.min(4, lines.length - 1)] || 'HAL_GPIO_TogglePin(GPIOA, GPIO_PIN_5);';
  const line4 = lines[lines.length - 1] || 'return 0;';

  return [
    {
      title: `1. Initialize Clock & Peripheral Definitions (${lesson.name})`,
      description: `${lesson.visualDesc}. Setting up RCC bus clock gating and peripheral handles for ${lesson.name}.`,
      highlightCode: line1,
      stateSummary: `Target: STM32 Cortex-M | Mode: ${lesson.visualType.toUpperCase()} | Bus: AHB/APB Ready`
    },
    {
      title: '2. Program Hardware Configuration Registers',
      description: `Writing configuration bitmasks into peripheral control registers (${lesson.summary}).`,
      highlightCode: line2,
      stateSummary: `Registers Configured | Peripheral Clocks Enabled`
    },
    {
      title: '3. Active Peripheral Execution',
      description: `Executing main hardware signal flow and data exchange described in ${lesson.name}.`,
      highlightCode: line3,
      stateSummary: `Hardware Visual: ${lesson.visualDesc}`
    },
    {
      title: '4. Loop Verification & State Check',
      description: `Verifying clean timing, interrupt flags, and deterministic register state for ${lesson.name}.`,
      highlightCode: line4,
      stateSummary: `Execution: NOMINAL | No Bus Faults`
    }
  ];
}

function buildStm32Quiz(lesson: Stm32Topic): CurriculumQuiz[] {
  return [
    {
      question: `In STM32 firmware, what is the primary hardware focus of "${lesson.name}"?`,
      options: [
        lesson.summary,
        'Replacing ARM Cortex-M Flash memory with external SD card storage for instruction execution.',
        'Disabling the RCC clock tree permanently to increase CPU clock speed.',
        'Running Python bytecode directly on GPIO registers without compilation.'
      ],
      correctIndex: 0,
      explanation: `${lesson.name} focuses specifically on: ${lesson.summary}`
    },
    {
      question: `Which architectural visual model best describes "${lesson.name}"?`,
      options: [
        lesson.visualDesc,
        'Desktop browser DOM layout rendering.',
        'Unbounded Linux virtual memory page swapping.',
        '8-bit AVR software bit-banging only.'
      ],
      correctIndex: 0,
      explanation: `Hardware behavior for ${lesson.name} centers on: ${lesson.visualDesc}.`
    },
    {
      question: `Before configuring any STM32 peripheral registers used in "${lesson.name}", what must always be enabled first?`,
      options: [
        'The peripheral’s bus clock via the RCC (Reset and Clock Control) register block.',
        'The USB OTG mass storage driver.',
        'The floating-point random number generator.',
        'A 10-second busy-wait loop in main().'
      ],
      correctIndex: 0,
      explanation: 'All STM32 peripherals are clock-gated off at reset to save power; writing registers before enabling their RCC clock has no effect.'
    }
  ];
}

export const STM32_CURRICULUM: CurriculumChapter[] = STM32_CATEGORIES.map((cat, cIdx) => {
  const catLessons = STM32_LESSONS.filter((l) => l.category === cat.id);
  const topics: CurriculumTopic[] = catLessons.map((lesson, tIdx) => ({
    id: `stm32_${cat.id}_t${tIdx + 1}`,
    name: lesson.name,
    desc: lesson.summary,
    theory: `${lesson.theory}\n\n> **Hardware Architecture Visual:** ${lesson.visualDesc}`,
    code: lesson.code,
    visualType: lesson.visualType,
    simulationSpec: buildStm32Simulation(lesson),
    quiz: buildStm32Quiz(lesson)
  }));

  return {
    id: cat.id,
    number: cIdx + 1,
    name: cat.name.replace(/^\d+\.\s*/, ''),
    summary: catLessons.map((l) => l.name).slice(0, 4).join(', ') + (catLessons.length > 4 ? '...' : ''),
    topics
  };
});
