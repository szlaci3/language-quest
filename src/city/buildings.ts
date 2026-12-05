import { photographs, type PhotoElevation } from "./photographs";
import { residences } from "./new-photographs";
import * as T from "three";
import { createFacade, bricks, tenants } from "./facades";
import type { Building } from "./layout";
import type { Shop } from "./tasks";
import type { Batches } from "./batches";
export function createBuilder(batch: Batches, invalidate: () => void) {
  const { cube, pane, add, geo, material, palette } = batch;
  const front = bricks.map((_, i) => material("white", createFacade(i)));
  const shops = new Map(
    Object.keys(tenants)
      .filter((key) => !photographs[key as Shop])
      .map((key) => [
        key as Shop,
        material("white", createFacade(0, key as Shop)),
      ]),
  );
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
    if (!asset.profile.length) return { asset, front, parapet: null };
    const profile = new T.Shape();
    profile.moveTo(-0.5, 0);
    for (const [px, py] of asset.profile)
      profile.lineTo(px / asset.width - 0.5, (asset.eaveY - py) / asset.eaveY);
    profile.lineTo(0.5, 0);
    profile.closePath();
    return {
      asset,
      front,
      parapet: geo(
        new T.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }),
      ),
    };
  }
  const photos = new Map(
    Object.entries({ ...photographs, ...residences }).map(([id, asset]) => [id, photograph(asset)]),
  );
  const cornerSide = photoMaterial(residences.corner.sideFilename);
  const mirroredSide = geo(pane.clone());
  const uv = mirroredSide.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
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
  const bellShape = new T.Shape();
  bellShape.moveTo(-0.5, 0);
  bellShape.lineTo(0.5, 0);
  bellShape.bezierCurveTo(0.46, 0.28, 0.2, 0.22, 0.2, 0.74);
  bellShape.quadraticCurveTo(0.18, 1.05, 0, 1.05);
  bellShape.quadraticCurveTo(-0.18, 1.05, -0.2, 0.74);
  bellShape.bezierCurveTo(-0.2, 0.22, -0.46, 0.28, -0.5, 0);
  const bell = geo(
    new T.ExtrudeGeometry(bellShape, {
      depth: 1,
      curveSegments: 5,
      bevelEnabled: false,
    }),
  );
  function building({
    x,
    z,
    yaw,
    width,
    height,
    depth,
    style,
    roof,
    corner,
    shop,
    residence,
  }: Building) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      brick = bricks[style];
    const photoKey = shop ?? residence;
    const photo = photoKey && photos.get(photoKey);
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
    part(
      cube,
      0,
      height / 2,
      0,
      width,
      height,
      depth,
      photo ? photo.asset.sideColor : brick,
    );
    if (corner) {
      add(
        residence === "corner" && corner < 0 ? mirroredSide : pane,
        x + corner * c * (width / 2 + 0.012),
        height / 2,
        z - corner * s * (width / 2 + 0.012),
        depth,
        height,
        1,
        "white",
        yaw + (corner * Math.PI) / 2,
        residence === "corner" ? cornerSide : front[style],
      );
    }
    if (photo) {
      const { asset, front, parapet } = photo;
      const base = asset.baseY ?? 0;
      const facadeHeight = (height - base) / (1 - asset.eaveY / asset.height);
      const crest = facadeHeight + base - height;
      if (asset.pitchedRoof) {
        part(
          pitched,
          0,
          height,
          -depth / 2,
          width,
          crest * 0.68,
          depth,
          "#604a41",
        );
      }
      if (parapet)
        part(parapet, 0, height, depth / 2 - 0.18, width, crest, 0.18, "#c8b296");
      if (residence === "corner")
        part(hip, 0, height, 0, width, 2.45, depth, "#515861");
      part(
        pane,
        0,
        base + facadeHeight / 2,
        depth / 2 + 0.014,
        width,
        facadeHeight,
        1,
        "white",
        front,
      );
      return;
    }
    part(
      pane,
      0,
      height / 2,
      depth / 2 + 0.012,
      width,
      height,
      1,
      "white",
      front[style],
    );
    if (roof !== 2)
      part(
        pitched,
        0,
        height,
        -depth / 2,
        width,
        2.6,
        depth,
        ["#635952", "#71584e", "#5a625f"][style % 3],
      );
    if (roof === 3) {
      part(bell, 0, height, depth / 2, width, 2.85, 0.22, brick);
      part(
        cube,
        0,
        height + 0.9,
        depth / 2 + 0.24,
        0.62,
        0.85,
        0.12,
        "#c9b798",
      );
      part(
        cube,
        0,
        height + 0.9,
        depth / 2 + 0.32,
        0.42,
        0.65,
        0.06,
        "#536566",
      );
    }
    part(cube, 0, height, depth / 2, width + 0.16, 0.19, 0.32, "#d9c8ac");
    for (let i = 0; i < (roof === 0 ? 4 : roof === 1 ? 1 : 0); i++) {
      const w = width * (0.82 - i * 0.18);
      part(cube, 0, height + 0.29 + i * 0.54, depth / 2, w, 0.58, 0.26, brick);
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
      height + (roof === 2 ? 1 : 1.9),
      -depth * 0.25,
      0.58,
      2,
      0.64,
      "#925d49",
    );
    if (roof === 2)
      part(
        cube,
        0,
        height + 0.18,
        0,
        width + 0.22,
        0.36,
        depth + 0.2,
        "#726351",
      );
    if (!shop) return;
    const ground = (height * 274) / 768;
    part(
      pane,
      0,
      ground / 2,
      depth / 2 + 0.026,
      width,
      ground,
      1,
      "white",
      shops.get(shop),
    );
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
        stripe % 2 ? "#ede0c4" : tenants[shop].wood,
      );
    }
  }
  return building;
}
