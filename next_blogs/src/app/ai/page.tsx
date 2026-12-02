import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/shared/components/Container";
import { constructMetadata, getBreadcrumbSchema } from "@/shared/lib/seo";
import {
  FaRobot,
  FaFilePdf,
  FaClipboardList,
  FaArrowRight,
  FaCheck,
  FaMagic,
} from "react-icons/fa";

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
  icon: React.ReactNode;
  accentGradient: string;
  badgeClass: string;
  borderHover: string;
  iconBg: string;
  highlights: string[];
}

const AI_CARDS: AICardItem[] = [
  {
    id: "chat",
    title: "AI Chat Assistant",
    subtitle: "Conversational GenAI",
    description:
      "Interactive conversational AI powered by Gemini. Ask technical coding questions, debug complex logic, explore system architectures, and receive instant explanations with syntax-highlighted code.",
    path: "/ai/chat",
    ctaText: "Launch Chat Assistant",
    badge: "GenAI Chat",
    icon: <FaRobot className="text-2xl text-blue-500 dark:text-blue-400" />,
    accentGradient:
      "from-blue-500/10 via-indigo-500/5 to-transparent dark:from-blue-500/20 dark:via-indigo-500/10 dark:to-transparent",
    badgeClass:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    borderHover: "hover:border-blue-500/50",
    iconBg: "bg-blue-500/10 border-blue-500/20",
    highlights: [
      "Context-aware multi-turn conversations",
      "Markdown & syntax-highlighted code blocks",
      "Session history & quick prompt starters",
    ],
  },
  {
    id: "rag",
    title: "RAG PDF Assistant",
    subtitle: "Semantic Document Search",
    description:
      "Upload your PDF documents and chat directly with your files. Powered by ChromaDB vector store embeddings and LangChain retrieval to answer questions strictly grounded in your content.",
    path: "/ai/rag",
    ctaText: "Explore Document RAG",
    badge: "Semantic RAG",
    icon: <FaFilePdf className="text-2xl text-rose-500 dark:text-rose-400" />,
    accentGradient:
      "from-rose-500/10 via-orange-500/5 to-transparent dark:from-rose-500/20 dark:via-orange-500/10 dark:to-transparent",
    badgeClass:
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    borderHover: "hover:border-rose-500/50",
    iconBg: "bg-rose-500/10 border-rose-500/20",
    highlights: [
      "Drag-and-drop PDF upload & text parsing",
      "ChromaDB semantic vector store embeddings",
      "Source-grounded contextual responses",
    ],
  },
  {
    id: "test",
    title: "AI Skill Assessments",
    subtitle: "Adaptive Technical Tests",
    description:
      "Benchmark and evaluate your skills. Generate dynamic multiple-choice assessments across JavaScript, React, Next.js, Node.js, and more with instant scoring and detailed answers.",
    path: "/ai/test",
    ctaText: "Start Skill Assessment",
    badge: "Adaptive Tests",
    icon: (
      <FaClipboardList className="text-2xl text-emerald-500 dark:text-emerald-400" />
    ),
    accentGradient:
      "from-emerald-500/10 via-teal-500/5 to-transparent dark:from-emerald-500/20 dark:via-teal-500/10 dark:to-transparent",
    badgeClass:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    borderHover: "hover:border-emerald-500/50",
    iconBg: "bg-emerald-500/10 border-emerald-500/20",
    highlights: [
      "Multi-subject & difficulty level selection",
      "Timed multiple-choice evaluations",
      "Instant score breakdown & review",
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {AI_CARDS.map((card) => (
            <Link
              key={card.id}
              href={card.path}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--foreground)]/15 bg-[var(--background)] p-6 sm:p-7 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1.5 ${card.borderHover}`}
            >
              {/* Background Accent Glow */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${card.accentGradient} opacity-50 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none`}
              />

              {/* Card Body */}
              <div className="relative z-10 flex flex-col">
                {/* Header: Icon & Badge */}
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-xs transition-transform duration-300 group-hover:scale-110 ${card.iconBg}`}
                  >
                    {card.icon}
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${card.badgeClass}`}
                  >
                    {card.badge}
                  </span>
                </div>

                {/* Subtitle & Title */}
                <span className="text-xs font-medium tracking-wide uppercase opacity-60 mb-1">
                  {card.subtitle}
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight mb-3 transition-colors duration-200">
                  {card.title}
                </h2>

                {/* Description */}
                <p className="text-sm opacity-75 leading-relaxed mb-6">
                  {card.description}
                </p>

                {/* Highlights */}
                <ul className="flex flex-col gap-2.5 mb-6 border-t border-[var(--foreground)]/10 pt-5">
                  {card.highlights.map((point, index) => (
                    <li
                      key={index}
                      className="flex items-center gap-2.5 text-xs font-medium opacity-80"
                    >
                      <span className="flex-shrink-0 w-4 h-4 rounded-full bg-[var(--foreground)]/10 flex items-center justify-center text-[9px]">
                        <FaCheck />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card Footer / Call to action */}
              <div className="relative z-10 border-t border-[var(--foreground)]/10 pt-4 flex items-center justify-between text-sm font-semibold text-[var(--foreground)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                <span>{card.ctaText}</span>
                <div className="w-8 h-8 rounded-full bg-[var(--foreground)]/5 group-hover:bg-indigo-500/10 flex items-center justify-center transition-all duration-300 group-hover:translate-x-1">
                  <FaArrowRight className="text-xs transition-transform duration-300" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </main>
  );
}
