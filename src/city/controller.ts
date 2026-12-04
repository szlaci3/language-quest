import { createNavigation, walkSpeed, turnSpeed } from "./navigation";
import type { Target } from "./tasks";
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  MathUtils,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { createWorld } from "./world";
import {
  generateCity,
  contains,
  canStand,
  playerRadius,
  entranceSetback,
  type Point,
} from "./layout";

// Module lifetime is one page load, including leaving and re-entering the challenge.
const seed =
  new URLSearchParams(location.search).get("seed") ??
  crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
const city = generateCity(seed);
const { spawn } = city;
const alongsideHalfWidth = 1.75;
const junction = city.junctions.find((n) => n.id === city.route.junction)!;
export type Motion = "forward" | "backward" | "left" | "right";
export function enterStreet(
  canvas: HTMLCanvasElement,
  onArrival: () => void,
  onLost: () => void,
  controls: "manual" | "voice" = "manual",
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new Scene(),
    camera = new PerspectiveCamera(67, 1, 0.06, 140);
  camera.rotation.order = "YXZ";
  camera.rotation.set(0.06, spawn.yaw, 0, "YXZ");
  camera.position.set(spawn.x, 1.68, spawn.z);
  let frame = 0,
    last = 0,
    disposed = false,
    target: Target | null = null,
    dragId: number | null = null,
    px = 0,
    py = 0;
  const held = new Map<string, Motion>();
  const world = createWorld(scene, city, invalidate);
  function invalidate() {
    if (!disposed && !frame && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function clear() {
    held.clear();
    dragId = null;
    last = 0;
  }
  let wallContact: Point | null = null;
  function move(distance: number) {
    if (!distance) return 0;
    const p = camera.position;
    const x = p.x - Math.sin(camera.rotation.y) * distance;
    const z = p.z - Math.cos(camera.rotation.y) * distance;
    if (!canStand(city, x, z)) {
      wallContact = { x, z };
      return 0;
    }
    wallContact = null;
    p.x = x;
    p.z = z;
    return distance;
  }
  const navigation = createNavigation(city, {
    pose: () => ({
      x: camera.position.x,
      z: camera.position.z,
      yaw: camera.rotation.y,
    }),
    turnTo: (yaw) => {
      camera.rotation.y = yaw;
    },
    move,
    manualActivity: () => {
      const actions = new Set(held.values());
      if (actions.has("forward") !== actions.has("backward")) return "walking";
      return actions.has("left") !== actions.has("right") ? "turning" : "idle";
    },
    takeControl: clear,
    wake: invalidate,
  });
  function suspend() {
    clear();
    navigation.interrupt("suspended");
  }
  const trace = new URLSearchParams(location.search).has("check");
  if (trace) canvas.dataset.city = JSON.stringify(city);
  const highlight = new Group();
  let patchGeometry: PlaneGeometry | undefined;
  let patchMaterial: MeshBasicMaterial | undefined;
  function setDestinationHighlight(show: boolean) {
    const visible = highlight.children.length > 0;
    if (show === visible) return;
    if (show && controls === "voice" && target) {
      patchGeometry ??= new PlaneGeometry(1, 1);
      patchMaterial ??= new MeshBasicMaterial({
        color: "#fff09e",
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });
      for (const shop of city.buildings) {
        if (shop.shop !== target) continue;
        const patch = new Mesh(patchGeometry, patchMaterial);
        // Mark the sidewalk portion of the accepted strip, aligned with its façade.
        const sidewalkDepth = 2 - playerRadius;
        const outward = playerRadius + sidewalkDepth / 2 - entranceSetback;
        patch.position.set(
          shop.entrance.x + Math.sin(shop.yaw) * outward,
          0.13,
          shop.entrance.z + Math.cos(shop.yaw) * outward,
        );
        patch.rotation.order = "YXZ";
        patch.rotation.set(-Math.PI / 2, shop.yaw, 0);
        patch.scale.set(2 * alongsideHalfWidth, sidewalkDepth, 1);
        highlight.add(patch);
      }
      scene.add(highlight);
    } else {
      scene.remove(highlight);
      highlight.clear();
    }
    invalidate();
  }
  function reachedDestination(goal: Target | null, contact: Point | null) {
    const p = camera.position;
    if (!goal) return false;
    if (goal === "crossroads") return contains(junction.bounds, p.x, p.z);
    if (controls === "voice" && navigation.running) return false;
    return city.buildings.some((building) => {
      if (
        goal === "routeBookshop"
          ? building.id !== city.route.bookshop
          : building.shop !== goal
      )
        return false;
      if (contact)
        return contains(building.bounds, contact.x, contact.z, playerRadius);
      if (controls === "manual")
        return (
          Math.hypot(p.x - building.entrance.x, p.z - building.entrance.z) <
          1.75
        );
      const street = city.streets.find((e) => e.id === building.street)!;
      return (
        contains(street.bounds, p.x, p.z) &&
        Math.abs(
          (p.x - building.entrance.x) * street.dx +
            (p.z - building.entrance.z) * street.dz,
        ) < alongsideHalfWidth
      );
    });
  }
  function draw(now: number) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
    last = now;
    const actions = new Set(held.values());
    const turn = Number(actions.has("left")) - Number(actions.has("right"));
    const walk =
      Number(actions.has("forward")) - Number(actions.has("backward"));
    const p = camera.position,
      prevX = p.x,
      prevZ = p.z;
    if (navigation.running) navigation.advance(dt);
    else {
      camera.rotation.y += turn * dt * turnSpeed;
      if (walk && dt && !move(walk * dt * walkSpeed)) {
        for (const [key, motion] of held)
          if (motion === "forward" || motion === "backward") held.delete(key);
      }
    }
    if (reachedDestination(target, wallContact)) {
      setDestinationHighlight(false);
      target = null;
      onArrival();
    }
    renderer.render(scene, camera);
    if (trace)
      canvas.dataset.pose = JSON.stringify({
        x: p.x,
        z: p.z,
        yaw: camera.rotation.y,
        pitch: camera.rotation.x,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        textures: renderer.info.memory.textures,
      });
    if (
      navigation.running ||
      turn ||
      p.x !== prevX ||
      p.z !== prevZ ||
      (dt === 0 && walk)
    )
      invalidate();
    else last = 0;
  }
  const keyMap: Record<string, Motion> = {
    KeyW: "forward",
    ArrowUp: "forward",
    KeyS: "backward",
    ArrowDown: "backward",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
  };
  function down(e: KeyboardEvent) {
    const a = keyMap[e.code];
    if (
      (e.target instanceof HTMLElement &&
        e.target.closest("select,input,textarea,[contenteditable=true]")) ||
      !a ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    e.preventDefault();
    if (!e.repeat) {
      navigation.interrupt("manual-input");
      held.set(e.code, a);
      invalidate();
    }
  }
  function up(e: KeyboardEvent) {
    if (held.delete(e.code)) invalidate();
  }
  function dragStart(e: PointerEvent) {
    if (dragId !== null || e.button !== 0) return;
    navigation.interrupt("manual-input");
    dragId = e.pointerId;
    px = e.clientX;
    py = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (e.pointerId !== dragId) return;
    camera.rotation.y -= (e.clientX - px) * 0.004;
    camera.rotation.x = MathUtils.clamp(
      camera.rotation.x - (e.clientY - py) * 0.004,
      -1.45,
      1.45,
    );
    px = e.clientX;
    py = e.clientY;
    invalidate();
  }
  function dragEnd(e: PointerEvent) {
    if (e.pointerId === dragId) dragId = null;
  }
  function visibility() {
    suspend();
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else invalidate();
  }
  function contextLost() {
    suspend();
    onLost();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    invalidate();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (controls === "manual") {
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    canvas.addEventListener("pointerdown", dragStart);
    canvas.addEventListener("pointermove", drag);
    canvas.addEventListener("lostpointercapture", dragEnd);
  }
  window.addEventListener("blur", suspend);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", contextLost);
  function resetPose() {
    navigation.interrupt("task-reset");
    clear();
    wallContact = null;
    camera.position.set(spawn.x, 1.68, spawn.z);
    camera.rotation.set(0.06, spawn.yaw, 0, "YXZ");
    invalidate();
  }
  return {
    navigation: navigation.api,
    resetPose,
    setDestinationHighlight,
    aim(at: Target, reset: boolean) {
      setDestinationHighlight(false);
      target = at;
      if (reset) resetPose();
      else invalidate();
    },
    press(id: number, a: Motion) {
      navigation.interrupt("manual-input");
      held.set("touch" + id, a);
      invalidate();
    },
    release(id: number) {
      held.delete("touch" + id);
      invalidate();
    },
    dispose() {
      navigation.dispose();
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", suspend);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("pointerdown", dragStart);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("lostpointercapture", dragEnd);
      canvas.removeEventListener("webglcontextlost", contextLost);
      patchMaterial?.dispose();
      patchGeometry?.dispose();
      world.dispose();
      renderer.dispose();
    },
  };
}
