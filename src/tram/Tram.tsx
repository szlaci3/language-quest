import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, Volume2 } from "lucide-react";
import { enterShelter } from "./shelter";
import { matchesTramAnswer, shuffledTramTasks } from "./tasks";
import { drawTramNetwork, networkMap, shelterStop, tramLines } from "./network";
import { createStopBoard, durationLabel, gvbLogo, panels, type StopBoard } from "./panels";
import { createQuestionAudio, type AudioStatus } from "./question-audio";
import { createTramEntry, type TramEntry } from "./recordings";

const controls = [
  ["left", "Links draaien", ArrowLeft],
  ["forward", "Vooruit", ArrowUp],
  ["backward", "Achteruit", ArrowDown],
  ["right", "Rechts draaien", ArrowRight],
] as const;

function NetworkMap() {
  const map = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = map.current?.getContext("2d");
    if (ctx) drawTramNetwork(ctx);
  }, []);
  return (
    <>
      <div className="tram-map-scroll" tabIndex={0} role="region" aria-label="Tramkaart">
        <canvas ref={map} width={networkMap.width} height={networkMap.height}
          aria-label={`Kaart met tramlijnen ${tramLines.map((line) => line.number).sort((a, b) => a - b).join(", ")} en hun overstaphaltes`}
          role="img" />
      </div>
      <p className="tram-map-caption">Vereenvoudigd spelnet van Amsterdam</p>
      <details>
        <summary>Haltes per lijn</summary>
        <div className="tram-lines">
          {tramLines.map((line) => (
            <section key={line.number}>
              <h3 style={{ color: line.color }}>Tram {line.number}</h3>
              <ol>{line.stops.map((stop) => <li key={stop.name}>{stop.name}</li>)}</ol>
            </section>
          ))}
        </div>
      </details>
    </>
  );
}

