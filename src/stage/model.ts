export const surfaces = [
  {
    name: 'Grus',
    place: 'Bergslagen',
    road: 'gravel_road',
    land: 'grass_path_2',
    sky: 'alps_field',
    mu: 0.78,
    roll: 0.034,
  },
  {
    name: 'Snö',
    place: 'Jämtland',
    road: 'snow_02',
    land: 'snow_02',
    sky: 'snowy_hillside',
    mu: 0.45,
    roll: 0.047,
  },
  { name: 'Sand', place: 'Sahara', road: 'sand_01', land: 'sand_01', sky: 'rocky_ridge', mu: 0.61, roll: 0.087 },
  {
    name: 'Asfalt',
    place: 'Alperna',
    road: 'asphalt_02',
    land: 'rocky_terrain_02',
    sky: 'alps_field',
    mu: 1.09,
    roll: 0.015,
  },
];
export function random(seed: string) {
  let x = 2166136261;
  for (const c of seed) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b));
export const width = 3.45;
export function stage(seed: string) {
  const rng = random(seed),
    length = 1800 + 100 * Math.floor(rng() * 13);
  const notes: { at: number; turn: number; grade: number }[] = [];
  const path: { x: number; y: number; z: number; a: number; k: number; slope: number }[] = [];
  let x = 0,
    z = 0,
    a = 0,
    y = 0,
    slope = 0,
    end = 42,
    next = 42,
    start = 0,
    from = 0,
    to = 0;
  const phase = rng() * 6;
  for (let i = 0; i <= length; i++) {
    if (i === next && length - i > 112) {
      start = i;
      from = a;
      const sign = Math.abs(a) < 0.46 ? (rng() < 0.5 ? 1 : -1) : -Math.sign(a);
      to = clamp(a + sign * (0.39 + rng() * 1.31), -0.97, 0.97);
      end = i + 48 + Math.floor(rng() * 65);
      next = end + Math.floor(rng() ** 3 * 95);
      const k = (Math.abs(to - from) * Math.PI) / (2 * (end - i));
      notes.push({ at: i, turn: Math.sign(to - from), grade: clamp(Math.round(7 - k * 123), 1, 6) });
    }
    const last = a;
    a = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (i - start) / (end - start))));
    slope = 0.052 * Math.sin(i / 93 + phase) + 0.029 * Math.sin(i / 35 + phase) + 0.014 * Math.cos(i / 17);
    path.push({ x, y, z, a, slope, k: a - last });
    x += Math.sin(a);
    z -= Math.cos(a);
    y += slope;
  }
  function sample(s: number) {
    const i = clamp(Math.floor(s), 0, length - 1),
      p = path[i]!,
      q = path[i + 1]!,
      t = s - i;
    return {
      x: p.x + t * (q.x - p.x),
      y: p.y + t * p.slope,
      z: p.z + t * (q.z - p.z),
      a: p.a + t * (q.a - p.a),
      k: p.k,
      slope: p.slope,
    };
  }
  return { seed, length, notes, sample };
}
export type Stage = ReturnType<typeof stage>;
export const garage = () => ({
  credits: 1500,
  engine: 0,
  brakes: 0,
  suspension: 0,
  tyres: 0,
  bests: {} as Record<string, number>,
});
export type Setup = ReturnType<typeof garage>;
export const driver = () => ({
  s: 0,
  d: 0,
  heading: 0,
  speed: 0,
  side: 0,
  yaw: 0,
  steer: 0,
  rpm: 950,
  gear: 1,
  shift: 0,
  time: 0,
  accel: 0,
  penalty: 0,
});
export type Car = ReturnType<typeof driver>;
export function recover(c: Car) {
  Object.assign(c, driver(), { s: Math.max(0, c.s - 3), time: c.time + 5, penalty: c.penalty + 5 });
}
const ratios = [3.35, 2.24, 1.63, 1.29, 1.06, 0.88];
export function change(c: Car, delta: number) {
  const gear = clamp(c.gear + delta, 1, 6);
  if (!c.shift && gear !== c.gear && c.speed * ratios[gear - 1]! * 124 < 7900) {
    c.gear = gear;
    c.shift = 0.16;
  }
}
export type Input = { gas: number; brake: number; turn: number; hand: boolean; manual: boolean };
export const dt = 1 / 120;
// Dynamic bicycle model. Body axes point forward and right. Road position is
// arc length and signed normal offset, so a slide need not follow the bend.
export function step(c: Car, road: Stage, id: number, g: Setup, u: Input) {
  const p = road.sample(c.s),
    surface = surfaces[id]!,
    v = c.speed;
  const off = clamp((Math.abs(c.d) - width + 0.85) / 1.7, 0, 1);
  const match = [1, 2, 1, 3][id] === g.tyres;
  const mu = surface.mu * (match ? 1.13 : g.tyres === 0 ? 1 : 0.86) * (1 - off * (0.57 - 0.06 * g.suspension));
  const target = (u.turn * 0.55) / (1 + 0.002 * v * v);
  c.steer += clamp(target - c.steer, -1.62 * dt, 1.62 * dt);
  c.shift = Math.max(0, c.shift - dt);
  const ratio = ratios[c.gear - 1]!;
  c.rpm = Math.max(950, v * ratio * 124);
  if (!u.manual) change(c, c.rpm > 7080 ? 1 : c.rpm < 3550 ? -1 : 0);
  const torque = 295 * (1 + 0.09 * g.engine) * (1 - 0.33 * ((c.rpm - 4500) / 4000) ** 2);
  const drive = c.shift || c.rpm > 7750 ? 0 : ((torque * ratio * 4.25 * 0.91) / 0.33) * u.gas;
  const mass = 1260,
    weight = mass * 9.81;
  const brake = (u.brake * (0.8 + 0.08 * g.brakes) + Number(u.hand) * 0.31) * weight;
  const fx = clamp(drive - brake, -mu * weight, mu * weight);
  const load = clamp(0.55 - c.accel * 0.018, 0.34, 0.77);
  // Combined slip limits braking and turning on the same contact patch.
  const lateral = mu * weight * Math.sqrt(Math.max(0.09, 1 - (fx / (mu * weight)) ** 2));
  const slipF = c.steer - Math.atan2(c.side + 1.16 * c.yaw, Math.max(4, v));
  const slipR = -Math.atan2(c.side - 1.42 * c.yaw, Math.max(4, v));
  const front = lateral * load * Math.tanh(10 * slipF) * Math.min(1, v / 3);
  const rear = lateral * (1 - load) * Math.tanh(11 * slipR) * (u.hand ? 0.21 : 1);
  c.accel =
    (fx - 0.43 * v * v - front * Math.sin(c.steer)) / mass -
    9.81 * (p.slope * Math.cos(c.heading) + surface.roll + off * (0.14 - 0.02 * g.suspension)) -
    (u.gas ? 0 : 0.00012 * c.rpm);
  c.speed = clamp(v + (c.accel + c.yaw * c.side) * dt, 0, 68);
  c.side += ((front * Math.cos(c.steer) + rear) / mass - c.yaw * v) * dt;
  c.yaw += ((1.16 * front * Math.cos(c.steer) - 1.42 * rear) / 1680 - 0.65 * c.yaw) * dt;
  const damping = Math.min(1, v / 4);
  c.side *= damping;
  c.yaw *= damping;
  const ds = (v * Math.cos(c.heading) - c.side * Math.sin(c.heading)) / Math.max(0.5, 1 - p.k * c.d);
  c.d += (v * Math.sin(c.heading) + c.side * Math.cos(c.heading)) * dt;
  c.s = clamp(c.s + ds * dt, 0, road.length);
  c.heading += (c.yaw - ds * p.k) * dt;
  c.time += dt;
  if (Math.abs(c.d) > 6 || Math.abs(c.heading) > 1.65) recover(c);
}
