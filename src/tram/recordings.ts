import { shuffledTramTasks } from "./tasks";

const recordings = new Map([
  ["rijksmuseum", "/tram/audio/rijksmuseum-charon.mp3"],
]);

export function recordedQuestion(id: string) {
  return recordings.get(id);
}

export function playRecording(audio: HTMLAudioElement) {
  return audio.play().then(() => "idle" as const, (error: unknown) =>
    error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" as const : "error" as const);
}

export function createTramEntry(fromClick = false) {
  const queue = shuffledTramTasks();
  const pinned = new URLSearchParams(location.search).get("tramTask");
  const index = queue.findIndex((task) => task.id === pinned);
  if (index > 0) queue.unshift(...queue.splice(index, 1));

  const id = queue[0].id;
  const source = recordedQuestion(id);
  if (!fromClick || !source) return { queue };
  // Start within the link's click so browsers can authorize audible playback.
  const audio = new Audio(source);
  return { queue, started: { id, audio, result: playRecording(audio) } };
}

export type TramEntry = ReturnType<typeof createTramEntry>;
