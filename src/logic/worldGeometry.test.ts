import test from 'node:test';
import assert from 'node:assert/strict';
import { ISLANDS } from '../data/worldSeed';
import { FEET_OFFSET, buildWalkMap, clampToWalkable, isWalkable, planPath, stepOnWalkable, type Point } from './worldGeometry';

const map = buildWalkMap(ISLANDS);
const standing = (id: string): Point => {
  const i = ISLANDS.find((x) => x.id === id)!;
  return { x: i.x, y: i.y + 12 + FEET_OFFSET };
};

/** Follows a path with the same step function the canvas uses. */
function walk(start: Point, target: Point) {
  let position = start;
  const path = planPath(map, start, target);
  let steps = 0;
  while (path.length && steps < 5000) {
    const dx = path[0].x - position.x;
    const dy = path[0].y - position.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      path.shift();
      continue;
    }
    position = stepOnWalkable(map, position, (dx / d) * 3, (dy / d) * 3);
    assert.ok(isWalkable(map, position), `left the walkable area at ${position.x},${position.y}`);
    steps++;
  }
  return position;
}

test('open sky is not walkable but island centres are', () => {
  assert.equal(isWalkable(map, { x: 280, y: -380 }), false);
  for (const island of ISLANDS) assert.equal(isWalkable(map, standing(island.id)), true, island.id);
});

test('holding a direction never walks off the world', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7]]) {
    let p = standing('aetherion_citadel');
    for (let i = 0; i < 2000; i++) {
      p = stepOnWalkable(map, p, dx * 3, dy * 3);
      assert.ok(isWalkable(map, p));
    }
  }
});

test('click-to-walk reaches every island from every other island', () => {
  for (const a of ISLANDS) {
    for (const b of ISLANDS) {
      const goal = standing(b.id);
      const end = walk(standing(a.id), goal);
      assert.ok(Math.hypot(end.x - goal.x, end.y - goal.y) < 5, `${a.id} -> ${b.id} ended ${end.x},${end.y}`);
    }
  }
});

test('a walk that starts in the middle of a bridge still arrives', () => {
  const a = ISLANDS.find((i) => i.id === 'dreamers_haven')!;
  const b = ISLANDS.find((i) => i.id === 'wonderland_whimsy')!;
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const goal = standing('jade_mist');
  const end = walk(middle, goal);
  assert.ok(Math.hypot(end.x - goal.x, end.y - goal.y) < 5);
});

test('targets and old saved positions in the sky are pulled back onto land', () => {
  const clamped = clampToWalkable(map, { x: 900, y: 900 });
  assert.ok(isWalkable(map, clamped));
});
