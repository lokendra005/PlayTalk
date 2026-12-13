export const franceDecisions = [
  {
    id: "first-lead",
    step: 2,
    title: "Who will feel welcome here?",
    scene:
      "Your map leads to Noé at the tram. But Lucie’s festival sign has fallen over: volunteers are walking past without knowing where to go. Will you meet your teammate first, or leave a welcome for the people behind you?",
    choices: [
      {
        id: "follow",
        title: "Meet Noé first",
        detail: "Follow the festival map to your new teammate at the tram.",
        project: "",
        memory: "You met your teammate before preparing the festival welcome.",
      },
      {
        id: "welcome",
        title: "Help Lucie welcome people",
        detail:
          "Choose a sign, collect its materials and leave something useful for the next arrival. Noé will wait for you.",
        project: "welcome",
        memory: "You repaired Lucie’s welcome before meeting your teammate.",
      },
    ],
  },
  {
    id: "homecoming",
    step: 6,
    title: "One lantern. Two ways to help.",
    scene:
      "Jeanne is coming to the festival because you invited her. Noé still needs someone to guide the guests, and the garden needs a light or somewhere to sit. What will your first festival contribution be?",
    choices: [
      {
        id: "guide",
        title: "Go back for Noé",
        detail:
          "You know the way now. Be the person who helps the next newcomer.",
        project: "",
        memory: "You went back to guide Noé after finding your own way.",
      },
      {
        id: "garden",
        title: "Make the garden ready",
        detail:
          "Choose a light or a bench for the lantern festival, then return to find Noé. Nothing is timed.",
        project: "garden",
        memory: "You chose to prepare Jeanne’s garden before welcoming Noé.",
      },
    ],
  },
];
