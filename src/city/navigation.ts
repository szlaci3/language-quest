import { contains } from "./layout.ts";
import type { CityLayout, Point, Street } from "./layout";
import { shopTypes, type Shop } from "./tasks.ts";

export type NavigationCommand =
  | { type: "walk" | "stop" }
  | { type: "turn"; direction: "left" | "right"; degrees?: number }
  | { type: "intersection"; count?: number }
  | { type: "destination"; shop: Shop }
  | { type: "destination"; buildingId: string };
export type Pose = Point & { yaw: number };
type Activity = "idle" | "walking" | "turning";
interface Motor {
  pose(): Pose;
  turnTo(yaw: number): void;
  move(distance: number): number; // actual forward displacement after collision resolution
  manualActivity(): Activity;
  takeControl(): void;
  wake(): void;
}
export const walkSpeed = 3.4,
  turnSpeed = 1.35;
type ResultStatus = "completed" | "interrupted" | "blocked" | "unavailable";
export interface CommandResult {
  id: number;
  command: NavigationCommand;
  status: ResultStatus;
  reason: string;
  intersections: string[];
  destination?: string;
  pose: Pose;
}
interface Run {
  id: number;
  command: NavigationCommand;
  resolve: (r: CommandResult) => void;
  turnTo?: number;
  resume: boolean;
  remaining: number;
  crossings: { id: string; at: number }[];
  passed: string[];
  travelled: number;
  destination?: string;
  endsEarly: boolean;
}
export function parseCommand(input: unknown): NavigationCommand {
  if (!input || typeof input !== "object")
    throw new TypeError("Expected a command object.");
  const c = input as Record<string, unknown>;
  switch (c.type) {
    case "walk":
    case "stop":
      return { type: c.type };
    case "turn": {
      const degrees = c.degrees === undefined ? 90 : c.degrees;
      if (
        (c.direction === "left" || c.direction === "right") &&
        typeof degrees === "number" &&
        Number.isFinite(degrees) &&
        degrees > 0
      )
        return { type: "turn", direction: c.direction, degrees };
      break;
    }
    case "intersection": {
      const count = c.count === undefined ? 1 : c.count;
      if (typeof count === "number" && Number.isSafeInteger(count) && count > 0)
        return { type: "intersection", count };
      break;
    }
    case "destination":
      if (
        c.buildingId === undefined &&
        typeof c.shop === "string" &&
        shopTypes.some((shop) => shop === c.shop)
      )
        return { type: "destination", shop: c.shop as Shop };
      if (
        c.shop === undefined &&
        typeof c.buildingId === "string" &&
        c.buildingId.length
      )
        return { type: "destination", buildingId: c.buildingId };
  }
  throw new TypeError("Invalid navigation command or argument.");
}

function forwardRoute(city: CityLayout, p: Pose) {
  const junction = city.junctions.find((n) => contains(n.bounds, p.x, p.z));
  const fx = -Math.sin(p.yaw),
    fz = -Math.cos(p.yaw);
  let edge: Street | undefined,
    sign = 1;
  if (junction) {
    // Choose the intended cardinal exit, including a missing exit at a T or end.
    const dx = Math.abs(fx) > Math.abs(fz) ? Math.sign(fx) : 0,
      dz = dx ? 0 : Math.sign(fz);
    edge = city.streets.find((e) => {
      const s = e.from === junction.id ? 1 : e.to === junction.id ? -1 : 0;
      return s !== 0 && e.dx * s === dx && e.dz * s === dz;
    });
    if (edge) sign = edge.from === junction.id ? 1 : -1;
  } else {
    edge = city.streets.find((e) => contains(e.bounds, p.x, p.z));
    if (edge) sign = fx * edge.dx + fz * edge.dz < -1e-9 ? -1 : 1;
  }
  if (!edge) return null;
  const dx = edge.dx * sign,
    dz = edge.dz * sign;
  const along = (q: Point) => (q.x - p.x) * dx + (q.z - p.z) * dz;
  const edges = new Set<string>(),
    crossings: Run["crossings"] = [];
  let end = 0;
  while (edge && !edges.has(edge.id)) {
    edges.add(edge.id);
    const n = city.junctions.find(
      (n) => n.id === (sign === 1 ? edge!.to : edge!.from),
    )!;
    end = Math.max(0, along(n));
    if (
      n.id !== junction?.id &&
      (n.kind === "tee" || n.kind === "crossroads")
    ) {
      // Clear the corner by the player's radius so a subsequent left/right turn is walkable.
      const half = dx
        ? (n.bounds.maxX - n.bounds.minX) / 2
        : (n.bounds.maxZ - n.bounds.minZ) / 2;
      crossings.push({ id: n.id, at: Math.max(0, end - half + 0.31) });
    }
    const next: Street | undefined = city.streets.find((e) => {
      const s = e.from === n.id ? 1 : e.to === n.id ? -1 : 0;
      return s !== 0 && e.dx * s === dx && e.dz * s === dz;
    });
    edge = next;
    if (edge) sign = edge.from === n.id ? 1 : -1;
  }
  return { edges, crossings, end, along, yaw: Math.atan2(-dx, -dz) };
}

