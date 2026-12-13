import WorldHome from "@/components/world-home";
import { stories } from "@/content/catalog";
import "./france/france.css";
import "./worlds.css";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ play?: string | string[] }>;
}) {
  const { play } = await searchParams;
  return (
    <WorldHome
      previousStory={typeof play === "string" ? play : undefined}
      stories={stories.map(({ id, title, genre, hook, art }) => ({
        id,
        title,
        genre,
        hook,
        art,
      }))}
    />
  );
}
