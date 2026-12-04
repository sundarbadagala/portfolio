"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, X, Loader2, RotateCcw, Award } from "lucide-react";
import {
  generateLearnLessonTest,
  submitLearnTestAnswer,
} from "@/features/ai/services";
import type { ILearnMcqQuestion } from "@/features/ai/types";

interface TestRunnerProps {
  lessonId: string;
  triggerCount: number;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

export default function TestRunner({ lessonId, triggerCount }: TestRunnerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ILearnMcqQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    correct_option_id: string | null;
    is_correct: boolean;
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [showResults, setShowResults] = useState(false);

  const startNewTest = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSessionId(null);
    setQuestions([]);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setEvalResult(null);
    setCorrectCount(0);
    setWrongCount(0);
    setShowResults(false);

    try {
      const data = await generateLearnLessonTest(lessonId);
      setSessionId(data.sessionId);
      setQuestions(data.questions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate quiz");
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    if (triggerCount > 0 && lessonId) {
      startNewTest();
    }
  }, [lessonId, triggerCount, startNewTest]);

  const currentQuestion = questions[currentIndex];

  const handleSubmitAnswer = async () => {
    if (!sessionId || !currentQuestion || !selectedOptionId || evalResult || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitLearnTestAnswer(sessionId, {
        question_id: currentQuestion.question_id,
        selected_option_id: selectedOptionId,
      });
      setEvalResult({
        correct_option_id: res.correct_option_id,
        is_correct: res.is_correct,
      });
      if (res.is_correct) {
        setCorrectCount((prev) => prev + 1);
      } else {
        setWrongCount((prev) => prev + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit answer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      setShowResults(true);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedOptionId(null);
    setEvalResult(null);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[280px] p-6 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mb-3" />
        <p className="text-sm font-semibold">Generating 10 MCQs...</p>
        <p className="text-xs opacity-60 mt-1">
          Crafting questions tailored to this lesson.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 text-center space-y-3">
        <p className="text-sm text-red-500 font-medium">{error}</p>
        <button
          type="button"
          onClick={startNewTest}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Try Again
        </button>
      </div>
    );
  }

  if (showResults) {
    const total = questions.length || 10;
    const scorePct = Math.round((correctCount / total) * 100);

    return (
      <div className="p-5 flex flex-col items-center justify-center text-center space-y-5 h-full">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center border border-emerald-500/30">
          <Award className="w-7 h-7" />
        </div>

        <div>
          <h3 className="text-lg font-bold">Lesson Quiz Complete!</h3>
          <p className="text-3xl font-black text-emerald-500 mt-1">{scorePct}%</p>
        </div>

        <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
          <div className="p-3 rounded-xl border border-green-500/30 bg-green-500/15">
            <p className="text-xs opacity-75">Total Correct</p>
            <p className="text-xl font-bold text-green-500">{correctCount}</p>
          </div>
          <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/15">
            <p className="text-xs opacity-75">Total Wrong</p>
            <p className="text-xl font-bold text-red-500">{wrongCount}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={startNewTest}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold hover:bg-emerald-600 transition"
        >
          <RotateCcw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  if (!currentQuestion) {
    return null;
  }

  const isLocked = Boolean(evalResult);
  const isLastQuestion = currentIndex + 1 >= questions.length;
  const quizProgressPct = Math.round(
    ((currentIndex + 1) / questions.length) * 100
  );

  return (
    <div className="flex flex-col h-full p-4 overflow-y-auto" data-lenis-prevent>
      {/* Question Counter & Score Pill + Emerald Progress Bar */}
      <div className="space-y-2.5 mb-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold opacity-80">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--foreground)]/[0.06] border border-[#5c5d5e]">
            Score: {correctCount}/{questions.length}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[var(--foreground)]/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${quizProgressPct}%` }}
          />
        </div>
      </div>

      <p className="text-sm font-semibold leading-relaxed mb-4 text-left">
        {currentQuestion.question}
      </p>

      <div className="space-y-2.5 flex-1 w-full">
        {currentQuestion.options.map((opt, idx) => {
          const letter = OPTION_LETTERS[idx] || String(idx + 1);
          const isSelected = selectedOptionId === opt.options_id;
          const isCorrectOpt = evalResult?.correct_option_id === opt.options_id;
          const isWrongSelection =
            isLocked && isSelected && !evalResult?.is_correct;

          let cardClass =
            "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:border-[#5c5d5e]";
          let badgeClass =
            "bg-[var(--foreground)]/10 text-[var(--foreground)]/80";

          if (isLocked) {
            if (isCorrectOpt) {
              cardClass =
                "border-green-500 bg-green-500/15 text-emerald-800 dark:text-emerald-100";
              badgeClass = "bg-emerald-500/30 text-emerald-900 dark:text-emerald-100";
            } else if (isWrongSelection) {
              cardClass =
                "border-red-400 bg-red-500/15 text-red-800 dark:text-red-100";
              badgeClass = "bg-red-500/30 text-red-900 dark:text-red-100";
            } else {
              cardClass = "border-[#5c5d5e] opacity-60";
            }
          } else if (isSelected) {
            cardClass =
              "border-orange-500 bg-orange-500/15 text-orange-800 dark:text-orange-100";
            badgeClass = "bg-orange-500/30 text-orange-900 dark:text-orange-100";
          }

          return (
            <button
              key={opt.options_id}
              type="button"
              disabled={isLocked}
              onClick={() => setSelectedOptionId(opt.options_id)}
              className={`w-full text-left p-2.5 rounded-xl border text-xs sm:text-sm font-medium transition flex items-center justify-start gap-2.5 ${cardClass}`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${badgeClass}`}
                >
                  {letter}
                </span>
                <span className="leading-snug text-left">{opt.option_1}</span>
              </div>

              {isLocked && isCorrectOpt && (
                <Check className="w-4 h-4 text-emerald-500 shrink-0 ml-auto" />
              )}
              {isLocked && isWrongSelection && (
                <X className="w-4 h-4 text-red-500 shrink-0 ml-auto" />
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-4 mt-4">
        {!isLocked ? (
          <button
            type="button"
            disabled={!selectedOptionId || submitting}
            onClick={handleSubmitAnswer}
            className="w-full py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-semibold disabled:opacity-40 transition flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Submit</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className={`w-full py-2.5 rounded-xl text-white text-sm font-semibold transition ${
              isLastQuestion
                ? "bg-emerald-700 hover:bg-emerald-800"
                : "bg-sky-700 hover:bg-sky-800"
            }`}
          >
            {isLastQuestion ? "Finish" : "Next Question"}
          </button>
        )}
      </div>
    </div>
  );
}
