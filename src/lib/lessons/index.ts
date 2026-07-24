import type { Lesson } from "../types";
import { lesson as introduction } from "./introduction";
import { lesson as dom } from "./dom";
import { lesson as cssom } from "./cssom";
import { lesson as rendering } from "./rendering";
import { lesson as painting } from "./painting";
import { lesson as jsEngine } from "./js-engine";
import { lesson as layout } from "./layout";
import { lesson as performance } from "./performance";
import { lesson as memory } from "./memory";
import { lesson as accessibility } from "./accessibility";
import { lesson as animations } from "./animations";
import { lesson as optimization } from "./optimization";

export const LESSONS: Lesson[] = [
  introduction,
  dom,
  cssom,
  rendering,
  painting,
  jsEngine,
  layout,
  performance,
  memory,
  accessibility,
  animations,
  optimization,
].sort((a, b) => a.order - b.order);

export function getLesson(slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.slug === slug);
}
