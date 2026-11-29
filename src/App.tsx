import { targetLanguage } from "./language";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Footprints,
  MapPin,
  Route,
  X,
} from "lucide-react";

const VoiceCity = lazy(() => import("./voice/VoiceCity"));
const City = lazy(() => import("./City"));
function Guide({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="dialog-title">
        <BookOpen />
        <button aria-label="Close field guide" onClick={close}>
          <X />
        </button>
      </div>
      <h2>Field guide</h2>
      <p>
        Read the Dutch direction, then explore the street to find your
        destination. Look for shop signs along the way.
      </p>
      <dl>
        <dt>Walk</dt>
        <dd>Hold W or ↑ to walk forward. Hold S or ↓ to walk backward.</dd>
        <dt>Look around</dt>
        <dd>
          Hold A / D or ← / → to turn. Drag the street view to look up, down, or
          around.
        </dd>
        <dt>On touchscreens</dt>
        <dd>
          Hold the on-screen arrows to move or turn. Swipe the street to look
          around.
        </dd>
      </dl>
    </dialog>
  );
}
function Language({ target }: { target?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const name = target ? targetLanguage.name : "English";
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="language"
      ref={wrap}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <small>{target ? "I’m learning" : "I speak"}</small>
      <button
        aria-label={
          (target ? "Learning language, " : "Spoken language, ") + name
        }
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <i className={"flag " + (target ? "nl" : "gb")} aria-hidden="true" />
        {name}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="lang-menu">
          <button onClick={() => setOpen(false)}>
            {name}
            <Check size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
export default function App() {
  const [city, setCity] = useState(location.hash);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const route = () => setCity(location.hash);
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  if (city === "#navigate-city" || city === "#voice-navigation")
    return (
      <Suspense fallback={<div className="loading">Opening the street…</div>}>
        {city === "#voice-navigation" ? <VoiceCity /> : <City />}
      </Suspense>
    );
  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="#">
            <span className="brand-icon">
              <Compass size={26} />
            </span>
            Language Quest
          </a>
          <button className="guide" onClick={() => setGuide(true)}>
            <BookOpen size={17} />
            Field guide
          </button>
        </div>
      </header>
      <main className="journal">
        <div className="intro">
          <div>
            <div className="eyebrow">
              <span className="dash" />
              THE FIELD JOURNAL
            </div>
            <h1>
              Where to <em>next?</em>
            </h1>
            <p>Explore a new place. Find your way in a new language.</p>
          </div>
          <div className="languages">
            <Language />
            <span className="lang-divider" />
            <Language target />
          </div>
        </div>
        <section aria-label="Available challenges">
          <div className="section-label">
            <span>AVAILABLE CHALLENGES</span>
            <i />
            <span>02</span>
          </div>
          <article className="card">
            <div className="cover">
              <img
                src="/amsterdam.webp"
                alt="Amsterdam canal lined with trees, boats, and Dutch houses"
              />
              <span className="location">
                <MapPin size={14} /> Amsterdam, Netherlands
              </span>
            </div>
            <div className="details">
              <div className="eyebrow ochre">
                <span className="dot" /> CITY EXPLORATION
              </div>
              <h2>Navigate City</h2>
              <p>
                Step into an Amsterdam neighborhood. Read the signs, follow
                directions, and solve everyday clues across seven Dutch tasks.
              </p>
              <div className="meta">
                <span>
                  <Footprints size={16} /> First-person
                </span>
                <span>
                  <Route size={16} /> Wayfinding
                </span>
              </div>
              <a className="start" href="#navigate-city">
                <Compass size={18} />
                Start challenge
              </a>
            </div>
          </article>
          <article className="voice-card">
            <img
              className="voice-thumbnail"
              src="/voice-street.webp"
              width="870"
              height="540"
              alt="Street-level view of the Amsterdam neighborhood in Voice Navigation"
            />
            <div>
              <h2>Voice Navigation</h2>
              <p>
                Guide your assistant through Amsterdam by speaking Dutch. Find a
                shop using your voice.
              </p>
            </div>
            <a className="start" href="#voice-navigation">
              <Compass size={18} />
              Start voice navigation
            </a>
          </article>
        </section>
      </main>
      <footer>
        <span>
          <Compass size={16} /> Language Quest
        </span>
        <span>
          Field journal <b> / </b> Vol. 01
        </span>
      </footer>
      {guide && <Guide close={() => setGuide(false)} />}
    </>
  );
}
