"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { ILearnLessonDetail } from "@/features/ai/types";
import AskAiChat from "./AskAiChat";
import TestRunner from "./TestRunner";

type ActiveMode = "chat" | "test" | null;

interface RightActionPanelProps {
  lesson: ILearnLessonDetail | null;
}

export default function RightActionPanel({ lesson }: RightActionPanelProps) {
  const [activeMode, setActiveMode] = useState<ActiveMode>(null);
  const [testTriggerCount, setTestTriggerCount] = useState(0);
  const activeModeRef = useRef<ActiveMode>(activeMode);
  activeModeRef.current = activeMode;
  const lessonId = lesson?.lesson_id;

  useEffect(() => {
    if (!lessonId) {
      setActiveMode(null);
      setTestTriggerCount(0);
    } else if (activeModeRef.current === "test") {
      setTestTriggerCount((c) => c + 1);
    }
  }, [lessonId]);

  const isDisabled = !lesson;

  const handleOpenChat = () => {
    if (isDisabled) return;
    setActiveMode("chat");
  };

  const handleStartTest = () => {
    if (isDisabled) return;
    setActiveMode("test");
    setTestTriggerCount((c) => c + 1);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Segmented Pill Toggle Header */}
      <div className="p-3.5 border-b border-[#5c5d5e] space-y-2">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--foreground)]/[0.05] border border-[#5c5d5e]">
          <button
            type="button"
            disabled={isDisabled}
            onClick={handleOpenChat}
            className={`py-2 px-3 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
              activeMode === "chat"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-[var(--foreground)]/70 hover:text-[var(--foreground)]"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Ask AI
          </button>

          <button
            type="button"
            disabled={isDisabled}
            onClick={handleStartTest}
            className={`py-2 px-3 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
              activeMode === "test"
                ? "bg-emerald-500 text-white shadow-sm"
                : "text-[var(--foreground)]/70 hover:text-[var(--foreground)]"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Start Test
          </button>
        </div>

        {isDisabled && (
          <p className="text-[11px] text-center opacity-55">
            Select a lesson first
          </p>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {lesson && activeMode === "chat" && (
            <motion.div
              key={`chat-${lesson.lesson_id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <AskAiChat lessonId={lesson.lesson_id} lessonTitle={lesson.lesson} />
            </motion.div>
          )}

          {lesson && activeMode === "test" && (
            <motion.div
              key={`test-${lesson.lesson_id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="h-full"
            >
              <TestRunner
                lessonId={lesson.lesson_id}
                triggerCount={testTriggerCount}
              />
            </motion.div>
          )}

          {lesson && activeMode === null && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full flex flex-col items-center justify-center p-6 text-center opacity-60"
            >
              <p className="text-sm font-semibold">Ready when you are</p>
              <p className="text-xs mt-1 leading-relaxed">
                Click <strong>Ask AI</strong> for lesson doubts or{" "}
                <strong>Start Test</strong> for a 10-question quiz.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
