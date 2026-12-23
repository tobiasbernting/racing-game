import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function coupe() {
  const car = new T.Group();
  const paint = new T.MeshStandardMaterial({ color: 0xecebe6, metalness: 0.43, roughness: 0.27 });
  const glass = new T.MeshStandardMaterial({ color: 0x13202b, metalness: 0.66, roughness: 0.16 });
  const black = new T.MeshStandardMaterial({ color: 0x101215, roughness: 0.65 });
  const red = new T.MeshStandardMaterial({ color: 0xe53712, roughness: 0.28 });
  const lamp = new T.MeshStandardMaterial({ color: 0xb80000, emissive: 0xff1600, emissiveIntensity: 0.3 });
  const chrome = new T.MeshStandardMaterial({ color: 0xa9a9a9, metalness: 0.8, roughness: 0.25 });
  function add(parent: T.Group, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    mesh.castShadow = true;
    return mesh;
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, l: number, r = 0.014) {
    return add(car, new RoundedBoxGeometry(w, h, l, 2, r), m, x, y, z);
  }
  // Sections run from bonnet to tailgate. Each row defines height, half width and longitudinal offset.
  function shell(rows: number[][], m: T.Material) {
    const pos: number[] = [];
    for (const [i, row] of rows.entries()) {
      if (!i) continue;
      const [y, w, z] = row as [number, number, number],
        [h, b, t] = rows[i - 1] as [number, number, number];
      pos.push(-b, h, t, b, h, t, w, y, z, -b, h, t, w, y, z, -w, y, z);
      for (const s of [-1, 1])
        pos.push(s * b, h, t, s * w, y, z, s * w, 0.86, z, s * b, h, t, s * w, 0.86, z, s * b, 0.86, t);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    m.side = T.DoubleSide;
    add(car, geo, m, 0, 0, 0);
  }
  box(paint, 0, 0.634, 0, 1.81, 0.61, 4.12, 0.15);
  box(black, 0, 0.309, 0, 1.84, 0.1, 4.13);
  shell(
    [
      [0.87, 0.86, -2],
      [1.01, 0.875, -1],
      [1.03, 0.86, 1.78],
      [0.92, 0.86, 2.01],
    ],
    paint,
  );
  shell(
    [
      [0.987, 0.837, -1.02],
      [1.478, 0.68, -0.215],
      [1.48, 0.67, 1.04],
      [1.012, 0.81, 1.78],
    ],
    glass,
  );
  box(paint, 0, 1.49, 0.42, 1.405, 0.084, 1.36, 0.042);
  box(black, 0, 1.544, 0.04, 0.5, 0.08, 0.32, 0.04);
  box(paint, 0, 1.58, 0.08, 0.53, 0.05, 0.33, 0.025);
  box(black, 0, 0.57, -2.05, 1.22, 0.36, 0.065);
  box(black, 0, 0.71, 2.046, 1.73, 0.198, 0.046);
  for (let i = 0; i < 8; i++) box(black, 0, 1.067 + i * 0.046, 1.702 - i * 0.072, 1.24, 0.006, 0.009);
  box(red, 0, 0.923, 2.007, 1.665, 0.031, 0.058);
  box(black, 0, 0.397, 2.02, 1.72, 0.23, 0.12);
  box(red, 0, 1.41, 1.925, 1.94, 0.053, 0.31).rotation.x = -0.14;
  box(lamp, 0, 1.435, 1.153, 0.57, 0.036, 0.03);
  box(black, 0, 1.135, 1.62, 1.22, 0.024, 0.036);
  box(chrome, 0, 0.812, 2.068, 0.17, 0.036, 0.02);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffcf44';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 92px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SRT  274', 256, 88);
  add(
    car,
    new T.PlaneGeometry(0.5, 0.11),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas) }),
    0,
    0.567,
    2.078,
  );
  const wheels: T.Group[] = [];
  for (const s of [-1, 1]) {
    box(black, s * 0.59, 1.196, 1.89, 0.058, 0.4, 0.13).rotation.x = 0.31;
    box(black, s * 0.955, 1.41, 1.92, 0.035, 0.16, 0.337);
    box(paint, s * 0.76, 1.24, -0.606, 0.068, 0.963, 0.055).rotation.x = 1.025;
    box(paint, s * 0.755, 1.247, 1.385, 0.106, 0.855, 0.087).rotation.x = -1.016;
    box(black, s * 0.754, 1.243, 0.293, 0.074, 0.554, 0.123).rotation.z = s * 0.31;
    box(red, s * 0.992, 1.035, -0.687, 0.225, 0.117, 0.172, 0.05);
    box(black, s * 0.9, 0.38, 0, 0.115, 0.155, 1.89);
    box(red, s * 0.909, 0.536, 0.04, 0.032, 0.19, 2.88).rotation.x = -0.084;
    box(black, s * 0.914, 0.798, 0.24, 0.026, 0.041, 0.19);
    box(black, s * 0.907, 0.71, 0.348, 0.007, 0.572, 0.009);
    box(black, s * 0.907, 0.71, -0.716, 0.007, 0.572, 0.009);
    box(chrome, s * 0.592, 0.795, -2.032, 0.53, 0.155, 0.056);
    box(lamp, s * 0.587, 0.749, 2.073, 0.519, 0.042, 0.035);
    box(lamp, s * 0.678, 0.683, 2.073, 0.338, 0.036, 0.035);
    box(lamp, s * 0.817, 0.72, 2.078, 0.052, 0.11, 0.029);
    box(red, s * 0.705, 0.517, 2.063, 0.263, 0.034, 0.02);
    add(car, new T.CylinderGeometry(0.076, 0.076, 0.2, 24), chrome, s * 0.596, 0.312, 2.035).rotation.x =
      Math.PI / 2;
    add(car, new T.CircleGeometry(0.062, 24), black, s * 0.596, 0.312, 2.137);
    for (const z of [-1.16, 1.42]) {
      const wheel = new T.Group();
      wheel.position.set(s * 0.888, 0.34, z);
      car.add(wheel);
      wheels.push(wheel);
      box(paint, s * 0.867, 0.805, z, 0.3, 0.253, 0.933, 0.119);
      add(car, new T.TorusGeometry(0.383, 0.044, 8, 32, Math.PI), black, s * 0.991, 0.34, z).rotation.y =
        Math.PI / 2;
      box(black, s * 0.89, 0.226, z + 0.373, 0.25, 0.297, 0.035);
      add(wheel, new T.CylinderGeometry(0.34, 0.34, 0.254, 40), black, 0, 0, 0).rotation.z = Math.PI / 2;
      add(wheel, new T.TorusGeometry(0.221, 0.022, 8, 36), chrome, s * 0.128, 0, 0).rotation.y = Math.PI / 2;
      for (let j = 0; j < 7; j++)
        add(wheel, new T.BoxGeometry(0.035, 0.452, 0.026), paint, s * 0.127, 0, 0).rotation.x = (j * Math.PI) / 7;
    }
  }
  return { car, wheels, lamp };
}
