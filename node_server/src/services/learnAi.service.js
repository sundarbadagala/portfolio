const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { StringOutputParser, JsonOutputParser } = require("@langchain/core/output_parsers");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");

const { model } = require("../utils/llm");
const { stripHTMLTags } = require("../utils/helpers");
const { getNanoId } = require("../utils/methods");
const { setRedis, getRedis, deleteRedis } = require("../utils/redis");
const { extractJsonArray, normalizeGeneratedQuestions } = require("./test.service");

const OFF_TOPIC_REPLY = "Please ask related to this lesson only";
const MAX_LESSON_CONTEXT_CHARS = 12000;
const MAX_HISTORY_ITEMS = 12;
const LESSON_TEST_TTL_SECONDS = 7200;
const LESSON_TEST_QUESTION_COUNT = 10;

const stringParser = new StringOutputParser();
const jsonParser = new JsonOutputParser();

const lessonAskPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are an AI tutor strictly scoped to a single lesson.

Lesson Topic: {topic}
Lesson Title: {lesson}
Lesson Content:
"""
{lessonContent}
"""

STRICT RULES:
1. Only answer questions that are directly related to this lesson ("{lesson}" under "{topic}") or clarifying follow-up questions about the current conversation on this lesson.
2. If the user asks anything unrelated or off-topic (e.g., general trivia, unrelated technologies, personal questions, cooking, sports, politics, or another completely unrelated subject not covered in this lesson), respond ONLY with the exact sentence:
${OFF_TOPIC_REPLY}
3. When the question IS related to this lesson, give a clear, accurate, concise explanation grounded in the lesson content, using clean Markdown and code examples when helpful.`,
  ],
  new MessagesPlaceholder("chat_history"),
  ["human", "{question}"],
]);

const lessonAskChain = lessonAskPrompt.pipe(model).pipe(stringParser);

const lessonTestPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are an expert technical educator creating a 10-question multiple-choice quiz strictly grounded in the following lesson.

Topic: "{topic}"
Lesson: "{lesson}"
Lesson Content:
"""
{lessonContent}
"""

STRICT JSON OUTPUT REQUIREMENTS:
1. Generate exactly ${LESSON_TEST_QUESTION_COUNT} unique multiple-choice questions testing understanding of "{lesson}" based on the lesson content above.
2. Return ONLY a valid JSON array of 10 question objects. Do NOT include markdown code blocks, backticks, or conversational text.
3. Each question object MUST contain:
   - "question": string (complete, clear question statement)
   - "concept": string (the specific concept from the lesson)
   - "hint": string (brief helpful clue)
   - "marks": 1
   - "question_type": "single_select"
   - "options": array of EXACTLY 4 option objects:
     - "options_id": "OPT_1" | "OPT_2" | "OPT_3" | "OPT_4"
     - "option_1": string (choice text)
     - "is_correct": boolean (EXACTLY ONE option MUST be true, the other three false)`,
  ],
  [
    "human",
    `Generate ${LESSON_TEST_QUESTION_COUNT} multiple-choice questions for lesson "{lesson}" ({topic}) now as a JSON array.`,
  ],
]);

const lessonTestChain = lessonTestPrompt.pipe(model).pipe(jsonParser);

function createHttpError(message, status) {
  return Object.assign(new Error(message), { status });
}

function buildLessonPlainContext(lessonDoc) {
  const plain = stripHTMLTags(lessonDoc?.content || "");
  return plain.slice(0, MAX_LESSON_CONTEXT_CHARS);
}

/**
 * Answer a learner's question strictly scoped to the active lesson.
 */
async function askAboutLesson({ lessonDoc, question, history = [] }) {
  const trimmedQuestion = typeof question === "string" ? question.trim() : "";
  if (!trimmedQuestion) {
    throw createHttpError("Question is required", 400);
  }
  if (trimmedQuestion.length > 4000) {
    throw createHttpError("Question is too long. Max 4000 characters allowed.", 400);
  }

  const chatHistory = Array.isArray(history)
    ? history
        .slice(-MAX_HISTORY_ITEMS)
        .filter((m) => m && typeof m.content === "string" && m.content.trim())
        .map((m) =>
          m.role === "assistant"
            ? new AIMessage(m.content)
            : new HumanMessage(m.content)
        )
    : [];

  const lessonContent = buildLessonPlainContext(lessonDoc);
  const rawAnswer = await lessonAskChain.invoke({
    topic: lessonDoc.topic,
    lesson: lessonDoc.lesson,
    lessonContent,
    chat_history: chatHistory,
    question: trimmedQuestion,
  });

  const answer = String(rawAnswer || "").trim();
  const isOffTopic =
    answer.toLowerCase() === OFF_TOPIC_REPLY.toLowerCase() ||
    answer.toLowerCase().includes(OFF_TOPIC_REPLY.toLowerCase());

  return {
    answer: isOffTopic ? OFF_TOPIC_REPLY : answer,
    offTopic: isOffTopic,
    lesson_id: lessonDoc.lesson_id,
    topic: lessonDoc.topic,
    lesson: lessonDoc.lesson,
  };
}