export function createNavigation(city: CityLayout, motor: Motor) {
  let active: Run | null = null,
    lastResult: CommandResult | null = null,
    sequence = 0,
    closed = false;
  function finish(status: ResultStatus, reason: string) {
    if (!active) return;
    const r = active;
    active = null;
    lastResult = {
      id: r.id,
      command: r.command,
      status,
      reason,
      intersections: [...r.passed],
      destination: r.destination,
      pose: motor.pose(),
    };
    r.resolve(lastResult);
  }
  function activity(): Activity {
    if (active) return active.turnTo !== undefined ? "turning" : "walking";
    return motor.manualActivity();
  }
  function execute(input: NavigationCommand) {
    if (closed) throw new Error("Navigation session has ended.");
    const command = parseCommand(input);
    const resume = active
      ? active.command.type !== "turn" || active.resume
      : motor.manualActivity() === "walking";
    finish("interrupted", command.type === "stop" ? "stopped" : "replaced");
    motor.takeControl();
    let resolve!: (r: CommandResult) => void;
    const done = new Promise<CommandResult>((r) => {
      resolve = r;
    });
    const run: Run = {
      id: ++sequence,
      command,
      resolve,
      resume: false,
      remaining: Infinity,
      crossings: [],
      passed: [],
      travelled: 0,
      endsEarly: false,
    };
    active = run;
    const p = motor.pose();
    if (command.type === "stop") finish("completed", "stopped");
    if (command.type === "turn") {
      run.turnTo =
        p.yaw +
        (command.direction === "left" ? 1 : -1) *
          ((command.degrees ?? 90) / 180) *
          Math.PI;
      run.resume = resume;
    }
    if (command.type === "intersection" || command.type === "destination") {
      const route = forwardRoute(city, p);
      if (!route)
        finish(
          "unavailable",
          command.type === "intersection"
            ? "street-ended"
            : "no-destination-ahead",
        );
      else {
        run.turnTo =
          p.yaw +
          Math.atan2(Math.sin(route.yaw - p.yaw), Math.cos(route.yaw - p.yaw));
        run.crossings = route.crossings;
        if (command.type === "intersection") {
          const target = route.crossings[(command.count ?? 1) - 1];
          run.remaining = target?.at ?? route.end;
          run.endsEarly = !target;
        } else {
          const matches = city.buildings
            .filter(
              (b) =>
                route.edges.has(b.street) &&
                ("shop" in command
                  ? b.shop === command.shop
                  : b.id === command.buildingId) &&
                route.along(b.entrance) >= -0.25,
            )
            .sort((a, b) => route.along(a.entrance) - route.along(b.entrance));
          const first = matches[0];
          if (!first) finish("unavailable", "no-destination-ahead");
          else {
            run.destination = first.id;
            run.remaining = Math.max(0, route.along(first.entrance));
            if (run.remaining <= 0.25) finish("completed", "destination");
          }
        }
      }
    }
    motor.wake();
    return { id: run.id, done };
  }
  function advance(dt: number) {
    const r = active;
    if (!r || dt <= 0) return;
    if (r.turnTo !== undefined) {
      const yaw = motor.pose().yaw,
        delta = r.turnTo - yaw;
      const step = turnSpeed * dt;
      if (Math.abs(delta) > step) {
        motor.turnTo(yaw + Math.sign(delta) * step);
        return;
      }
      motor.turnTo(r.turnTo);
      delete r.turnTo;
      dt -= Math.abs(delta) / turnSpeed;
      if (r.command.type === "turn") {
        finish("completed", "turned");
        if (r.resume) execute({ type: "walk" });
        return;
      }
    }
    const requested = Math.min(dt * walkSpeed, r.remaining);
    const moved = motor.move(requested);
    r.travelled += moved;
    r.remaining -= moved;
    while (
      r.passed.length < r.crossings.length &&
      r.crossings[r.passed.length].at <= r.travelled + 1e-7
    )
      r.passed.push(r.crossings[r.passed.length].id);
    if (moved + 1e-7 < requested) finish("blocked", "collision");
    else if (r.remaining < 1e-7)
      finish(
        r.endsEarly ? "unavailable" : "completed",
        r.endsEarly
          ? "street-ended"
          : r.destination
            ? "destination"
            : "intersection",
      );
  }
  const api = {
    execute,
    getState() {
      const pose = motor.pose();
      return {
        pose,
        headingDegrees: ((((-pose.yaw * 180) / Math.PI) % 360) + 360) % 360,
        activity: activity(),
        active: active
          ? {
              id: active.id,
              command: { ...active.command },
              intersections: [...active.passed],
            }
          : null,
        nearbyLandmarks: city.landmarks
          .map((l) => ({
            id: l.id,
            x: l.x,
            z: l.z,
            distance: Math.hypot(l.x - pose.x, l.z - pose.z),
          }))
          .filter((l) => l.distance <= 30)
          .sort((a, b) => a.distance - b.distance),
        lastResult,
      };
    },
  };
  return {
    api,
    advance,
    get running() {
      return !!active;
    },
    interrupt(reason: string) {
      finish("interrupted", reason);
    },
    dispose() {
      closed = true;
      finish("interrupted", "disposed");
    },
  };
}
export type NavigationAPI = ReturnType<typeof createNavigation>["api"];
