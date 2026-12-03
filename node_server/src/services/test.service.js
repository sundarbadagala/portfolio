const { ChatPromptTemplate } = require("@langchain/core/prompts");
const { JsonOutputParser } = require("@langchain/core/output_parsers");

const Test = require("../models/test");
const { getNanoId } = require("../utils/methods");
const { model } = require("../utils/llm");
const { setRedis, getRedis, deleteRedis } = require("../utils/redis");

const TEST_CACHE_TTL_SECONDS = 7200;

/**
 * Standard list of available subjects with descriptions and categories
 */
const AVAILABLE_SUBJECTS = [
  {
    id: "javascript",
    name: "JavaScript",
    slug: "javascript",
    category: "Programming Language",
    description: "Core JavaScript concepts, ES6+, closures, event loop, async/await, DOM manipulation, and modern JS features.",
  },
  {
    id: "react.js",
    name: "React.js",
    slug: "react-js",
    category: "Frontend Framework",
    description: "React fundamentals, JSX, hooks (useState, useEffect, custom hooks), component lifecycle, state management, and Virtual DOM.",
  },
  {
    id: "next.js",
    name: "Next.js",
    slug: "next-js",
    category: "Fullstack Framework",
    description: "Next.js App Router, SSR, SSG, ISR, API Routes, middleware, server actions, and performance optimization.",
  },
  {
    id: "css",
    name: "CSS",
    slug: "css",
    category: "Styling & Layout",
    description: "CSS3 fundamentals, Flexbox, CSS Grid, animations, transitions, responsive web design, media queries, and specificity.",
  },
  {
    id: "html",
    name: "HTML",
    slug: "html",
    category: "Markup Language",
    description: "Semantic HTML5, web accessibility (a11y), forms & validation, SEO best practices, audio/video, and DOM structure.",
  },
  {
    id: "typescript",
    name: "TypeScript",
    slug: "typescript",
    category: "Programming Language",
    description: "Static typing, generics, interfaces, types, decorators, union types, and TypeScript compiler configurations.",
  },
  {
    id: "node.js",
    name: "Node.js",
    slug: "node-js",
    category: "Runtime & Backend",
    description: "Node.js runtime, event-driven architecture, streams, buffer, file system, HTTP module, and Express.js backend patterns.",
  },
];

const jsonOutputParser = new JsonOutputParser();

const testPromptTemplate = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are an expert technical interviewer and educator creating a high-quality technical multiple-choice assessment.

Generate exactly {number_questions} unique, realistic, and challenging multiple-choice questions for subject: "{subject}" at difficulty level: "{level}".

STRICT JSON OUTPUT REQUIREMENTS:
1. Return ONLY a valid JSON array of question objects (e.g. [ {{ ... }}, {{ ... }} ]). Do NOT include markdown code blocks, backticks, or any conversational text.
2. Each question object MUST have the following structure:
   - "question": string (the complete, realistic technical question statement. Examples: "Which core Node.js module provides asynchronous file I/O operations?", "What is the primary role of the Libuv library in Node.js architecture?"). NEVER leave this empty or use generic placeholders like "Question 1 on Node.js".
   - "concept": string (the specific sub-concept tested, e.g., "Event Loop", "Streams & Buffers", "Error Handling", "Async/Await", "Cluster Module")
   - "hint": string (a helpful clue that guides the user without giving away the direct answer)
   - "marks": 1
   - "question_type": "single_select"
   - "options": an array of EXACTLY 4 distinct option objects
3. In the "options" array, each option object MUST have:
   - "options_id": string ("OPT_1", "OPT_2", "OPT_3", "OPT_4")
   - "option_1": string (the unambiguous option choice text)
   - "is_correct": boolean (EXACTLY ONE option MUST have true, the other three MUST have false)
4. Ensure all questions and options are technically accurate, relevant to "{subject}", and match the "{level}" level.

