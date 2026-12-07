import { shuffledTramTasks } from "./tasks";

export function recordedQuestion(id: string) {
  return `/tram/audio/${id}-leda.mp3`;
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

  if (!fromClick) return { queue };
  // Start within the link's click so browsers can authorize audible playback.
  const id = queue[0].id;
  const audio = new Audio(recordedQuestion(id));
  return { queue, started: { id, audio, result: playRecording(audio) } };
}

export type TramEntry = ReturnType<typeof createTramEntry>;
