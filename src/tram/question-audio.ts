import { playRecording, recordedQuestion, type TramEntry } from "./recordings";

export type AudioStatus = "idle" | "loading" | "blocked" | "error";

export function createQuestionAudio(setStatus: (status: AudioStatus) => void, started?: TramEntry["started"]) {
  let recording: HTMLAudioElement | undefined;
  let preloaded: { id: string; audio: HTMLAudioElement } | undefined;
  let request = 0;

  return {
    preload(id: string) {
      if (preloaded?.id === id) return;
      preloaded = { id, audio: new Audio(recordedQuestion(id)) };
    },
    async play(id: string) {
      const currentRequest = ++request;
      setStatus("loading");
      recording?.pause();

      const launched = started?.id === id ? started : undefined;
      started = undefined;
      const source = recordedQuestion(id);
      if (launched) {
        recording = launched.audio;
      } else if (preloaded?.id === id) {
        recording = preloaded.audio;
        preloaded = undefined;
      } else if (recording?.getAttribute("src") === source) {
        recording.currentTime = 0;
      } else {
        recording = new Audio(source);
      }

      const status = await (launched?.result ?? playRecording(recording));
      if (request === currentRequest) setStatus(status);
    },
    close() {
      request += 1;
      recording?.pause();
    },
  };
}
