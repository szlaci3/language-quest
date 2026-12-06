import { museumStop, shelterStop, tramLines, transferStop } from "./network.ts";

type TramLeg = {
  line: number;
  stops: number;
  destination: string;
};

export type TramTask = {
  id: string;
  question: string;
  legs: readonly TramLeg[];
};

function routeTask(
  id: string,
  question: string,
  route: readonly (readonly [line: number, destination: string])[],
): TramTask {
  let departure = shelterStop;
  const legs = route.map(([line, destination]) => {
    const stops = tramLines.find((entry) => entry.number === line)?.stops;
    const from = stops?.findIndex((stop) => stop.name === departure) ?? -1;
    const to = stops?.findIndex((stop) => stop.name === destination) ?? -1;
    if (from < 0 || to < 0 || from === to)
      throw new Error(`Invalid leg in tram quest ${id}: line ${line} from ${departure} to ${destination}`);
    departure = destination;
    return { line, stops: Math.abs(to - from), destination };
  });
  return { id, question, legs };
}

const directions = "Vertel me welke tram of trams ik neem, hoeveel haltes ik per lijn rijd en waar ik eventueel overstap en uitstap.";

export const tramTasks: readonly TramTask[] = [
  routeTask("museumplein",
    "Hoe kom ik bij het museum aan het Museumplein? Zoek het op en vertel me welke trams ik neem, hoeveel haltes ik rijd en waar ik overstap en uitstap.",
    [[7, transferStop], [5, museumStop]],
  ),
  routeTask("houtmankade",
    `Ik heb afgesproken bij de Houtmankade. Hoe kom ik daar? ${directions}`,
    [[7, "Houtmankade"]],
  ),
  routeTask("marnixplein",
    `Ik moet naar het Marnixplein. Welke route neem ik vanaf hier? ${directions}`,
    [[7, "Marnixplein"]],
  ),
  routeTask("oosterpark",
    `Ik wil een wandeling maken in het Oosterpark. Hoe kom ik bij halte Oosterpark? ${directions}`,
    [[7, "Leidseplein"], [3, "Oosterpark"]],
  ),
  routeTask("concertgebouw",
    `Ik ga vanavond naar het Concertgebouw. Hoe kom ik bij de halte Concertgebouw? ${directions}`,
    [[7, transferStop], [5, "Concertgebouw"]],
  ),
  routeTask("rijksmuseum",
    `Ik moet uitstappen bij halte Rijksmuseum. Welke route brengt me daar? ${directions}`,
    [[7, transferStop], [5, museumStop], [12, "Rijksmuseum"]],
  ),
  routeTask("centraal-station",
    `Ik wil de trein nemen vanaf Centraal Station. Hoe kom ik daar met de tram? ${directions}`,
    [[7, transferStop], [5, museumStop], [12, "Centraal Station"]],
  ),
];

export function shuffledTramTasks(previousLastId?: string) {
  const queue = [...tramTasks];
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  if (queue[0].id === previousLastId) {
    const j = 1 + Math.floor(Math.random() * (queue.length - 1));
    [queue[0], queue[j]] = [queue[j], queue[0]];
  }
  return queue;
}

function normalize(text: string) {
  return text.toLowerCase().normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[\p{P}\s]+/gu, " ")
    .trim();
}

const dutchNumbers = [
  "nul", "een", "twee", "drie", "vier", "vijf", "zes",
  "zeven", "acht", "negen", "tien", "elf", "twaalf",
];
const numberPattern = `(\\d+|${dutchNumbers.join("|")})`;
const linePattern = new RegExp(`\\b(?:tram|lijn)\\s*${numberPattern}\\b`, "g");
const countPattern = new RegExp(`\\b${numberPattern}\\s+haltes?\\b`, "g");
const stopAliases: Readonly<Record<string, RegExp>> = {
  [transferStop]: /\b(?:(?:amsterdam|station)\s+zuid|zuid\s+station)\b/,
  [museumStop]: /\bmuseums?plein\b/,
  "Centraal Station": /\b(?:centraal\s+station|station\s+centraal|amsterdam\s+centraal)\b/,
};

function numbersIn(answer: string, pattern: RegExp) {
  return Array.from(answer.matchAll(pattern), ([, value]) =>
    /^\d+$/.test(value) ? Number(value) : dutchNumbers.indexOf(value),
  );
}

export function matchesTramAnswer(task: TramTask, answer: string) {
  const text = normalize(answer);
  const lines = numbersIn(text, linePattern);
  const counts = numbersIn(text, countPattern);
  return lines.length === task.legs.length && counts.length === task.legs.length &&
    task.legs.every((leg, index) => {
      const stop = stopAliases[leg.destination] ?? new RegExp(`\\b${normalize(leg.destination)}\\b`);
      return lines[index] === leg.line && counts[index] === leg.stops && stop.test(text);
    });
}
