import { photographs, type PhotoElevation } from "./photographs";
import { adjustableHouse, residences } from "./new-photographs";
import { residentialFrontage } from "./street-packing";
import * as T from "three";
import type { Building } from "./layout";
import type { Batches } from "./batches";
export function createBuilder(batch: Batches, invalidate: () => void) {
  const { cube, pane, add, geo, material, palette } = batch;
  function photoMaterial(filename: string) {
    const texture = new T.TextureLoader().load(
      "/facades/" + filename,
      invalidate,
    );
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    const front = material("white", texture);
    front.alphaTest = 0.5;
    return front;
  }
  function photograph(asset: PhotoElevation) {
    const front = photoMaterial(asset.filename);
    function backing(mirrored: boolean) {
      if (!asset.profile.length) return null;
      const direction = mirrored ? -1 : 1;
      const profile = new T.Shape();
      profile.moveTo(-0.5 * direction, 0);
      for (const [px, py] of asset.profile)
        profile.lineTo(direction * (px / asset.width - 0.5), (asset.eaveY - py) / asset.eaveY);
      profile.lineTo(0.5 * direction, 0);
      profile.closePath();
      return geo(new T.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }));
    }
    return { asset, front, parapet: backing(false), mirroredParapet: backing(true) };
  }
  const photos = new Map(
    Object.entries({ ...photographs, ...residences }).map(([id, asset]) => [id, photograph(asset)]),
  );
  const mirroredPane = geo(pane.clone());
  const uv = mirroredPane.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const adjustablePanes = new Map<string, T.BufferGeometry>();
  function adjustablePane(width: number, mirrored: boolean) {
    const fullWidth = residentialFrontage * adjustableHouse.imageWidth / adjustableHouse.width;
    const fraction = Math.min(1, width / fullWidth);
    const key = fraction.toFixed(8) + "/" + mirrored;
    const cached = adjustablePanes.get(key);
    if (cached) return cached;
    const geometry = geo((mirrored ? mirroredPane : pane).clone());
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fraction);
    adjustablePanes.set(key, geometry);
    return geometry;
  }
  const hip = geo(new T.BufferGeometry());
  hip.setAttribute("position", new T.Float32BufferAttribute([
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5,
    -0.22, 1, 0, 0.22, 1, 0,
  ], 3));
  hip.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 5, 2, 3, 4, 2, 4, 5, 3, 0, 4]);
  hip.computeVertexNormals();
  const roofShape = new T.Shape();
  roofShape.moveTo(-0.5, 0);
  roofShape.lineTo(0.5, 0);
  roofShape.lineTo(0, 1);
  roofShape.closePath();
  const pitched = geo(
    new T.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false }),
  );
  function building({
    x,
    z,
    yaw,
    width,
    facadeWidth,
    height,
    depth,
    corner,
    frontMirrored,
    sideMirrored,
    shop,
    residence,
    id,
  }: Building) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const photoKey = shop ?? residence;
    const photo = photoKey && photos.get(photoKey);
    if (!photo) throw new Error("Missing image façade for " + id);
    const { asset, front, parapet, mirroredParapet } = photo;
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
    part(cube, 0, height / 2, 0, facadeWidth, height, depth, asset.sideColor);
    const infill = (width - facadeWidth) / 2;
    if (infill > 0.01) {
      for (const side of [-1, 1]) {
        const x = side * (facadeWidth + infill) / 2;
        part(cube, x, 1.15, depth / 2 - 0.17, infill, 2.3, 0.34, "#816c5d");
        part(cube, x, 2.32, depth / 2 - 0.17, infill, 0.12, 0.42, "#ab9781");
      }
    }
    const base = asset.baseY ?? 0;
    const facadeHeight = (height - base) / (1 - asset.eaveY / asset.height);
    const crest = facadeHeight + base - height;
    if (corner) {
      const wall = corner * (facadeWidth / 2 + 0.012);
      const sideYaw = yaw + (corner * Math.PI) / 2;
      add(
        sideMirrored ? mirroredPane : pane,
        x + wall * c,
        base + facadeHeight / 2,
        z - wall * s,
        facadeWidth,
        facadeHeight,
        1,
        "white",
        sideYaw,
        front,
      );
      const sideBacking = sideMirrored ? mirroredParapet : parapet;
      if (sideBacking) {
        const backing = corner * (facadeWidth / 2 - 0.18);
        add(sideBacking, x + backing * c, height, z - backing * s,
          facadeWidth, crest, 0.18, "#c8b296", sideYaw);
      }
    }
    if (asset.pitchedRoof) {
      part(
        pitched,
        0,
        height,
        -depth / 2,
        facadeWidth,
        crest * 0.68,
        depth,
        "#604a41",
      );
    }
    const frontBacking = frontMirrored ? mirroredParapet : parapet;
    if (frontBacking)
      part(frontBacking, 0, height, depth / 2 - 0.18, facadeWidth, crest, 0.18, "#c8b296");
    if (residence === "corner")
      part(hip, 0, height, 0, facadeWidth, 2.45 * facadeWidth / 8.37, depth, "#515861");
    part(
      residence === "adjustable"
        ? adjustablePane(facadeWidth, frontMirrored)
        : frontMirrored ? mirroredPane : pane,
      0,
      base + facadeHeight / 2,
      depth / 2 + 0.014,
      facadeWidth,
      facadeHeight,
      1,
      "white",
      front,
    );
  }
  return building;
}
