import type { Metadata } from "next";
import { getModule } from "@/lib/registry";
import { Exhibit } from "./exhibit";

const mod = getModule("event-propagation");

export const metadata: Metadata = {
  title: `${mod.title} — DOM Explorer`,
  description: mod.description,
};

export default function Page() {
  return <Exhibit />;
}
