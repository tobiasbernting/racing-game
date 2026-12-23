import { damagedBody } from './damage';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Build continuous panels across sections of the body. Each strip shares its
// normals along the length of the car, with separate surfaces at panel seams.
type Point = [number, number, number];
function panel(rows: Point[][], uv?: (x: number, y: number, z: number) => number[]) {
  const position: number[] = [],
    indices: number[] = [],
    coords: number[] = [];
  const cols = rows[0]!.length;
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      position.push(...p);
      if (uv) coords.push(...uv(...p));
      const n = i * cols + j;
      if (i && j) indices.push(n - cols - 1, n - 1, n, n - cols - 1, n, n - cols);
    }),
  );
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function decal(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function coupe(number = '27', color = 0xf5f6f7) {
  const car = new T.Group(),
    body = new T.Group();
  car.add(body);
  const metal = (color: number, metalness = 0.35, roughness = 0.32) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
  const paint = metal(color, 0.36, 0.23),
    glass = metal(0x152432, 0.81, 0.105),
    black = metal(0x11151c, 0.12, 0.52);
  const red = metal(0xf03c16),
    chrome = metal(0xc5cbd0, 0.83, 0.21),
    rubber = metal(0x141518, 0, 0.92),
    lens = metal(0x680910, 0.28, 0.18);
  const lamp = metal(0xdb0d10);
  lamp.emissive.set(0xff1000);
  lamp.emissiveIntensity = 0.38;
  const livery = paint.clone();
  // Stack both flanks on one atlas. Mirror the lettering only, keeping
  // the stripes and number panel at the same stations on both sides.
  livery.map = decal(2048, 1024, (c) => {
    for (const right of [false, true]) {
      c.save();
      if (right) c.translate(0, 512);
      c.fillStyle = '#f6f7f8';
      c.fillRect(0, 0, 2048, 512);
      c.fillStyle = '#12243a';
      c.beginPath();
      c.moveTo(0, 416);
      c.lineTo(1280, 260);
      c.lineTo(1930, 0);
      c.lineTo(2048, 0);
      c.lineTo(2048, 512);
      c.lineTo(0, 512);
      c.fill();
      c.fillStyle = '#ff471c';
      c.beginPath();
      c.moveTo(0, 465);
      c.lineTo(1190, 296);
      c.lineTo(1570, 0);
      c.lineTo(1710, 0);
      c.lineTo(1300, 360);
      c.lineTo(0, 510);
      c.fill();
      c.fillStyle = '#18202a';
      c.fillRect(766, 84, 290, 252);
      c.fillStyle = '#ff501c';
      c.fillRect(766, 84, 290, 38);
      if (right) {
        c.translate(1822, 0);
        c.scale(-1, 1);
      }
      c.fillStyle = 'white';
      c.font = 'bold 31px sans-serif';
      c.fillText('RALLY SS', 819, 115);
      c.font = 'italic 900 212px sans-serif';
      c.fillText(number, 770, 307);
      c.restore();
    }
  });
  function add(geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, parent = body) {
    const obj = new T.Mesh(geo, m);
    obj.position.set(x, y, z);
    parent.add(obj);
    obj.castShadow = true;
    return obj;
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, l: number, r = 0.008) {
    return add(new RoundedBoxGeometry(w, h, l, 2, r), m, x, y, z);
  }
  function rod(m: T.Material, start: Point, end: Point, r: number) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end),
      mid = a.clone().lerp(b, 0.5);
    const obj = add(new T.CylinderGeometry(r, r, a.distanceTo(b), 10), m, mid.x, mid.y, mid.z);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  }
  const axles = [-1.27, 1.31];
  const across = (n: number, point: (u: number) => Point) =>
    Array.from({ length: n + 1 }, (_, i) => point((i / n) * 2 - 1));
  const roof: Point[][] = [];
  // Rounded roof, windscreen and hatch, in longitudinal stations.
  const stations = [
    [-2.108, 0.79, 0.78, 0.825],
    [-1.95, 0.87, 0.845, 0.885],
    [-1.55, 0.873, 0.9, 0.94],
    [-1.08, 0.842, 0.965, 1.01],
    [-0.984, 0.833, 0.982, 1.025],
    [-0.38, 0.708, 1.366, 1.407],
    [-0.24, 0.684, 1.423, 1.468],
    [-0.095, 0.68, 1.443, 1.491],
    [0.44, 0.68, 1.452, 1.504],
    [0.88, 0.678, 1.432, 1.48],
    [1.04, 0.683, 1.41, 1.453],
    [1.19, 0.705, 1.36, 1.398],
    [1.71, 0.809, 1.055, 1.101],
    [1.79, 0.813, 1.025, 1.064],
    [2.014, 0.8, 0.966, 1.012],
    [2.085, 0.76, 0.884, 0.914],
  ] as const;
  for (const [z, w, h, crown] of stations) roof.push(across(24, (u) => [u * w, h + (crown - h) * (1 - u * u), z]));
  for (const [a, b, m] of [
    [0, 4, paint],
    [4, 6, glass],
    [6, 10, paint],
    [10, 13, glass],
    [13, 15, paint],
  ] as const)
    add(panel(roof.slice(a, b + 1)), m);
  // Station interpolation for the top edge of each door and the wheel flares.
  const left: Point[][] = [],
    right: Point[][] = [];
  for (let i = 0; i < 241; i++) {
    const z = -2.108 + ((2.085 + 2.108) * i) / 240;
    const j = Math.max(
      1,
      stations.findIndex((q) => q[0] >= z - 1e-8),
    );
    const a = stations[j - 1]!,
      b = stations[j]!,
      t = (z - a[0]) / (b[0] - a[0]);
    const top = a[2] + (b[2] - a[2]) * t,
      w = a[1] + (b[1] - a[1]) * t;
    const dist = Math.min(...axles.map((n) => Math.abs(n - z)));
    const flare = Math.exp(-((dist / 0.55) ** 4)),
      end = Math.max(0, Math.abs(z) - 1.81);
    const edge = 0.897 + 0.107 * flare - end * end * 1.35;
    const belt = Math.min(top - 0.007, 0.985 + z * 0.03);
    const arch = 0.29 + Math.sqrt(Math.max(0, 0.419 ** 2 - dist ** 2));
    for (const s of [-1, 1]) {
      const row: Point[] = [
        [s * w, top, z],
        [s * (edge - 0.046), belt, z],
        [s * (edge - 0.009), belt - 0.056, z],
        [s * edge, belt - 0.115, z],
        [s * (edge - 0.012), arch + (belt - 0.135 - arch) * 0.44, z],
        [s * (edge - 0.024), arch, z],
        [s * (edge - 0.083), arch - 0.017, z],
      ];
      (s === 1 ? right : left).push(row);
    }
  }
  for (const rows of [left, right]) {
    const side = Math.sign(rows[0]![0]![0]);
    add(
      panel(
        rows.map((r) => r.slice(1)),
        (_, y, z) => [0.5 + z / 4.22, (side < 0 ? 0.5 : 0) + (y - 0.25) / 1.6],
      ),
      livery,
    );
    for (const [start, end, m] of [
      [0, 65, paint],
      [65, 135, glass],
      [135, 141, black],
      [141, 201, glass],
      [201, 240, paint],
    ] as const) {
      add(panel(rows.slice(start, end + 1).map((r) => r.slice(0, 2))), m);
    }
    for (const j of [65, 201]) {
      const [a, b] = rows[j]!;
      rod(paint, a!, b!, 0.025);
    }
  }
  box(black, 0, 0.272, 0, 1.5, 0.12, 3.98, 0.058);
  box(paint, 0, 0.566, -2.015, 1.69, 0.55, 0.213, 0.09);
  box(black, 0, 0.491, -2.121, 1.22, 0.326, 0.04);
  box(black, 0, 0.244, -2.015, 1.82, 0.07, 0.29);
  box(paint, 0, 0.589, 1.986, 1.67, 0.67, 0.238, 0.085);
  box(black, 0, 0.771, 2.088, 1.622, 0.188, 0.052, 0.026);
  box(black, 0, 0.368, 2.032, 1.717, 0.232, 0.183, 0.058);
  box(red, 0, 0.27, 2.116, 1.56, 0.022, 0.03);
  for (let i = -3; i <= 3; i++) box(black, i * 0.127, 0.307, 2.078, 0.031, 0.153, 0.215).rotation.x = 0.29;
  box(black, 0, 0.587, 2.104, 0.597, 0.164, 0.019);
  const plate = decal(512, 110, (c) => {
    c.fillStyle = '#ffc132';
    c.fillRect(0, 0, 512, 110);
    c.fillStyle = '#101215';
    c.font = 'bold 97px monospace';
    c.textAlign = 'center';
    c.fillText('SRT ' + number + '4', 256, 89);
  });
  add(new T.PlaneGeometry(0.507, 0.11), new T.MeshStandardMaterial({ map: plate }), 0, 0.585, 2.115);
  const badge = decal(512, 128, (c) => {
    c.fillStyle = '#eee';
    c.font = 'italic 900 115px sans-serif';
    c.fillText('S R T', 55, 105);
  });
  add(
    new T.PlaneGeometry(0.228, 0.057),
    new T.MeshStandardMaterial({ map: badge, transparent: true }),
    0,
    0.767,
    2.117,
  );
  box(black, 0, 1.393, 1.972, 1.91, 0.042, 0.301, 0.02).rotation.x = -0.19;
  box(red, 0, 1.428, 2.11, 1.882, 0.021, 0.036);
  box(lamp, 0, 1.406, 1.171, 0.47, 0.026, 0.037);
  box(black, 0, 1.514, 0.088, 0.443, 0.071, 0.285, 0.03);
  box(paint, 0, 1.544, 0.103, 0.477, 0.047, 0.318, 0.023);
  rod(black, [0, 1.49, 0.72], [0, 1.836, 0.973], 0.006);
  rod(black, [-0.11, 1.091, 1.767], [0.51, 1.127, 1.664], 0.013);
  for (let i = 0; i < 7; i++) {
    const row = roof[11]!.map(([x, y, z], j): Point => {
      const [x2, y2, z2] = roof[12]![j]!,
        f = (i + 1) / 8;
      return [x + (x2 - x) * f, y + (y2 - y) * f + 0.003, z + (z2 - z) * f];
    });
    add(panel([row, row.map(([x, y, z]): Point => [x, y + 0.003, z])]), black);
  }
  const wheels: T.Group[] = [];
  for (const s of [-1, 1]) {
    box(black, s * 0.58, 1.21, 1.93, 0.041, 0.44, 0.121, 0.009).rotation.x = 0.3;
    box(black, s * 0.939, 1.399, 1.973, 0.029, 0.151, 0.343, 0.014);
    box(red, s * 0.949, 1.409, 1.972, 0.014, 0.026, 0.344);
    box(chrome, s * 0.592, 0.742, -2.114, 0.454, 0.104, 0.04, 0.019);
    box(black, s * 0.907, 0.266, 0, 0.148, 0.127, 1.84, 0.032);
    box(red, s * 0.943, 0.224, 0, 0.091, 0.022, 1.785);
    box(black, s * 0.886, 0.854, 0.172, 0.028, 0.034, 0.177);
    rod(black, [s * 0.835, 1.02, -0.711], [s * 0.981, 1.05, -0.682], 0.026);
    box(red, s * 1.009, 1.074, -0.679, 0.201, 0.106, 0.157, 0.052);
    box(glass, s * 1.008, 1.07, -0.599, 0.164, 0.078, 0.015);
    box(lens, s * 0.559, 0.776, 2.111, 0.497, 0.151, 0.043, 0.021);
    for (let i = 0; i < 2; i++)
      box(lamp, s * (0.555 + i * 0.024), 0.813 - i * 0.069, 2.135, 0.418 - i * 0.053, 0.019, 0.012);
    box(lamp, s * 0.773, 0.778, 2.134, 0.024, 0.094, 0.012);
    box(lens, s * 0.698, 0.514, 2.099, 0.196, 0.033, 0.021);
    add(new T.CylinderGeometry(0.075, 0.075, 0.195, 32), chrome, s * 0.57, 0.362, 2.059).rotation.x = Math.PI / 2;
    add(new T.CircleGeometry(0.066, 32), black, s * 0.57, 0.362, 2.158);
    for (const z of axles) {
      const wheel = new T.Group();
      wheel.position.set(s * 0.869, 0.34, z);
      car.add(wheel);
      wheels.push(wheel);
      box(black, s * 0.866, 0.24, z + 0.4, 0.244, 0.326, 0.024);
      add(new T.TorusGeometry(0.396, 0.023, 8, 48, Math.PI), black, s * 0.974, 0.298, z).rotation.y = Math.PI / 2;
      add(new T.CylinderGeometry(0.34, 0.34, 0.227, 48), rubber, 0, 0, 0, wheel).rotation.z = Math.PI / 2;
      add(new T.TorusGeometry(0.286, 0.052, 16, 48), rubber, s * 0.079, 0, 0, wheel).rotation.y = Math.PI / 2;
      add(new T.TorusGeometry(0.225, 0.017, 8, 48), paint, s * 0.124, 0, 0, wheel).rotation.y = Math.PI / 2;
      add(new T.CylinderGeometry(0.192, 0.192, 0.009, 36), chrome, s * 0.116, 0, 0, wheel).rotation.z =
        Math.PI / 2;
      for (let j = 0; j < 6; j++)
        add(new T.BoxGeometry(0.023, 0.445, 0.023), paint, s * 0.134, 0, 0, wheel).rotation.x = (j * Math.PI) / 6;
      add(new T.CylinderGeometry(0.055, 0.055, 0.036, 16), black, s * 0.145, 0, 0, wheel).rotation.z = Math.PI / 2;
    }
  }
  // Batch the fixed trim so the extra details don't each cost a draw call.
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const mesh of [...body.children] as T.Mesh<T.BufferGeometry, T.Material>[]) {
    mesh.updateMatrix();
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    geo.applyMatrix4(mesh.matrix);
    if (!(mesh.material as T.MeshStandardMaterial).map) geo.deleteAttribute('uv');
    if (!batches.has(mesh.material)) batches.set(mesh.material, []);
    batches.get(mesh.material)!.push(geo);
    body.remove(mesh);
  }
  for (const [material, geos] of batches) add(mergeGeometries(geos), material);
  return { car, body, wheels, lamp, damage: damagedBody(body) };
}
