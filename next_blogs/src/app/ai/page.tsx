import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/shared/components/Container";
import { constructMetadata, getBreadcrumbSchema } from "@/shared/lib/seo";
import { FaArrowRight, FaMagic } from "react-icons/fa";

export const metadata: Metadata = constructMetadata({
  title: "AI Tools & Intelligence Suite",
  description:
    "Explore conversational AI chat, semantic RAG PDF document search, and adaptive online technical skill assessments powered by Gemini and LangChain.",
  canonical: "/ai",
  keywords: [
    "AI Tools",
    "Gemini AI",
    "AI Chat Assistant",
    "RAG PDF Search",
    "ChromaDB",
    "AI Skill Tests",
    "Technical Assessments",
  ],
});

interface AICardItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  path: string;
  ctaText: string;
  badge: string;
  highlights: string[];
}

const AI_CARDS: AICardItem[] = [
  {
    id: "chat",
    title: "AI Chat Assistant",
    subtitle: "Conversational GenAI",
    description:
      "An advanced coding and debugging assistant powered by Gemini. Ask questions, troubleshoot, or generate clean code on the fly.",
    path: "/ai/chat",
    ctaText: "Launch Chat Assistant",
    badge: "GenAI Chat",
    highlights: [
      "Real-time code debugging",
      "Support for multiple languages",
      "Interactive chat interface",
    ],
  },
  {
    id: "rag",
    title: "RAG PDF Assistant",
    subtitle: "Semantic Document Search",
    description:
      "Semantic search over your uploaded documents. Uses ChromaDB & LangChain to deliver contextual, natural-language answers.",
    path: "/ai/rag",
    ctaText: "Explore Document RAG",
    badge: "Semantic RAG",
    highlights: [
      "Instant document ingestion",
      "Vector-based natural language QA",
      "Citational source referencing",
    ],
  },
  {
    id: "test",
    title: "AI Skill Assessments",
    subtitle: "Adaptive Technical Tests",
    description:
      "Test your mastery of JavaScript, React, Next.js, and Node.js with dynamic, adaptive multiple-choice quizzes designed to challenge.",
    path: "/ai/test",
    ctaText: "Start Skill Assessment",
    badge: "Adaptive Tests",
    highlights: [
      "Personalized question paths",
      "Real-time progress tracking",
      "Concept reinforcement quizzes",
    ],
  },
  {
    id: "learn",
    title: "AI Learn Studio",
    subtitle: "Guided Lessons & Tutor",
    description:
      "Learn structured technical topics guided by a lesson-scoped AI tutor. Consolidate your knowledge with targeted 10-question quizzes.",
    path: "/ai/learn",
    ctaText: "Start Learning",
    badge: "AI Learn",
    highlights: [
      "Custom curriculums",
      "Interactive AI tutor",
      "Immediate post-lesson feedback",
    ],
  },
];

export default function AIPage() {
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/blogs" },
    { name: "AI Intelligence Suite", path: "/ai" },
  ]);

  return (
    <main className="min-h-[calc(100vh-140px)] py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <Container className="px-4">
        {/* Header Section */}
        <div className="max-w-3xl mb-10 md:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 mb-4">
            <FaMagic className="text-xs" />
            <span>AI Intelligence Suite</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[var(--foreground)] mb-4">
            Next-Gen AI Workspace
          </h1>
          <p className="text-base sm:text-lg opacity-70 leading-relaxed">
            Choose an AI tool to get started. Engage with an intelligent coding assistant, query your PDF documents with semantic vector search, or benchmark your developer skills with adaptive assessments.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {AI_CARDS.map((card) => (
            <Link
              key={card.id}
              href={card.path}
              className="group relative flex flex-col justify-between rounded-xl border border-[#5c5d5e] bg-[var(--background)] p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-400/70 hover:shadow-lg"
            >
              <div>
                {/* Top Row: Subtitle & Pill Badge */}
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-indigo-600 dark:text-indigo-300/80">
                    {card.subtitle}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium border border-[#5c5d5e] bg-[var(--foreground)]/[0.04] opacity-85 shrink-0">
                    {card.badge}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight mb-2.5">
                  {card.title}
                </h2>

                {/* Description */}
                <p className="text-sm opacity-70 leading-relaxed mb-5">
                  {card.description}
                </p>

                {/* Bullet Highlights */}
                <ul className="flex flex-col gap-2">
                  {card.highlights.map((point, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2.5 text-xs sm:text-sm opacity-80"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Bottom-Right CTA */}
              <div className="mt-6 flex justify-end">
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                  <span>{card.ctaText}</span>
                  <FaArrowRight className="text-xs transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </main>
  );
}
