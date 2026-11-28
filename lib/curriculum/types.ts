export interface CurriculumSimStep {
  title: string;
  description: string;
  highlightCode: string;
  stateSummary: string;
}

export interface CurriculumQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CurriculumTopic {
  id: string;
  name: string;
  desc: string;
  theory: string;
  code: string;
  visualType?: string;
  simulationSpec: CurriculumSimStep[];
  quiz: CurriculumQuiz[];
}

export interface CurriculumChapter {
  id: string;
  number: number;
  name: string;
  summary: string;
  topics: CurriculumTopic[];
}