function StopBoardView({ board }: { board: StopBoard }) {
  return (
    <>
      <p>Rijtijd vanaf de vorige halte</p>
      <div className="tram-stop-board">
        {board.map((line) => (
          <table key={line.number}>
            <caption><span className="tram-line-badge" style={{ backgroundColor: line.color }}>{line.number}</span></caption>
            <thead><tr><th scope="col">Halte</th><th scope="col">Rijtijd</th></tr></thead>
            <tbody>
              {line.rows.map((row) => (
                <tr key={row.name}><th scope="row">{row.name}</th><td>{durationLabel(row.minutes)}</td></tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </>
  );
}

export default function Tram({ entry }: { entry: TramEntry | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof enterShelter> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const recording = useRef<ReturnType<typeof createQuestionAudio> | null>(null);
  const [initial] = useState(() => entry ?? createTramEntry());
  const [queue, setQueue] = useState(initial.queue);
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [sign, setSign] = useState(0);
  const [stopBoard] = useState(createStopBoard);
  const [error, setError] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>("loading");
  const [questionOpen, setQuestionOpen] = useState(true);
  const task = queue[position];
  const nextTask = queue[position + 1];
  const panel = panels[sign];

  function readSign(index: number) {
    scene.current?.clear();
    setSign(index);
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  useEffect(() => {
    let active = true;
    try {
      scene.current = enterShelter(canvas.current!, stopBoard, readSign, () => {
        if (active) setError(true);
      });
    } catch (problem) {
      console.error(problem);
      setError(true);
    }
    return () => {
      active = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [stopBoard]);

  const playQuestion = useCallback((id: string) => {
    try {
      recording.current ??= createQuestionAudio(setAudioStatus, initial.started);
      void recording.current.play(id);
    } catch {
      setAudioStatus("error");
    }
  }, [initial]);

  useEffect(() => {
    playQuestion(initial.queue[0].id);
    return () => {
      recording.current?.close();
      recording.current = null;
    };
  }, [initial, playQuestion]);

  useEffect(() => {
    if (audioStatus === "idle" && nextTask) recording.current?.preload(nextTask.id);
  }, [audioStatus, nextTask]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answer.trim()) setFeedback(matchesTramAnswer(task, answer) ? "correct" : "incorrect");
  }

  function next() {
    if (position + 1 < queue.length) {
      setPosition(position + 1);
      playQuestion(queue[position + 1].id);
    } else {
      const nextQueue = shuffledTramTasks(task.id);
      setQueue(nextQueue);
      setPosition(0);
      playQuestion(nextQueue[0].id);
    }
    setFeedback(null);
    setAnswer("");
  }

  return (
    <main className="city tram" lang="nl">
      <canvas ref={canvas} tabIndex={0} aria-label="Amsterdams tramwachthokje" />
      <a className="journal-link" href="#"><ArrowLeft size={17} /> Reisdagboek</a>
      <aside className="mission tram-mission">
        <button type="button" className="tram-mission-toggle" aria-expanded={questionOpen}
          aria-controls="tram-question" onClick={() => setQuestionOpen(!questionOpen)}>
          <span className="eyebrow">Tramhalte</span> <ChevronDown size={16} />
        </button>
        <div id="tram-question" hidden={!questionOpen}>
          <h2>{task.question}</h2>
          <button type="button" onClick={() => playQuestion(task.id)}>
            <Volume2 size={16} /> Luister opnieuw
          </button>
          <div role="status">
            {audioStatus === "loading" && "Vraag wordt geladen…"}
            {audioStatus === "blocked" && "Klik op Luister opnieuw om de vraag te horen."}
            {audioStatus === "error" && "De stem is tijdelijk niet beschikbaar. Probeer opnieuw of lees de vraag hierboven."}
          </div>
          <div className="tram-signs" aria-label="Informatie in het wachthokje">
            {panels.map((entry, index) => (
              <button type="button" key={index} aria-label={`${entry.title}, paneel ${index + 1}`}
                onClick={() => readSign(index)}>{entry.title}</button>
            ))}
          </div>
          <form className="tram-answer" onSubmit={submit}>
            <label htmlFor="tram-answer">Antwoord in het Nederlands</label>
            <textarea id="tram-answer" rows={3} value={answer} required
              disabled={feedback === "correct"}
              onFocus={() => scene.current?.clear()}
              onChange={(event) => {
                setAnswer(event.target.value);
                if (feedback === "incorrect") setFeedback(null);
              }} />
            {feedback !== "correct" && <button className="tram-submit">Controleer antwoord</button>}
          </form>
          <div aria-live="polite">
            {feedback === "incorrect" && <p>Controleer de lijnnummers, het aantal haltes, de overstap en de eindhalte.</p>}
            {feedback === "correct" && (
              <>
                <p className="tram-success"><Check size={18} /> Goed gedaan! Je hebt de route gevonden.</p>
                <button onClick={next}>{position + 1 < queue.length ? "Volgende vraag" : "Opnieuw spelen"}</button>
              </>
            )}
          </div>
        </div>
      </aside>
      <div className="walk-tip">W / S lopen · A / D draaien · Sleep om rond te kijken</div>
      <div className="pad">
        {controls.map(([motion, name, Icon]) => (
          <button key={motion} aria-label={name}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              scene.current?.press(event.pointerId, motion);
            }}
            onLostPointerCapture={(event) => scene.current?.release(event.pointerId)}
          ><Icon size={20} /></button>
        ))}
      </div>
      <dialog ref={dialog} className="tram-sign-dialog tram-map-dialog" aria-labelledby="tram-sign-title"
        onClose={() => canvas.current?.focus({ preventScroll: true })}>
        <div className="tram-sign-heading">
          <h2 id="tram-sign-title">{panel.title}</h2>
          <img className="tram-gvb-logo" src={gvbLogo} alt="GVB" />
          <form method="dialog"><button>Sluiten</button></form>
        </div>
        {panel.type === "map" ? (
          <>
            <p>Je bent bij {shelterStop}</p>
            <NetworkMap />
          </>
        ) : <StopBoardView board={stopBoard} />}
      </dialog>
      {error && <p className="tram-render-note" role="status">Het wachthokje kon niet worden geladen. Je kunt de borden nog lezen en antwoorden.</p>}
    </main>
  );
}
