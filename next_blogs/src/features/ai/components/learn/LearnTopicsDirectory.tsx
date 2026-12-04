"use client";

import { useEffect, useState } from "react";
import Container from "@/shared/components/Container";
import { getLearnTopics } from "@/features/ai/services";
import type { ILearnTopic } from "@/features/ai/types";
import TopicCard from "./TopicCard";
import { BookOpen, Sparkles } from "lucide-react";

export default function LearnTopicsDirectory() {
  const [topics, setTopics] = useState<ILearnTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await getLearnTopics();
        if (mounted) {
          setTopics(fetched);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load topics");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <main className="min-h-[calc(100vh-140px)] py-8 md:py-12">
      <Container className="px-4">
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Learn Workspace</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[var(--foreground)] mb-3">
            Interactive Learning Topics
          </h1>
          <p className="text-base opacity-70 leading-relaxed">
            Pick a topic below to explore ordered lessons, track your reading progress, ask an AI tutor scoped to the lesson, and test your understanding.
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col gap-3.5">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="w-full h-[62px] rounded-2xl border border-[#5c5d5e] bg-[var(--foreground)]/5 animate-pulse px-6 py-4 flex items-center justify-between"
              >
                <div className="h-5 w-44 rounded bg-[var(--foreground)]/10" />
                <div className="h-6 w-20 rounded-full bg-[var(--foreground)]/10" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-500">
            {error}
          </div>
        ) : topics.length === 0 ? (
          <div className="rounded-2xl border border-[#5c5d5e] p-12 text-center">
            <BookOpen className="w-8 h-8 mx-auto opacity-50 mb-3" />
            <p className="text-base font-semibold">No topics available yet</p>
            <p className="text-sm opacity-60 mt-1">
              Check back soon for new interactive lessons.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {topics.map((topic) => (
              <TopicCard key={topic.topic_id || topic.topic_slug} topic={topic} />
            ))}
          </div>
        )}
      </Container>
    </main>
  );
}
