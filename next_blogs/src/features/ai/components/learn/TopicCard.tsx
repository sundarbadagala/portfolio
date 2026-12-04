"use client";

import Link from "next/link";
import type { ILearnTopic } from "@/features/ai/types";

interface TopicCardProps {
  topic: ILearnTopic;
}

export default function TopicCard({ topic }: TopicCardProps) {
  const count = topic.lessonCount ?? 0;
  const lessonLabel = `${count} ${count === 1 ? "Lesson" : "Lessons"}`;

  return (
    <Link
      href={`/ai/learn/${encodeURIComponent(topic.topic_slug)}`}
      className="group w-full cursor-pointer flex items-center justify-between gap-4 rounded-2xl border border-[#5c5d5e] bg-[var(--background)] px-6 py-4 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-indigo-500/70 hover:bg-indigo-500/[0.04] hover:shadow-lg"
    >
      <h2 className="text-left text-base sm:text-lg font-bold tracking-tight text-[var(--foreground)] truncate transition-colors duration-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
        {topic.topic}
      </h2>

      <span className="ml-auto shrink-0 text-right px-3.5 py-1 rounded-full text-xs font-semibold bg-[var(--foreground)]/5 border border-[#5c5d5e] opacity-85 transition-all duration-300 group-hover:border-indigo-500/50 group-hover:opacity-100 group-hover:scale-105">
        {lessonLabel}
      </span>
    </Link>
  );
}
