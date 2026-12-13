import type { Metadata } from "next";
import FrancePilot from "@/components/france-pilot";
import "./france.css";
export const metadata: Metadata = {
  title: "The Lantern Promise · PlayTalk France",
  description:
    "Start with hello, make new allies and bring a French neighbourhood’s lantern festival back to life.",
};
export default function FrancePage() {
  return <FrancePilot />;
}
