import { expect, test } from 'vitest';
import {
  repair,
  repairCost,
  hit,
  targets,
  driver,
  garage,
  stage,
  step,
  dt,
  clamp,
  surfaces,
  recover,
  change,
} from './model';

const road = stage('TEST');
const idle = { gas: 0, turn: 0, brake: 0, manual: false, hand: false };
test('a code restores the profile, turns and finish', () => {
  const replay = stage('TEST');
  expect(replay.notes).toEqual(road.notes);
  expect(replay.sample(replay.length)).toEqual(road.sample(road.length));
  expect(stage('TEST2').notes).not.toEqual(road.notes);
});
test('routes progress forward with bounded grades and radii', () => {
  for (let i = 0; i < 80; i++) {
    const r = stage(String(i));
    let valid = true;
    for (let s = 1; s <= r.length; s++) {
      const p = r.sample(s);
      valid &&= p.z < r.sample(s - 1).z && Math.abs(p.slope) < 0.1 && Math.abs(p.k) < 0.057;
    }
    expect(valid).toBe(true);
  }
});
for (const [id, surface] of surfaces.entries()) {
  test(surface.name + ' can be driven from start to finish without a reset', () => {
    const c = driver(),
      g = garage();
    while (c.s < road.length && c.time < 300) {
      const error = road.sample(c.s + 6).a - road.sample(c.s).a - c.heading - 0.09 * c.d;
      step(c, road, id, g, { ...idle, gas: c.speed < 10 ? 0.6 : 0, turn: clamp(2 * error, -1, 1) });
    }
    expect(c.s).toBe(road.length);
    expect(c.penalty).toBe(0);
  });
}
function stop(id: number, tyres = 0, brakes = 0) {
  const c = driver(),
    g = { ...garage(), tyres, brakes };
  c.speed = 16;
  while (c.speed > 0 && c.time < 8) step(c, road, id, g, { ...idle, brake: 1 });
  expect(c.speed).toBe(0);
  return c.s;
}
test('braking distance reflects surface, compound and brake capacity', () => {
  expect(stop(1)).toBeGreaterThan(stop(0));
  expect(stop(1, 2)).toBeLessThan(stop(1));
  expect(stop(3, 3, 2)).toBeLessThan(stop(3, 3));
});
test('gear selection, shift delay, engine upgrades and recovery', () => {
  const launch = (engine: number) => {
    const c = driver(),
      g = { ...garage(), engine };
    for (let i = 0; i < 2 / dt; i++) step(c, road, 3, g, { ...idle, gas: 1, manual: true });
    return c;
  };
  const c = launch(3);
  expect(c.speed).toBeGreaterThan(launch(0).speed);
  change(c, 1);
  change(c, 1);
  expect(c.gear).toBe(2);
  recover(c);
  expect(c.time).toBeCloseTo(7);
  expect(c.penalty).toBe(5);
  expect(c.speed).toBe(0);
});
test('a controlled slide charges a single burst on release and the tail comes back in', () => {
  const c = driver(),
    g = garage();
  c.s = road.notes[0]!.at + 12;
  c.speed = 25;
  for (let i = 0; i < 51; i++) step(c, road, 0, g, { ...idle, turn: -1, hand: true, gas: 1 });
  expect(c.slide).toBeLessThan(-0.3);
  expect(c.charge).toBe(1);
  expect(c.boost).toBe(0);
  const normal = { ...c, charge: 0 };
  for (let i = 0; i < 40; i++) {
    step(c, road, 0, g, { ...idle, gas: 1 });
    step(normal, road, 0, g, { ...idle, gas: 1 });
  }
  expect(c.speed).toBeGreaterThan(normal.speed);
  expect(c.drifts).toBe(1);
  // A third of a second after releasing the handbrake, the rear is
  // still out. The driver has time to countersteer before it settles.
  expect(Math.abs(c.slide)).toBeGreaterThan(0.1);
  for (let i = 0; i < 80; i++) step(c, road, 0, g, idle);
  expect(Math.abs(c.slide)).toBeLessThan(0.05);
});
test('running wide drops the charge and costs momentum without a forced reset', () => {
  const c = driver();
  Object.assign(c, { speed: 25, d: 5.24, travel: 0.5, charge: 1 });
  step(c, road, 0, garage(), idle);
  expect(c.charge).toBe(0);
  expect(c.speed).toBeGreaterThan(10);
  expect(c.speed).toBeLessThan(20);
  expect(c.penalty).toBe(0);
  expect(c.travel).toBeLessThan(0);
  expect(c.drifts).toBe(0);
});
for (const [id, surface] of surfaces.entries()) {
  test(surface.name + ' gold is reachable with stock parts and digital steering', () => {
    const c = driver(),
      g = garage(),
      gold = targets(road, id)[0]!.time;
    // Sample a keyboard-style decision every 125 ms. No fractional inputs.
    let turn = 0,
      brake = 0;
    for (let i = 0; c.time < gold && c.s < road.length; i++) {
      if (i % 15 === 0) {
        const ahead = road.sample(c.s + c.speed * 0.36);
        const error = ahead.a - road.sample(c.s).a - c.travel - 0.06 * c.d;
        turn = Math.abs(error) > 0.064 ? Math.sign(error) : 0;
        brake = c.speed > Math.sqrt(19 / Math.abs(road.sample(c.s + c.speed * 0.46).k)) ? 1 : 0;
      }
      step(c, road, id, g, { ...idle, turn, gas: 1 - brake, brake });
    }
    expect(c.s).toBe(road.length);
    expect(c.time).toBeLessThan(gold);
  });
}

test('countersteering catches a loose rear sooner than coasting', () => {
  const g = garage();
  const coasting = { ...driver(), slide: 0.4, speed: 19 },
    catching = { ...coasting };
  for (let i = 0; i < 20; i++) {
    step(coasting, road, 0, g, idle);
    step(catching, road, 0, g, { ...idle, turn: -1 });
  }
  expect(Math.abs(catching.slide)).toBeLessThan(Math.abs(coasting.slide) * 0.6);
});
test('damage survives recovery, saving and another start, and a repair restores the car once', () => {
  const g = garage(),
    c = driver(g.damage);
  hit(c, 'front', 1, 1, true);
  recover(c);
  const loaded = JSON.parse(JSON.stringify(g));
  expect(driver(loaded.damage).damage.front).toBeCloseTo(0.8);
  const cost = repairCost(loaded);
  expect(cost).toBeGreaterThan(0);
  loaded.credits = cost - 1;
  expect(repair(loaded)).toBe(false);
  expect(repairCost(loaded)).toBe(cost);
  loaded.credits = cost + 55;
  expect(repair(loaded)).toBe(true);
  expect(loaded.damage).toEqual(driver().damage);
  expect(repair(loaded)).toBe(false);
  expect(loaded.credits).toBe(55);
});
test('even a wrecked car retains arcade acceleration, braking and steering', () => {
  const g = garage();
  const c = driver({ front: 1, rear: 1, left: 1, right: 1 }),
    base = driver();
  for (const car of [c, base]) {
    car.speed = 15;
    step(car, road, 3, g, { ...idle, gas: 1 });
  }
  expect(c.accel).toBeLessThan(base.accel);
  expect(c.accel).toBeGreaterThan(base.accel * 0.85);
  for (let i = 0; i < 12; i++) for (const car of [c, base]) step(car, road, 3, g, { ...idle, brake: 1, turn: 1 });
  expect(c.speed).toBeGreaterThan(base.speed);
  expect(c.yaw).toBeLessThan(base.yaw);
  expect(c.yaw).toBeGreaterThan(base.yaw * 0.85);
});
