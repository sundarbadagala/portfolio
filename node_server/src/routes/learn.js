const express = require("express");
const jwtCookieHandler = require("../middleware/jwtCookieHandler");
const {
  postLesson,
  getLessons,
  getLessonsByTopic,
  getLessonById,
  updateLessonProgress,
  askLessonAi,
  generateLessonMcqTest,
  answerLessonMcqQuestion,
  deleteLessonById,
  updateLesson,
  getLessonTopics,
  getLessonNames,
} = require("../controllers/learn");

const router = express.Router();

// Protect all learn routes — requires authenticated user (cookie, x-token, or Bearer token)
router.use(jwtCookieHandler);

// Step 1: Topics list
router.route("/topics").get(getLessonTopics);
// Step 2: Lessons for a selected topic (+ user progress)
router.route("/topics/:topicId/lessons").get(getLessonsByTopic);
router.route("/topic/:topicId").get(getLessonsByTopic);
router.route("/by-topic").get(getLessonsByTopic);

// Lesson AI & progress routes
router.route("/lessons/:lessonId").get(getLessonById);
router.route("/lessons/:lessonId/progress").post(updateLessonProgress);
router.route("/lessons/:lessonId/ask-ai").post(askLessonAi);
router.route("/lessons/:lessonId/test/generate").post(generateLessonMcqTest);
router.route("/test/:sessionId/answer").post(answerLessonMcqQuestion);

// Lesson name dropdown & full CRUD
router.route("/lessons").get(getLessonNames);
router.route("/").get(getLessons).post(postLesson);

// Step 3: Single lesson content & mutations
router
  .route("/:id")
  .get(getLessonById)
  .delete(deleteLessonById)
  .put(updateLesson);

module.exports = router;
