import * as T from "three";
import type { Batches } from "./batches";
export function placeStreetFurniture(
  batch: Batches,
  sites: { x: number; z: number; dx: number; dz: number }[],
) {
  const { ball, rod, geo, material, palette, add, box } = batch;
  // One repeatable leaf texture gives each crown detail without individual leaf meshes.
  const leaves = document.createElement("canvas");
  leaves.width = leaves.height = 128;
  const ctx = leaves.getContext("2d")!;
  ctx.fillStyle = "#839875";
  ctx.fillRect(0, 0, 128, 128);
  let seed = 47;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 1700; i++) {
    ctx.fillStyle = ["#a4b58c", "#c8cfa3", "#819574", "#90a27c"][i % 4];
    ctx.beginPath();
    ctx.ellipse(
      random() * 128,
      random() * 128,
      1.6 + random() * 2.8,
      1 + random() * 2,
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const leafMap = new T.CanvasTexture(leaves);
  leafMap.colorSpace = T.SRGBColorSpace;
  const foliage = material("white", leafMap);
  function tree(x: number, z: number) {
    add(rod, x, 1.6, z, 0.28, 3.2, 0.28, "#645644");
    for (const side of [-1, 1])
      add(
        rod,
        x + side * 0.24,
        2.65,
        z,
        0.13,
        1.25,
        0.13,
        "#645644",
        0,
        palette,
        0,
        -side * 0.43,
      );
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      add(
        ball,
        x + Math.cos(a) * (1.15 - (i % 4) * 0.21),
        3.35 + (i % 4) * 0.48,
        z + Math.sin(a) * (1.15 - (i % 4) * 0.21),
        0.83,
        0.9,
        0.78,
        ["#9fb783", "#bdc795", "#829f72"][i % 3],
        a,
        foliage,
      );
    }
    box(x, 0.14, z, 1.2, 0.04, 1.2, "#695f50");
  }
  function lamp(x: number, z: number) {
    add(rod, x, 1.8, z, 0.1, 3.6, 0.1, "#324842");
    add(rod, x, 0.34, z, 0.22, 0.65, 0.22, "#34433e");
    box(x, 3.72, z, 0.32, 0.42, 0.32, "#f8e8b8");
    box(x, 3.98, z, 0.48, 0.12, 0.48, "#34433e");
  }
  const wheel = geo(new T.TorusGeometry(0.32, 0.033, 6, 16));
  function bicycle(x: number, z: number) {
    const dark = "#37443e";
    for (const dz of [-0.52, 0.52])
      add(wheel, x, 0.46, z + dz, 1, 1, 1, dark, Math.PI / 2);
    for (const [dz, y, angle] of [
      [-0.26, 0.66, 0.8],
      [0.23, 0.64, -0.85],
      [0.04, 0.81, 0.55],
      [-0.15, 0.89, -0.42],
    ])
      add(rod, x, y, z + dz, 0.045, 0.7, 0.045, "#8a523d", 0, palette, angle);
    box(x, 0.99, z + 0.16, 0.14, 0.07, 0.26, dark);
    box(x, 1.07, z - 0.4, 0.38, 0.06, 0.06, dark);
  }
  for (const [i, { x, z, dx, dz }] of sites.entries()) {
    if (i % 3 !== 0) tree(x, z);
    lamp(x + dx * 4, z + dz * 4);
    if (i % 2 === 0) bicycle(x + dx * 2, z + dz * 2);
  }
}
