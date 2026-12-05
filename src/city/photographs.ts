import { bloemen } from "./bloemen.ts";
import { koffiehuis } from "./koffiehuis.ts";
import { atelier, deBakkerij, fietsenwinkel } from "./new-photographs.ts";
import type { Shop } from "./tasks";

// The bookshop uses the same lot sizing policy as the florist.
const boekhandel = {
  filename: "boekhandel.webp",
  width: 963,
  height: 1908,
  doorX: 800,
  storefrontTopY: 1214,
  eaveY: 331,
  sideColor: "#ad8757",
  profile: [
    [0, 331],
    [69, 328],
    [72, 301],
    [89, 290],
    [93, 245],
    [108, 226],
    [120, 219],
    [144, 215],
    [165, 220],
    [180, 235],
    [191, 269],
    [217, 261],
    [244, 243],
    [247, 235],
    [274, 213],
    [276, 205],
    [298, 185],
    [304, 169],
    [311, 167],
    [351, 119],
    [352, 50],
    [397, 48],
    [426, 16],
    [465, 0],
    [503, 0],
    [526, 5],
    [554, 20],
    [577, 48],
    [619, 49],
    [620, 118],
    [696, 212],
    [752, 260],
    [780, 269],
    [785, 244],
    [799, 224],
    [818, 216],
    [847, 218],
    [865, 228],
    [877, 246],
    [880, 290],
    [896, 302],
    [899, 328],
    [963, 331],
  ],
} as const;

// Match the top of each photographed storefront cornice above street level.
export const storefrontHeight = 4.85;

export interface PhotoElevation {
  filename: string;
  width: number;
  height: number;
  doorX: number;
  eaveY: number;
  baseY?: number;
  profile: readonly (readonly [number, number])[];
  sideColor: string;
  pitchedRoof?: boolean;
}

export interface FacadePhoto extends PhotoElevation {
  storefrontTopY: number;
}

export function storefrontScale(photo: FacadePhoto) {
  return (storefrontHeight - (photo.baseY ?? 0)) /
    (photo.height - photo.storefrontTopY);
}

export const photographs: Partial<Record<Shop, FacadePhoto>> = {
  florist: {
    ...bloemen,
    filename: "bloemen.webp",
    sideColor: "#965c47",
    pitchedRoof: true,
  },
  cafe: {
    ...koffiehuis,
    filename: "koffiehuis.webp",
    sideColor: "#965c47",
  },
  bookshop: boekhandel,
  bakery: deBakkerij,
  bikes: fietsenwinkel,
  studio: atelier,
};
