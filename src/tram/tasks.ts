import { museumStop, shelterStop } from "./network.ts";

export type TramTask = {
  id: string;
  question: string;
  audio?: string;
  required: readonly RegExp[];
};

const tramTasks: readonly TramTask[] = [
  {
    id: "museumplein",
    question:
      "Hoe kom ik bij het museum? Zoek het op en vertel me welke trams ik neem, hoeveel haltes ik rijd en waar ik overstap en uitstap.",
    audio: "/tram/museumplein.wav",
    required: [
      /\b(?:tram|lijn)\s*7\b/,
      /\b(?:5|vijf)\s+haltes?\b/,
      /\b(?:amsterdam|station)\s+zuid\b/,
      /\b(?:tram|lijn)\s*5\b/,
      /\b(?:2|twee)\s+haltes?\b/,
      /\bmuseums?plein\b/,
    ],
  },
];

export function shuffledTramTasks() {
  const queue = [...tramTasks];
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

export function matchesTramAnswer(task: TramTask, answer: string) {
  const normalized = answer
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\s]+/gu, " ")
    .trim();
  return task.required.every((phrase) => phrase.test(normalized));
}

export const signs = [
  { title: "Lijnennet", subtitle: `Je bent bij ${shelterStop}` },
  { title: "Dienstregeling", subtitle: "Richting en overstappen" },
  { title: "Naar het museum?", subtitle: `Stap uit bij ${museumStop}` },
] as const;
