import type { Shop } from "./tasks";
import {
  CanvasTexture,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from "three";

export interface Facade {
  shop: Shop;
  brick: string;
  wood: string;
  sign: string;
  image?: string; // A front-facing elevation, mapped once across the rectangular building front.
}
export const facades: Facade[] = [
  { brick: "#ac634e", wood: "#304c46", sign: "BLOEMEN", shop: "florist" },
  { brick: "#a27f60", wood: "#36505b", sign: "BOEKHANDEL", shop: "bookshop" },
  { brick: "#a85841", wood: "#405447", sign: "DE BAKKERIJ", shop: "bakery" },
  { brick: "#805c51", wood: "#763c31", sign: "KOFFIEHUIS", shop: "cafe" },
  { brick: "#b17c5c", wood: "#45544b", sign: "FIETSEN", shop: "bikes" },
  { brick: "#95756b", wood: "#34444c", sign: "ATELIER", shop: "studio" },
];
export function brickwork(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  brickW: number,
  brickH: number,
) {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  let seed = 3;
  for (let y = 0, row = 0; y < h; y += brickH, row++) {
    for (let x = (-(row % 2) * brickW) / 2; x < w; x += brickW) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      c.fillStyle =
        (seed >>> 22) % 2 ? "rgba(255,238,214,.09)" : "rgba(47,30,24,.12)";
      c.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
      c.fillStyle = "rgba(224,207,181,.30)";
      c.fillRect(x, y, brickW, 1);
      c.fillRect(x, y, 1, brickH);
    }
  }
}
export function createFacade(f: Facade, ready: () => void): Texture {
  if (f.image) {
    const t = new TextureLoader().load(f.image, ready);
    t.colorSpace = SRGBColorSpace;
    return t;
  }
  const el = document.createElement("canvas");
  el.width = 512;
  el.height = 768;
  const c = el.getContext("2d")!;
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  brickwork(c, 512, 768, f.brick, 21, 8);
  function window(x: number, y: number, w: number, h: number) {
    rect(x - 6, y - 7, w + 12, h + 15, "#624f44");
    rect(x - 3, y - 4, w + 6, h + 9, "#ece0c6");
    rect(x, y, w, h, "#435960");
    rect(x + 3, y + 4, w - 6, h * 0.43, "#859fa1");
    c.fillStyle = "#b6c6bf";
    c.beginPath();
    c.moveTo(x + 4, y + 4);
    c.lineTo(x + w * 0.71, y + 4);
    c.lineTo(x + 4, y + h * 0.46);
    c.fill();
    rect(x + w * 0.48, y, 4, h, "#e2d6c1");
    rect(x, y + h * 0.46, w, 5, "#eddfc6");
    rect(x + 5, y + h * 0.55, w * 0.12, h * 0.43, "#c3b7a3");
    rect(x + w * 0.8, y + h * 0.55, w * 0.14, h * 0.43, "#d6cbb6");
    rect(x - 9, y + h + 3, w + 18, 6, "#e6d5b8");
  }
  for (let floor = 0; floor < 3; floor++) {
    const y = 32 + floor * 154;
    if (f.sign === "BOEKHANDEL" || f.sign === "ATELIER") {
      for (const x of [48, 285]) window(x, y, 170, 112);
    } else {
      for (const x of [45, 207, 368]) window(x, y, 98, 112);
    }
    rect(0, y + 132, 512, 4, "rgba(234,210,178,.58)");
  }
  rect(10, 494, 492, 274, f.wood);
  rect(5, 493, 502, 9, "#e4d3b4");
  rect(31, 514, 450, 47, "#233934");
  c.fillStyle = "#f5dfb4";
  c.font = "bold 27px Georgia";
  c.textAlign = "center";
  c.fillText(f.sign, 256, 547);
  for (const x of [30, 301]) {
    window(x + 4, 591, 173, 120);
    rect(x, 727, 183, 17, "#293f38");
  }
  rect(222, 580, 69, 188, "#ddcaa8");
  rect(228, 586, 57, 176, f.wood);
  rect(233, 595, 47, 95, "#667c79");
  rect(271, 701, 5, 10, "#dfb870");
  // Draw merchandise inside the glass so repeated shops remain legible at street level.
  for (const left of [34, 305]) {
    for (let row = 0; row < 2; row++) {
      const shelf = 652 + row * 48;
      for (let i = 0; i < 6; i++) {
        const x = left + 12 + i * 25;
        if (f.sign === "DE BAKKERIJ") {
          c.fillStyle = i % 2 ? "#b77b43" : "#d89b58";
          c.beginPath();
          c.ellipse(x + 8, shelf - 6, 11, 6, -0.16, 0, Math.PI * 2);
          c.fill();
          for (let cut = 0; cut < 3; cut++)
            rect(x + cut * 4, shelf - 10, 2, 4, "#f0cf95");
        } else if (f.sign === "BLOEMEN") {
          rect(x + 4, shelf - 14, 9, 14, "#ad7257");
          for (let leaf = 0; leaf < 5; leaf++) {
            c.fillStyle = ["#78895d", "#9ea677", "#586d59"][leaf % 3];
            c.beginPath();
            c.ellipse(
              x + 6 + Math.sin(leaf) * 5,
              shelf - 20 + Math.cos(leaf) * 5,
              4,
              9,
              leaf,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        } else {
          rect(
            x,
            shelf - 15 - (i % 3) * 4,
            7,
            15 + (i % 3) * 4,
            ["#ab8468", "#a9a179", "#859693"][i % 3],
          );
          rect(x + 8, shelf - 17, 5, 17, "#c8ac8b");
        }
      }
      rect(left + 4, shelf, 162, 4, "#afa893");
    }
    rect(left + 82, 591, 4, 120, "#e4d6bd");
  }
  if (f.sign === "DE BAKKERIJ" || f.sign === "BLOEMEN") {
    for (const x of [45, 368]) {
      rect(x, 301, 98, 10, "#764e3a");
      for (let i = 0; i < 24; i++) {
        c.fillStyle = ["#70824d", "#536e47", "#b8614d", "#e9b68c"][i % 4];
        c.beginPath();
        c.arc(x + 4 + i * 3.8, 297 + Math.sin(i) * 3, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
