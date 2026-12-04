import { useState, useEffect } from "react";
import { Box, Flex, Spinner, Text } from "@chakra-ui/react";
import DOMPurify from "dompurify";
import Wrapper from "@/share/organisms/Wrapper";
import "@/styles/hljs.css";
import { useSearchParams } from "react-router-dom";
import { lessonService } from "../../service";
import { HashTag } from "@/share/atoms/tag";

function LessonView() {
  const [params] = useSearchParams();
  const lesson_id = params.get("lesson_id");

  const [topic, setTopic] = useState("");
  const [lesson, setLesson] = useState("");
  const [lessonNumber, setLessonNumber] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    (async () => {
      if (lesson_id) {
        setIsLoading(true);
        try {
          const res = await lessonService.getLessonApi(lesson_id);
          if (res.status === 200 && res.data?.data) {
            const { topic, lesson, lesson_number, content } = res.data.data;
            setTopic(topic || "");
            setLesson(lesson || "");
            setLessonNumber(lesson_number ?? null);
            setContent(content || "");
          }
        } catch (err) {
          console.error("Failed to load lesson:", err);
        } finally {
          setIsLoading(false);
        }
      }
    })();
  }, [lesson_id]);

  return (
    <Wrapper>
      {isLoading ? (
        <Flex justify="center" p={8}>
          <Spinner size="xl" />
        </Flex>
      ) : (
        <>
          <Text variant={"H2"}>
            {lessonNumber !== null ? `${lessonNumber}. ${lesson}` : lesson}
          </Text>
          {topic && (
            <Box display={"flex"} gap={"4px"} fontWeight={"bold"} margin={"24px 0"}>
              <HashTag value={topic} />
            </Box>
          )}
          <Box
            sx={{
              "h1, h2, h3, h4, h5, h6, ul, ol, li, p, blockquote, pre, code, table, th, td": {
                all: "revert",
              },
            }}
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(content),
            }}
          />
        </>
      )}
    </Wrapper>
  );
}

export default LessonView;
