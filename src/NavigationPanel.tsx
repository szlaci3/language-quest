import { useEffect, useState } from "react";
import { parseCommand, type NavigationAPI } from "./city/navigation";

declare global {
  interface Window {
    cityNavigation?: NavigationAPI;
  }
}
const samples = [
  ["Walk", { type: "walk" }],
  ["Turn left", { type: "turn", direction: "left" }],
  ["Turn right 20°", { type: "turn", direction: "right", degrees: 20 }],
  ["Next intersection", { type: "intersection" }],
  ["Second intersection", { type: "intersection", count: 2 }],
  ["Bakery", { type: "destination", shop: "bakery" }],
] as const;
export function NavigationPanel({ api }: { api: NavigationAPI }) {
  const [json, setJson] = useState<string>(JSON.stringify(samples[0][1]));
  const [state, setState] = useState(api.getState);
  const [message, setMessage] = useState("");
  useEffect(() => {
    window.cityNavigation = api;
    const timer = window.setInterval(() => setState(api.getState()), 200);
    return () => {
      clearInterval(timer);
      delete window.cityNavigation;
    };
  }, [api]);
  function send(stop = false) {
    try {
      const command = stop
        ? ({ type: "stop" } as const)
        : parseCommand(JSON.parse(json));
      const { id } = api.execute(command);
      setMessage("Issued command " + id);
      setState(api.getState());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Invalid command");
    }
  }
  return (
    <details className="nav-dev" open>
      <summary>Navigation developer panel</summary>
      <label>
        Example{" "}
        <select
          defaultValue="0"
          onChange={(e) =>
            setJson(JSON.stringify(samples[Number(e.target.value)][1]))
          }
        >
          {samples.map(([label], i) => (
            <option value={i} key={label}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <textarea
        aria-label="Structured command"
        rows={2}
        value={json}
        onChange={(e) => setJson(e.target.value)}
      />
      <div>
        <button onClick={() => send()}>Execute</button>{" "}
        <button onClick={() => send(true)}>Stop now</button>
      </div>
      <output>{message}</output>
      <p>
        {state.activity} · X {state.pose.x.toFixed(1)} · Z{" "}
        {state.pose.z.toFixed(1)} · {state.headingDegrees.toFixed(1)}°
      </p>
      <p>
        Nearby landmarks:{" "}
        {state.nearbyLandmarks
          .map((l) => l.id + " (" + l.distance.toFixed(1) + ")")
          .join(", ") || "none"}
      </p>
      <p>
        Active:{" "}
        {state.active
          ? state.active.command.type + " #" + state.active.id
          : "none"}{" "}
        · Junctions:{" "}
        {state.active?.intersections.length ??
          state.lastResult?.intersections.length ??
          0}
      </p>
      <p>
        Last result:{" "}
        {state.lastResult
          ? "#" +
            state.lastResult.id +
            " " +
            state.lastResult.status +
            " (" +
            state.lastResult.reason +
            ")"
          : "none"}
      </p>
    </details>
  );
}
