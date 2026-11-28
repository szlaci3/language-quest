import type { Shop } from "./tasks";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";

export const bricks = [
  "#ac634e",
  "#a27f60",
  "#a85841",
  "#805c51",
  "#b17c5c",
  "#95756b",
  "#bca583",
  "#895741",
];
export const tenants: Record<Shop, { wood: string; sign: string }> = {
  florist: { wood: "#304c46", sign: "BLOEMEN" },
  bookshop: { wood: "#36505b", sign: "BOEKHANDEL" },
  bakery: { wood: "#405447", sign: "DE BAKKERIJ" },
  cafe: { wood: "#763c31", sign: "KOFFIEHUIS" },
  bikes: { wood: "#45544b", sign: "FIETSEN" },
  studio: { wood: "#34444c", sign: "ATELIER" },
};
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
export function createFacade(style: number, shop?: Shop): Texture {
  const f = shop ? tenants[shop] : { wood: "#48524c", sign: "" };
  const el = document.createElement("canvas");
  el.width = 512;
  el.height = 768;
  const c = el.getContext("2d")!;
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  if (!shop) brickwork(c, 512, 768, bricks[style], 21, 8);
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
  if (!shop) {
    for (let floor = 0; floor < 3; floor++) {
      const y = 32 + floor * 154;
      if (style % 3 === 1) {
        for (const x of [48, 285]) window(x, y, 170, 112);
      } else if (style % 3 === 2) {
        for (const x of [26, 148, 270, 392]) window(x, y, 86, 112);
      } else {
        for (const x of [45, 207, 368]) window(x, y, 98, 112);
      }
      rect(0, y + 132, 512, 4, "rgba(234,210,178,.58)");
    }
    if (style === 0 || style === 3 || style === 6) {
      for (const x of [45, 368]) {
        rect(x, 299, 98, 12, "#76513b");
        for (let i = 0; i < 25; i++) {
          c.fillStyle = ["#6f8252", "#637449", "#b8654e", "#d49b77"][i % 4];
          c.beginPath();
          c.arc(x + 3 + i * 3.8, 297 + Math.sin(i) * 3, 4, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    // Residential ground floor remains visible wherever no tenant overlay is placed.
    window(42, 536, 130, 152);
    window(345, 536, 116, 152);
    rect(200, 535, 113, 233, "#dfcfb5");
    rect(209, 544, 95, 224, style % 2 ? "#475a56" : "#65504b");
    rect(220, 558, 72, 57, "#859895");
    rect(282, 660, 7, 8, "#d6b46e");
    rect(0, 749, 512, 19, "#85796a");
  } else {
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
          if (shop === "bakery") {
            c.fillStyle = i % 2 ? "#b77b43" : "#d89b58";
            c.beginPath();
            c.ellipse(x + 8, shelf - 6, 11, 6, -0.16, 0, Math.PI * 2);
            c.fill();
            for (let cut = 0; cut < 3; cut++)
              rect(x + cut * 4, shelf - 10, 2, 4, "#f0cf95");
          } else if (shop === "florist") {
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
          } else if (shop === "cafe") {
            rect(x, shelf - 11, 13, 10, "#e7d9c2");
            c.strokeStyle = "#d8ccb3";
            c.strokeRect(x + 12, shelf - 9, 4, 5);
          } else if (shop === "bikes") {
            c.strokeStyle = "#373f3c";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(x + 6, shelf - 9, 7, 0, Math.PI * 2);
            c.stroke();
          } else if (shop === "studio") {
            rect(x, shelf - 18, 17, 18, "#c5a27a");
            rect(x + 2, shelf - 16, 13, 13, i % 2 ? "#828f99" : "#aa7766");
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
  }
  let image = el;
  if (shop) {
    image = document.createElement("canvas");
    image.width = 512;
    image.height = 274;
    image.getContext("2d")!.drawImage(el, 0, 494, 512, 274, 0, 0, 512, 274);
  }
  const t = new CanvasTexture(image);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
