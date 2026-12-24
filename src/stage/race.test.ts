import { expect, test } from 'vitest';
import * as T from 'three';
import { damagedBody } from './damage';
import { driver, dt, garage, recover, stage, step, surfaces } from './model';
import { collide, grid, position, prize, tickOpponents } from './race';

test('rear impact transfers momentum and leaves matching damage through recovery', () => {
  const a = { ...driver(), speed: 26 },
    b = { ...driver(), s: 4, speed: 14 };
  collide(a, b);
  expect(b.s - a.s).toBeGreaterThan(4.15);
  expect(a.speed).toBeLessThan(26);
  expect(b.speed).toBeGreaterThan(14);
  expect(a.damage.front).toBeGreaterThan(0);
  expect(a.damage.front).toBe(b.damage.rear);
  expect(a.damage.rear + b.damage.front).toBe(0);
  expect(a.kick).toBe(-b.kick);
  expect(a.contact && b.contact).toBe(true);
  recover(a);
  expect(a.damage.front).toBe(b.damage.rear);
  expect(driver().damage.front).toBe(0);
  expect(grid()[0]!.damage.rear).toBe(0);
});
test('door contact, a near miss, and sliding into an adjacent lane', () => {
  const a = { ...driver(), speed: 21, travel: 0.23 },
    b = { ...driver(), speed: 20, d: 2.1 };
  collide(a, b);
  expect(a.scrape + b.scrape).toBe(0);
  a.heading = 0.3;
  collide(a, b);
  expect(a.damage.right).toBeGreaterThan(0);
  expect(b.damage.left).toBeGreaterThan(0);
  expect(a.travel).toBeLessThan(0.23);
  expect(b.travel).toBeGreaterThan(0);
});
test('the animation ends but the body stays dented until reset', () => {
  const road = stage('TEST'),
    g = garage();
  const c = { ...driver(), speed: 22, d: 5.24, travel: 0.38 };
  const u = { gas: 0, turn: 0, brake: 0, hand: false, manual: false };
  step(c, road, 0, g, u);
  expect(c.scrape).toBeGreaterThan(0);
  for (let i = 0; i < 1 / dt; i++) step(c, road, 0, g, u);
  expect(c.scrape).toBe(0);
  expect(c.damage.right).toBeGreaterThan(0);
  const body = new T.Group(),
    geo = new T.BoxGeometry(2, 1, 4).toNonIndexed();
  body.add(new T.Mesh(geo, new T.MeshStandardMaterial()));
  const update = damagedBody(body),
    points = geo.getAttribute('position'),
    before = points.array.slice();
  update(c.damage);
  for (let i = 0; i < points.count; i++) {
    if (before[i * 3]! > 0) expect(points.getX(i)).toBeLessThan(1);
    else expect(points.getX(i)).toBe(-1);
  }
  update(driver().damage);
  expect(points.array).toEqual(before);
});
for (const [id, surface] of surfaces.entries())
  test(surface.name + ' rivals complete the stage and keep their finishing order', () => {
    const player = driver(),
      rivals = grid(),
      route = stage('TEST');
    expect(position(player, rivals)).toBe(4);
    for (let i = 0; i < 130 / dt && rivals.some((o) => o.s < route.length); i++)
      tickOpponents(player, rivals, route, id);
    for (const r of rivals) {
      expect(r.s).toBe(route.length);
      expect(r.time).toBeGreaterThan(40);
    }
    expect(position(player, rivals)).toBe(4);
    expect(prize(1)).toBeGreaterThan(prize(4));
    const times = rivals.map((r) => r.time);
    tickOpponents(player, rivals, route, id);
    expect(rivals.map((r) => r.time)).toEqual(times);
    expect(rivals.every((r) => r.runout > 0)).toBe(true);
  });
test('a contact in the pack can be overtaken and a restart creates a clean field', () => {
  const player = { ...driver(), s: 20 },
    field = grid();
  expect(position(player, field)).toBe(1);
  player.s = 10;
  expect(position(player, field)).toBe(3);
  const road = stage('TEST'),
    setup = garage();
  const c = driver(),
    others = grid();
  for (let i = 0; i < 5 / dt; i++) {
    step(c, road, 0, setup, { gas: 1, brake: 0, turn: 0, hand: false, manual: false });
    tickOpponents(c, others, road, 0);
  }
  expect(c.damage.front).toBeGreaterThan(0);
  expect(others[0]!.damage.rear).toBeGreaterThan(0);
  expect(grid()[0]!.damage.rear).toBe(0);
});
