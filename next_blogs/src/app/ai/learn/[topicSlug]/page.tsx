import type { Metadata } from "next";
import LearnWorkspace from "@/features/ai/components/learn/LearnWorkspace";
import {
  constructMetadata,
  getBreadcrumbSchema,
  getCourseSchema,
} from "@/shared/lib/seo";

interface LearnTopicPageProps {
  params: { topicSlug: string };
}

const KNOWN_TOPIC_LABELS: Record<string, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  reactjs: "React.js",
  "react-js": "React.js",
  nextjs: "Next.js",
  "next-js": "Next.js",
  nodejs: "Node.js",
  "node-js": "Node.js",
  html: "HTML",
  css: "CSS",
};

function formatTopicLabel(topicSlug: string): string {
  const decoded = decodeURIComponent(topicSlug).trim();
  const normalized = decoded.toLowerCase();
  if (KNOWN_TOPIC_LABELS[normalized]) {
    return KNOWN_TOPIC_LABELS[normalized];
  }
  return decoded
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function generateMetadata({
  params,
}: LearnTopicPageProps): Promise<Metadata> {
  const label = formatTopicLabel(params.topicSlug);
  const path = `/ai/learn/${params.topicSlug}`;

  return constructMetadata({
    title: `${label} Lessons & AI Quiz`,
    description: `Master ${label} with ordered interactive lessons, progress tracking, lesson-scoped AI tutor Q&A, and 10-question multiple-choice assessments.`,
    canonical: path,
    keywords: [
      label,
      `${label} Lessons`,
      `${label} Tutorial`,
      `${label} Quiz`,
      `${label} Interview Prep`,
      "AI Learn",
      "AI Tutor",
    ],
  });
}

export default function LearnTopicPage({ params }: LearnTopicPageProps) {
  const label = formatTopicLabel(params.topicSlug);
  const path = `/ai/learn/${params.topicSlug}`;

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/blogs" },
    { name: "AI Suite", path: "/ai" },
    { name: "AI Learn", path: "/ai/learn" },
    { name: label, path },
  ]);

  const courseSchema = getCourseSchema({
    topic: label,
    topicSlug: params.topicSlug,
    description: `Structured ${label} lessons with interactive progress tracking, lesson-scoped AI tutor chat, and 10-question MCQs.`,
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseSchema) }}
      />
      <LearnWorkspace topicSlug={params.topicSlug} />
    </>
  );
}
