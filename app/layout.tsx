import type { Metadata } from "next";
import "./globals.css";
import AuthGate from "@/components/auth-gate";
export const metadata: Metadata = {
  title: "PlayTalk — a language learning adventure",
  description:
    "Choose a country and learn a language through your character’s journey. Start with basic French, explore a living neighbourhood and shape it through spoken quests.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
