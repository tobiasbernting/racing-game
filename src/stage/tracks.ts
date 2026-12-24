import * as T from 'three';
import type { Car } from './model';

// Keep a rolling window of tracks in world space so the mirror and cars
// following another driver see the same marks without growing the mesh.
export function tyreTracks(scene: T.Scene) {
  const capacity = 1700;
  const geometry = new T.PlaneGeometry(0.225, 1).rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const marks = new T.InstancedMesh(geometry, material, capacity);
  marks.frustumCulled = false;
  marks.count = 0;
  marks.renderOrder = -2;
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(marks);
  const previous = new WeakMap<Car, { s: number; tyres: T.Vector3[] }>();
  let cursor = 0,
    lastTime = -1;
  const dummy = new T.Object3D();
  function clear(surface: number) {
    marks.count = cursor = 0;
    material.color.set([0x301b10, 0x44607c, 0x895324, 0x0a0a0c][surface]!);
    material.opacity = [0.18, 0.19, 0.22, 0.52][surface]!;
  }
  function update(c: Car, source: T.Group, surface: number) {
    const last = previous.get(c);
    if (c.speed < 2 || Math.abs(c.d) > 3.6 || (surface === 3 && Math.abs(c.slide) < 0.135 && c.accel > -9)) {
      previous.delete(c);
      return;
    }
    if (last && c.s - last.s < 0.68 && c.s >= last.s) return;
    const tyres = [-0.84, 0.84].map((x) =>
      new T.Vector3(x, 0.025, 1.31).applyQuaternion(source.quaternion).add(source.position),
    );
    if (last && c.s > last.s && c.s - last.s < 4) {
      tyres.forEach((point, j) => {
        const start = last.tyres[j]!;
        const delta = point.clone().sub(start);
        dummy.position.lerpVectors(start, point, 0.5);
        dummy.rotation.set(
          Math.atan2(delta.y, Math.hypot(delta.x, delta.z)),
          Math.atan2(-delta.x, -delta.z),
          0,
          'YXZ',
        );
        dummy.scale.set(1, 1, delta.length() + 0.045);
        dummy.updateMatrix();
        marks.setMatrixAt(cursor, dummy.matrix);
        cursor = (cursor + 1) % capacity;
        marks.count = Math.min(marks.count + 1, capacity);
      });
      marks.instanceMatrix.needsUpdate = true;
    }
    previous.set(c, { s: c.s, tyres });
  }
  function begin(showroom: boolean, c: Car, surface: number) {
    marks.visible = !showroom;
    if (showroom) return;
    if (c.time < lastTime) clear(surface);
    lastTime = c.time;
  }
  return { clear, begin, update };
}
