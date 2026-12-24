import { atmosphere, vergeTexture } from './atmosphere';
import { tyreTracks } from './tracks';
import * as T from 'three';
import { rearView } from './mirror';
import { liveries } from './race';
import { coupe } from './car';
import { driver, random, surfaces, width, type Stage, type Car } from './model';

function pine(snow: boolean) {
  const cvs = document.createElement('canvas');
  cvs.width = 384;
  cvs.height = 768;
  const ctx = cvs.getContext('2d')!,
    rng = random('spruce');
  ctx.fillStyle = '#372f27';
  ctx.fillRect(187, 30, 10, 738);
  // Irregular tiers of drooping boughs, with thinner branch tips and
  // snow resting on the upper side. Leave gaps between the tiers.
  for (let tier = 0; tier < 42; tier++) {
    const y = 645 - tier * 15.3;
    for (let j = 0; j < 9; j++) {
      const side = j % 2 ? 1 : -1;
      const length = (0.18 + 0.82 * rng()) * (19 + y * 0.246);
      const droop = length * (0.23 + 0.46 * rng());
      const tone = 13 + rng() * 17 + (side < 0 ? 4 : 0);
      ctx.lineCap = 'round';
      for (let d = 0; d < length; d += 1.2) {
        const u = d / length;
        const base = y + droop * (1 - (1 - u) ** 1.4);
        const x = 192 + d * side;
        const tip = (0.24 + rng()) * (1 - u * 0.76) * Math.min(32, y * 0.33);
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.lineTo(x + side * tip * 0.45, base + tip);
        ctx.strokeStyle = 'hsl(105 23% ' + (tone + rng() * 6) + '%)';
        ctx.lineWidth = 2 + rng() * 3;
        ctx.stroke();
        if (snow && rng() > 0.22) {
          ctx.beginPath();
          ctx.moveTo(x - 1, base - 1);
          ctx.lineTo(x + side * 4, base + tip * 0.33);
          ctx.lineWidth = 2 + rng() * 5;
          ctx.strokeStyle = 'hsl(210 22% ' + (tone + 50) + '%)';
          ctx.stroke();
        }
      }
    }
  }
  const tex = new T.CanvasTexture(cvs);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function world() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.08, 320);
  const renderer = new T.WebGLRenderer({ antialias: true });
  const tracks = tyreTracks(scene);
  const mirror = rearView(renderer, scene);
  const gl = renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info');
  const software = info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  renderer.setPixelRatio(software ? 0.65 : Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = T.PCFShadowMap;
  document.body.prepend(renderer.domElement);
  const sun = new T.DirectionalLight(0xffefd7, 2.13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.5, far: 130 });
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.00015;
  const fill = new T.HemisphereLight();
  scene.add(sun, sun.target, fill);
  const air = atmosphere(scene, sun, fill),
    grassMap = vergeTexture();
  const player = coupe(),
    { car } = player;
  const fleet: ReturnType<typeof coupe>[] = [];
  function prepareGrid() {
    if (fleet.length) return;
    for (const spec of liveries) {
      const model = coupe(spec.number, spec.paint);
      model.car.visible = false;
      scene.add(model.car);
      model.car.add(shadow.clone());
      fleet.push(model);
    }
  }
  scene.add(car);
  // Soft wheel spray in world space. Older particles stay behind as the car turns.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!,
    gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'white');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const soft = new T.CanvasTexture(canvas);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.35, 6.6),
    new T.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.065;
  car.add(shadow);
  // Each vehicle sheds its own plume. The particles retain their position
  // in the world and drift across the stage rather than following the car.
  const dust = Array.from({ length: 104 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: soft, transparent: true, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, born: -10, origin: new T.Vector3(), strength: 0, side: 0 };
  });
  let surfaceId = 0,
    particle = 0,
    lastDust = -1;
  function spray(c: Car, rivals: Car[]) {
    if (c.time < lastDust) {
      for (const puff of dust) puff.born = -10;
      lastDust = -1;
    }
    if (c.time - lastDust > 0.062) {
      lastDust = c.time;
      for (const [i, vehicle] of [c, ...rivals].entries()) {
        const source = i ? fleet[i - 1]!.car : car;
        const slip = Math.min(1, Math.abs(vehicle.side) / 5);
        if (!source.visible || vehicle.speed < 4 || Math.abs(vehicle.s - c.s) > 80) continue;
        if (surfaceId === 3 && slip < 0.62 && Math.abs(vehicle.d) < width) continue;
        for (const side of [-1, 1]) {
          const puff = dust[particle++ % dust.length]!;
          puff.born = c.time;
          puff.side = side;
          puff.strength = Math.min(1, vehicle.speed / 20) * (0.38 + slip * 0.5 + (surfaceId === 2 ? 0.18 : 0));
          puff.origin
            .set(side * 0.91, 0.15, 1.76)
            .applyQuaternion(source.quaternion)
            .add(source.position);
        }
      }
    }
    for (const { sprite, born, origin, strength, side } of dust) {
      const age = c.time - born;
      sprite.visible = age >= 0 && age < 0.85;
      if (!sprite.visible) continue;
      sprite.position.copy(origin);
      sprite.position.x += age * (air.gust.value + side * 0.49);
      sprite.position.y += age * (0.57 + strength);
      sprite.position.z += age * 0.8;
      sprite.scale.setScalar(0.36 + age * (2.4 + strength));
      sprite.material.opacity = strength * 0.64 * (1 - age / 0.85);
    }
  }
  let dirty = true;
  const loader = new T.TextureLoader(),
    cache = new Map<string, T.Texture>();
  function texture(name: string, sky = false) {
    if (!cache.has(name)) {
      const t = loader.load('./stage/' + name + '.jpg', () => {
        dirty = true;
      });
      t.colorSpace = T.SRGBColorSpace;
      if (sky) t.mapping = T.EquirectangularReflectionMapping;
      else {
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = 8;
      }
      cache.set(name, t);
    }
    return cache.get(name)!;
  }
  const strips: { geometry: T.BufferGeometry; row: number }[] = [];
  let terrain = new T.Group(),
    road: Stage;
  function build(stage: Stage, id: number) {
    dirty = true;
    strips.length = 0;
    scene.remove(terrain);
    terrain.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
      }
    });
    terrain = new T.Group();
    scene.add(terrain);
    road = stage;
    surfaceId = id;
    tracks.clear(id);
    for (const puff of dust) {
      puff.born = -10;
      puff.sprite.material.color.set(id === 1 || id === 3 ? 0xf8fdff : id === 2 ? 0xefcc9b : 0xaf8966);
    }
    const rng = random(stage.seed + 'land'),
      biome = surfaces[id]!,
      snow = id === 1,
      sand = id === 2;
    scene.background = texture(snow ? 'alps_field' : biome.sky, true);
    scene.environment = texture(biome.sky + '_env', true);
    scene.environmentIntensity = 0.58;
    air.setup(stage.seed, id);
    const phase = rng() * 33;
    function point(s: number, d: number) {
      const p = stage.sample(s),
        r = Math.abs(d),
        edge = Math.max(0, r - width);
      const height =
        Math.min(1, edge / 4) * (0.24 * Math.sin(s * 0.37 + d) + 0.22 * Math.cos(d * 2 + s * 0.29)) +
        Math.min(50, Math.max(0, edge - 2)) *
          (0.19 +
            0.15 * Math.sin(0.046 * s + phase + Math.sign(d) * 2) +
            (0.074 * Math.sin(d * 0.27 + s * 0.071) + 0.065 * Math.sin(s * 0.17)) / (1 + edge * 0.045));
      // Shared irregular shoulder vertices keep the road and verge stitched.
      if (r === width && id !== 3) d += 0.21 * Math.sin(s * 9.41 + d) + 0.16 * Math.sin(s * 0.76 - d);
      const offset = Math.min(1, 8 / (r || 1));
      return new T.Vector3(
        p.x + d * (1 + offset * (Math.cos(p.a) - 1)),
        p.y + height,
        p.z + d * Math.sin(p.a) * offset,
      );
    }
    const rEdge = (d: number) => (Math.abs(d) === width ? 0.64 : 1);
    function strip(ds: number[], map: T.Texture | null, tint: number, scale: number, rise = 0, roughness = 0.92) {
      const pos: number[] = [],
        uv: number[] = [],
        idx: number[] = [],
        colors: number[] = [];
      const cols = ds.length;
      for (let s = -40; s <= road.length + 80; s += 2) {
        for (const [j, d] of ds.entries()) {
          const v = point(s, d);
          pos.push(v.x, v.y + rise, v.z);
          uv.push(d / scale, s / scale);
          const tracks = Math.abs(Math.abs(d) - 0.91) < 0.34;
          const k =
            (0.89 + 0.065 * Math.sin(s * 0.18 + d) + 0.035 * rng()) *
            (tracks && rise === 0 && id !== 3 ? 0.78 : rEdge(d));
          colors.push(k, k, k);
          const n = pos.length / 3 - 1;
          if (j && s > -40) idx.push(n - cols - 1, n - cols, n, n - cols - 1, n, n - 1);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      strips.push({ geometry: geo, row: 6 * (cols - 1) });
      const mesh = new T.Mesh(
        geo,
        air.terrain(
          new T.MeshStandardMaterial({
            map,
            bumpMap: map,
            bumpScale: id === 3 ? 0.013 : 0.04,
            color: tint,
            vertexColors: true,
            side: T.DoubleSide,
            roughness,
          }),
        ),
      );
      mesh.receiveShadow = true;
      terrain.add(mesh);
    }
    strip(
      [-width, -3, -1.34, -1.16, -0.72, -0.53, 0.53, 0.72, 1.16, 1.34, 3, width],
      texture(biome.road),
      snow ? 0xc1cfdf : sand ? 0xeeb876 : 0xffffff,
      5,
      0,
      id === 3 ? 0.68 : 0.92,
    );
    const ground = texture(biome.land);
    for (const side of [-1, 1]) {
      strip(
        [width, 4, 5, 6, 8, 11, 15, 20, 28, 40, 58, 87, 130, 220, 380].map((n) => n * side).sort((a, b) => a - b),
        ground,
        sand ? 0xffdd9d : 0xffffff,
        9,
      );
      if (id === 3) strip([2.94 * side - 0.06, 2.94 * side + 0.06], null, 0xf5ebcc, 1, 0.018);
    }
    const dummy = new T.Object3D();
    function batch(geometry: T.BufferGeometry, material: T.Material, poses: T.Matrix4[]) {
      if (!poses.length) return;
      // Group roadside details spatially so distant sections can be culled.
      if (poses.length > 240) {
        for (let i = 0; i < poses.length; i += 240) batch(geometry, material, poses.slice(i, i + 240));
        return;
      }
      const group = new T.InstancedMesh(geometry, material, poses.length);
      poses.forEach((m, i) => group.setMatrixAt(i, m));
      group.castShadow =
        geometry instanceof T.PlaneGeometry ? material instanceof T.MeshBasicMaterial : poses.length < 220;
      group.receiveShadow = true;
      terrain.add(group);
    }
    function pose(p: T.Vector3, w: number, h: number, l: number, rot = 0) {
      dummy.position.copy(p);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, h, l);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    }
    const gravel: T.Matrix4[] = [],
      trees: T.Matrix4[] = [],
      rocks: T.Matrix4[] = [],
      posts: T.Matrix4[] = [],
      reflectors: T.Matrix4[] = [];
    for (let s = -16; s < road.length + 48; s += 2) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < 10; j++) {
          const r = 0.015 + rng() ** 3 * 0.13;
          const q = point(s + rng() * 2, side * (width + (rng() - 0.3) * (id === 3 ? 0.48 : 2)));
          gravel.push(pose(q, r * 1.6, r * 0.72, r, rng() * 6));
        }
        const p = point(s, side * (9 + rng() ** 2 * 53));
        if (!sand && rng() > 0.22 + 0.26 * Math.sin(s * 0.034)) {
          const h = 4 + rng() * 15;
          p.y += h * 0.4;
          const rot = rng() * Math.PI;
          trees.push(pose(p, h * 0.52, h, 1, rot), pose(p, h * 0.52, h, 1, rot + Math.PI / 2));
        } else {
          const h = 0.28 + 2.6 * rng() ** 3;
          rocks.push(pose(p, h * 1.3, h, h, rng() * 6));
        }
        if (s % 24 === 0) {
          const q = point(s, side * 4.25);
          q.y += 0.46;
          posts.push(pose(q, 0.107, 0.95, 0.107));
          q.y += 0.295;
          reflectors.push(pose(q, 0.119, 0.16, 0.119));
        }
      }
    }
    batch(
      new T.IcosahedronGeometry(1),
      new T.MeshStandardMaterial({ color: snow ? 0xb7c1ce : sand ? 0xb99163 : 0x968673 }),
      gravel,
    );
    const verge: T.Matrix4[] = [],
      blades = random(stage.seed + 'meadow');
    for (let s = -12; s < road.length + 35; s += 0.9) {
      for (const side of [-1, 1]) {
        if (blades() < (sand ? 0.94 : snow ? 0.96 : 0.26)) continue;
        const d = width + 0.28 + blades() ** 2 * 4.8;
        const root = point(s, side * d),
          h = 0.18 + blades() * 0.43;
        root.y += h * 0.32;
        const rotation = blades() * Math.PI;
        for (const angle of [rotation, rotation + Math.PI / 2]) verge.push(pose(root, 1.7 * h, h, 1, angle));
      }
    }
    batch(
      new T.PlaneGeometry(1, 1, 1, 4),
      air.foliage(
        new T.MeshLambertMaterial({
          map: grassMap,
          color: snow ? 0xe2e1cd : sand ? 0xffbe6e : 0xf7db92,
          alphaTest: 0.47,
          side: T.DoubleSide,
        }),
        true,
      ),
      verge,
    );
    if (trees.length)
      batch(
        new T.PlaneGeometry(1, 1, 1, 6),
        air.foliage(new T.MeshBasicMaterial({ map: fir[snow ? 1 : 0], side: T.DoubleSide, alphaTest: 0.47 })),
        trees,
      );
    batch(
      new T.DodecahedronGeometry(1, 0),
      new T.MeshStandardMaterial({
        map: texture('rocky_terrain_02'),
        bumpMap: texture('rocky_terrain_02'),
        bumpScale: 0.21,
        flatShading: true,
        color: snow ? 0xffffff : sand ? 0xffc59a : 0xcac1b2,
      }),
      rocks,
    );
    batch(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: 0xf3f2e7 }), posts);
    batch(new T.BoxGeometry(), new T.MeshBasicMaterial({ color: 0xee4511 }), reflectors);
    // A row of course pennants at the start and at marshal points.
    const pennants: T.Matrix4[] = [],
      poles: T.Matrix4[] = [];
    for (let s = 19; s < road.length; s += 270) {
      for (const side of [-1, 1]) {
        const base = point(s, side * 5.7);
        base.y += 1.94;
        poles.push(pose(base, 0.055, 4, 0.055));
        base.x += 0.87;
        base.y += 1.44;
        pennants.push(pose(base, 1.74, 0.81, 1));
      }
    }
    batch(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: 0x43484d }), poles);
    batch(new T.PlaneGeometry(1, 1, 16, 3), air.flag(), pennants);
    const finish = point(road.length, 0),
      angle = -road.sample(road.length).a;
    batch(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ color: 0x12171d }),
      [-1, 1].map((s) => {
        const p = point(road.length, 4 * s);
        p.y += 2;
        return pose(p, 0.25, 4, 0.25, angle);
      }),
    );
    const checks: T.Matrix4[][] = [[], []];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 24; i++) {
        const p = point(road.length, (i - 11.5) / 3);
        p.y = finish.y + 3.4 + j / 3;
        checks[(i + j) % 2]!.push(pose(p, 0.334, 0.334, 0.2, angle));
      }
    checks.forEach((ms, i) =>
      batch(new T.BoxGeometry(), new T.MeshBasicMaterial({ color: i ? 0xffffff : 0x111111 }), ms),
    );
  }
  const fir = [pine(false), pine(true)] as const;
  function resize() {
    dirty = true;
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  // Small fragments leave the impact face with part of the car's forward
  // velocity. Use the fixed-step impact age for gravity, including on slow frames.
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.026, 0.028, 0.16),
    new T.MeshBasicMaterial({ color: 0xffbc53 }),
    48,
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const fragment = new T.Object3D();
  function scatter(c: Car, age: number, origin: T.Group) {
    if (age >= 0.43 || c.impact < 0.3) return;
    const front = c.hitPanel === 'front',
      rear = c.hitPanel === 'rear';
    const side = c.hitPanel === 'left' ? -1 : c.hitPanel === 'right' ? 1 : 0;
    for (let i = 0; i < 12; i++) {
      const lateral = side || (i % 2) * 2 - 1;
      const vx = lateral * (1.8 + c.impact * (i % 5)),
        vy = 1.6 + Math.sin(i * 12) * 1.3;
      const vz = c.speed * 0.31 + Math.cos(i * 8) * 2;
      fragment.position.set(
        lateral * 0.85 + age * vx,
        0.46 + vy * age - 6 * age * age,
        (front ? -2 : rear ? 2 : Math.sin(i) * 1.6) + age * vz,
      );
      fragment.position.applyQuaternion(origin.quaternion).add(origin.position);
      fragment.scale.setScalar(1 - age / 0.43);
      fragment.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        new T.Vector3(vx, vy - 12 * age, vz).normalize().applyQuaternion(origin.quaternion),
      );
      fragment.updateMatrix();
      sparks.setMatrixAt(sparks.count++, fragment.matrix);
    }
  }
  // Render the same impact response on every chassis. The envelope is
  // driven by simulation time so pausing freezes the car mid-rebound.
  function poseVehicle(model: ReturnType<typeof coupe>, c: Car, braking: boolean) {
    const { car, body, lamp, wheels } = model;
    const p = road.sample(c.s + c.runout),
      a = p.a + c.heading;
    const age = 0.75 - c.scrape;
    const pulse = c.impact * (c.scrape / 0.75) ** 2;
    const recoil = pulse * Math.sin(age * 16);
    model.damage(c.damage);
    car.position.set(p.x + c.d * Math.cos(p.a), p.y, p.z + c.d * Math.sin(p.a));
    car.rotation.set(Math.atan(p.slope), -a, 0, 'YXZ');
    // Suspend the shell independently so all four tyres stay planted.
    body.rotation.set(c.accel * 0.0023, 0, T.MathUtils.clamp(c.yaw * c.speed * 0.0023, -0.068, 0.068));
    body.position.y = Math.min(1, c.speed / 20) * (surfaceId === 3 ? 0.002 : 0.009) * Math.sin(c.s * 1.25);
    lamp.emissiveIntensity = braking ? 3 : 0.27;
    wheels.forEach((w, i) =>
      w.rotation.set(-(c.s + c.runout) / 0.34, i % 2 ? 0 : -c.steer + c.slide * 0.65, 0, 'YXZ'),
    );

    car.rotation.y += c.kick * recoil * 0.53;
    car.rotation.z = c.kick * recoil * 0.32;
    car.position.y += Math.abs(recoil) * 0.38;
    body.rotation.x += recoil * 0.14;
    scatter(c, age, car);
    return { p, a, recoil };
  }
  function draw(
    c: Car,
    showroom: boolean,
    hood: boolean,
    braking: boolean,
    rivals: Car[],
    inspection?: { index: number; angle: number },
  ) {
    const focus = inspection?.index ? fleet[inspection.index - 1]! : player;
    if (inspection) {
      const selected = inspection.index ? rivals[inspection.index - 1]! : c;
      c = { ...driver(), damage: selected.damage };
    }
    player.car.visible = focus === player;
    const car = focus.car;
    for (const { geometry, row } of strips)
      geometry.setDrawRange(Math.max(0, Math.floor(c.s / 2) - 118) * row, 266 * row);
    dirty = false;
    tracks.begin(showroom, c, surfaceId);
    sparks.count = 0;
    const { p, a, recoil } = poseVehicle(focus, c, !showroom && braking);
    if (!showroom) tracks.update(c, car, surfaceId);
    fleet.forEach((model, i) => {
      if (model === focus) {
        model.car.visible = true;
        return;
      }
      const other = rivals[i];
      model.car.visible = !!other && !showroom;
      if (model.car.visible && other) {
        poseVehicle(model, other, other.accel < -2);
        if (other.s < road.length) tracks.update(other, model.car, surfaceId);
      }
    });
    sparks.instanceMatrix.needsUpdate = sparks.count > 0;
    camera.fov = inspection ? 62 : showroom ? 57 : 59 + Math.min(8, c.speed * 0.18) + Math.min(1, c.boost * 3) * 4;

    air.update(c.time, car.position);
    spray(c, showroom ? [] : rivals);
    const angle = inspection
      ? a + Math.PI + (inspection.angle * Math.PI) / 2 + 0.39
      : showroom
        ? a + 0.68
        : p.a + (hood ? c.heading : c.travel * 0.81 + c.slide * 0.16);
    const distance = showroom
      ? innerWidth < 700
        ? Math.max(6, 4.35 / camera.aspect)
        : 5
      : hood
        ? -0.87
        : Math.max(rivals.length ? 6.12 : 5.48, 2.95 / camera.aspect) + c.speed * 0.022;
    const height = showroom ? 1.64 : hood ? 1.34 : rivals.length ? 2.84 : 2.42;
    camera.position
      .copy(car.position)
      .add(new T.Vector3(-Math.sin(angle) * distance, height - distance * p.slope, Math.cos(angle) * distance));
    const look = showroom ? 0 : hood ? 20 : 9;
    camera.lookAt(
      car.position
        .clone()
        .add(
          new T.Vector3(
            Math.sin(angle) * look,
            (showroom ? 0.78 : hood ? 1 : 1.04) + look * p.slope,
            -Math.cos(angle) * look,
          ),
        ),
    );
    camera.rotateZ(recoil * c.kick * 0.044);
    camera.position.y += recoil * 0.13;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      showroom && innerWidth >= 700 ? -innerWidth * 0.18 : 0,
      showroom && innerWidth < 700 ? innerHeight * 0.302 : 0,
      innerWidth,
      innerHeight,
    );

    renderer.render(scene, camera);
    if (!showroom && rivals.length) mirror(car, p.a + c.travel * 0.8, p.slope);
  }
  return { build, draw, prepareGrid, dirty: () => dirty };
}
