import { dt, clamp, driver, garage, hit, step, type Car, type Stage, type Panel } from './model.ts';

export const liveries = [
  { number: '14', paint: 0xffbb1d },
  { number: '08', paint: 0x16b8db },
  { number: '63', paint: 0xec344d },
];
export function grid() {
  return liveries.map((_, i) => ({ ...driver(), s: 6 + i * 6, d: i % 2 ? -1.35 : 1.35 }));
}
export const position = (player: Car, others: Car[]) => 1 + others.filter((o) => o.s >= player.s).length;
export const prize = (place: number) => [0, 650, 350, 150, 0][place] ?? 0;
const stock = garage();
function drive(c: Car, i: number, road: Stage, id: number, field: Car[]) {
  const v = c.speed;
  const look = road.sample(c.s + 6 + v * 0.23);
  const bend = Math.max(Math.abs(look.k), Math.abs(road.sample(c.s + v * 0.92).k));
  // Let a distant leader ease off a little without teleporting the field.
  const lead = clamp((c.s - field[0]!.s - 35) / 100, 0, 1);
  const limit = Math.min(28 + i * 2.15, Math.sqrt((13 + 2 * i) / Math.max(0.001, bend))) * (1 - 0.18 * lead);
  let lane = (i % 2 ? -1 : 1) * 1.17 + 0.28 * Math.sin(c.s / 44 + i);
  // Pick the open side before catching a slower car, and hold it while alongside.
  const blocker = field.find((o) => o !== c && o.s - c.s >= -4 && o.s - c.s < 15 && Math.abs(o.d - lane) < 2);
  if (blocker) lane = blocker.d > 0 ? -1.55 : 1.55;
  const error = look.a - road.sample(c.s).a - c.travel + (lane - c.d) * 0.078;
  step(c, road, id, stock, {
    manual: false,
    hand: false,
    turn: clamp(error * 3.4, -1, 1),
    gas: clamp((limit - v) * 0.4, 0, 0.68 + i * 0.085),
    brake: clamp((v - limit) * 0.32, 0, 0.92),
  });
}

// Axes use road metres (s,d). Test all four separating axes so a sliding
// car can catch another with its rear quarter even on a narrow bend.
type Axis = [number, number];
const dot = (a: Axis, b: Axis) => a[0] * b[0] + a[1] * b[1];
function axes(c: Car): [Axis, Axis] {
  const x = Math.cos(c.heading),
    y = Math.sin(c.heading);
  return [
    [x, y],
    [-y, x],
  ];
}
function radius(frame: [Axis, Axis], n: Axis) {
  return 2.08 * Math.abs(dot(frame[0], n)) + 0.94 * Math.abs(dot(frame[1], n));
}
function panel(frame: [Axis, Axis], direction: Axis): Panel {
  const forward = dot(frame[0], direction),
    side = dot(frame[1], direction);
  return Math.abs(forward) > Math.abs(side) ? (forward > 0 ? 'front' : 'rear') : side > 0 ? 'right' : 'left';
}
function velocity(c: Car): Axis {
  return [c.speed * Math.cos(c.travel), c.speed * Math.sin(c.travel)];
}
function impulse(c: Car, v: Axis, n: Axis, j: number) {
  const x = v[0] + j * n[0],
    y = v[1] + j * n[1];
  c.speed = clamp(Math.hypot(x, y), 0, 64);
  c.travel = clamp(Math.atan2(y, Math.max(3, x)), -0.8, 0.8);
  c.heading = c.travel + c.slide;
}
export function collide(a: Car, b: Car) {
  const delta: Axis = [b.s - a.s, b.d - a.d];
  if (Math.abs(delta[0]) > 4.6 || Math.abs(delta[1]) > 4.6) return;
  const fa = axes(a),
    fb = axes(b);
  let depth = Infinity,
    n: Axis = [0, 0];
  for (const axis of [...fa, ...fb]) {
    const separation = dot(axis, delta);
    const overlap = radius(fa, axis) + radius(fb, axis) - Math.abs(separation);
    if (overlap <= 0) return;
    if (overlap < depth) {
      depth = overlap;
      n = separation < 0 ? [-axis[0], -axis[1]] : axis;
    }
  }
  // Resolve overlap even when the cars are already moving apart.
  const push = (depth + 0.002) / 2;
  a.s -= n[0] * push;
  b.s += n[0] * push;
  // At the start line the forward car must absorb all remaining separation.
  const correction = Math.max(0, -a.s, -b.s);
  a.s += correction;
  b.s += correction;
  a.d -= n[1] * push;
  b.d += n[1] * push;
  const va = velocity(a),
    vb = velocity(b),
    closing = dot(va, n) - dot(vb, n);
  if (closing <= 0) return;
  const force = 0.63 * closing;
  impulse(a, va, n, -force);
  impulse(b, vb, n, force);
  if (closing < 0.65) return;
  const kick = Math.sign(n[1] || delta[1] || 1);
  hit(a, panel(fa, n), closing / 12, -kick, true);
  hit(b, panel(fb, [-n[0], -n[1]]), closing / 12, kick, true);
}
export function tickOpponents(player: Car, rivals: Car[], road: Stage, id: number) {
  const field = [player, ...rivals];
  for (const [i, c] of rivals.entries()) {
    if (c.s < road.length) drive(c, i, road, id, field);
    else {
      // Preserve the finish time and ranking while clearing the racing line.
      const distance = 24 + 12 * i - c.runout;
      c.runout += Math.min(distance, c.speed * dt);
      c.speed = Math.min(c.speed, Math.sqrt(Math.max(0, 20 * distance)));
      c.d += ((i % 2 ? -1 : 1) * 2.1 - c.d) * dt * 1.6;
      c.heading *= 1 - 3 * dt;
      c.slide *= 1 - 3 * dt;
      c.scrape = Math.max(0, c.scrape - dt);
      c.accel = -Math.min(9, c.speed);
    }
  }
  for (let i = 0; i < field.length; i++)
    for (let j = i + 1; j < field.length; j++) {
      const a = field[i]!,
        b = field[j]!;
      if (a.s < road.length && b.s < road.length) {
        collide(a, b);
        a.s = Math.min(road.length, a.s);
        b.s = Math.min(road.length, b.s);
      }
    }
}
