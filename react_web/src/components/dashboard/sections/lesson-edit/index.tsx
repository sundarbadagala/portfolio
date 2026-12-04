import { useEffect, useState } from "react";
import { Box, Button, Flex, HStack } from "@chakra-ui/react";
import { TextInput } from "@/share/atoms/input";
import { useCustomToast } from "@/hooks";
import { MultiSelect } from "chakra-multiselect";
import CustomEditor from "@/share/organisms/Editor";
import Wrapper from "@/share/organisms/Wrapper";
import { useBottomSheet } from "@/utils/context/BottomSheet";
import PreviewContent from "@/share/organisms/PreviewContent";
import { useNavigate, useSearchParams } from "react-router-dom";
import { lessonService } from "../../service";

interface SelectOption {
  label: string;
  value: string;
  topic_id?: string;
  lesson_id?: string;
  lesson_number?: number;
}

function parseSelectOptions(items: any[]): SelectOption[] {
  return items.map((item: any) =>
    typeof item === "string"
      ? { label: item, value: item }
      : {
          label: item.label || item.topic || item.lesson || item.value,
          value: item.value || item.topic || item.lesson || item.label,
          ...(item.topic_id && { topic_id: item.topic_id }),
          ...(item.lesson_id && { lesson_id: item.lesson_id }),
          ...(item.lesson_number !== undefined && { lesson_number: item.lesson_number }),
        }
  );
}

function extractOptionText(option: any): string {
  if (!option) return "";
  if (typeof option === "string") return option;
  if (Array.isArray(option) && option.length > 0) {
    return extractOptionText(option[0]);
  }
  if (typeof option === "object") {
    return option.label || option.value || "";
  }
  return String(option);
}

