"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  Pause,
  Play,
  Zap,
} from "lucide-react";
import type { ITestQuestion } from "@/features/ai/types";

export interface OnlineExamSubmitData {
  userAnswers: Record<string, string>;
  elapsedSeconds: number;
  formattedTime: string;
}

export interface OnlineExamProps {
  questions: ITestQuestion[];
  onSubmit: (data: OnlineExamSubmitData) => Promise<void> | void;
  onQuit: () => void;
}

interface StoredExamProgress {
  userAnswers: Record<string, string>;
  currentQuestionIndex: number;
  elapsedSeconds: number;
  markedIds: Record<string, boolean>;
  visitedIds: Record<string, boolean>;
}

const EXAM_PROGRESS_STORAGE_PREFIX = "ai_online_exam_progress_";

function QuestionCodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");

  const handleCopy = () => {
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="relative my-4 rounded-xl border border-[#5c5d5e] bg-[#0d1117] overflow-hidden">
      <button
        type="button"
        onClick={handleCopy}
        title="Copy code"
        aria-label="Copy code"
        className="absolute top-3 right-3 z-10 p-1.5 rounded-lg border border-[#5c5d5e] bg-[#161b22] text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>

      <div className="overflow-x-auto p-4 pr-12 font-mono text-xs sm:text-sm leading-relaxed text-slate-100">
        {lines.map((line, i) => (
          <div key={i} className="flex">
            <span className="select-none w-7 shrink-0 text-right pr-4 text-slate-500">
              {i + 1}
            </span>
            <span className="whitespace-pre">{line || " "}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuestionTextRenderer({ text }: { text: string }) {
  const segments = text.split(/(```[\s\S]*?```)/g);

  const renderInline = (chunk: string) => {
    const inlineParts = chunk.split(/(`[^`]+`)/g);
    return inlineParts.map((part, idx) => {
      if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded-md bg-[var(--foreground)]/10 font-mono text-[0.9em]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2 mb-6">
      {segments.map((segment, index) => {
        if (segment.startsWith("```") && segment.endsWith("```")) {
          const match = segment.match(/```(?:\w*)\n?([\s\S]*?)```/);
          const code = (match ? match[1] : segment.slice(3, -3)).replace(/\n$/, "");
          return <QuestionCodeBlock key={index} code={code} />;
        }

        const trimmed = segment.trim();
        if (!trimmed) return null;

        return (
          <h2
            key={index}
            className="text-left text-lg sm:text-xl font-bold text-[var(--foreground)] leading-relaxed whitespace-pre-line"
          >
            {renderInline(trimmed)}
          </h2>
        );
      })}
    </div>
  );
}

export default function OnlineExam({
  questions,
  onSubmit,
  onQuit,
}: OnlineExamProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [markedIds, setMarkedIds] = useState<Record<string, boolean>>({});
  const [visitedIds, setVisitedIds] = useState<Record<string, boolean>>({});

  const testId = questions[0]?.test_id || "";
  const sessionSignature =
    testId || questions.map((q) => q.question_id).join("|");
  const examStorageKey = sessionSignature
    ? `${EXAM_PROGRESS_STORAGE_PREFIX}${sessionSignature}`
    : "";
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const questionsRef = useRef(questions);
  questionsRef.current = questions;

  const clearExamStorage = useCallback(() => {
    if (!examStorageKey) return;
    try {
      localStorage.removeItem(examStorageKey);
    } catch {
      // Ignore storage removal errors
    }
  }, [examStorageKey]);

  // Initialize or restore per-test progress when the exam session changes
  useEffect(() => {
    const activeQuestions = questionsRef.current;
    const firstQuestionId = activeQuestions[0]?.question_id;
    const initialVisited = firstQuestionId ? { [firstQuestionId]: true } : {};

    const resetFreshState = () => {
      setUserAnswers({});
      setCurrentQuestionIndex(0);
      setElapsedSeconds(0);
      setMarkedIds({});
      setVisitedIds(initialVisited);
      setIsPaused(false);
      setShowHint(false);
    };

    if (!examStorageKey) {
      resetFreshState();
      setHydratedKey("__memory__");
      return;
    }

    try {
      const saved = localStorage.getItem(examStorageKey);
      if (saved) {
        const parsed: Partial<StoredExamProgress> = JSON.parse(saved);
        const restoredIndex =
          typeof parsed.currentQuestionIndex === "number" &&
          parsed.currentQuestionIndex >= 0 &&
          parsed.currentQuestionIndex < activeQuestions.length
            ? parsed.currentQuestionIndex
            : 0;
        const activeQuestionId = activeQuestions[restoredIndex]?.question_id;

        setUserAnswers(parsed.userAnswers || {});
        setCurrentQuestionIndex(restoredIndex);
        setElapsedSeconds(
          typeof parsed.elapsedSeconds === "number" && parsed.elapsedSeconds >= 0
            ? parsed.elapsedSeconds
            : 0
        );
        setMarkedIds(parsed.markedIds || {});
        setVisitedIds({
          ...(parsed.visitedIds || {}),
          ...(activeQuestionId ? { [activeQuestionId]: true } : {}),
        });
        setIsPaused(false);
        setShowHint(false);
        setHydratedKey(examStorageKey);
        return;
      }
    } catch {
      // Ignore malformed stored progress and start fresh
    }

    resetFreshState();
    setHydratedKey(examStorageKey);
  }, [examStorageKey]);

  // Persist internal exam progress only after state for this session has been hydrated
  useEffect(() => {
    if (!examStorageKey || hydratedKey !== examStorageKey) {
      return;
    }
    const payload: StoredExamProgress = {
      userAnswers,
      currentQuestionIndex,
      elapsedSeconds,
      markedIds,
      visitedIds,
    };
    try {
      localStorage.setItem(examStorageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    examStorageKey,
    hydratedKey,
    userAnswers,
    currentQuestionIndex,
    elapsedSeconds,
    markedIds,
    visitedIds,
  ]);

  // Internal assessment timer
  useEffect(() => {
    if (
      questions.length === 0 ||
      isPaused ||
      isSubmitting ||
      hydratedKey !== (examStorageKey || "__memory__")
    ) {
      return;
    }

    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [questions.length, isPaused, isSubmitting, hydratedKey, examStorageKey]);

  const togglePause = () => setIsPaused((prev) => !prev);

  const handleSelectOption = (questionId: string, optionId: string) => {
    setUserAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  };

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentQuestionIndex];
  const answeredCount = Object.keys(userAnswers).length;
  const markedCount = useMemo(
    () => Object.values(markedIds).filter(Boolean).length,
    [markedIds]
  );

  // Reset hint and mark question visited when changing question
  useEffect(() => {
    setShowHint(false);
    if (currentQuestion?.question_id) {
      setVisitedIds((prev) =>
        prev[currentQuestion.question_id]
          ? prev
          : { ...prev, [currentQuestion.question_id]: true }
      );
    }
  }, [currentQuestionIndex, currentQuestion?.question_id]);

  const formattedTime = useMemo(() => {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, [elapsedSeconds]);

  if (!currentQuestion) {
    return null;
  }

  const isCurrentMarked = Boolean(markedIds[currentQuestion.question_id]);

  const handleToggleMarkReview = () => {
    const qId = currentQuestion.question_id;
    setMarkedIds((prev) => ({
      ...prev,
      [qId]: !prev[qId],
    }));
  };

  const handleSubmitExam = async () => {
    if (isSubmitting) return;
    if (answeredCount < totalQuestions) {
      const unanswered = totalQuestions - answeredCount;
      if (
        !confirm(
          `You still have ${unanswered} unanswered question(s). Are you sure you want to submit?`
        )
      ) {
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        userAnswers,
        elapsedSeconds,
        formattedTime,
      });
      clearExamStorage();
    } catch {
      // Parent handles submission error feedback; keep local state intact for retry
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuitExam = () => {
    if (
      !confirm(
        "Are you sure you want to quit this assessment? Your progress will not be saved."
      )
    ) {
      return;
    }
    clearExamStorage();
    onQuit();
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Question Card */}
      <div className="lg:col-span-9 rounded-2xl border border-[#5c5d5e] bg-[var(--background)] p-5 sm:p-7 shadow-sm relative overflow-hidden text-left">
        {isPaused && (
          <div className="absolute inset-0 z-20 backdrop-blur-md bg-[var(--background)]/85 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <Pause className="w-10 h-10 text-amber-400" />
            <div>
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Assessment Paused
              </h3>
              <p className="text-xs opacity-70 mt-1">
                Timer is paused at {formattedTime}. Resume whenever you are ready.
              </p>
            </div>
            <button
              type="button"
              onClick={togglePause}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Resume Test</span>
            </button>
          </div>
        )}

        {/* Top Row: Q# + Concept pill on left, Marks on right */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center justify-start gap-2 mr-auto">
            <span className="text-xs font-bold px-2.5 py-1 rounded-md border border-[#5c5d5e] bg-[var(--foreground)]/10">
              Q{currentQuestionIndex + 1}
            </span>
            {currentQuestion.concept && (
              <span className="text-xs font-medium text-sky-600 dark:text-sky-300 px-3 py-1 rounded-md border border-sky-500/35 bg-sky-500/15">
                Concept: {currentQuestion.concept}
              </span>
            )}
          </div>

          <span className="ml-auto text-xs font-semibold opacity-75 text-right">
            Marks: {currentQuestion.marks || 1}
          </span>
        </div>

        {/* Question + Code Block */}
        <QuestionTextRenderer text={currentQuestion.question} />

        {/* Options List */}
        <div className="space-y-3 mb-6">
          {currentQuestion.options.map((opt, optIndex) => {
            const isSelected =
              userAnswers[currentQuestion.question_id] === opt.options_id;
            const letter = String.fromCharCode(65 + optIndex);

            return (
              <button
                key={opt.options_id}
                type="button"
                onClick={() =>
                  handleSelectOption(currentQuestion.question_id, opt.options_id)
                }
                className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all duration-200 flex items-center justify-start gap-3 ${isSelected
                  ? "border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/60 shadow-sm"
                  : "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:border-sky-400/50 hover:bg-[var(--foreground)]/[0.05]"
                  }`}
              >
                <span className="text-sm font-bold text-sky-500 dark:text-sky-400 shrink-0">
                  {letter}.
                </span>
                <span className="flex-1 text-sm sm:text-base font-medium leading-snug text-left">
                  {opt.option_1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Hint Trigger / Box */}
        {currentQuestion.hint && (
          <div className="pt-2">
            {!showHint ? (
              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-500 dark:text-amber-400 hover:underline font-medium transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Need a hint?</span>
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200 text-xs flex items-start gap-2.5 text-left">
                <Zap className="w-4 h-4 flex-shrink-0 text-amber-500 mt-0.5" />
                <div>
                  <span className="font-bold mr-1">Hint:</span>
                  <span>{currentQuestion.hint}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Column: Questions Palette + Controls */}
      <div className="lg:col-span-3 flex flex-col gap-4 lg:h-[calc(100vh-140px)]">
        {/* Questions Palette Box (60% height with internal scroll) */}
        <div className="h-[60vh] lg:h-[60%] shrink-0 flex flex-col rounded-2xl border border-[#5c5d5e] bg-[var(--background)] p-4 sm:p-5 shadow-sm overflow-hidden">
          <div className="w-full flex items-center justify-between gap-2 pb-3 border-b border-[#5c5d5e]/40 shrink-0">
            <h3 className="text-sm font-bold text-[var(--foreground)] text-left mr-auto">
              Questions Palette
            </h3>
            <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-mono opacity-75 shrink-0">
              <Clock className="w-3 h-3" />
              {formattedTime}
            </span>
          </div>

          <div
            className="flex-1 min-h-0 overflow-y-auto pt-3 pr-1 space-y-4"
            data-lenis-prevent
          >
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = Boolean(userAnswers[q.question_id]);
                const isMarked = Boolean(markedIds[q.question_id]);
                const isVisited = Boolean(visitedIds[q.question_id]);
                const isCurrent = idx === currentQuestionIndex;

                let tileClass =
                  "border-[#5c5d5e] bg-[var(--foreground)]/10 opacity-85 hover:opacity-100";

                if (isMarked) {
                  tileClass = `border-purple-400 bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white shadow-sm shadow-purple-500/30 ${isCurrent ? "ring-2 ring-blue-400" : ""
                    }`;
                } else if (isCurrent) {
                  tileClass =
                    "border-blue-500 bg-blue-600 text-white shadow-sm shadow-blue-500/30";
                } else if (isAnswered) {
                  tileClass =
                    "border-emerald-500/60 bg-emerald-600/80 text-white";
                } else if (isVisited) {
                  tileClass =
                    "border-amber-400 bg-gradient-to-br from-yellow-400 to-amber-500 text-slate-950 shadow-sm shadow-amber-500/20";
                }

                return (
                  <button
                    key={q.question_id}
                    type="button"
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`h-8 rounded-lg border text-xs font-bold transition-all ${tileClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Controls Stack */}
        <div className="flex flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleMarkReview}
            className={`w-full py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition ${isCurrentMarked
              ? "border-purple-400 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm shadow-purple-500/30"
              : "border-[#5c5d5e] bg-[var(--foreground)]/[0.03] hover:bg-[var(--foreground)]/10"
              }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isCurrentMarked ? "Marked for Review" : "Mark for Review"}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={currentQuestionIndex === 0}
              onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
              className="py-2.5 px-3 rounded-xl border border-[#5c5d5e] bg-[var(--foreground)]/[0.03] hover:bg-[var(--foreground)]/10 disabled:opacity-35 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              disabled={currentQuestionIndex === totalQuestions - 1}
              onClick={() =>
                setCurrentQuestionIndex(Math.min(totalQuestions - 1, currentQuestionIndex + 1))
              }
              className="py-2.5 px-3 rounded-xl border border-[#5c5d5e] bg-[var(--foreground)]/[0.03] hover:bg-[var(--foreground)]/10 disabled:opacity-35 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmitExam}
            className="w-full py-3 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                <span>Grading...</span>
              </>
            ) : (
              <span>
                Submit Test ({answeredCount}/{totalQuestions})
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleQuitExam}
              className="py-2.5 px-3 rounded-xl border border-rose-500/60 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 text-xs font-semibold transition"
            >
              Quit Exam
            </button>

            <button
              type="button"
              onClick={togglePause}
              className="py-2.5 px-3 rounded-xl border border-rose-500/60 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 text-xs font-semibold transition"
            >
              {isPaused ? "Resume Test" : "Pause Test"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
