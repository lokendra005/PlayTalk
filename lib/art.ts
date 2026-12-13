const backgrounds: Record<string, string> = {
  airport: "airport",
  station: "station",
  cafe: "cafe",
  hotel: "hotel",
  reading: "reading",
  street: "city",
  market: "city",
  community: "community",
  festival: "city",
  picnic: "picnic",
};
export const sceneArt = (id: string) =>
  `/art/story/${backgrounds[id] || "city"}.webp`;
