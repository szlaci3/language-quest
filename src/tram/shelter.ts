import {
  CanvasTexture,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  type Texture,
} from "three";
import type { Motion } from "../city/controller";
import { signs } from "./tasks";
import { drawTramNetwork, museumStop, networkMap, transferStop } from "./network";

const width = 6;
const height = 2.4;
const depth = 2.2;
const clearance = 0.2;
const keys: Record<string, Motion> = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "backward", ArrowDown: "backward",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
};

function signTexture(index: number) {
  const image = document.createElement("canvas");
  image.width = 720;
  image.height = 1400;
  const ctx = image.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#222a2e";
  ctx.font = "bold 37px system-ui";
  ctx.fillText(signs[index].title, 20, 72);
  ctx.font = "22px system-ui";
  ctx.fillText(signs[index].subtitle, 20, 115);

  if (index === 0) {
    ctx.save();
    ctx.translate(10, 161);
    ctx.scale(340 / networkMap.width, 340 / networkMap.width);
    drawTramNetwork(ctx);
    ctx.restore();
    ctx.font = "19px system-ui";
    ctx.fillText("Vereenvoudigd spelnet", 20, 405);
    ctx.fillText("Tik op de kaart om in te zoomen.", 20, 444, 320);
  } else {
    const lines = index === 1
      ? ["Lijn 7", `Richting ${transferStop}`, "", `Overstap bij ${transferStop}`, "", "Lijn 5", "Richting Van Hallstraat"]
      : ["Museumkwartier", "", `Halte ${museumStop}`, "Tram 5 en 12", "", "Vanaf de halte zie je", "het museum."];
    ctx.font = "23px system-ui";
    lines.forEach((line, i) => ctx.fillText(line, 20, 205 + i * 44));
  }
  const texture = new CanvasTexture(image);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function enterShelter(
  canvas: HTMLCanvasElement,
  inspect: (index: number) => void,
  onError: () => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new Scene();
  scene.background = null;
  renderer.setClearColor(0x030405);
  const camera = new PerspectiveCamera(66, 1, 0.05, 24);
  camera.rotation.order = "YXZ";
  camera.rotation.x = -0.07;
  camera.position.set(-1.5, 1.62, 0.86);
  const resources: { dispose: () => void }[] = [];
  const loader = new TextureLoader();
  const controls = new AbortController();
  const events = { signal: controls.signal };
  const held = new Map<string | number, Motion>();
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let frame = 0;
  let last = 0;
  let disposed = false;
  let drag: { id: number; x: number; y: number; distance: number } | null = null;

  function redraw() {
    if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function asset(name: string) {
    const texture = loader.load(`/tram/${name}.webp`, redraw, undefined, onError);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    resources.push(texture);
    return texture;
  }
  function plane(w: number, h: number, texture: Texture | null, color = 0xffffff) {
    const geometry = new PlaneGeometry(w, h);
    const material = new MeshBasicMaterial({ map: texture, color, transparent: texture instanceof CanvasTexture });
    resources.push(geometry, material);
    const mesh = new Mesh(geometry, material);
    scene.add(mesh);
    return mesh;
  }

  const rear = plane(width, height, asset("rear-wall"));
  rear.position.set(0, height / 2, -depth / 2);
  const sidePanel = asset("side-panel");
  for (const side of [-1, 1]) {
    for (const z of [-depth / 4, depth / 4]) {
      const panel = plane(depth / 2, height, sidePanel);
      panel.position.set(side * width / 2, height / 2, z);
      panel.rotation.y = -side * Math.PI / 2;
    }
  }
  const floor = plane(width, depth, asset("floor"), 0xb9ac9f);
  floor.rotation.x = -Math.PI / 2;
  const ceiling = plane(width, depth, asset("ceiling"));
  ceiling.position.y = height;
  ceiling.rotation.x = Math.PI / 2;

  const carriage = plane(9.9, 3.3, asset("carriage"));
  carriage.position.set(0, 1.56, depth / 2 + 0.62);
  carriage.rotation.y = Math.PI;

  const display = document.createElement("canvas");
  display.width = 320;
  display.height = 70;
  const displayCtx = display.getContext("2d")!;
  displayCtx.font = "bold 40px monospace";
  displayCtx.textAlign = "center";
  displayCtx.fillStyle = "#ffcf63";
  displayCtx.fillText(`7  ${transferStop}`.toUpperCase(), 160, 49, 305);
  const displayTexture = new CanvasTexture(display);
  displayTexture.colorSpace = SRGBColorSpace;
  resources.push(displayTexture);
  const destination = plane(1.37, 0.26, displayTexture);
  destination.position.set(0.30, 2.19, carriage.position.z - 0.003);
  destination.rotation.y = Math.PI;

  const readables = signs.map((_, index) => {
    const texture = signTexture(index);
    resources.push(texture);
    const panel = plane(0.88, 1.9, texture);
    panel.position.set(-2.48 + 0.95 * index, 1.26, rear.position.z + 0.004);
    return panel;
  });

  function draw(now: number) {
    frame = 0;
    const elapsed = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const motions = new Set(held.values());
    const turn = Number(motions.has("left")) - Number(motions.has("right"));
    const walk = Number(motions.has("forward")) - Number(motions.has("backward"));
    camera.rotation.y += turn * elapsed * 1.55;
    const step = walk * elapsed * 1.7;
    camera.position.x = MathUtils.clamp(camera.position.x - Math.sin(camera.rotation.y) * step,
      -width / 2 + clearance, width / 2 - clearance);
    camera.position.z = MathUtils.clamp(camera.position.z - Math.cos(camera.rotation.y) * step,
      -depth / 2 + clearance, depth / 2 - clearance);
    renderer.render(scene, camera);
    if (turn || walk) redraw();
    else last = 0;
  }

  function clear() {
    held.clear();
    drag = null;
    last = 0;
  }

  window.addEventListener("keydown", (event) => {
    const motion = keys[event.code];
    if (!motion || event.altKey || event.ctrlKey || event.metaKey ||
      (event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, dialog, [contenteditable]"))) return;
    event.preventDefault();
    held.set(event.code, motion);
    redraw();
  }, events);
  window.addEventListener("keyup", (event) => held.delete(event.code), events);
  window.addEventListener("blur", clear, events);
  document.addEventListener("visibilitychange", () => { clear(); redraw(); }, events);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    clear();
    onError();
  }, events);
  canvas.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return;
    canvas.focus();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
    canvas.setPointerCapture(event.pointerId);
  }, events);
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.distance += Math.hypot(x, y);
    camera.rotation.y -= x * 0.004;
    camera.rotation.x = MathUtils.clamp(camera.rotation.x - y * 0.004, -1.45, 1.45);
    redraw();
  }, events);
  canvas.addEventListener("lostpointercapture", (event) => {
    if (drag?.id === event.pointerId) drag = null;
  }, events);
  canvas.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    const tap = drag.distance < 7;
    drag = null;
    if (!tap) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(readables)[0];
    if (hit) {
      clear();
      inspect(readables.findIndex((panel) => panel === hit.object));
    }
  }, events);
  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    redraw();
  });
  observer.observe(canvas);
  redraw();

  return {
    press(id: number, motion: Motion) { held.set(id, motion); redraw(); },
    release(id: number) { held.delete(id); },
    clear,
    dispose() {
      disposed = true;
      controls.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const resource of resources) resource.dispose();
      renderer.dispose();
    },
  };
}
