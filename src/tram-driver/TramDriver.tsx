import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Mic, Square } from "lucide-react";
import { checkAnnouncement, direction, line, videoId } from "./route";
import { dutchRecognition } from "./speech";
import { useRidePlayback } from "./youtube";
import "./tram-driver.css";

export default function TramDriver() {
  const { frame, cue, ready, message } = useRidePlayback();
  const options = new URLSearchParams({
    autoplay: "1",
    playsinline: "1",
    enablejsapi: "1",
    origin: window.location.origin,
  });
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const activeMic = useRef<ReturnType<typeof dutchRecognition>>(undefined);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [micMessage, setMicMessage] = useState("");
  const [manual, setManual] = useState(false);
  const [feedback, setFeedback] = useState<{
    cue: typeof cue;
    results: ReturnType<typeof checkAnnouncement>;
  }>();
  const [recordingCue, setRecordingCue] = useState<typeof cue>();
  const typedCue = useRef<typeof cue>(undefined);

  function assess(announcementCue: typeof cue, words: string) {
    setFeedback({ cue: announcementCue, results: checkAnnouncement(announcementCue, words) });
  }

  useEffect(() => () => {
    const recognition = activeMic.current;
    activeMic.current = undefined;
    recognition?.abort();
  }, []);

  function startMic() {
    if (!ready || activeMic.current) return;
    const recognition = dutchRecognition();
    if (!recognition) {
      setMicMessage("Deze browser ondersteunt geen spraakherkenning. Je kunt je omroep typen.");
      setManual(true);
      return;
    }

    setMicMessage("");
    typedCue.current = undefined;
    setRecordingCue(cue);
    let spoken = "";
    let failed = false;
    activeMic.current = recognition;
    setListening(true);
    recognition.onresult = ({ results }) => {
      if (activeMic.current !== recognition) return;
      const segments = Array.from(results);
      spoken = segments.filter((result) => result.isFinal).map((result) => result[0].transcript).join(" ");
      setTranscript(segments.map((result) => result[0].transcript).join(" "));
    };
    recognition.onerror = ({ error }) => {
      if (activeMic.current !== recognition) return;
      failed = true;
      setMicMessage(error === "no-speech"
        ? "Er is geen spraak herkend. Probeer het nog eens."
        : "Spraakherkenning is niet beschikbaar. Controleer je microfoon of typ je omroep.");
      if (error !== "no-speech") setManual(true);
    };
    recognition.onend = () => {
      if (activeMic.current !== recognition) return;
      activeMic.current = undefined;
      setListening(false);
      if (!failed && spoken.trim()) {
        setTranscript(spoken);
        assess(cue, spoken);
      }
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
    if (ready && transcript.trim() && !listening) assess(typedCue.current ?? recordingCue ?? cue, transcript);
  }

  return (
    <main className="tram-driver" lang="nl">
      <header className="driver-header">
        <a href="#"><ArrowLeft size={17} /> Reisdagboek</a>
        <div>
          <h1>Trambestuurder</h1>
          <p>Den Haag · Volledige rit</p>
        </div>
      </header>
      <div className="driver-layout">
        <section className="driver-cab" aria-label="Uitzicht en bestuurdersbord">
          <iframe
            ref={frame}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?${options}`}
            title="Cabinerit van Statenkwartier naar Dorpskade"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <div className="driver-board" aria-label="Bestuurdersbord">
            <div className="driver-board-route"><strong>Lijn {line}</strong> Richting {direction}</div>
            <div className="driver-board-screen">
              <small>{cue.phase === "arrival" ? "Aangekomen bij" : "Volgende halte"}</small>
              <strong>{cue.stop}</strong>
              <div className="driver-doors">
                {(["links", "rechts"] as const).map((side) => {
                  const Arrow = side === "links" ? ArrowLeft : ArrowRight;
                  return <span key={side} className={side === cue.side ? "door-active" : undefined}
                    aria-label={side === cue.side ? `Deuren gaan open: ${side}` : cue.side ? `Deuren blijven dicht: ${side}` : undefined}>
                    <Arrow aria-hidden="true" size={18} /> {side === "links" ? "Links" : "Rechts"}
                  </span>;
                })}
              </div>
              {!cue.side && <small>Deurkant onbekend</small>}
            </div>
          </div>
          <div className="driver-video-tools">
            {message && <span role="status">{message}</span>}
            <a href={watchUrl} target="_blank" rel="noreferrer">Bekijk op YouTube</a>
          </div>
        </section>

        <section className="driver-exercise" aria-labelledby="driver-instructions">
          <h2 id="driver-instructions">Neem de omroep over</h2>
          <p>De automatische omroep is stuk. Spreek de reizigers in het Nederlands toe terwijl de rit doorgaat.</p>
          <p className="driver-note">Volg de verlichte pijl als de deurkant op het bord staat.</p>
          <details>
            <summary>Hulpvragen</summary>
            <ul>
              <li>Welke lijn rijdt u?</li>
              <li>In welke richting rijdt u?</li>
              <li>{cue.phase === "arrival" ? "Bij welke halte zijn we aangekomen?" : "Wat is de volgende halte?"}</li>
              {cue.side && <li>Aan welke kant gaan de deuren open?</li>}
            </ul>
          </details>
          <form onSubmit={submit}>
            <button type="button" className="driver-mic" disabled={!ready && !listening} onClick={listening ? () => activeMic.current?.stop() : startMic}>
              {listening ? <><Square size={17} /> Stop opname</> : <><Mic size={17} /> Start microfoon</>}
            </button>
            <div role="status">{listening ? `Microfoon luistert · ${recordingCue?.stop}` : micMessage}</div>
            {manual || transcript ? (
              <label>
                {manual ? "Jouw omroep" : "Herkende omroep"}
                <textarea rows={4} value={transcript} readOnly={!manual || listening}
                  onChange={(event) => {
                    const words = event.target.value;
                    typedCue.current = words.trim() ? typedCue.current ?? cue : undefined;
                    setTranscript(words);
                  }} />
              </label>
            ) : null}
            {!manual && !listening && (
              <button type="button" className="driver-text-mode" onClick={() => setManual(true)}>Typ als de microfoon niet werkt</button>
            )}
            {manual && <button type="submit" disabled={!ready || listening || !transcript.trim()}>Controleer omroep</button>}
          </form>
          {feedback && (
            <div className="driver-feedback" role="status">
              <p><strong>{feedback.cue.stop}</strong> · {feedback.results.filter(({ correct }) => correct).length}/{feedback.results.length} goed</p>
              <ul>{feedback.results.map(({ label, correct }) => (
                <li key={label}>{label} {correct ? "klopt." : "nog even controleren."}</li>
              ))}</ul>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
