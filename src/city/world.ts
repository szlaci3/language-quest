import type { Place } from "./tasks";
import { placeClockTower } from "./clockTower";
import { placeStreetFurniture } from "./furniture";
import * as T from "three";
import { brickwork } from "./facades";
import { createBatches } from "./batches";
import { createBuilder, type Footprint } from "./buildings";

export const spawn = { x: 0, z: 16 };
export const extent = { x: 32, z: 34 };
// The main street rows frame the intersection, including the corner sidewalks.
const rowOffset = 11;
const buildingDepth = 8;
const frontage = 6.7;
const northCorner = -20.5;
const southCorner = -3;
export const crossroads = {
  halfWidth: rowOffset - buildingDepth / 2,
  north: northCorner + frontage / 2,
  south: southCorner - frontage / 2,
};

export function createWorld(scene: T.Scene, invalidate: () => void) {
  const solids: Footprint[] = [];
  const places: Place[] = [];
  const batch = createBatches(scene);
  const { pane, material, add, box } = batch;
  const building = createBuilder(batch, solids, places, invalidate);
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
    0,
    -0.01,
    0,
    110,
    110,
    1,
    "white",
    0,
    surface(110, 110, "#95867b", 34, 17),
    -Math.PI / 2,
  );
  function sidewalk(
    x: number,
    z: number,
    w: number,
    d: number,
    paving: T.Material,
  ) {
    box(x, 0.06, z, w, 0.12, d, "#b9afa2");
    add(pane, x, 0.124, z, w, d, 1, "white", 0, paving, -Math.PI / 2);
  }
  for (const [z, d] of [
    [11.5, 38],
    [-28, 22],
  ]) {
    const paving = surface(40, d, "#ae9b89", 62, 32);
    for (const side of [-1, 1]) sidewalk(side * 24, z, 40, d, paving);
  }
  for (const side of [-1, 1]) {
    for (const [i, z] of [
      -34,
      -27,
      northCorner,
      southCorner,
      4,
      11,
      18,
      25,
      32,
    ].entries()) {
      const id =
        side === 1 && z === southCorner
          ? 2
          : [0, 1, 3, 4, 5][(i + (side === 1 ? 2 : 0)) % 5];
      building(
        side * rowOffset,
        z,
        (-side * Math.PI) / 2,
        frontage,
        9.6 + ((i * 3 + side + 2) % 5) * 0.62,
        buildingDepth,
        id,
        i % 3 !== 1,
        z === southCorner ? -1 : z === northCorner ? 1 : 0,
      );
    }
    for (const x of [-31, -24, -17, 17, 24, 31]) {
      const westBookshop = side === 1 && x === -17;
      building(
        x,
        side === 1 ? -3 : -21,
        side === 1 ? Math.PI : 0,
        6.75,
        10.5 + (Math.abs(x) % 3),
        8,
        westBookshop ? 1 : Math.abs(x) % 2 ? 3 : 0,
        true,
        0,
        westBookshop ? "westBookshop" : undefined,
      );
    }
  }
  // End vistas enclose the pedestrian district beyond the playable boundary.
  for (const side of [-1, 1])
    for (const x of [-7, 0, 7])
      building(
        x,
        side * 38,
        side === 1 ? Math.PI : 0,
        6.85,
        11,
        7,
        Math.abs(x) % 2 ? 1 : 5,
        true,
      );
  for (const side of [-1, 1])
    building(side * 35, -12, (-side * Math.PI) / 2, 11, 11.5, 8, 0, true);
  placeStreetFurniture(batch);
  placeClockTower(batch);
  batch.flush();
  scene.background = new T.Color("#bcdae0");
  scene.fog = new T.FogExp2("#ccdad3", 0.013);
  scene.add(new T.HemisphereLight("#fff7e4", "#b0afa5", 1.85));
  const sun = new T.DirectionalLight("#fff1d6", 1.85);
  sun.position.set(-22, 43, 24);
  scene.add(sun);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -39,
    right: 39,
    top: 43,
    bottom: -43,
    near: 0.5,
    far: 105,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  return {
    solids,
    places,
    dispose() {
      sun.shadow.dispose();
      batch.dispose();
    },
  };
}
