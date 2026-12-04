"use client";

import { useEffect, useState } from "react";
import Container from "@/shared/components/Container";
import OnlineExam, { type OnlineExamSubmitData } from "@/shared/components/OnlineExam";
import ExamResult from "@/shared/components/ExamResult";
import ExamSelection from "@/shared/components/ExamSelection";
import {
  getTestSubjects,
  generateTest,
  submitTest,
} from "@/features/ai/services";
import type {
  ITestSubject,
  ITestQuestion,
  ITestResult,
  DifficultyLevel,
  QuestionCount,
  ViewMode,
  IStoredActiveTest,
} from "@/features/ai/types";

const ACTIVE_TEST_STORAGE_KEY = "ai_active_test_session";

export default function AiTestFeature() {
  // Screen state
  const [viewMode, setViewMode] = useState<ViewMode>("config");

  // Config selections
  const [subjects, setSubjects] = useState<ITestSubject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [subjectsError, setSubjectsError] = useState<string | null>(null);

  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedLevel, setSelectedLevel] = useState<DifficultyLevel>("beginner");
  const [selectedCount, setSelectedCount] = useState<QuestionCount>(5);

  // Active test state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ITestQuestion[]>([]);

  // Result state
  const [testResult, setTestResult] = useState<ITestResult | null>(null);
  const [timeSpent, setTimeSpent] = useState("00:00");

  // Fetch available subjects on mount
  useEffect(() => {
    let isMounted = true;

    async function loadSubjects() {
      setLoadingSubjects(true);
      setSubjectsError(null);
      try {
        const data = await getTestSubjects();
        if (isMounted) {
          setSubjects(data);
          if (data.length > 0) {
            setSelectedSubject(data[0].id);
          }
        }
      } catch (err) {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : "Failed to load subjects";
          setSubjectsError(msg);
        }
      } finally {
        if (isMounted) {
          setLoadingSubjects(false);
        }
      }
    }

    loadSubjects();

    return () => {
      isMounted = false;
    };
  }, []);

  // Restore active test session from localStorage on initial render
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TEST_STORAGE_KEY);
      if (saved) {
        const parsed: IStoredActiveTest = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          setQuestions(parsed.questions);
          if (parsed.selectedSubject) setSelectedSubject(parsed.selectedSubject);
          if (parsed.selectedLevel) setSelectedLevel(parsed.selectedLevel);
          if (parsed.selectedCount) setSelectedCount(parsed.selectedCount);
          setViewMode("taking");
        }
      }
    } catch (err) {
      console.warn("Failed to restore test session from localStorage:", err);
    }
  }, []);

  // Synchronize active test session with localStorage whenever in taking mode
  useEffect(() => {
    if (viewMode === "taking" && questions.length > 0) {
      const sessionData: IStoredActiveTest = {
        questions,
        selectedSubject,
        selectedLevel,
        selectedCount,
        timestamp: Date.now(),
      };
      try {
        localStorage.setItem(ACTIVE_TEST_STORAGE_KEY, JSON.stringify(sessionData));
      } catch (err) {
        console.warn("Failed to persist active test session to localStorage:", err);
      }
    }
  }, [
    viewMode,
    questions,
    selectedSubject,
    selectedLevel,
    selectedCount,
  ]);

  // Start Assessment
  const handleStartTest = async () => {
    if (!selectedSubject) return;

    setIsGenerating(true);
    setGenerationError(null);

    try {
      const generated = await generateTest({
        subject: selectedSubject,
        level: selectedLevel,
        number_questions: selectedCount,
      });

      if (!generated || generated.length === 0) {
        throw new Error("No questions returned from generator");
      }

      setQuestions(generated);
      setViewMode("taking");

      // Save initial active session to localStorage
      try {
        const sessionData: IStoredActiveTest = {
          questions: generated,
          selectedSubject,
          selectedLevel,
          selectedCount,
          timestamp: Date.now(),
        };
        localStorage.setItem(ACTIVE_TEST_STORAGE_KEY, JSON.stringify(sessionData));
      } catch (e) {
        console.warn("Could not cache initial session:", e);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate assessment";
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Submit test
  const handleSubmitTest = async ({
    userAnswers,
    formattedTime,
  }: OnlineExamSubmitData) => {
    if (questions.length === 0) return;

    const testId = questions[0].test_id;
    if (!testId) {
      alert("Missing test session ID");
      return;
    }

    try {
      // Build submission questions with user's selected choice marked is_correct: true
      const submissionQuestions: ITestQuestion[] = questions.map((q) => {
        const selectedOptId = userAnswers[q.question_id];
        return {
          ...q,
          options: q.options.map((opt) => ({
            ...opt,
            is_correct: opt.options_id === selectedOptId,
          })),
        };
      });

      const result = await submitTest({
        test_id: testId,
        questions: submissionQuestions,
      });

      // Clear active test from localStorage upon successful submission
      try {
        localStorage.removeItem(ACTIVE_TEST_STORAGE_KEY);
      } catch (e) {
        console.warn("Failed to clear test session from localStorage:", e);
      }

      setTimeSpent(formattedTime);
      setTestResult(result);
      setViewMode("result");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit assessment";
      alert(msg);
      throw err;
    }
  };

  // Reset to config
  const handleResetToConfig = () => {
    try {
      localStorage.removeItem(ACTIVE_TEST_STORAGE_KEY);
    } catch (e) {
      console.warn("Failed to clear test session from localStorage:", e);
    }
    setViewMode("config");
    setQuestions([]);
    setTestResult(null);
    setTimeSpent("00:00");
    setGenerationError(null);
  };

  return (
    <Container className="py-8">
      {/* ========================================================================= */}
      {/* 1. SELECTION & CONFIGURATION VIEW (SHARED REUSABLE COMPONENT)              */}
      {/* ========================================================================= */}
      {viewMode === "config" && (
        <ExamSelection
          subjects={subjects}
          loadingSubjects={loadingSubjects}
          subjectsError={subjectsError}
          selectedSubject={selectedSubject}
          onSelectSubject={setSelectedSubject}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          selectedCount={selectedCount}
          onSelectCount={setSelectedCount}
          isGenerating={isGenerating}
          generationError={generationError}
          onStartTest={handleStartTest}
        />
      )}

      {/* ========================================================================= */}
      {/* 2. TAKING ASSESSMENT VIEW (SHARED REUSABLE COMPONENT)                     */}
      {/* ========================================================================= */}
      {viewMode === "taking" && questions.length > 0 && (
        <OnlineExam
          questions={questions}
          onSubmit={handleSubmitTest}
          onQuit={handleResetToConfig}
        />
      )}

      {/* ========================================================================= */}
      {/* 3. RESULT & REVIEW VIEW (SHARED REUSABLE COMPONENT)                       */}
      {/* ========================================================================= */}
      {viewMode === "result" && testResult && (
        <ExamResult
          result={testResult}
          timeSpent={timeSpent}
          onReset={handleResetToConfig}
          onRetake={handleStartTest}
        />
      )}
    </Container>
  );
}
