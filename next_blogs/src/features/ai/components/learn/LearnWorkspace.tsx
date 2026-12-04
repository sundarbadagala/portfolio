"use client";

import { useCallback, useEffect, useState } from "react";
import Container from "@/shared/components/Container";
import {
  getLearnLessonById,
  getLearnTopicLessons,
  updateLearnLessonProgress,
} from "@/features/ai/services";
import type {
  ILearnLessonDetail,
  ILearnLessonSummary,
  LessonProgressStatus,
} from "@/features/ai/types";
import LessonSidebar from "./LessonSidebar";
import LessonViewer from "./LessonViewer";
import RightActionPanel from "./RightActionPanel";

interface LearnWorkspaceProps {
  topicSlug: string;
}

export default function LearnWorkspace({ topicSlug }: LearnWorkspaceProps) {
  const [lessons, setLessons] = useState<ILearnLessonSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeLesson, setActiveLesson] = useState<ILearnLessonDetail | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingList(true);
      setActiveLesson(null);
      try {
        const fetched = await getLearnTopicLessons(topicSlug);
        if (mounted) {
          setLessons(fetched);
        }
      } catch (err) {
        console.error("Failed to load lessons:", err);
        if (mounted) {
          setLessons([]);
        }
      } finally {
        if (mounted) {
          setLoadingList(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [topicSlug]);

  const topicName =
    lessons[0]?.topic || activeLesson?.topic || decodeURIComponent(topicSlug);

  const activeLessonStatus: LessonProgressStatus = activeLesson
    ? lessons.find((l) => l.lesson_id === activeLesson.lesson_id)?.status ||
    activeLesson.status ||
    "not_started"
    : "not_started";

  const handleSelectLesson = useCallback(async (item: ILearnLessonSummary) => {
    setLoadingLesson(true);

    // Mark started in UI immediately unless already completed (completed never reverts to yellow)
    if (item.status !== "completed") {
      setLessons((prev) =>
        prev.map((l) =>
          l.lesson_id === item.lesson_id && l.status !== "completed"
            ? { ...l, status: "started" }
            : l
        )
      );
      updateLearnLessonProgress(item.lesson_id, "started").catch((err) => {
        console.warn("Failed to persist started progress:", err);
      });
    }

    try {
      const detail = await getLearnLessonById(item.lesson_id);
      setActiveLesson(detail);
    } catch (err) {
      console.error("Failed to fetch lesson content:", err);
    } finally {
      setLoadingLesson(false);
    }
  }, []);

  const handleMarkCompleted = useCallback((lessonId: string) => {
    setLessons((prev) =>
      prev.map((l) =>
        l.lesson_id === lessonId ? { ...l, status: "completed" } : l
      )
    );
    updateLearnLessonProgress(lessonId, "completed").catch((err) => {
      console.warn("Failed to persist completed progress:", err);
    });
  }, []);

  return (
    <main className="min-h-screen mt-4">
      <Container>
        <div className="flex flex-wrap">
          <div
            className="w-full min-[960px]:w-1/6 mt-4"
            id="left-section"
          >
            <div className="max-h-72 min-[960px]:max-h-none min-[960px]:h-[calc(100vh-110px)] rounded-2xl border border-[#5c5d5e] bg-[var(--background)] overflow-hidden shadow-sm">
              <LessonSidebar
                topicName={topicName}
                lessons={lessons}
                activeLessonId={activeLesson?.lesson_id || null}
                onSelectLesson={handleSelectLesson}
                loading={loadingList}
              />
            </div>
          </div>

          <div
            className="w-full min-[960px]:w-1/2 mt-4 min-[960px]:px-2"
            id="main-section"
          >
            <div className="h-[65vh] min-[960px]:h-[calc(100vh-110px)] rounded-2xl border border-[#5c5d5e] bg-[var(--background)] overflow-hidden shadow-sm">
              <LessonViewer
                lesson={activeLesson}
                status={activeLessonStatus}
                loading={loadingLesson}
                onMarkCompleted={handleMarkCompleted}
              />
            </div>
          </div>

          <div
            className="w-full min-[960px]:w-1/3 px-0 min-[960px]:px-0 mt-4"
            id="right-section"
          >
            <div className="h-[540px] min-[960px]:h-[calc(100vh-110px)] rounded-2xl border border-[#5c5d5e] bg-[var(--background)] overflow-hidden shadow-sm">
              <RightActionPanel lesson={activeLesson} />
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
}