/**
 * Generate 10 lesson-grounded MCQs, cache answer keys in Redis under sessionId,
 * and return client-safe questions without correct-answer flags.
 */
async function generateLessonTest({ lessonDoc, userId = null }) {
  const nanoidFn = await getNanoId();
  const sessionId = `LTST_${nanoidFn(10).toUpperCase()}`;
  const lessonContent = buildLessonPlainContext(lessonDoc);

  let rawQuestions;
  try {
    rawQuestions = await lessonTestChain.invoke({
      topic: lessonDoc.topic,
      lesson: lessonDoc.lesson,
      lessonContent,
    });
  } catch (chainErr) {
    console.warn("Lesson test JSON parser fallback:", chainErr.message);
    const messages = await lessonTestPrompt.formatMessages({
      topic: lessonDoc.topic,
      lesson: lessonDoc.lesson,
      lessonContent,
    });
    const fallbackRes = await model.invoke(messages);
    const rawContent =
      typeof fallbackRes === "string" ? fallbackRes : fallbackRes?.content;
    rawQuestions = extractJsonArray(rawContent);
  }

  const questionList = Array.isArray(rawQuestions)
    ? rawQuestions
    : rawQuestions?.questions || rawQuestions?.data || rawQuestions?.items || [];

  if (!Array.isArray(questionList) || questionList.length === 0) {
    throw createHttpError("Failed to generate lesson test questions", 502);
  }

  const normalizedQuestions = normalizeGeneratedQuestions(
    questionList,
    {
      subject: lessonDoc.lesson,
      level: "medium",
      number_questions: LESSON_TEST_QUESTION_COUNT,
    },
    nanoidFn
  );

  if (userId) {
    const activeKey = `learn_test:active:${userId}:${lessonDoc.lesson_id}`;
    const prevSessionId = await getRedis(activeKey);
    if (prevSessionId && typeof prevSessionId === "string") {
      await deleteRedis(`learn_test:${prevSessionId}`);
    }
    await setRedis(activeKey, sessionId, LESSON_TEST_TTL_SECONDS);
  }

  await setRedis(
    `learn_test:${sessionId}`,
    {
      sessionId,
      userId: userId ? String(userId) : null,
      lesson_id: lessonDoc.lesson_id,
      topic: lessonDoc.topic,
      lesson: lessonDoc.lesson,
      questions: normalizedQuestions,
      answers: {},
    },
    LESSON_TEST_TTL_SECONDS
  );

  const clientQuestions = normalizedQuestions.map((q) => ({
    question_id: q.question_id,
    question: q.question,
    concept: q.concept,
    hint: q.hint,
    marks: q.marks,
    options: q.options.map((opt) => ({
      options_id: opt.options_id,
      option_1: opt.option_1,
      option_text: opt.option_text,
    })),
  }));

  return {
    sessionId,
    lesson_id: lessonDoc.lesson_id,
    topic: lessonDoc.topic,
    lesson: lessonDoc.lesson,
    totalQuestions: clientQuestions.length,
    questions: clientQuestions,
  };
}

/**
 * Grade a single question submission for an active lesson test session.
 */
async function submitLessonTestAnswer({ sessionId, questionId, selectedOptionId }) {
  if (!sessionId || !questionId || !selectedOptionId) {
    throw createHttpError(
      "sessionId, question_id, and selected_option_id are required",
      400
    );
  }

  const session = await getRedis(`learn_test:${sessionId}`);
  if (!session || !Array.isArray(session.questions)) {
    throw createHttpError("Test session not found or has expired", 404);
  }

  const question = session.questions.find((q) => q.question_id === questionId);
  if (!question) {
    throw createHttpError("Question not found in this test session", 404);
  }

  const correctOpt = question.options.find((o) => Boolean(o.is_correct));
  const selectedOpt = question.options.find(
    (o) => o.options_id === selectedOptionId
  );

  if (!selectedOpt) {
    throw createHttpError("Selected option does not belong to this question", 400);
  }

  const isCorrect = Boolean(correctOpt && selectedOpt.options_id === correctOpt.options_id);

  session.answers = session.answers || {};
  session.answers[questionId] = {
    selected_option_id: selectedOpt.options_id,
    correct_option_id: correctOpt ? correctOpt.options_id : null,
    is_correct: isCorrect,
  };

  const allAnswered =
    Object.keys(session.answers).length >= session.questions.length;

  if (allAnswered) {
    const keysToDelete = [`learn_test:${sessionId}`];
    if (session.userId && session.lesson_id) {
      keysToDelete.push(`learn_test:active:${session.userId}:${session.lesson_id}`);
    }
    await deleteRedis(...keysToDelete);
  } else {
    await setRedis(`learn_test:${sessionId}`, session, LESSON_TEST_TTL_SECONDS);
  }

  return {
    sessionId,
    question_id: questionId,
    selected_option_id: selectedOpt.options_id,
    correct_option_id: correctOpt ? correctOpt.options_id : null,
    is_correct: isCorrect,
    hint: question.hint || "",
  };
}

module.exports = {
  OFF_TOPIC_REPLY,
  askAboutLesson,
  generateLessonTest,
  submitLessonTestAnswer,
};
