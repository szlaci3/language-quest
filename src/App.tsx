import { targetLanguage } from "./language";
import { tasks } from "./city/tasks";
import { lazy, Suspense, useEffect, useRef, useState, type MouseEventHandler } from "react";
import { createTramEntry, type TramEntry } from "./tram/recordings";
import {
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Ear,
  Footprints,
  MapPin,
  Mic,
  Route,
  TramFront,
  X,
} from "lucide-react";

const VoiceCity = lazy(() => import("./voice/VoiceCity"));
const City = lazy(() => import("./City"));
const Tram = lazy(() => import("./tram/Tram"));
const TramDriver = lazy(() => import("./tram-driver/TramDriver"));
const wayfinding = [
  { icon: Footprints, label: "First-person" },
  { icon: Route, label: "Wayfinding" },
];

const challenges = [
  {
    route: "navigate-city",
    title: "Navigate City",
    description: `Step into an Amsterdam neighborhood. Read the signs, follow directions, and solve everyday clues across ${tasks.length} Dutch tasks.`,
    image: "/amsterdam.webp",
    imageDescription: "Amsterdam townhouses with red doors and a clock tower down the street",
    features: wayfinding,
  },
  {
    route: "tram-shelter",
    title: "Tram Stop",
    description:
      "Read the signs in a nighttime tram shelter and explain seven routes through Amsterdam in Dutch.",
    image: "/tram/carriage.webp",
    imageDescription: "A blue and ivory Amsterdam tram with warmly lit windows",
    features: [
      { icon: TramFront, label: "Transit" },
      { icon: Ear, label: "Listening exercise" },
    ],
  },
  {
    route: "tram-driver",
    title: "Tram Driver",
    city: "The Hague",
    description:
      "Take the driver’s seat in The Hague. When the automatic announcements fail, read the board and make the next announcement in Dutch.",
    image: "/tram-driver.webp",
    imageDescription: "Driver’s view along grassy tram tracks between brick houses in The Hague",
    features: [
      { icon: TramFront, label: "Transit" },
      { icon: Mic, label: "Speaking exercise" },
    ],
  },
  {
    route: "voice-navigation",
    title: "Navigate by Voice",
    description:
      "Guide your assistant through Amsterdam by speaking Dutch. Find a shop using your voice.",
    image: "/voice-street.webp",
    imageDescription: "Amsterdam crossroads with a brick corner house and blue doors",
    features: [
      ...wayfinding,
      { icon: Mic, label: "Pronunciation" },
      { icon: Ear, label: "Listening exercise" },
    ],
  },
];

function ChallengeCard({ challenge, onOpen }: {
  challenge: (typeof challenges)[number];
  onOpen?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const { route, title, description, image, imageDescription, features } = challenge;
  const href = "#" + route;
  return (
    <article className="card" aria-labelledby={route + "-title"}>
      <a className="cover" href={href} onClick={onOpen} aria-label={`Open ${title}`}>
        <img src={image} alt={imageDescription} />
        <span className="location">
          <MapPin size={14} aria-hidden="true" /> {challenge.city ?? "Amsterdam"}, The Netherlands
        </span>
      </a>
      <div className="details">
        <div className="eyebrow ochre">
          <span className="dot" /> CITY EXPLORATION
        </div>
        <h2 id={route + "-title"}>{title}</h2>
        <p>{description}</p>
        <div className="meta">
          {features.map(({ icon: Icon, label }) => (
            <span key={label}>
              <Icon size={16} aria-hidden="true" /> {label}
            </span>
          ))}
        </div>
        <a className="start" href={href} onClick={onOpen} aria-label={`Start challenge: ${title}`}>
          <Compass size={18} aria-hidden="true" />
          Start challenge
        </a>
      </div>
    </article>
  );
}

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
  const tramEntry = useRef<TramEntry>(null);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const route = () => {
      if (location.hash !== "#tram-shelter") {
        tramEntry.current?.started?.audio.pause();
        tramEntry.current = null;
      }
      setCity(location.hash);
    };
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  if (city === "#tram-shelter")
    return <Suspense fallback={<div className="loading" lang="nl">Tramhalte laden…</div>}><Tram entry={tramEntry.current} /></Suspense>;
  if (city === "#tram-driver")
    return <Suspense fallback={<div className="loading" lang="nl">Cabine laden…</div>}><TramDriver /></Suspense>;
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
            <span>{String(challenges.length).padStart(2, "0")}</span>
          </div>
          {challenges.map((challenge) => (
            <ChallengeCard key={challenge.route} challenge={challenge}
              onOpen={challenge.route === "tram-shelter" ? (event) => {
                if (event.defaultPrevented || event.button !== 0 ||
                  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
                tramEntry.current?.started?.audio.pause();
                tramEntry.current = createTramEntry(true);
              } : undefined} />
          ))}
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
