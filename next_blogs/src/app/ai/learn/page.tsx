import type { Metadata } from "next";
import LearnTopicsDirectory from "@/features/ai/components/learn/LearnTopicsDirectory";
import {
  constructMetadata,
  getBreadcrumbSchema,
  getSoftwareAppSchema,
} from "@/shared/lib/seo";

export const metadata: Metadata = constructMetadata({
  title: "AI Learn — Interactive Tech Lessons & Quizzes",
  description:
    "Browse technical learning topics, read structured lessons with progress tracking, ask an AI tutor scoped to your lesson, and take 10-question MCQs.",
  canonical: "/ai/learn",
  keywords: [
    "AI Learn",
    "Interactive Tech Lessons",
    "JavaScript Lessons",
    "React.js Tutorials",
    "Next.js Learning",
    "Node.js Tutorials",
    "TypeScript Course",
    "AI Tutor",
    "Lesson MCQ Quizzes",
  ],
});

export default function LearnPage() {
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/blogs" },
    { name: "AI Suite", path: "/ai" },
    { name: "AI Learn", path: "/ai/learn" },
  ]);

  const appSchema = getSoftwareAppSchema(
    "Sundar AI Learn Studio",
    "Structured technical learning workspace with ordered lessons, progress tracking, lesson-scoped AI Q&A, and 10-question MCQ quizzes.",
    "/ai/learn",
    "EducationalApplication"
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />
      <LearnTopicsDirectory />
    </>
  );
}
