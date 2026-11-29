import { useEffect, useReducer, useRef, useState } from "react";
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
import { tasks } from "./city/tasks";

import { NavigationPanel } from "./NavigationPanel";
import type { NavigationAPI } from "./city/navigation";
const developerMode = new URLSearchParams(location.search).has("navdev");

interface Progress {
  task: number;
  step: number;
  completed: number[];
  attempt: number;
}
function progress(
  state: Progress,
  action: { type: "arrive" } | { type: "start"; task: number },
): Progress {
  if (action.type === "start")
    return { ...state, task: action.task, step: 0, attempt: state.attempt + 1 };
  const steps = tasks[state.task].steps.length;
  if (state.step >= steps) return state;
  const step = state.step + 1;
  const completed =
    step === steps && !state.completed.includes(state.task)
      ? [...state.completed, state.task]
      : state.completed;
  return { ...state, step, completed };
}

export default function City() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof enterStreet> | null>(null);
  const [hint, setHint] = useState(false),
    [error, setError] = useState(false),
    [run, setRun] = useState(0);
  const [state, dispatch] = useReducer(progress, {
    task: 0,
    step: 0,
    completed: [],
    attempt: 0,
  });
  const [navigation, setNavigation] = useState<NavigationAPI | null>(null);
  const task = tasks[state.task],
    step = task.steps[state.step];
  useEffect(() => {
    try {
      engine.current = enterStreet(
        canvas.current!,
        () => dispatch({ type: "arrive" }),
        () => setError(true),
      );
      if (developerMode) setNavigation(engine.current.navigation);
    } catch (e) {
      console.error(e);
      setError(true);
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
      if (developerMode) setNavigation(null);
    };
  }, [run]);
  useEffect(() => {
    setHint(false);
    if (step) engine.current?.aim(step.target, state.step === 0);
  }, [step, state.step, state.attempt, run]);
  function start(index: number) {
    dispatch({ type: "start", task: index });
    canvas.current?.focus({ preventScroll: true });
  }
  function retry() {
    setError(false);
    start(state.task);
    setRun((n) => n + 1);
  }
  const next = tasks.findIndex(
    (_, i) => i > state.task && !state.completed.includes(i),
  );
  const nextTask =
    next >= 0 ? next : tasks.findIndex((_, i) => !state.completed.includes(i));
  return (
    <main className="city">
      <canvas
        key={run}
        ref={canvas}
        tabIndex={-1}
        aria-label="Amsterdam street"
      />
      <a className="journal-link" href="#">
        <ArrowLeft size={17} /> Field journal
      </a>
      <aside className="mission">
        <div className="eyebrow">
          <Compass size={15} /> NAVIGATE CITY
        </div>
        <label className="task-picker">
          Task
          <select
            value={state.task}
            onChange={(e) => start(Number(e.target.value))}
          >
            {tasks.map((entry, i) => (
              <option key={entry.title} value={i}>
                {i + 1}. {entry.title}
                {state.completed.includes(i) ? " ✓" : ""}
              </option>
            ))}
          </select>
        </label>
        <div aria-live="polite">
          {!step ? (
            <>
              <h2>
                <Check size={22} /> Goed gedaan!
              </h2>
              <p>{task.feedback}</p>
              <p className="task-count">
                {state.completed.length} of {tasks.length} tasks complete
              </p>
              <div className="task-actions">
                {nextTask >= 0 && (
                  <button onClick={() => start(nextTask)}>Next task</button>
                )}
                <button onClick={() => start(state.task)}>Walk again</button>
              </div>
            </>
          ) : (
            <>
              {task.steps.length > 1 && (
                <small>
                  Step {state.step + 1} of {task.steps.length}
                </small>
              )}
              <h2 lang="nl">{step.dutch}</h2>
              <button onClick={() => setHint(!hint)} aria-expanded={hint}>
                <Languages size={15} />
                {hint ? "Hide English hint" : "Show English hint"}
              </button>
              {hint && <p>{step.english}</p>}
            </>
          )}
        </div>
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
      {navigation && <NavigationPanel api={navigation} />}
      {error && (
        <div className="render-error" role="alert">
          <h2>The street couldn’t open.</h2>
          <p>Check that WebGL is enabled in your browser.</p>
          <button onClick={retry}>Try again</button>{" "}
          <a href="#">Field journal</a>
        </div>
      )}
    </main>
  );
}
