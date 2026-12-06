import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, Volume2 } from "lucide-react";
import { enterShelter } from "./shelter";
import { matchesTramAnswer, shuffledTramTasks, signs } from "./tasks";
import { drawTramNetwork, museumStop, networkMap, tramLines, transferStop } from "./network";

const controls = [
  ["left", "Links draaien", ArrowLeft],
  ["forward", "Vooruit", ArrowUp],
  ["backward", "Achteruit", ArrowDown],
  ["right", "Rechts draaien", ArrowRight],
] as const;

function speak(question: string) {
  if (!("speechSynthesis" in window)) return false;
  const message = new SpeechSynthesisUtterance(question);
  message.lang = "nl-NL";
  message.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(message);
  return true;
}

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
          aria-label="Kaart met tramlijnen 5, 7, 12, 19 en 26 en hun overstaphaltes" role="img" />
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

export default function Tram() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof enterShelter> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const recording = useRef<HTMLAudioElement>(null);
  const [queue, setQueue] = useState(shuffledTramTasks);
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [sign, setSign] = useState(0);
  const [error, setError] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [questionOpen, setQuestionOpen] = useState(true);
  const task = queue[position];

  function readSign(index: number) {
    scene.current?.clear();
    setSign(index);
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  useEffect(() => {
    let active = true;
    try {
      scene.current = enterShelter(canvas.current!, readSign, () => {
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
  }, []);

  useEffect(() => {
    const audio = recording.current;
    if (audio) void audio.play().catch(() => undefined);
    else speak(task.question);
    return () => {
      audio?.pause();
      window.speechSynthesis?.cancel();
    };
  }, [task]);

  function replay() {
    setAudioUnavailable(false);
    const audio = recording.current;
    if (!audio) {
      setAudioUnavailable(!speak(task.question));
      return;
    }
    audio.currentTime = 0;
    void audio.play().catch(() => {
      if (recording.current === audio) setAudioUnavailable(!speak(task.question));
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answer.trim()) setFeedback(matchesTramAnswer(task, answer) ? "correct" : "incorrect");
  }

  function next() {
    if (position + 1 < queue.length) setPosition(position + 1);
    else {
      setQueue(shuffledTramTasks());
      setPosition(0);
    }
    setFeedback(null);
    setAnswer("");
    if (queue.length === 1) replay();
  }

  return (
    <main className="city tram" lang="nl">
      <canvas ref={canvas} tabIndex={0} aria-label="Amsterdams tramwachthokje" />
      {task.audio && <audio key={task.id} ref={recording} src={task.audio} preload="auto" />}
      <a className="journal-link" href="#"><ArrowLeft size={17} /> Reisdagboek</a>
      <aside className="mission tram-mission">
        <button type="button" className="tram-mission-toggle" aria-expanded={questionOpen}
          aria-controls="tram-question" onClick={() => setQuestionOpen(!questionOpen)}>
          <span className="eyebrow">Tramhalte</span> <ChevronDown size={16} />
        </button>
        <div id="tram-question" hidden={!questionOpen}>
          <h2>{task.question}</h2>
          <button type="button" onClick={replay}>
            <Volume2 size={16} /> Luister opnieuw
          </button>
          {audioUnavailable && <p>Deze browser kan de vraag niet voorlezen.</p>}
          <div className="tram-signs" aria-label="Informatie in het wachthokje">
            {signs.map((entry, index) => (
              <button type="button" key={entry.title} onClick={() => readSign(index)}>{entry.title}</button>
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
      <dialog ref={dialog} className={`tram-sign-dialog${sign === 0 ? " tram-map-dialog" : ""}`} aria-labelledby="tram-sign-title"
        onClose={() => canvas.current?.focus({ preventScroll: true })}>
        <div className="tram-sign-heading">
          <h2 id="tram-sign-title">{signs[sign].title}</h2>
          <form method="dialog"><button>Sluiten</button></form>
        </div>
        <p>{signs[sign].subtitle}</p>
        {sign === 0 && <NetworkMap />}
        {sign === 1 && <p>Neem lijn 7 richting {transferStop}. Daar kun je overstappen op lijn 5 richting Van Hallstraat.</p>}
        {sign === 2 && <p>Tram 5 en 12 stoppen bij {museumStop}. Vanaf de halte zie je het museum.</p>}
      </dialog>
      {error && <p className="tram-render-note" role="status">Het wachthokje kon niet worden geladen. Je kunt de borden nog lezen en antwoorden.</p>}
    </main>
  );
}
