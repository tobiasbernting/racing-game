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
const intact = () => ({ front: 0, rear: 0, left: 0, right: 0 });
export const garage = () => ({
  damage: intact(),
  credits: 1500,
  engine: 0,
  brakes: 0,
  suspension: 0,
  tyres: 0,
  bests: {} as Record<string, number>,
});
export type Setup = ReturnType<typeof garage>;
export const repairCost = (setup: Setup) =>
  Math.ceil(Object.values(setup.damage).reduce((a, b) => a + b, 0) * 100);
export function repair(setup: Setup) {
  const cost = repairCost(setup);
  if (!cost || cost > setup.credits) return false;
  setup.credits -= cost;
  setup.damage = intact();
  return true;
}
export const driver = (damage = intact()) => ({
  s: 0,
  runout: 0,
  d: 0,
  heading: 0,
  speed: 0,
  side: 0,
  travel: 0,
  slide: 0,
  charge: 0,
  boost: 0,
  drifts: 0,
  scrape: 0,
  impact: 0,
  kick: 0,
  contact: false,
  hitPanel: 'front' as Panel,
  damage,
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
export type Panel = 'front' | 'rear' | 'left' | 'right';
export function hit(c: Car, panel: Panel, strength: number, kick: number, contact: boolean) {
  c.scrape = 0.75;
  c.impact = clamp(strength, 0.25, 1);
  c.kick = kick;
  c.contact = contact;
  c.hitPanel = panel;
  c.damage[panel] = Math.min(1, c.damage[panel] + 0.22 + 0.58 * c.impact);
  c.boost = c.charge = 0;
}
export function recover(c: Car) {
  Object.assign(c, driver(), {
    s: Math.max(0, c.s - 3),
    time: c.time + 5,
    drifts: c.drifts,
    damage: c.damage,
    penalty: c.penalty + 5,
  });
}
const ratios = [3.35, 2.24, 1.63, 1.29, 1.06, 0.88];
export function change(c: Car, delta: number) {
  const gear = clamp(c.gear + delta, 1, 6);
  if (!c.shift && gear !== c.gear && c.speed * ratios[gear - 1]! * 124 < 7900) {
    c.gear = gear;
    c.shift = 0.095;
  }
}
export type Input = { gas: number; brake: number; turn: number; hand: boolean; manual: boolean };
export const dt = 1 / 120;
// Keep the direction of travel separate from the angle of the chassis. This lets
// the tail swing out without forcing the player to catch a spin at every apex.
export function step(c: Car, road: Stage, id: number, g: Setup, u: Input) {
  const p = road.sample(c.s),
    surface = surfaces[id]!,
    v = c.speed;
  const off = clamp((Math.abs(c.d) - width + 0.5) / 1.65, 0, 1);
  const match = [1, 2, 1, 3][id] === g.tyres;
  const grip = surface.mu * (match ? 1.13 : g.tyres === 0 ? 1 : 0.86);
  // The maximum loss on each system is small enough to finish the stage.
  const steeringLoss = 0.04 * (c.damage.left + c.damage.right);
  const traction = (0.72 + 0.33 * grip) * (1 - off * (0.32 - 0.055 * g.suspension));
  const moving = clamp(v / 7, 0, 1);
  const drift = u.hand && v > 7 && Math.abs(u.turn) > 0.12;
  const approach = (value: number, target: number, rate: number) =>
    value + (target - value) * (1 - Math.exp(-rate * dt));
  // Adapt main's steering lock and slip-angle assist (src/rally/car.ts)
  // to the stage's positive-right convention. Ease the help while turning.
  const wheel = 0.62 / (1 + v / 11);
  const slip = clamp((Math.abs(c.slide) - 0.2) / 0.2, 0, 1);
  const hold = Math.abs(u.turn) * (1 - slip * slip * (3 - 2 * slip));
  const assist = u.hand ? 0.5 : 1.3 * (1 - 0.75 * hold);
  const correction = clamp(c.slide * 0.4 * assist, -wheel * 0.48, wheel * 0.48);
  const steerGoal = u.turn * wheel - correction;
  const reversing = u.turn * c.slide < 0;
  const wheelRate = (reversing ? 4 : 2.9) * dt;
  c.steer += clamp(steerGoal - c.steer, -wheelRate, wheelRate);
  // Wheel angle includes countersteer. Preserve the momentum of the car
  // while the front wheels catch the slide.
  const input = clamp((c.steer + correction * 0.72) / wheel, -1, 1);
  const rate = Math.min(1.8, (1.54 / (1 + (v / 33) ** 2)) * traction) * (1 - steeringLoss);
  const target = rate * input * moving * (drift ? 1.32 : 1);
  c.yaw = approach(c.yaw, target, (reversing ? 12 : u.turn ? 8.5 : 7) * traction);
  const tail = input * moving * (drift ? 0.55 - 0.12 * grip : 0.12 - 0.06 * grip);
  const catchRate = (reversing ? 7 : 2.55 + grip * 1.25) * (1 - 0.07 * c.damage.rear);
  c.slide = approach(c.slide, tail, drift ? 6.5 : catchRate);
  c.side = -v * Math.sin(c.slide);

  c.boost = Math.max(0, c.boost - dt);
  c.scrape = Math.max(0, c.scrape - dt);
  if (off > 0) c.boost = 0;
  if (off > 0 || v < 7 || u.brake > 0.2) c.charge = 0;
  else if (
    drift &&
    Math.abs(c.slide) > 0.125 &&
    !c.boost &&
    Math.sign(input) === Math.sign(p.k) &&
    Math.abs(p.k) > 0.004
  ) {
    c.charge = Math.min(1, c.charge + dt / 0.29);
  } else if (!u.hand) {
    if (c.charge >= 1) {
      c.boost = 1.15;
      c.drifts++;
    }
    c.charge = 0;
  }

  c.shift = Math.max(0, c.shift - dt);
  const ratio = ratios[c.gear - 1]!;
  c.rpm = Math.max(950, v * ratio * 124);
  if (!u.manual) change(c, c.rpm > 7080 ? 1 : c.rpm < 4050 ? -1 : 0);
  const torque = 370 * (1 + 0.09 * g.engine) * (1 - 0.24 * ((c.rpm - 4500) / 4000) ** 2);
  const power = (torque * ratio * 4.25 * 0.91) / (0.33 * 1260);
  const drive = c.shift || c.rpm > 7750 ? 0 : Math.min(power, 11 * traction) * (1 + (c.boost ? 0.7 : 0)) * u.gas;
  const brakes = u.brake * (10 + g.brakes) * (0.65 + 0.42 * grip) + (u.hand ? (drift ? 3 : 7) : 0);
  const drag = 0.00135 * v * v + surface.roll * 9.81 + p.slope * 6 + (u.gas ? 0 : 1.75);
  const rough = off * (4 + v * 0.28) * (1 - g.suspension * 0.13);
  c.accel =
    drive * (1 - 0.08 * c.damage.front) -
    brakes * (1 - 0.07 * c.damage.rear) -
    drag -
    rough -
    Math.abs(input) * v * (drift ? 0.112 : 0.082);
  c.speed = clamp(v + c.accel * dt, 0, 64);

  const ds = (v * Math.cos(c.travel)) / Math.max(0.5, 1 - p.k * c.d);
  c.travel += (c.yaw - ds * p.k) * dt;
  c.travel *= Math.exp(-dt * ((1 - Math.abs(input)) * 0.64 + off * 2.5));
  c.travel = clamp(c.travel, -0.93, 0.93);
  c.d += v * Math.sin(c.travel) * dt;
  // A glancing impact costs momentum, but the stage keeps moving.
  if (Math.abs(c.d) > 5.25) {
    c.d = Math.sign(c.d) * 5.18;
    if (!c.scrape) {
      hit(c, c.d < 0 ? 'left' : 'right', (v * (0.3 + Math.abs(c.travel))) / 19, -Math.sign(c.d), false);
      c.speed *= 0.68;
    }
    c.travel = -Math.sign(c.d) * 0.16;
    c.yaw *= 0.3;
    c.slide *= 0.5;
    c.boost = 0;
  }
  c.heading = c.travel + c.slide;
  c.s = clamp(c.s + ds * dt, 0, road.length);
  c.time += dt;
}

// Set target times from the actual bends so a winding seed and a fast one
// reward comparable driving. Account for a standing start and loose surfaces.
export function targets(road: Stage, id: number) {
  const grip = surfaces[id]!.mu;
  let gold = 2.4;
  for (let s = 0; s < road.length; s += 5) {
    const turn = Math.abs(road.sample(s).k);
    gold += 5.65 / Math.min(35 + grip * 3, Math.sqrt((14 + grip * 7) / turn));
  }
  return [
    { label: 'Guld', time: gold, bonus: 600 },
    { label: 'Silver', time: gold * 1.22, bonus: 350 },
    { label: 'Brons', time: gold * 1.5, bonus: 150 },
  ];
}
