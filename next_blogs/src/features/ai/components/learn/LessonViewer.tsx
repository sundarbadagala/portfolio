"use client";

import { useEffect, useMemo, useRef } from "react";
import { BookOpen, Loader2 } from "lucide-react";
import type { ILearnLessonDetail, LessonProgressStatus } from "@/features/ai/types";
import { sanitizeHtml } from "@/shared/utils/sanitizeHtml";
import "@/styles/hljs.css";

interface LessonViewerProps {
  lesson: ILearnLessonDetail | null;
  status: LessonProgressStatus;
  loading?: boolean;
  onMarkCompleted: (lessonId: string) => void;
}

export default function LessonViewer({
  lesson,
  status,
  loading = false,
  onMarkCompleted,
}: LessonViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const completedTriggeredRef = useRef<string | null>(null);

  const sanitizedContent = useMemo(
    () => sanitizeHtml(lesson?.content || ""),
    [lesson?.content]
  );

  // Reset scroll to top when switching lessons
  useEffect(() => {
    completedTriggeredRef.current =
      lesson && status === "completed" ? lesson.lesson_id : null;

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [lesson?.lesson_id]);

  // Keep ref synced if status becomes completed
  useEffect(() => {
    if (lesson && status === "completed") {
      completedTriggeredRef.current = lesson.lesson_id;
    }
  }, [lesson?.lesson_id, status]);

  // Scroll-to-end detection + short-lesson fallback (1.5s delay)
  useEffect(() => {
    if (!lesson || loading || status === "completed") return;

    const lessonId = lesson.lesson_id;
    const container = scrollContainerRef.current;
    const sentinel = bottomRef.current;
    if (!container || !sentinel) return;

    const triggerCompleted = () => {
      if (completedTriggeredRef.current === lessonId) return;
      completedTriggeredRef.current = lessonId;
      onMarkCompleted(lessonId);
    };

    const fitsWithoutScrolling = container.scrollHeight <= container.clientHeight + 8;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    if (fitsWithoutScrolling) {
      fallbackTimer = setTimeout(triggerCompleted, 1500);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          if (fitsWithoutScrolling) {
            return;
          }
          triggerCompleted();
        }
      },
      {
        root: container,
        threshold: 0.9,
      }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
      }
    };
  }, [lesson?.lesson_id, loading, status, onMarkCompleted]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] p-8 opacity-75">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-3" />
        <p className="text-sm font-medium">Loading lesson content...</p>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--foreground)]/5 border border-[var(--foreground)]/10 flex items-center justify-center mb-4 opacity-70">
          <BookOpen className="w-6 h-6" />
        </div>
        <p className="text-base font-semibold opacity-75">
          Please select any lesson
        </p>
        <p className="text-xs opacity-50 mt-1 max-w-xs">
          Choose a lesson from the left curriculum panel to begin reading, ask AI, or take a quick quiz.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="h-full overflow-y-auto px-6 py-7 sm:px-2"
      data-lenis-prevent
    >
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)] pb-5 mb-6 border-b border-[var(--foreground)]/10">

        {lesson.lesson}
      </h1>

      <article
        className="prose max-w-none dark:prose-invert prose-headings:font-bold prose-headings:tracking-tight prose-p:leading-relaxed prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:bg-[var(--foreground)]/10 prose-code:before:content-none prose-code:after:content-none prose-pre:rounded-xl prose-pre:border prose-pre:border-[var(--foreground)]/15 prose-pre:bg-[#0d1117] prose-pre:text-slate-100 prose-pre:overflow-x-auto prose-img:rounded-xl"
        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
      />

      {/* Sentinel for scroll-to-end completion detection */}
      <div ref={bottomRef} className="h-4 w-full" aria-hidden="true" />
    </div>
  );
}
