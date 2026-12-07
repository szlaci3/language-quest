import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Mic, RotateCcw, Square } from "lucide-react";
import { checkpoints, checkAnnouncement, direction, line, videoId } from "./route";
import { dutchRecognition } from "./speech";
import "./tram-driver.css";

export default function TramDriver() {
  const [position, setPosition] = useState(0);
  const [replay, setReplay] = useState(0);
  const checkpoint = checkpoints[position];
  const clip = new URLSearchParams({
    start: String(checkpoint.start),
    end: String(checkpoint.end),
    autoplay: "1",
    mute: "1",
    playsinline: "1",
  });
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&t=${checkpoint.start}s`;
  const activeMic = useRef<ReturnType<typeof dutchRecognition>>(undefined);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [micMessage, setMicMessage] = useState("");
  const [manual, setManual] = useState(false);
  const [results, setResults] = useState<ReturnType<typeof checkAnnouncement>>();
  const passed = results?.every(({ correct }) => correct);

  useEffect(() => () => {
    const recognition = activeMic.current;
    activeMic.current = undefined;
    recognition?.abort();
  }, []);

  function startMic() {
    if (activeMic.current) return;
    const recognition = dutchRecognition();
    if (!recognition) {
      setMicMessage("Deze browser ondersteunt geen spraakherkenning. Je kunt je omroep typen.");
      setManual(true);
      return;
    }

    setMicMessage("");
    setResults(undefined);
    activeMic.current = recognition;
    setListening(true);
    recognition.onresult = ({ results }) => {
      if (activeMic.current === recognition)
        setTranscript(Array.from(results, (result) => result[0].transcript).join(" "));
    };
    recognition.onerror = ({ error }) => {
      if (activeMic.current !== recognition) return;
      setMicMessage(error === "no-speech"
        ? "Er is geen spraak herkend. Probeer het nog eens."
        : "Spraakherkenning is niet beschikbaar. Controleer je microfoon of typ je omroep.");
      if (error !== "no-speech") setManual(true);
    };
    recognition.onend = () => {
      if (activeMic.current !== recognition) return;
      activeMic.current = undefined;
      setListening(false);
    };
    try {
      recognition.start();
      setTranscript("");
    } catch {
      activeMic.current = undefined;
      setListening(false);
      setMicMessage("De microfoon kon niet starten. Je kunt je omroep typen.");
      setManual(true);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (transcript.trim() && !listening) setResults(checkAnnouncement(checkpoint, transcript));
  }

  function advance() {
    setPosition((position + 1) % checkpoints.length);
    setTranscript("");
    setResults(undefined);
    setMicMessage("");
  }

  return (
    <main className="tram-driver" lang="nl">
      <header className="driver-header">
        <a href="#"><ArrowLeft size={17} /> Reisdagboek</a>
        <div>
          <h1>Trambestuurder</h1>
          <p>Den Haag · Omroep {position + 1} van {checkpoints.length}</p>
        </div>
      </header>
      <div className="driver-layout">
        <section className="driver-cab" aria-label="Uitzicht en bestuurdersbord">
          <iframe
            key={`${position}-${replay}`}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?${clip}`}
            title={`Cabinerit bij ${checkpoint.stop}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <div className="driver-board" aria-label="Bestuurdersbord">
            <div className="driver-board-route"><strong>Lijn {line}</strong> Richting {direction}</div>
            <div className="driver-board-screen">
              <small>{checkpoint.phase === "arrival" ? "Aangekomen bij" : "Volgende halte"}</small>
              <strong>{checkpoint.stop}</strong>
              <div className="driver-doors">
                {(["links", "rechts"] as const).map((side) => {
                  const Arrow = side === "links" ? ArrowLeft : ArrowRight;
                  return <span key={side} className={side === checkpoint.side ? "door-active" : undefined}
                    aria-label={side === checkpoint.side ? `Deuren gaan open: ${side}` : `Deuren blijven dicht: ${side}`}>
                    <Arrow aria-hidden="true" size={18} /> {side === "links" ? "Links" : "Rechts"}
                  </span>;
                })}
              </div>
            </div>
          </div>
          <div className="driver-video-tools">
            <button type="button" onClick={() => setReplay(replay + 1)}><RotateCcw size={15} /> Herhaal fragment</button>
            <a href={watchUrl} target="_blank" rel="noreferrer">Bekijk op YouTube</a>
          </div>
        </section>

        <section className="driver-exercise" aria-labelledby="driver-instructions">
          <h2 id="driver-instructions">Neem de omroep over</h2>
          <p>De automatische omroep is stuk. Bekijk het fragment en spreek de reizigers in het Nederlands toe.</p>
          <p className="driver-note">Oefenroute. Volg voor de deurkant de verlichte pijl op het bord.</p>
          <details>
            <summary>Hulpvragen</summary>
            <ul>
              <li>Welke lijn rijdt u?</li>
              <li>In welke richting rijdt u?</li>
              <li>{checkpoint.phase === "arrival" ? "Bij welke halte zijn we aangekomen?" : "Wat is de volgende halte?"}</li>
              <li>Aan welke kant gaan de deuren open?</li>
            </ul>
          </details>
          <form onSubmit={submit}>
            <button type="button" className="driver-mic" onClick={listening ? () => activeMic.current?.stop() : startMic}>
              {listening ? <><Square size={17} /> Stop opname</> : <><Mic size={17} /> Start microfoon</>}
            </button>
            <div role="status">{listening ? "Microfoon luistert…" : micMessage}</div>
            {manual || transcript ? (
              <label>
                {manual ? "Jouw omroep" : "Herkende omroep"}
                <textarea rows={4} value={transcript} readOnly={!manual || listening}
                  onChange={(event) => {
                    setTranscript(event.target.value);
                    setResults(undefined);
                  }} />
              </label>
            ) : null}
            {!manual && !listening && (
              <button type="button" className="driver-text-mode" onClick={() => setManual(true)}>Typ als de microfoon niet werkt</button>
            )}
            <button type="submit" disabled={listening || !transcript.trim()}>Controleer omroep</button>
          </form>
          {results && (
            <div className="driver-feedback" role="status">
              {passed ? <p>Alle vier de gegevens kloppen.</p> : (
                <ul>{results.filter(({ correct }) => !correct).map(({ label }) => <li key={label}>{label} nog even controleren.</li>)}</ul>
              )}
            </div>
          )}
          {passed && (
            <button type="button" onClick={advance}>{position + 1 === checkpoints.length ? "Opnieuw oefenen" : "Volgend fragment"}</button>
          )}
        </section>
      </div>
    </main>
  );
}
