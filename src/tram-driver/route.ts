export const videoId = "NT7hpT9O22A";
export const line = 17;
export const direction = "Dorpskade";

type Stop = {
  stop: string;
  time: number;
  side?: "links" | "rechts";
};

type Cue = Stop & { phase: "approach" | "arrival" };

// The three existing door sides are provisional training cues.
export const stops: readonly Stop[] = [
  { time: 0, stop: "Statenkwartier" },
  { time: 61, stop: "Frederik Hendriklaan", side: "rechts" },
  { time: 144, stop: "Kunstmuseum", side: "links" },
  { time: 280, stop: "Groot Hertoginnelaan", side: "rechts" },
  { time: 352, stop: "Obrechtstraat" },
  { time: 450, stop: "Zoutmanstraat" },
  { time: 593, stop: "Elandstraat" },
  { time: 693, stop: "Torenstraat" },
  { time: 804, stop: "Gravenstraat" },
  { time: 938, stop: "Buitenhof" },
  { time: 1040, stop: "Korte Voorhout" },
  { time: 1156, stop: "Centraal Station" },
  { time: 1338, stop: "Weteringplein" },
  { time: 1426, stop: "Rijswijkseplein" },
  { time: 1538, stop: "Station HS" },
  { time: 1687, stop: "Leeghwaterplein" },
  { time: 1799, stop: "Oudemansstraat" },
  { time: 1858, stop: "Lorentzplein" },
  { time: 1937, stop: "Jonckbloetplein" },
  { time: 2091, stop: "Van Vredenburchweg" },
  { time: 2158, stop: "Generaal Spoorlaan" },
  { time: 2267, stop: "Handelskade" },
  { time: 2348, stop: "Patentlaan" },
  { time: 2460, stop: "Volmerlaan" },
  { time: 2522, stop: "Treubstraat" },
  { time: 2591, stop: "Rijswijk Station" },
  { time: 2689, stop: "Bogaard stadscentrum" },
  { time: 2843, stop: "Admiraal Helfrichsingel" },
  { time: 2928, stop: "Weidedreef" },
  { time: 3017, stop: "Aletta Jacobsstraat" },
  { time: 3092, stop: "Eikelenburg" },
  { time: 3225, stop: "Parijsplein" },
  { time: 3306, stop: "Dorpskade" },
];

const cues = stops.map((stop) => ({
  approach: { ...stop, phase: "approach" } as const,
  arrival: { ...stop, phase: "arrival" } as const,
}));

export function cueAt(seconds: number): Cue {
  let index = 0;
  while (stops[index + 1]?.time <= seconds) index += 1;
  const next = cues[index + 1];
  if (next && seconds >= stops[index].time + 10) return next.approach;
  return cues[index].arrival;
}

function normalize(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function mentionsPlace(speech: string, place: string) {
  return speech.replaceAll(" ", "").includes(normalize(place).replaceAll(" ", ""));
}

export function checkAnnouncement(checkpoint: Cue, announcement: string) {
  const spoken = normalize(announcement);
  const left = /\b(?:links|linker\s*(?:kant|zijde|deur(?:en)?))\b/.test(spoken);
  const right = /\b(?:rechts|rechter\s*(?:kant|zijde|deur(?:en)?))\b/.test(spoken);
  const arriving = /\b(?:aangekomen|gearriveerd|staan (?:nu )?bij)\b/.test(spoken);
  const approaching = /\b(?:volgende halte|naderen)\b/.test(spoken);

  return [
    { label: "Lijn", correct: /\b(?:17|zeven\s*tien)\b/.test(spoken) },
    { label: "Richting", correct: checkpoint.stop === direction
      ? /\b(?:richting|naar|eindpunt|eindbestemming) dorps\s*kade\b/.test(spoken)
      : mentionsPlace(spoken, direction) },
    { label: checkpoint.phase === "arrival" ? "Aankomsthalte" : "Volgende halte",
      correct: mentionsPlace(spoken, checkpoint.stop) &&
        (checkpoint.phase === "arrival" ? !approaching || arriving : !arriving || approaching) },
    ...(checkpoint.side ? [{ label: "Deurkant", correct: checkpoint.side === "links" ? left && !right : right && !left }] : []),
  ];
}
