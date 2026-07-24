import type { Metadata } from "next";
import { TourClient } from "./tour-client";

export const metadata: Metadata = {
  title: "Guided Tour — DOM Explorer",
  description:
    "A narrated walk through the museum: ten exhibits covering everything between raw HTML and pixels on screen.",
};

export default function TourPage() {
  return <TourClient />;
}