Example format for each item in the JSON array:
{{
  "question": "Which method is used in Node.js to execute a callback immediately after the current event loop phase completes?",
  "concept": "Event Loop & Timers",
  "hint": "Consider microtask queue execution before the next event loop tick.",
  "marks": 1,
  "question_type": "single_select",
  "options": [
    {{ "options_id": "OPT_1", "option_1": "process.nextTick()", "is_correct": true }},
    {{ "options_id": "OPT_2", "option_1": "setImmediate()", "is_correct": false }},
    {{ "options_id": "OPT_3", "option_1": "setTimeout()", "is_correct": false }},
    {{ "options_id": "OPT_4", "option_1": "setInterval()", "is_correct": false }}
  ]
}}`,
  ],
  [
    "human",
    'Generate {number_questions} high-quality technical multiple-choice questions for subject "{subject}" ({level} level) now as a JSON array.',
  ],
]);

const testGenerationChain = testPromptTemplate.pipe(model).pipe(jsonOutputParser);

function createHttpError(message, status) {
  return Object.assign(new Error(message), { status });
}

/**
 * Fallback parser to extract a JSON question array from raw LLM output.
 */
function extractJsonArray(rawText) {
  if (!rawText) {
    throw new Error("Empty response received from AI model");
  }

  let cleaned = typeof rawText === "string" ? rawText.trim() : JSON.stringify(rawText);
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }

  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    cleaned = cleaned.substring(firstBracket, lastBracket + 1);
  }

  const parsed = JSON.parse(cleaned);
  return unwrapQuestionList(parsed, true);
}

/**
 * Extract an array of question objects from various LLM response wrapper structures.
 */
function unwrapQuestionList(rawQuestions, throwIfInvalid = false) {
  if (Array.isArray(rawQuestions)) return rawQuestions;

  const wrapperKeys = ["questions", "data", "items", "results"];
  if (rawQuestions && typeof rawQuestions === "object") {
    for (const key of wrapperKeys) {
      if (Array.isArray(rawQuestions[key])) {
        return rawQuestions[key];
      }
    }
    if (!throwIfInvalid) {
      return Object.values(rawQuestions).filter(
        (item) => typeof item === "object" && item !== null
      );
    }
  }

  if (throwIfInvalid) {
    throw new Error("Parsed content is not an array of questions");
  }
  return [];
}

/**
 * Ensure an option array has exactly 4 entries and exactly 1 correct answer.
 */
function normalizeOptions(q, nanoidFn) {
  let rawOptions = Array.isArray(q.options)
    ? q.options
    : Array.isArray(q.choices)
    ? q.choices
    : Array.isArray(q.answers)
    ? q.answers
    : [];

  if (rawOptions.length === 0 && (q.option_1 || q.option_2 || q.option_3 || q.option_4)) {
    rawOptions = [1, 2, 3, 4].map((num) => ({
      option_1: q[`option_${num}`],
      is_correct: q.correct_option === `option_${num}` || q.correct_option === num,
    }));
  }

  while (rawOptions.length < 4) {
    rawOptions.push({ option_1: `Option ${rawOptions.length + 1}`, is_correct: false });
  }
  if (rawOptions.length > 4) {
    rawOptions = rawOptions.slice(0, 4);
  }

  const isFlaggedCorrect = (opt) => Boolean(opt.is_correct || opt.isCorrect || opt.correct);
  const correctCount = rawOptions.filter(isFlaggedCorrect).length;

  if (correctCount === 0) {
    let matched = false;
    if (q.correct_answer || q.answer) {
      const targetAnswer = String(q.correct_answer || q.answer).toLowerCase();
      rawOptions.forEach((opt) => {
        const text = String(opt.option_1 || opt.text || "").toLowerCase();
        if (text && (text === targetAnswer || text.includes(targetAnswer))) {
          opt.is_correct = true;
          matched = true;
        }
      });
    }
    if (!matched) {
      rawOptions[0].is_correct = true;
    }
  } else if (correctCount > 1) {
    let firstFound = false;
    rawOptions.forEach((opt) => {
      if (isFlaggedCorrect(opt) && !firstFound) {
        firstFound = true;
        opt.is_correct = true;
      } else {
        opt.is_correct = false;
      }
    });
  }

  return rawOptions.map((opt, optIndex) => {
    const optId = `OPT_${nanoidFn(6).toUpperCase()}`;
    const optText =
      opt.option_1 ||
      opt.option_text ||
      opt.optionText ||
      opt.text ||
      opt.choice ||
      opt.answer ||
      opt[`option_${optIndex + 1}`] ||
      String(opt);

    const optionObj = {
      options_id: opt.options_id || optId,
      option_1: optText,
      option_text: optText,
      is_correct: isFlaggedCorrect(opt),
    };
    optionObj[`option_${optIndex + 1}`] = optText;
    return optionObj;
  });
}

/**
 * Normalize raw LLM questions into strict schema-compliant question objects.
 */
function normalizeGeneratedQuestions(questionList, { subject, level, number_questions }, nanoidFn) {
  return questionList.slice(0, number_questions).map((q, qIndex) => {
    const qId = `QST_${nanoidFn(8).toUpperCase()}`;
    const questionText =
      q.question ||
      q.question_text ||
      q.questionText ||
      q.question_statement ||
      q.statement ||
      q.problem ||
      q.prompt ||
      q.query ||
      q.description ||
      q.question_title ||
      q.questionTitle ||
      q.title ||
      q.question_1 ||
      q.text ||
      q.body ||
      `Question ${qIndex + 1} on ${subject}`;

    return {
      question: questionText,
      question_id: q.question_id || qId,
      options: normalizeOptions(q, nanoidFn),
      subject,
      concept: q.concept || `${subject} Core Concepts`,
      hint: q.hint || "Review core documentation for this topic.",
      level,
      marks: Number(q.marks) || 1,
      question_type: "single_select",
    };
  });
}

/**
 * Strip answer keys from generated questions before sending to the client.
 */
function sanitizeQuestionsForClient(questions, testId) {
  return questions.map((q) => ({
    ...q,
    test_id: testId,
    options: q.options.map((opt) => ({
      options_id: opt.options_id,
      option_1: opt.option_1,
      option_text: opt.option_text,
      is_correct: false,
    })),
  }));
}

/**
 * Return static catalog of supported test subjects.
 */
function getAvailableSubjectsList() {
  return AVAILABLE_SUBJECTS;
}

/**
 * Generate an AI technical assessment, cache answer keys in Redis, persist to MongoDB,
 * and return client-safe questions without correct-answer flags.
 */
async function generateAndPersistTest({ subject, level, number_questions, createdBy = null }) {
  const nanoidFn = await getNanoId();
  const testId = `TEST_${nanoidFn(10).toUpperCase()}`;

  let rawQuestions;
  try {
    rawQuestions = await testGenerationChain.invoke({ subject, level, number_questions });
  } catch (chainErr) {
    console.warn("LangChain JSON parser error, falling back to raw extraction:", chainErr.message);
    const formattedMessages = await testPromptTemplate.formatMessages({
      subject,
      level,
      number_questions,
    });
    const fallbackResponse = await model.invoke(formattedMessages);
    const rawContent =
      typeof fallbackResponse === "string" ? fallbackResponse : fallbackResponse?.content;
    rawQuestions = extractJsonArray(rawContent);
  }

  const questionList = unwrapQuestionList(rawQuestions);
  if (!questionList.length) {
    throw createHttpError("No questions were generated by the AI model", 502);
  }

  const processedQuestions = normalizeGeneratedQuestions(
    questionList,
    { subject, level, number_questions },
    nanoidFn
  );

  try {
    await setRedis(
      `test:${testId}`,
      {
        test_id: testId,
        subject,
        level,
        number_of_questions: processedQuestions.length,
        questions: processedQuestions,
      },
      TEST_CACHE_TTL_SECONDS
    );
  } catch (redisErr) {
    console.warn("Failed to cache test in Redis:", redisErr.message);
  }

  try {
    await Test.create({
      test_id: testId,
      subject,
      level,
      number_of_questions: processedQuestions.length,
      questions: processedQuestions,
      created_by: createdBy,
    });
  } catch (dbErr) {
    console.error("Warning: Failed to persist test to database:", dbErr);
  }

  return sanitizeQuestionsForClient(processedQuestions, testId);
}

/**
 * Fetch paginated tests filtered optionally by subject and difficulty level.
 */
async function listTests({ subject, level, page = 1, limit = 10 }) {
  const filter = {};
  if (subject) {
    filter.subject = new RegExp(`^${subject}$`, "i");
  }
  if (level) {
    filter.level = level.toLowerCase();
  }

  const pageNum = Number(page);
  const limitNum = Number(limit);
  const skip = (pageNum - 1) * limitNum;

  const [tests, total] = await Promise.all([
    Test.find(filter)
      .select("test_id subject level number_of_questions createdAt updatedAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Test.countDocuments(filter),
  ]);

  return {
    tests,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
  };
}

/**
 * Retrieve a single test by custom test_id or MongoDB _id.
 */
async function findTestById(id) {
  const test = id.startsWith("TEST_")
    ? await Test.findOne({ test_id: id }).lean()
    : await Test.findById(id).lean();

  if (!test) {
    throw createHttpError("Test not found", 404);
  }
  return test;
}

/**
 * Delete a test from MongoDB (and Redis cache if keyed by test_id).
 */
async function removeTestById(id) {
  const test = id.startsWith("TEST_")
    ? await Test.findOneAndDelete({ test_id: id })
    : await Test.findByIdAndDelete(id);

  if (!test) {
    throw createHttpError("Test not found", 404);
  }

  if (id.startsWith("TEST_")) {
    await deleteRedis(`test:${id}`);
  }
}

/**
 * Grade submitted answers against Redis-cached or MongoDB-stored answer keys and clear cache.
 */
async function gradeTestSubmission({ testId, submittedQuestions }) {
  let cachedTest = await getRedis(`test:${testId}`);
  if (!cachedTest) {
    const dbTest = await Test.findOne({ test_id: testId }).lean();
    if (dbTest) {
      cachedTest = dbTest;
    }
  }

  if (!cachedTest || !cachedTest.questions) {
    throw createHttpError(
      "Test session not found or has expired. Please generate a new test.",
      404
    );
  }

  const submissionMap = new Map();
  for (const sq of submittedQuestions) {
    if (sq && sq.question_id) {
      submissionMap.set(sq.question_id, sq);
    }
  }

  const originalQuestions = cachedTest.questions;
  let totalMarks = 0;
  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let attemptedCount = 0;
  const detailedReview = [];

  for (const originalQ of originalQuestions) {
    const marks = Number(originalQ.marks) || 1;
    totalMarks += marks;

    const correctOpt = originalQ.options.find((o) => Boolean(o.is_correct));
    const correctOptId = correctOpt ? correctOpt.options_id : null;
    const correctOptText = correctOpt ? correctOpt.option_1 : "";

    const userQ = submissionMap.get(originalQ.question_id);
    const userSelectedOpt =
      userQ && Array.isArray(userQ.options)
        ? userQ.options.find((o) => Boolean(o.is_correct))
        : null;

    const isAttempted = Boolean(userSelectedOpt);
    let isUserCorrect = false;

    if (isAttempted) {
      attemptedCount++;
      if (
        (userSelectedOpt.options_id && userSelectedOpt.options_id === correctOptId) ||
        (userSelectedOpt.option_1 && userSelectedOpt.option_1 === correctOptText)
      ) {
        isUserCorrect = true;
        correctCount++;
        score += marks;
      } else {
        incorrectCount++;
      }
    }

    detailedReview.push({
      question_id: originalQ.question_id,
      question: originalQ.question,
      concept: originalQ.concept,
      hint: originalQ.hint,
      attempted: isAttempted,
      user_selected_option: userSelectedOpt
        ? { options_id: userSelectedOpt.options_id, option_1: userSelectedOpt.option_1 }
        : null,
      correct_option: correctOpt
        ? { options_id: correctOpt.options_id, option_1: correctOpt.option_1 }
        : null,
      is_correct: isUserCorrect,
      marks_awarded: isUserCorrect ? marks : 0,
    });
  }

  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

  await deleteRedis(`test:${testId}`);

  return {
    test_id: testId,
    subject: cachedTest.subject,
    level: cachedTest.level,
    total_questions: originalQuestions.length,
    total_marks: totalMarks,
    score,
    correct: correctCount,
    incorrect: incorrectCount,
    unattempted: originalQuestions.length - attemptedCount,
    attempted: attemptedCount,
    percentage: `${percentage}%`,
    results: detailedReview,
  };
}

module.exports = {
  AVAILABLE_SUBJECTS,
  extractJsonArray,
  normalizeGeneratedQuestions,
  sanitizeQuestionsForClient,
  getAvailableSubjectsList,
  generateAndPersistTest,
  listTests,
  findTestById,
  removeTestById,
  gradeTestSubmission,
};
