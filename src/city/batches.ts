import * as T from "three";
export function createBatches(scene: T.Scene) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>(),
    textures = new Set<T.Texture>();
  const geo = <G extends T.BufferGeometry>(g: G) => {
    geometries.add(g);
    return g;
  };
  const material = (color: T.ColorRepresentation, map?: T.Texture) => {
    const m = new T.MeshLambertMaterial({ color, map: map ?? null });
    materials.add(m);
    if (map) textures.add(map);
    return m;
  };
  const cube = geo(new T.BoxGeometry()),
    pane = geo(new T.PlaneGeometry()),
    ball = geo(new T.IcosahedronGeometry(1, 1)),
    rod = geo(new T.CylinderGeometry(0.5, 0.5, 1, 8));
  const palette = material("white");
  type Batch = {
    g: T.BufferGeometry;
    m: T.Material;
    matrices: T.Matrix4[];
    colors: T.Color[];
  };
  const batches = new Map<string, Batch>(),
    obj = new T.Object3D();
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    ry = 0,
    m: T.Material = palette,
    rx = 0,
    rz = 0,
  ) {
    const key = g.uuid + m.uuid;
    let b = batches.get(key);
    if (!b) {
      b = { g, m, matrices: [], colors: [] };
      batches.set(key, b);
    }
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz, "YXZ");
    obj.updateMatrix();
    b.matrices.push(obj.matrix.clone());
    b.colors.push(new T.Color(color));
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) => add(cube, x, y, z, w, h, d, color);
  function flush() {
    for (const b of batches.values()) {
      const mesh = new T.InstancedMesh(b.g, b.m, b.matrices.length);
      b.matrices.forEach((mat, i) => {
        mesh.setMatrixAt(i, mat);
        mesh.setColorAt(i, b.colors[i]);
      });
      mesh.castShadow = b.g !== pane;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    batches.clear();
  }
  return {
    add,
    box,
    cube,
    pane,
    ball,
    rod,
    geo,
    material,
    palette,
    flush,
    dispose() {
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
export type Batches = ReturnType<typeof createBatches>;
