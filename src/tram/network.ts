// GVB-inspired game routes, shortened and rearranged for the shelter puzzles.
export const shelterStop = "Westerpark";
export const transferStop = "Station Zuid";
export const museumStop = "Museumplein";

type MapStop = {
  name: string;
  x: number;
  y: number;
  label?: string[];
  above?: boolean;
  labelX?: number;
};

const stops = {
  westerpark: { name: shelterStop, x: 70, y: 121 },
  houtmankade: { name: "Houtmankade", x: 183, y: 121 },
  haarlemmerplein: { name: "Haarlemmerplein", x: 302, y: 121 },
  marnixplein: { name: "Marnixplein", x: 421, y: 121 },
  leidseplein: { name: "Leidseplein", x: 529, y: 121 },
  zuid: { name: transferStop, x: 640, y: 121, above: true },
  gerrit: { name: "Gerrit van der Veenstraat", x: 553, y: 218, label: ["Gerrit van der", "Veenstraat"] },
  museum: { name: museumStop, x: 373, y: 218, above: true },
  concertgebouw: { name: "Concertgebouw", x: 227, y: 218 },
  vanHall: { name: "Van Hallstraat", x: 88, y: 218 },
  rijksmuseum: { name: "Rijksmuseum", x: 267, y: 310, labelX: 295 },
  centraal: { name: "Centraal Station", x: 133, y: 366 },
  flevopark: { name: "Flevopark", x: 62, y: 44, above: true },
  muiderpoort: { name: "Muiderpoortstation", x: 176, y: 44, above: true },
  wijttenbach: { name: "Wijttenbachstraat", x: 303, y: 44, above: true },
  oosterpark: { name: "Oosterpark", x: 423, y: 44, above: true },
  weesperplein: { name: "Weesperplein", x: 524, y: 44, above: true },
  frederiksplein: { name: "Frederiksplein", x: 637, y: 44, above: true },
  muziekgebouw: { name: "Muziekgebouw", x: 246, y: 366 },
  kattenburg: { name: "Kattenburg", x: 348, y: 366 },
  rietlandpark: { name: "Rietlandpark", x: 447, y: 366 },
  zuiderzeeweg: { name: "Zuiderzeeweg", x: 548, y: 366 },
  ijburg: { name: "IJburg", x: 638, y: 366 },
} satisfies Record<string, MapStop>;

type Line = {
  number: number;
  color: string;
  stops: readonly MapStop[];
};

export const tramLines: readonly Line[] = [
  {
    number: 7, color: "#205f8d",
    stops: [stops.westerpark, stops.houtmankade, stops.haarlemmerplein,
      stops.marnixplein, stops.leidseplein, stops.zuid],
  },
  {
    number: 5, color: "#9d3e2d",
    stops: [stops.zuid, stops.gerrit, stops.museum, stops.concertgebouw, stops.vanHall],
  },
  {
    number: 12, color: "#6d3b86",
    stops: [stops.museum, stops.rijksmuseum, stops.centraal],
  },
  {
    number: 3, color: "#426541",
    stops: [stops.flevopark, stops.muiderpoort, stops.wijttenbach,
      stops.oosterpark, stops.weesperplein, stops.frederiksplein, stops.leidseplein],
  },
  {
    number: 10, color: "#8a550e",
    stops: [stops.centraal, stops.muziekgebouw, stops.kattenburg,
      stops.rietlandpark, stops.zuiderzeeweg, stops.ijburg],
  },
];

export const networkMap = { width: 720, height: 456 };

export function drawTramNetwork(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#fff9e9";
  ctx.fillRect(0, 0, networkMap.width, networkMap.height);
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  for (const line of tramLines) {
    ctx.strokeStyle = line.color;
    ctx.beginPath();
    line.stops.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const stop of Object.values(stops) as MapStop[]) {
    const serving = tramLines.filter((line) => line.stops.includes(stop));
    const here = stop.name === shelterStop;
    const transfer = serving.length > 1;
    ctx.beginPath();
    ctx.arc(stop.x, stop.y, here || transfer ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = here ? "#202b2c" : "#fff9e9";
    ctx.fill();
    ctx.strokeStyle = transfer || here ? "#202b2c" : serving[0].color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#202b2c";
    ctx.font = `${transfer || here ? "bold " : ""}14px system-ui`;
    (stop.label ?? [stop.name]).forEach((label, index) => {
      ctx.fillText(label, stop.labelX ?? stop.x, stop.y + (stop.above ? -21 : 22) + index * 17);
    });
    if (here) ctx.fillText("Je bent hier", stop.x, stop.y - 22);
  }

  tramLines.forEach((line, i) => {
    const x = 56 + i * 58;
    ctx.fillStyle = line.color;
    ctx.fillRect(x - 15, 421, 30, 25);
    ctx.fillStyle = "#fff9e9";
    ctx.font = "bold 15px system-ui";
    ctx.fillText(String(line.number), x, 434);
  });
  ctx.beginPath();
  ctx.arc(382, 434, 7, 0, Math.PI * 2);
  ctx.strokeStyle = "#202b2c";
  ctx.stroke();
  ctx.fillStyle = "#202b2c";
  ctx.textAlign = "left";
  ctx.font = "14px system-ui";
  ctx.fillText("Overstaphalte", 397, 434);
}
