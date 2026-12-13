import type { Metadata } from "next";
import PlayTalk from "@/components/playtalk";
import "../france/france.css";
import "../story-ui.css";

export const metadata: Metadata = {
  title: "Stories & genres · PlayTalk",
};

export default function StoriesPage() {
  return <PlayTalk />;
}
