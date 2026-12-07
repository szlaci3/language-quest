export const videoId = "NT7hpT9O22A";
export const line = 17;
export const direction = "Dorpskade";

type Checkpoint = {
  stop: string;
  phase: "approach" | "arrival";
  start: number;
  end: number;
  side: "links" | "rechts";
};

// Door sides are training cues until the platforms can be checked against the ride.
export const checkpoints: readonly Checkpoint[] = [
  { stop: "Frederik Hendriklaan", phase: "approach", start: 48, end: 61, side: "rechts" },
  { stop: "Kunstmuseum", phase: "arrival", start: 133, end: 146, side: "links" },
  { stop: "Groot Hertoginnelaan", phase: "arrival", start: 269, end: 282, side: "rechts" },
];

function normalize(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function mentionsPlace(speech: string, place: string) {
  return speech.replaceAll(" ", "").includes(normalize(place).replaceAll(" ", ""));
}

export function checkAnnouncement(checkpoint: Checkpoint, announcement: string) {
  const spoken = normalize(announcement);
  const left = /\b(?:links|linker\s*(?:kant|zijde|deur(?:en)?))\b/.test(spoken);
  const right = /\b(?:rechts|rechter\s*(?:kant|zijde|deur(?:en)?))\b/.test(spoken);
  const arriving = /\b(?:aangekomen|gearriveerd|staan (?:nu )?bij)\b/.test(spoken);
  const approaching = /\b(?:volgende halte|naderen)\b/.test(spoken);

  return [
    { label: "Lijn", correct: /\b(?:17|zeven\s*tien)\b/.test(spoken) },
    { label: "Richting", correct: mentionsPlace(spoken, direction) },
    { label: checkpoint.phase === "arrival" ? "Aankomsthalte" : "Volgende halte",
      correct: mentionsPlace(spoken, checkpoint.stop) &&
        (checkpoint.phase === "arrival" ? !approaching || arriving : !arriving || approaching) },
    { label: "Deurkant", correct: checkpoint.side === "links" ? left && !right : right && !left },
  ];
}
