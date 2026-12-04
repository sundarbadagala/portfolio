"use client";

import { CheckCircle2 } from "lucide-react";
import type { ILearnLessonSummary } from "@/features/ai/types";

interface LessonSidebarProps {
  topicName: string;
  lessons: ILearnLessonSummary[];
  activeLessonId: string | null;
  onSelectLesson: (lesson: ILearnLessonSummary) => void;
  loading?: boolean;
}

export default function LessonSidebar({
  topicName,
  lessons,
  activeLessonId,
  onSelectLesson,
  loading = false,
}: LessonSidebarProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3.5 border-b border-[#5c5d5e] flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider truncate opacity-85">
          {topicName}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2" data-lenis-prevent>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-[var(--foreground)]/10 animate-pulse"
              />
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <p className="text-xs opacity-60 px-2 py-4">
            No lessons available for this topic yet.
          </p>
        ) : (
          lessons.map((item) => {
            const isActive = item.lesson_id === activeLessonId;
            const isCompleted = item.status === "completed";
            const isStarted = item.status === "started";

            const cardStateClass = isActive
              ? isCompleted
                ? "border-emerald-500/45 bg-emerald-500/[0.06]"
                : "border-amber-400/50 bg-amber-500/[0.06] shadow-sm"
              : "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:bg-[var(--foreground)]/[0.05]";

            const barFillClass = isCompleted
              ? "bg-emerald-500 w-full"
              : isStarted
                ? "bg-amber-400 w-3/4"
                : "bg-transparent w-0";

            return (
              <button
                key={item.lesson_id}
                type="button"
                onClick={() => onSelectLesson(item)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all flex flex-col gap-2 ${cardStateClass}`}
              >
                <div className="flex items-start gap-2 min-w-0 w-full">

                  <span
                    className={`text-xs leading-snug ${isActive ? "font-semibold" : "font-medium opacity-90"
                      }`}
                  >
                    {item.lesson_number !== undefined && item.lesson_number !== null
                      ? `${item.lesson_number}. `
                      : ""}
                    {item.lesson}
                  </span>
                </div>

                {/* Progress bar underneath lesson title */}
                <div
                  className={`h-1 w-full rounded-full overflow-hidden ${isCompleted || isStarted
                    ? "bg-[var(--foreground)]/10"
                    : "bg-transparent"
                    }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
                  />
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
