const mongoose = require("mongoose");
const slugify = require("slugify");
const { getNanoId } = require("../utils/methods");

const User = require("../models/user");
const Learn = require("../models/learn");
const LearnProgress = require("../models/learnProgress");
const { PostLessonDto, UpdateLessonDto } = require("../dto/learn.dto");
const {
    askAboutLesson,
    generateLessonTest,
    submitLessonTestAnswer,
} = require("../services/learnAi.service");

const LESSON_SUMMARY_FIELDS =
    "lesson_id topic_id topic_slug topic lesson lesson_number date slug";

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toTopicSlug(topic) {
    return slugify(String(topic || ""), { lower: true, strict: true });
}

function forwardError(res, next, error) {
    if (error?.status && res.statusCode === 200) {
        res.status(error.status);
    }
    return next(error);
}

function buildLessonIdentifierQuery(id) {
    if (id.length === 8) return { lesson_id: id };
    if (mongoose.isValidObjectId(id)) return { _id: id };
    return {
        $or: [{ lesson_id: id }, { lesson_id: id.slice(-8) }, { slug: id }],
    };
}

function buildTopicFilter({ topic_id, topic }) {
    const filter = {};
    if (topic_id) {
        filter.topic_id = String(topic_id).trim();
    } else if (topic) {
        filter.topic = new RegExp(`^${escapeRegex(topic.trim())}$`, "i");
    }
    return filter;
}

async function resolveTopicId({ topic, requestedTopicId = undefined, nanoidFn }) {
    if (requestedTopicId) {
        return requestedTopicId;
    }

    const existingTopic = await Learn.findOne({
        topic: new RegExp(`^${escapeRegex(topic)}$`, "i"),
        topic_id: { $exists: true, $ne: null },
    })
        .select("topic_id")
        .lean();

    if (existingTopic?.topic_id) {
        return existingTopic.topic_id;
    }

    return nanoidFn(8).toUpperCase();
}

/**
 * @desc post lesson
 * @path POST /api/v1/learn
 * @access private
 */
async function postLesson(req, res, next) {
    try {
        const dto = new PostLessonDto(req.body);
        dto.validate();

        const { topic, topic_id: requestedTopicId, lesson, lesson_number, content } = dto;
        const [user, nanoidFn] = await Promise.all([
            User.findById(req.user.id),
            getNanoId(),
        ]);

        const id = nanoidFn(8).toUpperCase();
        const topicId = await resolveTopicId({ topic, requestedTopicId, nanoidFn });
        const slug = slugify(lesson, { lower: true, strict: true });
        const topicSlug = toTopicSlug(topic);

        const newLesson = new Learn({
            lesson_id: id,
            topic_id: topicId,
            topic_slug: topicSlug,
            lesson_number,
            slug,
            user: req.user.id,
            username: user?.email || "",
            topic,
            lesson,
            content,
        });

        await newLesson.save();
        return res.sendSuccess(newLesson);
    } catch (error) {
        return forwardError(res, next, error);
    }
}

/**
 * @desc Step 1: get all distinct topics list (with topic_id, topic_slug, and lessonCount)
 * @path GET /api/v1/learn/topics
 * @access public
 */
