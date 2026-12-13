export const shopTypes = [
  "bakery",
  "florist",
  "bookshop",
  "cafe",
  "bikes",
  "studio",
] as const;
export type Shop = (typeof shopTypes)[number];
export type Target = Shop | "crossroads" | "routeBookshop";
interface Task {
  title: string;
  steps: { dutch: string; english: string; target: Target }[];
  feedback: string;
}
export const tasks: Task[] = [
  {
    title: "First stop",
    steps: [
      {
        dutch: "Ga naar de bakkerij.",
        english: "Go to the bakery.",
        target: "bakery",
      },
    ],
    feedback: "You found the bakery.",
  },
  {
    title: "Read the signs",
    steps: [
      {
        dutch: "Loop naar een bloemenwinkel.",
        english: "Walk to a flower shop.",
        target: "florist",
      },
    ],
    feedback: "Bloemen means flowers. You found a flower shop.",
  },
  {
    title: "Take a left",
    steps: [
      {
        dutch: "Loop rechtdoor tot het kruispunt voorbij de bakkerij.",
        english: "Walk straight to the intersection just past the bakery.",
        target: "crossroads",
      },
      {
        dutch: "Sla linksaf en loop naar de boekhandel in de zijstraat.",
        english: "Turn left and walk to the bookshop on the side street.",
        target: "routeBookshop",
      },
    ],
    feedback: "You followed the left turn to the bookshop.",
  },
  {
    title: "Breakfast errand",
    steps: [
      {
        dutch: "Waar kun je brood kopen?",
        english: "Where can you buy bread?",
        target: "bakery",
      },
    ],
    feedback: "Bij de bakkerij! That’s where you can buy bread.",
  },
  {
    title: "A flat tire",
    steps: [
      {
        dutch:
          "Je fiets heeft een lekke band. Waar kun je die laten repareren?",
        english: "Your bike has a flat tire. Where can you get it fixed?",
        target: "bikes",
      },
    ],
    feedback: "Bij de fietsenmaker! You found the bike shop.",
  },
  {
    title: "A warm drink",
    steps: [
      {
        dutch:
          "Je wilt ergens zitten en een kop koffie bestellen. Waar ga je heen?",
        english:
          "You want to sit down and order a cup of coffee. Where do you go?",
        target: "cafe",
      },
    ],
    feedback: "Naar het koffiehuis! You found a place to order coffee.",
  },
  {
    title: "Two presents",
    steps: [
      {
        dutch: "Je zoekt een roman voor een vriend. Waar kun je die kopen?",
        english:
          "You’re looking for a novel for a friend. Where can you buy one?",
        target: "bookshop",
      },
      {
        dutch: "Je wilt ook een bos tulpen meenemen. Waar ga je nu heen?",
        english:
          "You’d also like to bring a bunch of tulips. Where do you go next?",
        target: "florist",
      },
    ],
    feedback: "Een roman en een bos tulpen. You found both gifts.",
  },
  {
    title: "Coffee after repairs",
    steps: [
      {
        dutch: "Je fietslamp is kapot. Waar kun je die laten repareren?",
        english: "Your bike light is broken. Where can you get it fixed?",
        target: "bikes",
      },
      {
        dutch:
          "Je fiets is weer klaar. Waar kun je nu met een vriend koffie drinken?",
        english:
          "Your bike is ready again. Where can you have coffee with a friend now?",
        target: "cafe",
      },
    ],
    feedback:
      "Eerst de fietsenmaker, dan het koffiehuis. You found both stops in order.",
  },
];
