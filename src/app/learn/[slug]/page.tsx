import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LESSON_META } from "@/lib/lessons/meta";
import { LessonView } from "@/components/LessonView";

export function generateStaticParams() {
  return LESSON_META.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const meta = LESSON_META.find((l) => l.slug === slug);
  if (!meta) return {};
  return {
    title: `${meta.title} — DOM Explorer Course`,
    description: meta.summary,
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!LESSON_META.some((l) => l.slug === slug)) notFound();
  return <LessonView slug={slug} />;
}