async function getLessonTopics(req, res, next) {
    try {
        const rows = await Learn.aggregate([
            { $match: { topic: { $exists: true, $ne: null } } },
            {
                $group: {
                    _id: { topic_id: "$topic_id", topic: "$topic" },
                    topic_id: { $first: "$topic_id" },
                    topic_slug: { $first: "$topic_slug" },
                    topic: { $first: "$topic" },
                    lessonCount: { $sum: 1 },
                },
            },
            { $project: { _id: 0, topic_id: 1, topic_slug: 1, topic: 1, lessonCount: 1 } },
            { $sort: { topic: 1 } },
        ]);

        const topics = rows.map((row) => ({
            ...row,
            topic_slug: row.topic_slug || toTopicSlug(row.topic),
        }));

        return res.sendSuccess(topics);
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc Step 2: get all lessons for a selected topic (ordered by lesson_number) + user progress
 * @path GET /api/v1/learn/topics/:topicId/lessons | GET /api/v1/learn/topic/:topicId | GET /api/v1/learn/by-topic
 * @access public (attaches per-user progress if authenticated)
 */
async function getLessonsByTopic(req, res, next) {
    try {
        const paramTopic = req.params.topicId;
        const queryTopicId = req.query.topic_id || req.query.topicId;
        const { topic, includeContent } = req.query;

        if (!paramTopic && !queryTopicId && !topic) {
            res.status(400);
            throw new Error("topic_id or topic parameter is required");
        }

        const projection =
            includeContent === "true" ? undefined : LESSON_SUMMARY_FIELDS;

        let filter;
        if (paramTopic) {
            const normalized = String(paramTopic).trim();
            filter = {
                $or: [
                    { topic_id: normalized },
                    { topic_slug: normalized.toLowerCase() },
                    { topic: new RegExp(`^${escapeRegex(normalized)}$`, "i") },
                ],
            };
        } else {
            filter = buildTopicFilter({ topic_id: queryTopicId, topic });
        }

        let lessons = await Learn.find(filter, projection)
            .sort({ lesson_number: 1, createdAt: 1 })
            .lean();

        // Fallback for legacy records created before topic_slug was stored
        if (lessons.length === 0 && paramTopic) {
            const targetSlug = toTopicSlug(paramTopic);
            const distinctTopics = await Learn.distinct("topic");
            const matchedName = distinctTopics.find(
                (t) => toTopicSlug(t) === targetSlug
            );
            if (matchedName) {
                lessons = await Learn.find(
                    { topic: matchedName },
                    projection
                )
                    .sort({ lesson_number: 1, createdAt: 1 })
                    .lean();
            }
        }

        const lessonIds = lessons.map((l) => l.lesson_id).filter(Boolean);
        const progressMap = new Map();

        if (req.user?.id && lessonIds.length > 0) {
            const records = await LearnProgress.find({
                userId: req.user.id,
                lesson_id: { $in: lessonIds },
            })
                .select("lesson_id status")
                .lean();
            for (const rec of records) {
                progressMap.set(rec.lesson_id, rec.status);
            }
        }

        const enriched = lessons.map((item) => {
            const { _id, __v, createdAt, updatedAt, ...clean } = item;
            return {
                ...clean,
                topic_slug: clean.topic_slug || toTopicSlug(clean.topic),
                status: progressMap.get(clean.lesson_id) || "not_started",
            };
        });

        return res.sendSuccess(enriched);
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc Step 3: get full lesson details (including content) by lesson_id, _id, or slug
 * @path GET /api/v1/learn/:id | GET /api/v1/learn/lessons/:lessonId
 * @access public (attaches user progress status if authenticated)
 */
async function getLessonById(req, res, next) {
    try {
        const id = req.params.lessonId || req.params.id;
        const lessonDoc = await Learn.findOne(buildLessonIdentifierQuery(id));

        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        const basePayload = lessonDoc.toJSON();
        if (req.user?.id) {
            const progress = await LearnProgress.findOne({
                userId: req.user.id,
                lesson_id: lessonDoc.lesson_id,
            })
                .select("status")
                .lean();
            return res.sendSuccess({
                ...basePayload,
                status: progress?.status || "not_started",
            });
        }

        return res.sendSuccess(basePayload);
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc Mark lesson progress as started or completed (completed never reverts to started)
 * @path POST /api/v1/learn/lessons/:lessonId/progress
 * @access private
 */
async function updateLessonProgress(req, res, next) {
    try {
        const { lessonId } = req.params;
        const { status } = req.body;

        if (!["started", "completed"].includes(status)) {
            res.status(400);
            throw new Error("status must be 'started' or 'completed'");
        }

        const lessonDoc = await Learn.findOne(buildLessonIdentifierQuery(lessonId))
            .select("lesson_id topic_id")
            .lean();

        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        const existing = await LearnProgress.findOne({
            userId: req.user.id,
            lesson_id: lessonDoc.lesson_id,
        });

        if (existing && existing.status === "completed" && status === "started") {
            return res.sendSuccess(
                {
                    lesson_id: existing.lesson_id,
                    topic_id: existing.topic_id,
                    status: existing.status,
                },
                "Lesson already completed"
            );
        }

        const now = new Date();
        const updateData = {
            status,
            topic_id: lessonDoc.topic_id || "",
            ...(existing?.startedAt ? {} : { startedAt: now }),
            ...(status === "completed" ? { completedAt: now } : {}),
        };

        const updated = await LearnProgress.findOneAndUpdate(
            { userId: req.user.id, lesson_id: lessonDoc.lesson_id },
            { $set: updateData, $setOnInsert: { userId: req.user.id, lesson_id: lessonDoc.lesson_id } },
            { upsert: true, new: true }
        );

        return res.sendSuccess(
            {
                lesson_id: updated.lesson_id,
                topic_id: updated.topic_id,
                status: updated.status,
            },
            "Lesson progress updated"
        );
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc Ask AI scoped strictly to a specific lesson
 * @path POST /api/v1/learn/lessons/:lessonId/ask-ai
 * @access private
 */
async function askLessonAi(req, res, next) {
    try {
        const { lessonId } = req.params;
        const { question, content, message, history } = req.body;

        const lessonDoc = await Learn.findOne(buildLessonIdentifierQuery(lessonId)).lean();
        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        const result = await askAboutLesson({
            lessonDoc,
            question: question || content || message,
            history,
        });

        return res.sendSuccess(result, "AI response generated");
    } catch (error) {
        return forwardError(res, next, error);
    }
}

/**
 * @desc Generate 10 lesson-grounded MCQ questions
 * @path POST /api/v1/learn/lessons/:lessonId/test/generate
 * @access private
 */
async function generateLessonMcqTest(req, res, next) {
    try {
        const { lessonId } = req.params;
        const lessonDoc = await Learn.findOne(buildLessonIdentifierQuery(lessonId)).lean();

        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        const testPayload = await generateLessonTest({
            lessonDoc,
            userId: req.user?.id || null,
        });

        return res.sendSuccess(testPayload, "Lesson test generated successfully");
    } catch (error) {
        return forwardError(res, next, error);
    }
}

/**
 * @desc Grade a single answer in a lesson MCQ test session
 * @path POST /api/v1/learn/test/:sessionId/answer
 * @access private
 */
async function answerLessonMcqQuestion(req, res, next) {
    try {
        const { sessionId } = req.params;
        const {
            question_id,
            questionId,
            selected_option_id,
            selectedOptionId,
            options_id,
        } = req.body;

        const result = await submitLessonTestAnswer({
            sessionId,
            questionId: question_id || questionId,
            selectedOptionId: selected_option_id || selectedOptionId || options_id,
        });

        return res.sendSuccess(result, "Answer evaluated");
    } catch (error) {
        return forwardError(res, next, error);
    }
}

/**
 * @desc get all lessons (optionally filtered by topic_id or topic)
 * @path GET /api/v1/learn
 * @access public
 */
async function getLessons(req, res, next) {
    try {
        const { topic_id, topicId, topic } = req.query;
        const filter = buildTopicFilter({
            topic_id: topic_id || topicId,
            topic,
        });

        const allLessons = await Learn.find(
            filter,
            LESSON_SUMMARY_FIELDS
        ).sort({ topic: 1, lesson_number: 1, createdAt: 1 });

        if (!allLessons) {
            res.status(404);
            throw new Error("Lessons not found");
        }

        return res.sendSuccess(allLessons);
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc get distinct lesson titles (optionally filtered by topic_id or topic)
 * @path GET /api/v1/learn/lessons
 * @access public
 */
async function getLessonNames(req, res, next) {
    try {
        const { topic_id, topicId, topic } = req.query;
        const filter = {
            lesson: { $exists: true, $ne: null },
            ...buildTopicFilter({ topic_id: topic_id || topicId, topic }),
        };
        const lessons = await Learn.distinct("lesson", filter);
        return res.sendSuccess(lessons);
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc delete lesson by Id
 * @path DELETE /api/v1/learn/:id
 * @access private
 */
async function deleteLessonById(req, res, next) {
    try {
        const { id } = req.params;
        const lessonDoc = await Learn.findOneAndDelete(buildLessonIdentifierQuery(id));

        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        return res.sendSuccess(lessonDoc, "successfully deleted");
    } catch (error) {
        return next(error);
    }
}

/**
 * @desc update lesson by Id
 * @path PUT /api/v1/learn/:id
 * @access private
 */
async function updateLesson(req, res, next) {
    try {
        const { id } = req.params;
        const lessonDoc = await Learn.findOne(buildLessonIdentifierQuery(id));

        if (!lessonDoc) {
            res.status(404);
            throw new Error("Lesson not found");
        }

        const dto = new UpdateLessonDto(req.body);
        dto.validate();

        const { topic, topic_id: requestedTopicId, lesson, lesson_number, content } = dto;

        if (requestedTopicId !== undefined) {
            lessonDoc.topic_id = requestedTopicId;
        } else if (topic !== undefined && topic.toLowerCase() !== lessonDoc.topic.toLowerCase()) {
            const nanoidFn = await getNanoId();
            lessonDoc.topic_id = await resolveTopicId({ topic, nanoidFn });
        }

        if (topic !== undefined) {
            lessonDoc.topic = topic;
            lessonDoc.topic_slug = toTopicSlug(topic);
        }
        if (lesson !== undefined) {
            lessonDoc.lesson = lesson;
            lessonDoc.slug = slugify(lesson, { lower: true, strict: true });
        }
        if (lesson_number !== undefined) {
            lessonDoc.lesson_number = lesson_number;
        }
        if (content !== undefined) {
            lessonDoc.content = content;
        }

        await lessonDoc.save();
        return res.sendSuccess(lessonDoc, "successfully updated");
    } catch (error) {
        return forwardError(res, next, error);
    }
}

module.exports = {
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
};
