export type MessageRole = "user" | "assistant";

export interface IMessage {
  id?: string;
  role: MessageRole;
  content: string;
}

export interface IChatHistoryItem {
  id?: string;
  role: MessageRole;
  content: string;
}

export interface IChatSession {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview?: string;
}

export interface IChatSessionDetail {
  sessionId: string;
  title: string;
  messages: IMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface IChatStreamDoneData {
  type: "done";
  sessionId?: string;
  title?: string;
}

export interface IGetChatPayload {
  content: string;
  sessionId?: string;
  userMessageId?: string;
  assistantMessageId?: string;
  history?: IMessage[];
  onChunk: (response: string) => void;
  onDone?: (data: { sessionId?: string; title?: string }) => void;
}

export interface IGetRagChatPayload {
  content: string;
  sessionId?: string;
  history?: IChatHistoryItem[];
  onChunk: (response: string) => void;
  onDone?: (data: { sessionId?: string }) => void;
}

export interface IPostPdfResponse {
  message?: string;
  chunks: number;
  sessionId?: string;
}

// ---- AI Online Test Types ----

export interface ITestSubject {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
}

export interface ITestOption {
  options_id: string;
  option_1: string;
  is_correct: boolean;
}

export interface ITestQuestion {
  question: string;
  question_id: string;
  test_id?: string;
  options: ITestOption[];
  subject: string;
  concept: string;
  hint: string;
  level: "beginner" | "medium" | "advanced";
  marks: number;
  question_type: string;
}

export interface IGenerateTestPayload {
  subject: string;
  level: "beginner" | "medium" | "advanced";
  number_questions: number;
}

export interface ISubmitTestPayload {
  test_id: string;
  questions: ITestQuestion[];
}

export interface IQuestionResult {
  question_id: string;
  question: string;
  concept: string;
  hint: string;
  attempted: boolean;
  user_selected_option?: {
    options_id: string;
    option_1: string;
  } | null;
  correct_option?: {
    options_id: string;
    option_1: string;
  } | null;
  is_correct: boolean;
  marks_awarded: number;
}

export interface ITestResult {
  test_id: string;
  subject: string;
  level: string;
  total_questions: number;
  total_marks: number;
  score: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  attempted: number;
  percentage: string;
  results: IQuestionResult[];
}

export type DifficultyLevel = "beginner" | "medium" | "advanced";
export type QuestionCount = 5 | 10 | 15 | 20;
export type ViewMode = "config" | "taking" | "result";

export interface IStoredActiveTest {
  questions: ITestQuestion[];
  userAnswers?: Record<string, string>;
  currentQuestionIndex?: number;
  elapsedSeconds?: number;
  selectedSubject: string;
  selectedLevel: DifficultyLevel;
  selectedCount: QuestionCount;
  timestamp: number;
}

// ---- AI Learn Types ----

export type LessonProgressStatus = "not_started" | "started" | "completed";

export interface ILearnTopic {
  topic_id: string;
  topic_slug: string;
  topic: string;
  lessonCount: number;
}

export interface ILearnLessonSummary {
  lesson_id: string;
  topic_id: string;
  topic_slug: string;
  topic: string;
  lesson: string;
  lesson_number: number;
  slug: string;
  date?: string;
  status: LessonProgressStatus;
}

export interface ILearnLessonDetail extends ILearnLessonSummary {
  content: string;
}

export interface ILearnAskAiResponse {
  answer: string;
  offTopic: boolean;
  lesson_id: string;
  topic: string;
  lesson: string;
}

export interface ILearnMcqOption {
  options_id: string;
  option_1: string;
  option_text?: string;
}

export interface ILearnMcqQuestion {
  question_id: string;
  question: string;
  concept?: string;
  hint?: string;
  marks?: number;
  options: ILearnMcqOption[];
}

export interface ILearnMcqSession {
  sessionId: string;
  lesson_id: string;
  topic: string;
  lesson: string;
  totalQuestions: number;
  questions: ILearnMcqQuestion[];
}

export interface ILearnAnswerEval {
  sessionId: string;
  question_id: string;
  selected_option_id: string;
  correct_option_id: string | null;
  is_correct: boolean;
  hint?: string;
}


