import * as T from "three";
import type { Batches } from "./batches";

// A distant clock tower gives the main shopping street a recognizable bearing.
export function placeClockTower(
  { add, box, geo, material, pane }: Batches,
  x: number,
  z: number,
  base: number,
) {
  const lift = base - 9;
  box(x, 8.4 + lift, z, 3.4, 16.8, 3.4, "#936d58");
  for (const y of [13.4, 16.8]) box(x, y + lift, z, 3.8, 0.24, 3.8, "#cbbc9f");
  const dial = document.createElement("canvas");
  dial.width = dial.height = 128;
  const c = dial.getContext("2d")!;
  c.beginPath();
  c.arc(64, 64, 60, 0, Math.PI * 2);
  c.fillStyle = "#e1c691";
  c.fill();
  c.beginPath();
  c.arc(64, 64, 55, 0, Math.PI * 2);
  c.fillStyle = "#344742";
  c.fill();
  c.translate(64, 64);
  c.fillStyle = "#f8e6b5";
  for (let i = 0; i < 12; i++) {
    c.fillRect(-1.7, -49, 3.4, 8);
    c.rotate(Math.PI / 6);
  }
  c.strokeStyle = "#f8e6b5";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-18, -15);
  c.lineTo(0, 0);
  c.lineTo(21, -29);
  c.stroke();
  const texture = new T.CanvasTexture(dial);
  texture.colorSpace = T.SRGBColorSpace;
  const face = material("white", texture);
  face.alphaTest = 0.3;
  add(pane, x, 15.2 + lift, z + 1.71, 2.15, 2.15, 1, "white", 0, face);
  const crown = geo(new T.ConeGeometry(1, 1, 4));
  add(crown, x, 18.2 + lift, z, 2.95, 2.8, 2.95, "#536c66", Math.PI / 4);
  box(x, 19.85 + lift, z, 1.02, 1.1, 1.02, "#44594f");
  add(crown, x, 21.4 + lift, z, 1.12, 2.3, 1.12, "#466158", Math.PI / 4);
  box(x, 22.85 + lift, z, 0.065, 0.7, 0.065, "#997a4e");
}
