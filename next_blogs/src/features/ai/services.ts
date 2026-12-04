import { api } from "@/shared/lib/apiHandler";
import {
  API_CHAT,
  API_CHAT_SESSIONS,
  API_RAG_PDF_ASK,
  API_RAG_PDF_UPLOAD,
  API_TESTS_SUBJECTS,
  API_TESTS_GENERATE,
  API_TESTS_SUBMIT,
  API_LEARN,
  API_LEARN_TOPICS,
} from "@/shared/lib/endpoints";

import type {
  IChatSession,
  IChatSessionDetail,
  IGetChatPayload,
  IGetRagChatPayload,
  IPostPdfResponse,
  ITestSubject,
  ITestQuestion,
  IGenerateTestPayload,
  ISubmitTestPayload,
  ITestResult,
  ILearnTopic,
  ILearnLessonSummary,
  ILearnLessonDetail,
  ILearnAskAiResponse,
  ILearnMcqSession,
  ILearnAnswerEval,
  LessonProgressStatus,
} from "./types";

export type {
  IChatSession,
  IChatSessionDetail,
  IGetChatPayload,
  IGetRagChatPayload,
  IPostPdfResponse,
  ITestSubject,
  ITestQuestion,
  IGenerateTestPayload,
  ISubmitTestPayload,
  ITestResult,
  ILearnTopic,
  ILearnLessonSummary,
  ILearnLessonDetail,
  ILearnAskAiResponse,
  ILearnMcqSession,
  ILearnAnswerEval,
  LessonProgressStatus,
};

interface ApiResponseData<T> {
  status: string;
  message?: string;
  data: T;
}

// ---- Chat Services ----

export async function getChat({
  content,
  sessionId,
  userMessageId,
  assistantMessageId,
  history,
  onChunk,
  onDone,
}: IGetChatPayload): Promise<void> {
  await api.stream(API_CHAT, {
    payload: {
      content,
      sessionId,
      userMessageId,
      assistantMessageId,
      history,
    },
    onChunk,
    onDone: (data) => {
      onDone?.({
        sessionId: data.sessionId as string | undefined,
        title: data.title as string | undefined,
      });
    },
  });
}

export async function getChatSessions(): Promise<IChatSession[]> {
  const res = await api.get(API_CHAT_SESSIONS);
  const data = res.data as ApiResponseData<IChatSession[]>;
  return (data && data.status === "success" && data.data) ? data.data : [];
}

export async function getChatSession(sessionId: string): Promise<IChatSessionDetail | null> {
  const res = await api.get(`${API_CHAT_SESSIONS}/${sessionId}`);
  const data = res.data as ApiResponseData<IChatSessionDetail>;
  return (data && data.status === "success" && data.data) ? data.data : null;
}

export async function renameChatSession(
  sessionId: string,
  title: string
): Promise<{ sessionId: string; title: string } | null> {
  try {
    const res = await api.patch(`${API_CHAT_SESSIONS}/${sessionId}`, {
      payload: { title },
    });
    const resData = res.data as ApiResponseData<{ sessionId: string; title: string }>;
    if (resData && resData.status === "success" && resData.data) {
      return resData.data;
    }
    const raw = res.data as { sessionId?: string; title?: string };
    if (raw && raw.title) {
      return { sessionId, title: raw.title };
    }
    return { sessionId, title };
  } catch (err) {
    console.error("renameChatSession error:", err);
    return null;
  }
}

export async function deleteChatSession(sessionId: string): Promise<boolean> {
  const res = await api.delete(`${API_CHAT_SESSIONS}/${sessionId}`);
  const data = res.data as ApiResponseData<{ sessionId: string }>;
  return data && data.status === "success";
}

export async function clearAllChatSessions(): Promise<boolean> {
  const res = await api.delete(API_CHAT_SESSIONS);
  const data = res.data as ApiResponseData<null>;
  return data && data.status === "success";
}

// ---- RAG Services ----

export async function postPdf(
  file: File,
  sessionId?: string
): Promise<IPostPdfResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (sessionId) {
    formData.append("sessionId", sessionId);
  }
  const res = await api.post(API_RAG_PDF_UPLOAD, { payload: formData });
  return res.data as IPostPdfResponse;
}

