import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Compass,
  Languages,
} from "lucide-react";
import { enterStreet, type Motion } from "./city/controller";
export default function City() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof enterStreet> | null>(null);
  const [hint, setHint] = useState(false),
    [arrived, setArrived] = useState(false),
    [error, setError] = useState(false),
    [run, setRun] = useState(0);
  useEffect(() => {
    try {
      engine.current = enterStreet(
        canvas.current!,
        () => setArrived(true),
        () => setError(true),
      );
    } catch (e) {
      console.error(e);
      setError(true);
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [run]);
  function restart() {
    setHint(false);
    setArrived(false);
    setError(false);
    setRun((n) => n + 1);
  }
  return (
    <main className="city">
      <canvas key={run} ref={canvas} aria-label="Amsterdam street" />
      <a className="journal-link" href="#">
        <ArrowLeft size={17} /> Field journal
      </a>
      <aside className="mission">
        <div className="eyebrow">
          <Compass size={15} /> NAVIGATE CITY
        </div>
        {arrived ? (
          <>
            <h2>
              <Check size={22} /> Goed gedaan!
            </h2>
            <p>You found the bakery.</p>
            <button onClick={restart}>Walk again</button>
          </>
        ) : (
          <>
            <h2 lang="nl">Ga naar de bakkerij.</h2>
            <button onClick={() => setHint(!hint)} aria-expanded={hint}>
              <Languages size={15} />
              {hint ? "Hide English hint" : "Show English hint"}
            </button>
            {hint && <p>Go to the bakery.</p>}
          </>
        )}
      </aside>
      <div className="walk-tip">
        W / S to walk · A / D to turn · Drag to look
      </div>
      <div className="pad">
        {(
          [
            ["left", ArrowLeft],
            ["forward", ArrowUp],
            ["backward", ArrowDown],
            ["right", ArrowRight],
          ] as const
        ).map(([motion, Icon]) => (
          <button
            key={motion}
            aria-label={motion}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              engine.current?.press(e.pointerId, motion as Motion);
            }}
            onLostPointerCapture={(e) => engine.current?.release(e.pointerId)}
          >
            <Icon size={20} />
          </button>
        ))}
      </div>
      {error && (
        <div className="render-error" role="alert">
          <h2>The street couldn’t open.</h2>
          <p>Check that WebGL is enabled in your browser.</p>
          <button onClick={restart}>Try again</button>{" "}
          <a href="#">Field journal</a>
        </div>
      )}
    </main>
  );
}
