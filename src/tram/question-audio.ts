import { createAudio } from "../voice/audio";
import { openLiveSocket, pcmSampleRate, readLiveMessage } from "../voice/live";
import { playRecording, recordedQuestion, type TramEntry } from "./recordings";

type Clip = { data: string; rate: number };
export type AudioStatus = "idle" | "loading" | "blocked" | "error";

async function loadQuestion(id: string, signal: AbortSignal): Promise<Clip[]> {
  const response = await fetch("/api/voice-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tramTask: id }),
    signal,
  });
  if (!response.ok) throw new Error("Could not start the tram voice.");
  const ticket = await response.json();
  if (typeof ticket.token !== "string" || !ticket.setup) throw new Error("Invalid voice ticket.");
  signal.throwIfAborted();

  return new Promise((resolve, reject) => {
    const socket = openLiveSocket(ticket.token);
    const clips: Clip[] = [];
    function finish(error?: unknown) {
      signal.removeEventListener("abort", cancel);
      socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null;
      socket.close();
      if (error) reject(error);
      else if (clips.length) resolve(clips);
      else reject(new Error("Gemini did not return audio."));
    }
    function cancel() { finish(signal.reason); }
    signal.addEventListener("abort", cancel, { once: true });
    socket.onopen = () => socket.send(JSON.stringify({ setup: ticket.setup }));
    socket.onclose = socket.onerror = () => finish(new Error("Gemini Live closed the connection."));
    socket.onmessage = ({ data }) => {
      try {
        const message = readLiveMessage(data);
        if (message.setupComplete) {
          socket.send(JSON.stringify({
            clientContent: {
              turns: [{ role: "user", parts: [{ text: "Lees de vraag nu voor." }] }],
              turnComplete: true,
            },
          }));
        }
        const content = message.serverContent;
        for (const part of content?.modelTurn?.parts ?? []) {
          const pcm = part.inlineData;
          if (pcm?.mimeType?.startsWith("audio/pcm") && typeof pcm.data === "string")
            clips.push({ data: pcm.data, rate: pcmSampleRate(pcm.mimeType) });
        }
        if (content?.interrupted) finish(new Error("The audio turn was interrupted."));
        else if (content?.turnComplete) finish();
      } catch (error) {
        finish(error);
      }
    };
  });
}

export function createQuestionAudio(setStatus: (status: AudioStatus) => void, started?: TramEntry["started"]) {
  let output: ReturnType<typeof createAudio> | undefined;
  let recording: HTMLAudioElement | undefined;
  const cache = new Map<string, Clip[]>();
  let pending: { id: string; controller: AbortController } | undefined;

  function stop() {
    pending?.controller.abort();
    pending = undefined;
    recording?.pause();
    output?.interrupt();
  }

  return {
    async play(id: string) {
      const source = recordedQuestion(id);
      if (!source && pending?.id === id) {
        void output?.resume().catch(() => {});
        return;
      }
      stop();
      const request = { id, controller: new AbortController() };
      pending = request;
      try {
        if (source) {
          setStatus("loading");
          const launched = started?.id === id ? started : undefined;
          started = undefined;
          recording = launched?.audio ?? recording ?? new Audio();
          if (!launched) {
            if (recording.getAttribute("src") !== source) recording.src = source;
            recording.currentTime = 0;
          }
          const status = await (launched?.result ?? playRecording(recording));
          if (pending === request) setStatus(status);
          return;
        }
        output ??= createAudio();
        // Resume while a replay click can still unlock audio in the browser.
        void output.resume().catch(() => {});
        let clips = cache.get(id);
        if (!clips) {
          setStatus("loading");
          clips = await loadQuestion(id, AbortSignal.any([
            request.controller.signal,
            AbortSignal.timeout(25000),
          ]));
          if (pending !== request) return;
          cache.set(id, clips);
        }
        for (const clip of clips) output.play(clip.data, clip.rate);
        setStatus("idle");
      } catch {
        if (pending === request) setStatus("error");
      } finally {
        if (pending === request) pending = undefined;
      }
    },
    close() {
      stop();
      output?.close();
    },
  };
}
