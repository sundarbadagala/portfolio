const { GenerateTestDto } = require("../dto/test.dto");
const {
  getAvailableSubjectsList,
  generateAndPersistTest,
  listTests,
  findTestById,
  removeTestById,
  gradeTestSubmission,
} = require("../services/test.service");

function forwardServiceError(res, next, error) {
  if (error?.status && res.statusCode === 200) {
    res.status(error.status);
  }
  return next(error);
}

function parseSubmissionPayload(req) {
  const body = req.body;
  let testId = req.query.test_id || req.headers["x-test-id"];
  let submittedQuestions = [];

  if (Array.isArray(body)) {
    submittedQuestions = body;
  } else if (body && typeof body === "object") {
    testId = testId || body.test_id;
    submittedQuestions = body.questions || body.answers || [];
  }

  if (!testId && Array.isArray(submittedQuestions) && submittedQuestions.length > 0) {
    testId = submittedQuestions[0].test_id;
  }

  return { testId, submittedQuestions };
}

/**
 * @desc Get all available subjects for tests
 * @route GET /api/v1/tests/subjects
 * @access Public
 */
async function getAvailableSubjects(req, res, next) {
  try {
    return res.sendSuccess(
      getAvailableSubjectsList(),
      "Available subjects retrieved successfully"
    );
  } catch (error) {
    return forwardServiceError(res, next, error);
  }
}

/**
 * @desc Generate AI-powered online test questions using LangChain
 * @route POST /api/v1/tests/generate
 * @access Public / Private (records user ID if authenticated)
 */
async function generateTest(req, res, next) {
  try {
    const dto = new GenerateTestDto(req.body);
    dto.validate();

    const clientQuestions = await generateAndPersistTest({
      subject: dto.subject,
      level: dto.level,
      number_questions: dto.number_questions,
      createdBy: req.user?.id || null,
    });

    if (req.query.raw === "true") {
      return res.status(200).json(clientQuestions);
    }

    return res.sendSuccess(
      clientQuestions,
      "Test questions generated successfully"
    );
  } catch (error) {
    console.error("generateTest error:", error);
    return forwardServiceError(res, next, error);
  }
}

/**
 * @desc Get all saved tests with pagination
 * @route GET /api/v1/tests
 * @access Public
 */
async function getAllTests(req, res, next) {
  try {
    const { subject, level, page = 1, limit = 10 } = req.query;
    const data = await listTests({ subject, level, page, limit });
    return res.sendSuccess(data, "Tests retrieved successfully");
  } catch (error) {
    return forwardServiceError(res, next, error);
  }
}

/**
 * @desc Get test details by test_id or _id
 * @route GET /api/v1/tests/:id
 * @access Public
 */
async function getTestById(req, res, next) {
  try {
    const test = await findTestById(req.params.id);
    return res.sendSuccess(test, "Test retrieved successfully");
  } catch (error) {
    return forwardServiceError(res, next, error);
  }
}

/**
 * @desc Delete a test by test_id or _id
 * @route DELETE /api/v1/tests/:id
 * @access Private
 */
async function deleteTest(req, res, next) {
  try {
    await removeTestById(req.params.id);
    return res.sendSuccess(null, "Test deleted successfully");
  } catch (error) {
    return forwardServiceError(res, next, error);
  }
}

/**
 * @desc Submit answered test, compare with saved data in Redis, compute total score, and clear Redis
 * @route POST /api/v1/tests/submit
 * @access Public / Private
 */
async function submitTest(req, res, next) {
  try {
    const { testId, submittedQuestions } = parseSubmissionPayload(req);

    if (!testId) {
      res.status(400);
      throw new Error("test_id is required to submit test");
    }

    if (!Array.isArray(submittedQuestions) || submittedQuestions.length === 0) {
      res.status(400);
      throw new Error("Submitted questions array is required");
    }

    const result = await gradeTestSubmission({ testId, submittedQuestions });
    return res.sendSuccess(result, "Test submitted and graded successfully");
  } catch (error) {
    return forwardServiceError(res, next, error);
  }
}

module.exports = {
  getAvailableSubjects,
  generateTest,
  getAllTests,
  getTestById,
  deleteTest,
  submitTest,
};
