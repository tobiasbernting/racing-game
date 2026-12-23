import { expect, test } from 'vitest';
import { driver, garage, stage, step, dt, clamp, surfaces, recover, change } from './model';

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
