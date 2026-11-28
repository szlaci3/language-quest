import type { Place, Target } from "./tasks";
import * as T from "three";
import { createFacade, facades } from "./facades";
import type { Batches } from "./batches";
export type Footprint = { x: number; z: number; hx: number; hz: number };
export function createBuilder(
  batch: Batches,
  solids: Footprint[],
  places: Place[],
  invalidate: () => void,
) {
  const { cube, pane, add, geo, material, palette } = batch;
  const front = facades.map((f) =>
    material("white", createFacade(f, invalidate)),
  );
  const roofShape = new T.Shape();
  roofShape.moveTo(-0.5, 0);
  roofShape.lineTo(0.5, 0);
  roofShape.lineTo(0, 1);
  roofShape.closePath();
  const pitched = geo(
    new T.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false }),
  );
  function building(
    x: number,
    z: number,
    yaw: number,
    width: number,
    height: number,
    depth: number,
    id: number,
    stepped: boolean,
    cornerFace: -1 | 0 | 1 = 0,
    landmark?: Target,
  ) {
    const f = facades[id],
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    function part(
      g: T.BufferGeometry,
      lx: number,
      y: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      color: string,
      m = palette,
    ) {
      add(
        g,
        x + lx * c + lz * s,
        y,
        z - lx * s + lz * c,
        w,
        h,
        d,
        color,
        yaw,
        m,
      );
    }
    const targets = landmark ? [f.shop, landmark] : [f.shop];
    places.push({
      x: x + s * (depth / 2 + 1.2),
      z: z + c * (depth / 2 + 1.2),
      targets,
    });
    solids.push({
      x,
      z,
      hx: (Math.abs(c) * width + Math.abs(s) * depth) / 2,
      hz: (Math.abs(s) * width + Math.abs(c) * depth) / 2,
    });
    part(cube, 0, height / 2, 0, width, height, depth, f.brick);
    part(
      pane,
      0,
      height / 2,
      depth / 2 + 0.012,
      width,
      height,
      1,
      "white",
      front[id],
    );
    part(pitched, 0, height, -depth / 2, width, 2.6, depth, "#635952");
    part(cube, 0, height, depth / 2, width + 0.16, 0.19, 0.32, "#d9c8ac");
    for (let i = 0; i < (stepped ? 4 : 1); i++) {
      const w = width * (0.82 - i * 0.18);
      part(
        cube,
        0,
        height + 0.29 + i * 0.54,
        depth / 2,
        w,
        0.58,
        0.26,
        f.brick,
      );
      part(
        cube,
        0,
        height + 0.59 + i * 0.54,
        depth / 2,
        w + 0.1,
        0.09,
        0.32,
        "#dfccb1",
      );
    }
    part(
      cube,
      width * 0.28,
      height + 1.9,
      -depth * 0.25,
      0.58,
      2,
      0.64,
      "#925d49",
    );
    if (cornerFace) {
      const side = cornerFace;
      places.push({ x, z: z + side * (width / 2 + 1.2), targets });
      add(
        pane,
        x,
        height / 2,
        z + side * (width / 2 + 0.012),
        depth,
        height,
        1,
        "white",
        side > 0 ? 0 : Math.PI,
        front[id],
      );
    }
    // Projecting shop canopy with a striped valance.
    for (let stripe = 0; stripe < 12; stripe++) {
      const sw = (width - 0.45) / 12;
      part(
        cube,
        -width / 2 + 0.225 + sw * (stripe + 0.5),
        height * 0.255,
        depth / 2 + 0.44,
        sw,
        0.19,
        0.88,
        stripe % 2 ? "#ede0c4" : f.wood,
      );
    }
  }
  return building;
}
