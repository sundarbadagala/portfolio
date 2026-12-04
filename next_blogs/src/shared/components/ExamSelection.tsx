"use client";

import { AlertCircle, ArrowRight, Check, RefreshCw } from "lucide-react";
import type {
  ITestSubject,
  DifficultyLevel,
  QuestionCount,
} from "@/features/ai/types";

const DIFFICULTY_CONFIG: Record<
  DifficultyLevel,
  { label: string; badge: string; activeClass: string }
> = {
  beginner: {
    label: "Beginner",
    badge: "Foundational",
    activeClass:
      "border-emerald-500/80 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  medium: {
    label: "Medium",
    badge: "Intermediate",
    activeClass:
      "border-amber-500/80 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  advanced: {
    label: "Advanced",
    badge: "Expert",
    activeClass:
      "border-purple-500/80 bg-purple-500/10 text-purple-700 dark:text-purple-300",
  },
};

const QUESTION_COUNTS: QuestionCount[] = [5, 10, 15, 20];

export interface ExamSelectionProps {
  subjects: ITestSubject[];
  loadingSubjects: boolean;
  subjectsError?: string | null;
  selectedSubject: string;
  onSelectSubject: (subjectId: string) => void;
  selectedLevel: DifficultyLevel;
  onSelectLevel: (level: DifficultyLevel) => void;
  selectedCount: QuestionCount;
  onSelectCount: (count: QuestionCount) => void;
  isGenerating?: boolean;
  generationError?: string | null;
  onStartTest: () => void;
}

export default function ExamSelection({
  subjects,
  loadingSubjects,
  subjectsError,
  selectedSubject,
  onSelectSubject,
  selectedLevel,
  onSelectLevel,
  selectedCount,
  onSelectCount,
  isGenerating = false,
  generationError,
  onStartTest,
}: ExamSelectionProps) {
  const selectedSubjectObj = subjects.find((s) => s.id === selectedSubject);
  const selectedLevelLabel = DIFFICULTY_CONFIG[selectedLevel]?.label || selectedLevel;

  return (
    <div className="w-full space-y-6 text-left">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
          Technical Assessments
        </h1>
        <p className="text-sm opacity-70 mt-1 leading-relaxed">
          Generate tailored, real-world assessments for modern programming stacks.
          <br className="hidden sm:inline" /> Choose your subject, target difficulty, and question count to begin.
        </p>
      </div>

      {/* Two-Column Setup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Step 1 - Select Subject */}
        <div className="lg:col-span-8 space-y-3.5 text-left">
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex items-center gap-2.5 mr-auto">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[var(--foreground)]/10 border border-[#5c5d5e] text-xs font-bold shrink-0">
                1
              </span>
              <h2 className="text-base font-bold text-[var(--foreground)] text-left">
                Select Subject
              </h2>
            </div>
            {subjects.length > 0 && (
              <span className="ml-auto text-xs opacity-60 font-medium shrink-0">
                {subjects.length} subjects available
              </span>
            )}
          </div>

          {loadingSubjects ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-[88px] rounded-xl border border-[#5c5d5e] bg-[var(--foreground)]/5 animate-pulse p-4"
                />
              ))}
            </div>
          ) : subjectsError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-center">
              <AlertCircle className="w-7 h-7 text-rose-400 mx-auto mb-2" />
              <p className="text-sm text-rose-400 font-medium mb-3">
                {subjectsError}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 rounded-lg transition-colors"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {subjects.map((sub) => {
                const isSelected = selectedSubject === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectSubject(sub.id)}
                    className={`relative text-left px-5 py-4 rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                        : "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:border-indigo-400/50 hover:bg-[var(--foreground)]/[0.05]"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <h3 className="text-lg sm:text-xl font-bold text-[var(--foreground)] pr-7">
                      {sub.name}
                    </h3>
                    <p className="text-xs opacity-65 mt-1">
                      {sub.category || "Development"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Step 2, Step 3 & Launch Box */}
        <div className="lg:col-span-4 space-y-6">
          {/* Step 2: Choose Difficulty */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[var(--foreground)]/10 border border-[#5c5d5e] text-xs font-bold">
                2
              </span>
              <h2 className="text-base font-bold text-[var(--foreground)]">
                Choose Difficulty
              </h2>
            </div>

            <div className="flex flex-col gap-2.5">
              {(["beginner", "medium", "advanced"] as DifficultyLevel[]).map(
                (lvl) => {
                  const cfg = DIFFICULTY_CONFIG[lvl];
                  const isSelected = selectedLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSelectLevel(lvl)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-all duration-200 ${
                        isSelected
                          ? cfg.activeClass
                          : "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:bg-[var(--foreground)]/[0.05] opacity-85 hover:opacity-100"
                      }`}
                    >
                      {cfg.label} / {cfg.badge}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Step 3: Number of Questions */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[var(--foreground)]/10 border border-[#5c5d5e] text-xs font-bold">
                3
              </span>
              <h2 className="text-base font-bold text-[var(--foreground)]">
                Number of Questions
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {QUESTION_COUNTS.map((count) => {
                const isSelected = selectedCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onSelectCount(count)}
                    className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-medium text-center transition-all duration-200 ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-500/15 text-[var(--foreground)] font-semibold ring-1 ring-indigo-500/40"
                        : "border-[#5c5d5e] bg-[var(--foreground)]/[0.02] hover:bg-[var(--foreground)]/[0.05] opacity-85 hover:opacity-100"
                    }`}
                  >
                    {count} (~{count} mins)
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Message */}
          {generationError && (
            <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{generationError}</span>
            </div>
          )}

          {/* Launch Summary Box */}
          <div className="p-4 rounded-xl border border-[#5c5d5e] bg-[var(--foreground)]/[0.03] space-y-3.5">
            <p className="text-xs opacity-75 text-center">
              Configured:{" "}
              <span className="font-semibold opacity-100">
                {selectedSubjectObj?.name || selectedSubject || "—"}
              </span>{" "}
              · {selectedLevelLabel} · {selectedCount} Questions
            </p>

            <button
              type="button"
              onClick={onStartTest}
              disabled={!selectedSubject || isGenerating || loadingSubjects}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition flex items-center justify-center gap-2 group"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Synthesizing with AI...</span>
                </>
              ) : (
                <>
                  <span>Start Assessment</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
