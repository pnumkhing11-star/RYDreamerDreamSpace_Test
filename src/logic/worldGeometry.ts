/**
 * Where the avatar may stand: island plateaus plus the bridges between them.
 * All points here are FOOT positions (the avatar's saved position is FEET_OFFSET above its feet).
 * Every region (ellipse or bridge capsule) is convex, which keeps path finding simple.
 * Buildings, trees and characters have no collision yet.
 */
import type { IslandDef } from '../data/worldSeed';

export interface Point {
  x: number;
  y: number;
}

export const FEET_OFFSET = 12;
export const BRIDGE_HALF_WIDTH = 11;

interface Region {
  contains: (p: Point) => boolean;
  nearest: (p: Point) => Point;
  /** Island ids whose centre can be reached in a straight line from anywhere in this region. */
  anchors: string[];
}

export interface WalkMap {
  regions: Region[];
  centres: Map<string, Point>;
  links: Map<string, string[]>;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Matches the grass ellipse drawn by the world canvas. */
function plateau(island: IslandDef) {
  return { cx: island.x, cy: island.y - 4, rx: island.width / 2 - 10, ry: island.height / 2 - 10 };
}

function islandRegion(island: IslandDef): Region {
  const { cx, cy, rx, ry } = plateau(island);
  const norm = (p: Point) => Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
  return {
    anchors: [island.id],
    contains: (p) => norm(p) <= 1,
    nearest: (p) => {
      const n = norm(p);
      if (n <= 1) return { ...p };
      const k = 0.985 / n;
      return { x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k };
    },
  };
}

function bridgeRegion(a: IslandDef, b: IslandDef): Region {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const onSegment = (p: Point): Point => {
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
    return { x: a.x + dx * t, y: a.y + dy * t };
  };
  return {
    anchors: [a.id, b.id],
    contains: (p) => distance(p, onSegment(p)) <= BRIDGE_HALF_WIDTH,
    nearest: (p) => {
      const s = onSegment(p);
      const d = distance(p, s);
      if (d <= BRIDGE_HALF_WIDTH) return { ...p };
      const k = (BRIDGE_HALF_WIDTH * 0.95) / d;
      return { x: s.x + (p.x - s.x) * k, y: s.y + (p.y - s.y) * k };
    },
  };
}

export function bridgePairs(islands: IslandDef[]): Array<[IslandDef, IslandDef]> {
  const byId = new Map(islands.map((i) => [i.id, i]));
  const seen = new Set<string>();
  const pairs: Array<[IslandDef, IslandDef]> = [];
  for (const island of islands) {
    for (const targetId of island.connectedBridges) {
      const target = byId.get(targetId);
      const key = [island.id, targetId].sort().join('|');
      if (!target || seen.has(key)) continue;
      seen.add(key);
      pairs.push([island, target]);
    }
  }
  return pairs;
}

export function buildWalkMap(islands: IslandDef[]): WalkMap {
  const pairs = bridgePairs(islands);
  const links = new Map<string, string[]>(islands.map((i) => [i.id, []]));
  for (const [a, b] of pairs) {
    links.get(a.id)!.push(b.id);
    links.get(b.id)!.push(a.id);
  }
  return {
    regions: [...islands.map(islandRegion), ...pairs.map(([a, b]) => bridgeRegion(a, b))],
    centres: new Map(islands.map((i) => [i.id, { x: i.x, y: i.y }])),
    links,
  };
}

export function isWalkable(map: WalkMap, p: Point): boolean {
  return map.regions.some((r) => r.contains(p));
}

export function clampToWalkable(map: WalkMap, p: Point): Point {
  if (isWalkable(map, p)) return { ...p };
  let best = p;
  let bestDistance = Infinity;
  for (const region of map.regions) {
    const candidate = region.nearest(p);
    const d = distance(p, candidate);
    if (d < bestDistance) {
      bestDistance = d;
      best = candidate;
    }
  }
  return best;
}

/** One movement step. At an edge the walker slides along it instead of leaving the walkable area. */
export function stepOnWalkable(map: WalkMap, from: Point, dx: number, dy: number): Point {
  for (const degrees of [0, 20, -20, 40, -40, 60, -60, 80, -80]) {
    const angle = (degrees * Math.PI) / 180;
    const scale = Math.cos(angle);
    const next = {
      x: from.x + (dx * Math.cos(angle) - dy * Math.sin(angle)) * scale,
      y: from.y + (dx * Math.sin(angle) + dy * Math.cos(angle)) * scale,
    };
    if (isWalkable(map, next)) return next;
  }
  return { ...from };
}

function isClearLine(map: WalkMap, a: Point, b: Point): boolean {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 4));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isWalkable(map, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false;
  }
  return true;
}

/** Waypoints (excluding the start) that lead to the walkable point nearest to the target. */
export function planPath(map: WalkMap, start: Point, target: Point): Point[] {
  const from = clampToWalkable(map, start);
  const to = clampToWalkable(map, target);
  if (isClearLine(map, from, to)) return [to];

  const anchorsOf = (p: Point) => new Set(map.regions.filter((r) => r.contains(p)).flatMap((r) => r.anchors));
  const startAnchors = anchorsOf(from);
  const goalAnchors = anchorsOf(to);

  // Dijkstra over island centres (there are only a handful).
  const cost = new Map<string, number>();
  const previous = new Map<string, string>();
  const open = new Set<string>();
  for (const id of startAnchors) {
    cost.set(id, distance(from, map.centres.get(id)!));
    open.add(id);
  }
  while (open.size) {
    const current = [...open].reduce((a, b) => (cost.get(a)! <= cost.get(b)! ? a : b));
    open.delete(current);
    for (const next of map.links.get(current) ?? []) {
      const total = cost.get(current)! + distance(map.centres.get(current)!, map.centres.get(next)!);
      if (total < (cost.get(next) ?? Infinity)) {
        cost.set(next, total);
        previous.set(next, current);
        open.add(next);
      }
    }
  }

  let end: string | undefined;
  let endCost = Infinity;
  for (const id of goalAnchors) {
    const total = (cost.get(id) ?? Infinity) + distance(map.centres.get(id)!, to);
    if (total < endCost) {
      endCost = total;
      end = id;
    }
  }
  if (!end) return [];

  const route: Point[] = [to];
  for (let id: string | undefined = end; id; id = previous.get(id)) {
    route.unshift({ ...map.centres.get(id)! });
  }

  // Skip waypoints whenever a later one is already in a straight walkable line.
  const smoothed: Point[] = [];
  let cursor = from;
  let index = 0;
  while (index < route.length) {
    let furthest = index;
    for (let j = route.length - 1; j > index; j--) {
      if (isClearLine(map, cursor, route[j])) {
        furthest = j;
        break;
      }
    }
    cursor = route[furthest];
    smoothed.push(cursor);
    index = furthest + 1;
  }
  return smoothed;
}
