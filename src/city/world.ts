import { placeClockTower } from "./clockTower";
import { placeStreetFurniture } from "./furniture";
import * as T from "three";
import { brickwork } from "./facades";
import { createBatches } from "./batches";
import { createBuilder } from "./buildings";
import { pavementHeight } from "./street-level";
import { halfStreet, type CityLayout } from "./layout";
export function createWorld(
  scene: T.Scene,
  city: CityLayout,
  invalidate: () => void,
) {
  const batch = createBatches(scene);
  const { pane, material, add, box, cube, palette } = batch;
  const building = createBuilder(batch, invalidate);
  function surface(
    w: number,
    h: number,
    color: string,
    bw: number,
    bh: number,
  ) {
    const el = document.createElement("canvas");
    el.width = el.height = 256;
    brickwork(el.getContext("2d")!, 256, 256, color, bw, bh);
    const tex = new T.CanvasTexture(el);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(w / 3, h / 3);
    tex.anisotropy = 4;
    return material("white", tex);
  }
  add(
    pane,
    -8,
    -0.01,
    -15,
    208,
    180,
    1,
    "white",
    0,
    surface(208, 180, "#95867b", 34, 17),
    -Math.PI / 2,
  );
  const paving = surface(2, 2, "#ae9b89", 62, 32);
  const furniture = [];
  for (const e of city.streets) {
    const a = city.junctions.find((n) => n.id === e.from)!;
    const span = e.length - 2 * halfStreet,
      count = Math.ceil(span / 2),
      tile = span / count;
    for (const side of [-1, 1]) {
      const mid = e.length / 2,
        s = side * (halfStreet - 1);
      const x = a.x + mid * e.dx + s * e.dz,
        z = a.z + mid * e.dz - s * e.dx;
      box(x, 0.06, z, e.dx ? span : 2, 0.12, e.dz ? span : 2, "#b9afa2");
      for (let i = 0; i < count; i++) {
        const t = halfStreet + (i + 0.5) * tile;
        add(
          pane,
          a.x + t * e.dx + s * e.dz,
          pavementHeight,
          a.z + t * e.dz - s * e.dx,
          e.dx ? tile : 2,
          e.dz ? tile : 2,
          1,
          "white",
          0,
          paving,
          -Math.PI / 2,
        );
      }
    }
    const t = e.length * 0.43;
    furniture.push({
      x: a.x + e.dx * t + e.dz * 4.4,
      z: a.z + e.dz * t - e.dx * 4.4,
      dx: e.dx,
      dz: e.dz,
    });
  }
  for (const b of city.buildings) building(b);
  placeStreetFurniture(batch, furniture);
  for (const landmark of city.landmarks) {
    const { x, z } = landmark,
      base = city.buildings.find((b) => b.id === landmark.building)!.height;
    if (landmark.id === "klokkentoren") {
      placeClockTower(batch, x, z, base);
      continue;
    }
    if (landmark.id === "molen") {
      add(batch.rod, x, base + 3, z, 3, 6, 3, "#865e47");
      add(batch.ball, x, base + 6, z, 1.8, 1.6, 1.8, "#51594d");
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2 + 0.45;
        for (const [radius, w, h, color] of [
          [2.2, 0.15, 4.4, "#624a37"],
          [3.1, 0.66, 2.4, "#d8c6a0"],
        ] as const)
          add(
            cube,
            x - Math.sin(angle) * radius,
            base + 5 + Math.cos(angle) * radius,
            z + 1.84,
            w,
            h,
            0.13,
            color,
            0,
            palette,
            0,
            angle,
          );
      }
    } else {
      for (const dx of [-1.5, 1.5])
        for (const dz of [-1.5, 1.5])
          add(batch.rod, x + dx, base + 2, z + dz, 0.34, 4, 0.34, "#dacead");
      box(x, base + 4, z, 4.4, 0.3, 4.4, "#566e61");
      add(batch.ball, x, base + 4.3, z, 2.4, 2.1, 2.4, "#6d8a7d");
      add(batch.rod, x, base + 6.6, z, 0.14, 0.8, 0.14, "#bc9a57");
    }
  }
  batch.flush();
  scene.background = new T.Color("#bcdae0");
  scene.fog = new T.FogExp2("#ccdad3", 0.013);
  scene.add(new T.HemisphereLight("#fff7e4", "#b0afa5", 1.85));
  const sun = new T.DirectionalLight("#fff1d6", 1.85);
  sun.position.set(-51, 104, 53);
  scene.add(sun);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -94,
    right: 94,
    top: 96,
    bottom: -96,
    near: 0.5,
    far: 235,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  return {
    dispose() {
      sun.shadow.dispose();
      batch.dispose();
    },
  };
}
