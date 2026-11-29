import type { NavigationAPI } from "../city/navigation";
import { parseCommand } from "../city/navigation";
import { createAudio } from "./audio";
import type { missions } from "./missions";
type Mission = (typeof missions)[number];
export interface VoiceStatus {
  connection: "Starting" | "Connecting" | "Connected" | "Disconnected";
  microphone: "Requesting permission" | "On" | "Off";
  listening: boolean;
  heard?: string;
  reply?: string;
  error?: string;
}
interface Call {
  id: string;
  name: string;
  args?: Record<string, unknown>;
}
interface Message {
  setupComplete?: object;
  voiceActivity?: { type: string };
  toolCall?: { functionCalls: Call[] };
  toolCallCancellation?: { ids: string[] };
  serverContent?: {
    turnComplete?: boolean;
    interrupted?: boolean;
    interimInputTranscription?: { text?: string };
    inputTranscription?: { text?: string; finished?: boolean };
    outputTranscription?: { text: string };
    modelTurn?: {
      parts: { inlineData?: { mimeType: string; data: string } }[];
    };
  };
}
export function startVoice(
  api: NavigationAPI,
  mission: Mission,
  onStatus: (patch: Partial<VoiceStatus>) => void,
  setHighlight: (visible: boolean) => void,
) {
  const audio = createAudio(),
    abort = new AbortController();
  let socket: WebSocket | undefined,
    connected = false,
    closed = false,
    asyncTools = true;
  let connectionTimer: number | undefined;
  let hasSpeechBoundaries = false;
  let committedInput = "",
    reply = "";
  const cancelled = new Set<string>(),
    seen = new Set<string>();
  function stopLocal() {
    api.execute({ type: "stop" });
  }
  function end(error?: string) {
    if (closed) return;
    closed = true;
    connected = false;
    setHighlight(false);
    stopLocal();
    clearTimeout(connectionTimer);
    abort.abort();
    audio.close();
    socket?.close();
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", visibility);
    onStatus({
      connection: "Disconnected",
      microphone: "Off",
      listening: false,
      error,
    });
  }
  function offline() {
    end("Network connection lost. Reconnect to continue.");
  }
  function visibility() {
    if (document.hidden) end("Voice paused while the page was hidden.");
  }
  function send(value: object) {
    if (!closed && socket?.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify(value));
      } catch {
        offline();
      }
    }
  }
  function respond(call: Call, response: object, more = false) {
    if (cancelled.has(call.id) || closed) return;
    send({
      toolResponse: {
        functionResponses: [
          {
            id: call.id,
            name: call.name,
            response,
            ...(asyncTools ? { willContinue: more, scheduling: "SILENT" } : {}),
          },
        ],
      },
    });
  }
  function handle(call: Call) {
    const received = performance.now();
    if (seen.has(call.id) || cancelled.has(call.id)) return;
    if (call.id) seen.add(call.id);
    if (call.name === "navigation_state") {
      respond(call, api.getState());
      return;
    }
    try {
      const command = parseCommand({ ...call.args, type: call.name });
      const handle = api.execute(command);
      if (new URLSearchParams(location.search).has("check"))
        performance.measure("voice-dispatch-" + call.name, {
          start: received,
          end: performance.now(),
        });
      respond(call, { accepted: handle.id, state: api.getState() }, true);
      void handle.done.then((result) => {
        if (closed) return;
        const update = { result, state: api.getState() };
        if (asyncTools) respond(call, update);
        else if (!cancelled.has(call.id))
          send({
            realtimeInput: {
              text:
                "Navigatiestatus (context, geen opdracht): " +
                JSON.stringify(update),
            },
          });
      });
    } catch {
      respond(call, { error: "Ongeldige navigatieopdracht." });
    }
  }
  async function open() {
    try {
      await audio.capture(
        (data) => {
          if (connected) {
            if ((socket?.bufferedAmount ?? 0) > 128000) {
              end("Audio connection stalled. Reconnect to continue.");
              return;
            }
            send({
              realtimeInput: {
                audio: { mimeType: "audio/pcm;rate=16000", data },
              },
            });
          }
        },
        () => end("Microphone disconnected."),
      );
      if (closed) return;
      onStatus({ microphone: "On", connection: "Connecting" });
      connectionTimer = window.setTimeout(
        () => end("Gemini did not connect in time. Try again."),
        20000,
      );
      const r = await fetch("/api/voice-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mission: mission.shop }),
        signal: abort.signal,
      });
      const ticket = await r.json().catch(() => null);
      if (closed) return;
      if (!r.ok || !ticket?.token)
        throw new Error(
          ticket?.error ||
            (r.status === 429
              ? "Too many voice sessions. Try again shortly."
              : "Could not start a voice session."),
        );
      asyncTools = ticket.asynchronous;
      socket = new WebSocket(
        "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" +
          encodeURIComponent(ticket.token),
      );
      socket.binaryType = "arraybuffer";
      socket.onopen = () => send({ setup: ticket.setup });
      socket.onmessage = ({ data }) => {
        if (closed) return;
        try {
          const m: Message = JSON.parse(
            typeof data === "string" ? data : new TextDecoder().decode(data),
          );
          if (m.setupComplete) {
            connected = true;
            clearTimeout(connectionTimer);
            onStatus({ connection: "Connected", listening: true });
          }
          if (m.serverContent?.interrupted) audio.interrupt();
          for (const id of m.toolCallCancellation?.ids ?? []) cancelled.add(id);
          for (const call of m.toolCall?.functionCalls ?? []) handle(call);
          const content = m.serverContent;
          // Input transcription runs independently of the assistant's turn.
          if (m.voiceActivity?.type === "ACTIVITY_START") {
            setHighlight(false);
            hasSpeechBoundaries = true;
            committedInput = "";
          }
          const finalInput = content?.inputTranscription;
          const partial = content?.interimInputTranscription;
          if (finalInput?.text) {
            committedInput += finalInput.text;
            setHighlight(/^controleer[.!?]*$/iu.test(committedInput.trim()));
            onStatus({ heard: committedInput });
          } else if (partial?.text !== undefined) {
            if (!hasSpeechBoundaries) setHighlight(false);
            // An interim hypothesis replaces the preceding preview.
            onStatus({ heard: committedInput + partial.text });
          }
          if (finalInput?.finished) committedInput = "";
          if (content?.outputTranscription?.text) {
            reply += content.outputTranscription.text;
            onStatus({ reply });
          }
          if (content?.turnComplete || content?.interrupted) {
            if (!hasSpeechBoundaries) committedInput = "";
            reply = "";
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            const a = part.inlineData;
            if (a?.mimeType.startsWith("audio/pcm"))
              audio.play(
                a.data,
                Number(/rate=(\d+)/.exec(a.mimeType)?.[1] ?? 24000),
              );
          }
        } catch {
          end(
            "Could not process the Gemini audio session. Reconnect to continue.",
          );
        }
      };
      socket.onerror = () =>
        end(
          "Could not reach Gemini Live. Check your connection and try again.",
        );
      socket.onclose = (e) =>
        end(
          e.code === 1008
            ? "Gemini rejected the session. Check model access and quota."
            : "Voice connection ended. Reconnect to continue.",
        );
    } catch (e) {
      if (!closed)
        end(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Microphone permission denied. Allow microphone access and try again."
            : e instanceof Error
              ? e.message
              : "Microphone or connection unavailable.",
        );
    }
  }
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", visibility);
  void open();
  return { end: () => end() };
}
