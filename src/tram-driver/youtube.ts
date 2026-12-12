import { useEffect, useRef, useState } from "react";
import { cueAt } from "./route";

type Player = {
  getCurrentTime(): number;
  destroy(): void;
};
type PlayerOptions = {
  events: {
    onReady(event: { target: Player }): void;
    onError(): void;
    onAutoplayBlocked(): void;
    onStateChange(event: { data: number }): void;
  };
};
type YouTube = { Player: new (frame: HTMLIFrameElement, options: PlayerOptions) => Player };
type YouTubeWindow = Window & { YT?: YouTube; onYouTubeIframeAPIReady?: () => void };
let api: Promise<YouTube> | undefined;

function youtubeApi() {
  const browser = window as YouTubeWindow;
  if (browser.YT?.Player) return Promise.resolve(browser.YT);
  if (!api) {
    api = new Promise<YouTube>((resolve, reject) => {
      const script = document.createElement("script");
      const previous = browser.onYouTubeIframeAPIReady;
      function failed() {
        window.clearTimeout(timeout);
        browser.onYouTubeIframeAPIReady = previous;
        script.remove();
        reject(new Error("YouTube API unavailable"));
      }
      const timeout = window.setTimeout(failed, 10000);
      browser.onYouTubeIframeAPIReady = () => {
        if (!browser.YT?.Player) return failed();
        window.clearTimeout(timeout);
        browser.onYouTubeIframeAPIReady = previous;
        resolve(browser.YT);
        previous?.();
      };
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = failed;
      document.head.append(script);
    }).catch((error) => {
      api = undefined;
      throw error;
    });
  }
  return api;
}

export function useRidePlayback() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [cue, setCue] = useState(() => cueAt(0));
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    let player: Player | undefined;
    let interval: number | undefined;
    function unavailable(message: string) {
      if (!active) return;
      window.clearInterval(interval);
      setReady(false);
      setMessage(message);
    }

    void youtubeApi().then(({ Player }) => {
      if (!active || !frame.current) return;
      player = new Player(frame.current, {
        events: {
          onReady({ target }) {
            if (!active) return;
            function sync() {
              const seconds = target.getCurrentTime();
              if (Number.isFinite(seconds)) setCue(cueAt(seconds));
            }
            sync();
            window.clearInterval(interval);
            interval = window.setInterval(sync, 250);
            setReady(true);
          },
          onError() { unavailable("De video kon niet worden afgespeeld. Open de rit op YouTube."); },
          onAutoplayBlocked() {
            if (active) setMessage("Druk op Afspelen in de video om de rit met geluid te starten.");
          },
          onStateChange({ data }) {
            if (active && data === 1) setMessage("");
          },
        },
      });
    }).catch(() => unavailable("Het bord kan de videotijd niet lezen. Laad de pagina opnieuw om het bord te synchroniseren."));

    return () => {
      active = false;
      window.clearInterval(interval);
      player?.destroy();
    };
  }, []);

  return { frame, cue, ready, message };
}
