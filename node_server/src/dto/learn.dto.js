function parseStringValue(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((item) =>
        typeof item === "object" && item !== null ? item.value || item.label : item
      )
      .join(", ")
      .trim();
  }
  if (typeof raw === "object" && raw !== null) {
    return String(raw.value || raw.label || "").trim();
  }
  return typeof raw === "string" ? raw.trim() : raw;
}

function parseLessonNumber(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return undefined;
  }
  return Number(raw);
}

class PostLessonDto {
  constructor({ topic, topic_id, lesson, lesson_number, lessonNumber, content }) {
    this.topic = parseStringValue(topic);
    this.topic_id = topic_id !== undefined ? parseStringValue(topic_id) : undefined;
    this.lesson = parseStringValue(lesson);
    this.lesson_number = parseLessonNumber(
      lesson_number !== undefined ? lesson_number : lessonNumber
    );
    this.content = content;
  }

  validate() {
    if (!this.topic || !this.lesson || !this.content || this.lesson_number === undefined) {
      throw Object.assign(new Error("All fields are mandatory"), { status: 400 });
    }
    if (!Number.isFinite(this.lesson_number) || this.lesson_number < 0) {
      throw Object.assign(
        new Error("lesson_number must be a valid non-negative number"),
        { status: 400 }
      );
    }
  }
}

class UpdateLessonDto {
  constructor({ topic, topic_id, lesson, lesson_number, lessonNumber, content }) {
    if (topic !== undefined) {
      this.topic = parseStringValue(topic);
    }
    if (topic_id !== undefined) {
      this.topic_id = parseStringValue(topic_id);
    }
    if (lesson !== undefined) {
      this.lesson = parseStringValue(lesson);
    }
    const rawNum = lesson_number !== undefined ? lesson_number : lessonNumber;
    if (rawNum !== undefined) {
      this.lesson_number = parseLessonNumber(rawNum);
    }
    this.content = content;
  }

  validate() {
    if (this.topic !== undefined && !this.topic) {
      throw Object.assign(new Error("topic cannot be empty"), { status: 400 });
    }
    if (this.topic_id !== undefined && !this.topic_id) {
      throw Object.assign(new Error("topic_id cannot be empty"), { status: 400 });
    }
    if (this.lesson !== undefined && !this.lesson) {
      throw Object.assign(new Error("lesson cannot be empty"), { status: 400 });
    }
    if (
      this.lesson_number !== undefined &&
      (!Number.isFinite(this.lesson_number) || this.lesson_number < 0)
    ) {
      throw Object.assign(
        new Error("lesson_number must be a valid non-negative number"),
        { status: 400 }
      );
    }
    if (this.content !== undefined && !this.content) {
      throw Object.assign(new Error("content cannot be empty"), { status: 400 });
    }
  }
}

module.exports = { PostLessonDto, UpdateLessonDto };
