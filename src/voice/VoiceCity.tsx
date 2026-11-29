import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Mic } from "lucide-react";
import { enterStreet } from "../city/controller";
import { missions } from "./missions";
import { startVoice, type VoiceStatus } from "./session";

const idle: VoiceStatus = {
  microphone: "Off",
  connection: "Disconnected",
  listening: false,
};
export default function VoiceCity() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof enterStreet> | null>(null);
  const live = useRef<ReturnType<typeof startVoice> | null>(null);
  const [status, setStatus] = useState(idle),
    [index, setIndex] = useState(0),
    [done, setDone] = useState(false),
    [sceneError, setSceneError] = useState(false);
  const mission = missions[index];
  useEffect(() => {
    try {
      engine.current = enterStreet(
        canvas.current!,
        () => {
          setDone(true);
          live.current?.end();
        },
        () => {
          live.current?.end();
          setSceneError(true);
        },
        "voice",
      );
    } catch {
      setSceneError(true);
    }
    return () => {
      live.current?.end();
      live.current = null;
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  function connect() {
    if (!engine.current) return;
    live.current?.end();
    setStatus({
      microphone: "Requesting permission",
      connection: "Starting",
      listening: false,
    });
    try {
      engine.current.aim(mission.shop, false);
      live.current = startVoice(
        engine.current.navigation,
        mission,
        (patch) => setStatus((s) => ({ ...s, ...patch })),
        engine.current.setDestinationHighlight,
      );
    } catch {
      setStatus({ ...idle, error: "Audio is unavailable in this browser." });
    }
  }
  function next() {
    live.current?.end();
    setIndex((index + 1) % missions.length);
    setDone(false);
    setStatus(idle);
    engine.current?.resetPose();
  }
  return (
    <main className="city voice-city">
      <canvas ref={canvas} aria-label="Amsterdam street" />
      <a className="journal-link" href="#">
        <ArrowLeft size={17} /> Field journal
      </a>
      <aside className="mission">
        <div className="eyebrow">
          <Mic size={16} /> VOICE NAVIGATION
        </div>
        {sceneError ? (
          <p role="alert">
            The street could not open. Reload the page to try again.
          </p>
        ) : (
          <>
            <h2 lang="nl">{done ? mission.success : mission.prompt}</h2>
            {!done && (
              <p>
                Speak Dutch to guide the player. Stop alongside the shop to
                finish. Say <span lang="nl">“controleer”</span> to highlight the
                pavement by your destination.
              </p>
            )}
            <p className="voice-status" role="status">
              {status.connection} · Microphone {status.microphone.toLowerCase()}{" "}
              · {status.listening ? "Listening" : "Not listening"}
            </p>
            {!done && status.connection === "Disconnected" && (
              <p>
                <small>
                  Starting the microphone streams your audio to Gemini Live.
                </small>
              </p>
            )}
            {status.error && <p role="alert">{status.error}</p>}
            {done ? (
              <button onClick={next}>Next voice task</button>
            ) : status.connection === "Disconnected" ? (
              <button onClick={connect}>
                <Mic size={16} />
                Start microphone
              </button>
            ) : (
              <button onClick={() => live.current?.end()}>End session</button>
            )}
            {status.heard && (
              <p lang="nl">
                <small>You</small> {status.heard}
              </p>
            )}
            {status.reply && (
              <p lang="nl">
                <small>Gemini</small> {status.reply}
              </p>
            )}
          </>
        )}
      </aside>
    </main>
  );
}
