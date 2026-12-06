import { drawTramNetwork, networkMap, shelterStop, tramLines } from "./network.ts";

export const panels = [
  { title: "Lijnennet", type: "map" },
  { title: "Haltes", type: "stops" },
  { title: "Lijnennet", type: "map" },
] as const;

export const gvbLogo = "/tram/gvb.svg";

const boardLines = [3, 7, 10];

export function createStopBoard() {
  return boardLines.map((number) => {
    const line = tramLines.find((entry) => entry.number === number)!;
    return {
      number,
      color: line.color,
      rows: line.stops.map((stop, index) => ({
        name: stop.name,
        minutes: index === 0 ? 0 : 3 + Math.floor(Math.random() * 7),
      })),
    };
  });
}

export type StopBoard = ReturnType<typeof createStopBoard>;

export function durationLabel(minutes: number) {
  return minutes === 0 ? "0" : `+${minutes} min`;
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  panel: (typeof panels)[number],
  board: StopBoard,
  logo?: HTMLImageElement,
) {
  ctx.clearRect(0, 0, 360, 700);
  ctx.fillStyle = "#222a2e";
  ctx.font = "bold 37px system-ui";
  ctx.fillText(panel.title, 20, 72);
  if (logo) ctx.drawImage(logo, 240, 43, 96, 96 * logo.naturalHeight / logo.naturalWidth);

  if (panel.type === "map") {
    ctx.font = "22px system-ui";
    ctx.fillText(`Je bent bij ${shelterStop}`, 20, 115);
    ctx.save();
    ctx.translate(10, 161);
    ctx.scale(340 / networkMap.width, 340 / networkMap.width);
    drawTramNetwork(ctx);
    ctx.restore();
    ctx.font = "19px system-ui";
    ctx.fillText("Vereenvoudigd spelnet", 20, 405);
    ctx.fillText("Tik op de kaart om in te zoomen.", 20, 444, 320);
    return;
  }

  ctx.font = "16px system-ui";
  ctx.fillText("Rijtijd vanaf de vorige halte", 20, 104);
  let y = 131;
  for (const line of board) {
    ctx.fillStyle = line.color;
    ctx.fillRect(20, y, 35, 25);
    ctx.fillStyle = "#fff9e9";
    ctx.font = "bold 17px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(String(line.number), 37.5, y + 19);
    y += 44;
    ctx.font = "17px system-ui";
    ctx.fillStyle = "#222a2e";
    for (const row of line.rows) {
      ctx.textAlign = "left";
      ctx.fillText(row.name, 24, y, 230);
      ctx.textAlign = "right";
      ctx.fillText(durationLabel(row.minutes), 336, y);
      y += 21;
    }
    y += 2;
  }
  ctx.textAlign = "left";
}