export async function getRagChat({
  content,
  sessionId,
  onChunk,
  onDone,
}: IGetRagChatPayload): Promise<void> {
  await api.stream(API_RAG_PDF_ASK, {
    payload: { content, sessionId },
    onChunk,
    onDone: (data) => {
      onDone?.({
        sessionId: data.sessionId as string | undefined,
      });
    },
  });
}

// ---- AI Online Test Services ----

export async function getTestSubjects(): Promise<ITestSubject[]> {
  const res = await api.get(API_TESTS_SUBJECTS);
  const data = res.data as ApiResponseData<ITestSubject[]>;
  return (data && data.status === "success" && Array.isArray(data.data)) ? data.data : [];
}

export async function generateTest(payload: IGenerateTestPayload): Promise<ITestQuestion[]> {
  const res = await api.post(API_TESTS_GENERATE, { payload });
  const data = res.data as ApiResponseData<ITestQuestion[]>;
  if (data && data.status === "success" && Array.isArray(data.data)) {
    return data.data;
  }
  if (Array.isArray(res.data)) {
    return res.data as ITestQuestion[];
  }
  throw new Error(data?.message || "Failed to generate test questions");
}

export async function submitTest(payload: ISubmitTestPayload): Promise<ITestResult> {
  const res = await api.post(API_TESTS_SUBMIT, { payload });
  const data = res.data as ApiResponseData<ITestResult>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to submit test and calculate score");
}

// ---- AI Learn Services ----

export async function getLearnTopics(): Promise<ILearnTopic[]> {
  const res = await api.get(API_LEARN_TOPICS);
  const data = res.data as ApiResponseData<ILearnTopic[]>;
  return data && data.status === "success" && Array.isArray(data.data) ? data.data : [];
}

export async function getLearnTopicLessons(topicSlug: string): Promise<ILearnLessonSummary[]> {
  const res = await api.get(`${API_LEARN}/topics/${encodeURIComponent(topicSlug)}/lessons`);
  const data = res.data as ApiResponseData<ILearnLessonSummary[]>;
  return data && data.status === "success" && Array.isArray(data.data) ? data.data : [];
}

export async function getLearnLessonById(lessonId: string): Promise<ILearnLessonDetail> {
  const res = await api.get(`${API_LEARN}/lessons/${encodeURIComponent(lessonId)}`);
  const data = res.data as ApiResponseData<ILearnLessonDetail>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to load lesson content");
}

export async function updateLearnLessonProgress(
  lessonId: string,
  status: Extract<LessonProgressStatus, "started" | "completed">
): Promise<{ lesson_id: string; topic_id: string; status: LessonProgressStatus }> {
  const res = await api.post(`${API_LEARN}/lessons/${encodeURIComponent(lessonId)}/progress`, {
    payload: { status },
  });
  const data = res.data as ApiResponseData<{
    lesson_id: string;
    topic_id: string;
    status: LessonProgressStatus;
  }>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to update lesson progress");
}

export async function askLearnLessonAi(
  lessonId: string,
  payload: { question: string; history?: { role: "user" | "assistant"; content: string }[] }
): Promise<ILearnAskAiResponse> {
  const res = await api.post(`${API_LEARN}/lessons/${encodeURIComponent(lessonId)}/ask-ai`, {
    payload,
  });
  const data = res.data as ApiResponseData<ILearnAskAiResponse>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to get AI response");
}

export async function generateLearnLessonTest(lessonId: string): Promise<ILearnMcqSession> {
  const res = await api.post(`${API_LEARN}/lessons/${encodeURIComponent(lessonId)}/test/generate`);
  const data = res.data as ApiResponseData<ILearnMcqSession>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to generate lesson quiz");
}

export async function submitLearnTestAnswer(
  sessionId: string,
  payload: { question_id: string; selected_option_id: string }
): Promise<ILearnAnswerEval> {
  const res = await api.post(`${API_LEARN}/test/${encodeURIComponent(sessionId)}/answer`, {
    payload,
  });
  const data = res.data as ApiResponseData<ILearnAnswerEval>;
  if (data && data.status === "success" && data.data) {
    return data.data;
  }
  throw new Error(data?.message || "Failed to evaluate answer");
}