function App() {
  const toast = useCustomToast();
  const [params] = useSearchParams();
  const queryLessonId = params.get("lesson_id");
  const navigate = useNavigate();
  const { handleOpen } = useBottomSheet();

  const [topic, setTopic] = useState("");
  const [lesson, setLesson] = useState("");
  const [lessonNumber, setLessonNumber] = useState("");
  const [content, setContent] = useState("");
  const [activeLessonId, setActiveLessonId] = useState<string | null>(queryLessonId);
  const [editorKey, setEditorKey] = useState(0);
  const [allTopics, setAllTopics] = useState<SelectOption[]>([]);
  const [allLessons, setAllLessons] = useState<SelectOption[]>([]);

  const loadTopics = async () => {
    try {
      const resTopics = await lessonService.getTopicsApi();
      if (resTopics.status === 200 && Array.isArray(resTopics.data?.data)) {
        setAllTopics(parseSelectOptions(resTopics.data.data));
      }
    } catch (err) {
      console.error("Failed to load topics:", err);
    }
  };

  const loadLessonsForTopic = async ({
    topic_id,
    topicName,
  }: {
    topic_id?: string;
    topicName?: string;
  }) => {
    if (!topic_id && !topicName) {
      setAllLessons([]);
      return;
    }
    try {
      const resLessons = await lessonService.getLessonsByTopicApi({
        topic_id,
        topic: topicName,
      });
      if (resLessons.status === 200 && Array.isArray(resLessons.data?.data)) {
        setAllLessons(parseSelectOptions(resLessons.data.data));
      } else {
        setAllLessons([]);
      }
    } catch (err) {
      console.error("Failed to load lessons for topic:", err);
      setAllLessons([]);
    }
  };

  // Step 1: Load all topics initially
  useEffect(() => {
    loadTopics();
  }, []);

  // Hydrate when opened with ?lesson_id=...
  useEffect(() => {
    (async () => {
      if (queryLessonId) {
        try {
          const res = await lessonService.getLessonApi(queryLessonId);
          if (res.status === 200 && res.data?.data) {
            const { topic, topic_id, lesson, lesson_id, lesson_number, content } =
              res.data.data;
            setTopic(topic || "");
            setLesson(lesson || "");
            setLessonNumber(
              lesson_number !== undefined && lesson_number !== null
                ? String(lesson_number)
                : ""
            );
            setContent(content || "");
            setActiveLessonId(lesson_id || queryLessonId);
            setEditorKey((prev) => prev + 1);
            await loadLessonsForTopic({ topic_id, topicName: topic });
          }
        } catch (err) {
          console.error("Failed to load lesson:", err);
        }
      }
    })();
  }, [queryLessonId]);

  const handleChange = (res: string) => {
    setContent(res);
  };

  // Step 2: When topic is selected/changed, fetch all lessons for that topic
  const handleTopic = async (res: any) => {
    setTopic(res);
    setLesson("");
    setLessonNumber("");
    setContent("");
    setActiveLessonId(null);
    setEditorKey((prev) => prev + 1);

    const topicText = extractOptionText(res);
    if (!topicText) {
      setAllLessons([]);
      return;
    }

    const matchedTopic = allTopics.find(
      (t) => t.value.toLowerCase() === topicText.toLowerCase()
    );
    if (matchedTopic) {
      await loadLessonsForTopic({
        topic_id: matchedTopic.topic_id,
        topicName: matchedTopic.value,
      });
    } else {
      // Newly created topic has no existing lessons yet
      setAllLessons([]);
    }
  };

  // Step 3: When an existing lesson is selected, fetch its content & lesson_number
  const handleLesson = async (res: any) => {
    setLesson(res);

    const lessonText = extractOptionText(res);
    if (!lessonText) {
      setActiveLessonId(null);
      setLessonNumber("");
      setContent("");
      setEditorKey((prev) => prev + 1);
      return;
    }

    const matchedLesson = allLessons.find(
      (l) => l.value.toLowerCase() === lessonText.toLowerCase()
    );
    if (matchedLesson?.lesson_id) {
      try {
        const lessonRes = await lessonService.getLessonApi(matchedLesson.lesson_id);
        if (lessonRes.status === 200 && lessonRes.data?.data) {
          const {
            content: fetchedContent,
            lesson_id,
            lesson_number,
          } = lessonRes.data.data;
          setContent(fetchedContent || "");
          setLessonNumber(
            lesson_number !== undefined && lesson_number !== null
              ? String(lesson_number)
              : ""
          );
          setActiveLessonId(lesson_id || matchedLesson.lesson_id);
          setEditorKey((prev) => prev + 1);
        }
      } catch (err) {
        console.error("Failed to load lesson content:", err);
        toast.error("Failed to load lesson content");
      }
    } else {
      // Newly typed lesson
      setActiveLessonId(null);
      setLessonNumber("");
      setContent("");
      setEditorKey((prev) => prev + 1);
    }
  };

  const handlePreview = () => {
    const topicText = extractOptionText(topic);
    const lessonText = extractOptionText(lesson);
    if (topicText && lessonText && lessonNumber !== "" && content) {
      handleOpen(
        <PreviewContent
          title={`${lessonNumber}. ${lessonText}`}
          tags={topicText ? [{ value: topicText }] : []}
        >
          {content}
        </PreviewContent>
      );
    } else {
      toast.error("Check all fields are filled");
    }
  };

  const handleUpload = async () => {
    try {
      const topicText = extractOptionText(topic);
      const lessonText = extractOptionText(lesson);
      const parsedLessonNumber = Number(lessonNumber);

      if (
        !topicText ||
        !lessonText ||
        lessonNumber.trim() === "" ||
        !Number.isFinite(parsedLessonNumber) ||
        parsedLessonNumber < 0 ||
        !content
      ) {
        toast.error("Check all fields are filled with a valid lesson number");
        return;
      }

      const matchedTopic = allTopics.find(
        (t) => t.value.toLowerCase() === topicText.toLowerCase()
      );
      const payload = {
        topic: topicText,
        ...(matchedTopic?.topic_id && { topic_id: matchedTopic.topic_id }),
        lesson: lessonText,
        lesson_number: parsedLessonNumber,
        content,
      };

      let res;
      if (activeLessonId) {
        res = await lessonService.updateLessonApi(activeLessonId, payload);
      } else {
        res = await lessonService.postLessonApi(payload);
      }
      if (res.status === 200 || res.status === 201) {
        toast.success("Data uploaded successfully");
        const saved = res.data?.data;
        if (saved?.lesson_id) {
          setActiveLessonId(saved.lesson_id);
        }
        await loadTopics();
        await loadLessonsForTopic({
          topic_id: saved?.topic_id || matchedTopic?.topic_id,
          topicName: payload.topic,
        });
      } else {
        toast.error("Something went wrong");
      }
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <Wrapper>
      <Flex direction={"column"} gap={4} m={"24px 0"}>
        <Box>
          <MultiSelect
            options={allTopics}
            value={topic}
            label="Topic"
            onChange={handleTopic}
            create
            single
            labelProps={{ fontWeight: "medium", fontSize: "sm", mb: 1 }}
            controlProps={{ border: "1px solid" }}
            listProps={{ borderRadius: "md", boxShadow: "md", zIndex: 10, "data-lenis-prevent": "true" } as any}
          />
        </Box>
        <Box>
          <MultiSelect
            options={allLessons}
            value={lesson}
            label="Lesson"
            onChange={handleLesson}
            create
            single
            labelProps={{ fontWeight: "medium", fontSize: "sm", mb: 1 }}
            controlProps={{ border: "1px solid" }}
            listProps={{ borderRadius: "md", boxShadow: "md", zIndex: 10, "data-lenis-prevent": "true" } as any}
          />
        </Box>
        <Box>
          <label htmlFor="lesson_number">Lesson Number</label>
          <TextInput
            type="number"
            step="any"
            min="0"
            value={lessonNumber}
            placeholder="e.g. 1 or 1.1"
            onChange={(e) => setLessonNumber(e.target.value)}
            name="lesson_number"
            id="lesson_number"
          />
        </Box>
        <Box>
          <label>Content</label>
          <CustomEditor key={editorKey} onData={handleChange} initialValue={content} />
        </Box>
      </Flex>
      <HStack gap={3}>
        <Button variant={"primary"} onClick={handlePreview}>
          PREVIEW
        </Button>
        <Button variant={"secondary"} onClick={handleUpload}>
          UPLOAD
        </Button>
        <Button variant={"secondary"}>DRAFT</Button>
        <Button variant={"error"} onClick={handleLogout}>
          Logout
        </Button>
      </HStack>
    </Wrapper>
  );
}

export default App;
