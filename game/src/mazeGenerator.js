// Procedural architectural maze generator with BFS par solver, shortcut cracks,
// Sun-Gate relays, collapsing tiles, sand sluices, and Astral Mirror portals.

import { DIRS } from './config.js';
import { createRng } from './random.js';

export function cellId(x, y, cols) {
  return y * cols + x;
}

export function edgeKey(ax, ay, bx, by) {
  if (ax < bx || (ax === bx && ay < by)) return `${ax},${ay}|${bx},${by}`;
  return `${bx},${by}|${ax},${ay}`;
}

export function hasWall(maze, x, y, dirBit) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return (maze.walls[y * maze.cols + x] & dirBit) !== 0;
}

export function openWall(maze, x, y, dir) {
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;
  maze.walls[y * maze.cols + x] &= ~dir.bit;
  maze.walls[ny * maze.cols + nx] &= ~dir.opp;
  return true;
}

export function computeDistanceMap(maze, startX, startY, respectLockedGate = false) {
  const total = maze.cols * maze.rows;
  const dist = new Int32Array(total).fill(-1);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const startIdx = cellId(startX, startY, maze.cols);
  dist[startIdx] = 0;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % maze.cols;
    const y = (idx - x) / maze.cols;

    for (const dir of DIRS) {
      if ((maze.walls[idx] & dir.bit) !== 0) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (respectLockedGate && maze.gateEdge && !maze.gateOpen) {
        if (edgeKey(x, y, nx, ny) === maze.gateEdge) continue;
      }
      const nIdx = cellId(nx, ny, maze.cols);
      if (dist[nIdx] !== -1) continue;
      dist[nIdx] = dist[idx] + 1;
      parent[nIdx] = idx;
      queue[tail++] = nIdx;
    }

    // Mirror warp adjacency when computing true optimal route
    const mirrorTarget = maze.mirrorLink.get(idx);
    if (mirrorTarget !== undefined && dist[mirrorTarget] === -1) {
      dist[mirrorTarget] = dist[idx] + 1;
      parent[mirrorTarget] = idx;
      queue[tail++] = mirrorTarget;
    }
  }

  return { dist, parent };
}

export function computeShortestPath(maze, sx, sy, tx, ty, respectLockedGate = false) {
  const { dist, parent } = computeDistanceMap(maze, sx, sy, respectLockedGate);
  const targetIdx = cellId(tx, ty, maze.cols);
  if (dist[targetIdx] === -1) return [];
  const path = [];
  let cur = targetIdx;
  while (cur !== -1) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

export function generateVaultMaze(wing, seed) {
  const rng = createRng(seed);
  const { cols, rows } = wing;
  const total = cols * rows;
  const walls = new Uint8Array(total).fill(15); // all N,E,S,W closed initially
  const visited = new Uint8Array(total);

  const start = { x: 0, y: Math.floor(rows / 2) };
  const startIdx = cellId(start.x, start.y, cols);
  visited[startIdx] = 1;

  // Growing-tree maze (75% newest = winding corridors, 25% random = rich branching junctions)
  const active = [startIdx];
  const maze = {
    cols,
    rows,
    seed,
    wing,
    walls,
    start,
    exit: { x: cols - 1, y: Math.floor(rows / 2) },
    crackedEdges: new Set(),
    breachedEdges: new Set(),
    shards: new Set(),
    collectedShards: new Set(),
    relays: [],
    gateEdge: null,
    gateCell: null,
    gateOpen: true,
    sluices: new Map(), // cellIdx -> dirKey ('N'|'E'|'S'|'W')
    fragileCells: new Set(),
    collapsedCells: new Set(),
    mirrors: [], // [{ pairId, a:{x,y}, b:{x,y}, color }]
    mirrorLink: new Map(),
    optimalPath: [],
    parSteps: 0,
    distFromExit: null,
  };

  while (active.length > 0) {
    const pickIdx = rng.next() < 0.78 ? active.length - 1 : rng.int(0, active.length - 1);
    const cur = active[pickIdx];
    const cx = cur % cols;
    const cy = (cur - cx) / cols;

    const candidates = [];
    for (const dir of DIRS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[cellId(nx, ny, cols)]) candidates.push(dir);
    }

    if (candidates.length === 0) {
      active.splice(pickIdx, 1);
    } else {
      const chosen = rng.pick(candidates);
      openWall(maze, cx, cy, chosen);
      const nIdx = cellId(cx + chosen.dx, cy + chosen.dy, cols);
      visited[nIdx] = 1;
      active.push(nIdx);
    }
  }

  // Pick Exit at the farthest reachable cell on the eastern half so the journey feels epic
  const fromStart = computeDistanceMap(maze, start.x, start.y);
  let bestExitIdx = cellId(cols - 1, Math.floor(rows / 2), cols);
  let bestScore = -1;
  for (let y = 0; y < rows; y++) {
    for (let x = Math.floor(cols * 0.65); x < cols; x++) {
      const idx = cellId(x, y, cols);
      const score = fromStart.dist[idx] + (x === cols - 1 ? 3 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestExitIdx = idx;
      }
    }
  }
  maze.exit = { x: bestExitIdx % cols, y: Math.floor(bestExitIdx / cols) };

  // Controlled braiding: open a small percentage of dead-ends to create loops while preserving real traps
  const allCells = [];
  for (let i = 0; i < total; i++) allCells.push(i);
  for (const idx of rng.shuffle(allCells)) {
    const x = idx % cols;
    const y = (idx - x) / cols;
    if ((x === start.x && y === start.y) || (x === maze.exit.x && y === maze.exit.y)) continue;
    let openCount = 0;
    const closedNeighbors = [];
    for (const dir of DIRS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if ((maze.walls[idx] & dir.bit) === 0) openCount++;
      else closedNeighbors.push(dir);
    }
    if (openCount === 1 && closedNeighbors.length > 0 && rng.next() < wing.braidRate) {
      openWall(maze, x, y, rng.pick(closedNeighbors));
    }
  }

  // Compute baseline path before special features
  const basePath = computeShortestPath(maze, start.x, start.y, maze.exit.x, maze.exit.y);
  const baseDistStart = computeDistanceMap(maze, start.x, start.y).dist;
  const reserved = new Set([cellId(start.x, start.y, cols), cellId(maze.exit.x, maze.exit.y, cols)]);

  // Place Sun-Gate near exit & Solar Relays on reachable side branches (Wings II+)
  if (wing.relayCount > 0 && basePath.length >= 6) {
    const gateStep = basePath[basePath.length - 2];
    const exitStep = basePath[basePath.length - 1];
    maze.gateEdge = edgeKey(gateStep.x, gateStep.y, exitStep.x, exitStep.y);
    maze.gateCell = { x: gateStep.x, y: gateStep.y };
    maze.gateOpen = false;
    reserved.add(cellId(gateStep.x, gateStep.y, cols));

    // Only place relays on cells reachable BEFORE the locked gate!
    const preGate = computeDistanceMap(maze, start.x, start.y, true).dist;
    const relayPool = [];
    for (let i = 0; i < total; i++) {
      if (reserved.has(i) || preGate[i] < 4) continue;
      relayPool.push({ idx: i, d: preGate[i] });
    }
    relayPool.sort((a, b) => b.d - a.d);
    const chosenRelays = rng.shuffle(relayPool.slice(0, Math.min(24, relayPool.length))).slice(0, wing.relayCount);
    for (let r = 0; r < chosenRelays.length; r++) {
      const idx = chosenRelays[r].idx;
      reserved.add(idx);
      maze.relays.push({
        id: r + 1,
        x: idx % cols,
        y: Math.floor(idx / cols),
        lit: false,
      });
    }
    if (maze.relays.length === 0) {
      maze.gateOpen = true;
      maze.gateEdge = null;
    }
  }

  // Place Cracked Masonry shortcut walls where breaching saves >= 5 steps!
  const wallCandidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = cellId(x, y, cols);
      for (const dir of [DIRS[1], DIRS[2]]) {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((maze.walls[idx] & dir.bit) === 0) continue;
        const nIdx = cellId(nx, ny, cols);
        const key = edgeKey(x, y, nx, ny);
        if (key === maze.gateEdge) continue;
        const gain = Math.abs(baseDistStart[idx] - baseDistStart[nIdx]);
        if (gain >= 5) wallCandidates.push({ key, gain });
      }
    }
  }
  wallCandidates.sort((a, b) => b.gain - a.gain);
  for (const cand of wallCandidates.slice(0, wing.crackedCount * 2)) {
    if (maze.crackedEdges.size >= wing.crackedCount) break;
    if (rng.next() < 0.75 || maze.crackedEdges.size < Math.ceil(wing.crackedCount / 2)) {
      maze.crackedEdges.add(cand.key);
    }
  }

  // Place Astral Mirror portal pairs (Wings IV+)
  if (wing.mirrorPairs > 0) {
    const mirrorPool = rng.shuffle(allCells.filter((i) => !reserved.has(i) && baseDistStart[i] >= 3));
    const mirrorColors = ['#2dd4bf', '#a78bfa'];
    for (let p = 0; p < wing.mirrorPairs && mirrorPool.length >= 2; p++) {
      const aIdx = mirrorPool.pop();
      // Find a distant partner
      let bPos = 0;
      let bestDist = -1;
      const ax = aIdx % cols;
      const ay = (aIdx - ax) / cols;
      for (let k = 0; k < Math.min(20, mirrorPool.length); k++) {
        const bx = mirrorPool[k] % cols;
        const by = Math.floor(mirrorPool[k] / cols);
        const manhattan = Math.abs(ax - bx) + Math.abs(ay - by);
        if (manhattan > bestDist) {
          bestDist = manhattan;
          bPos = k;
        }
      }
      const bIdx = mirrorPool.splice(bPos, 1)[0];
      reserved.add(aIdx);
      reserved.add(bIdx);
      const a = { x: ax, y: ay };
      const b = { x: bIdx % cols, y: Math.floor(bIdx / cols) };
      maze.mirrors.push({ pairId: p + 1, a, b, color: mirrorColors[p % mirrorColors.length] });
      maze.mirrorLink.set(aIdx, bIdx);
      maze.mirrorLink.set(bIdx, aIdx);
    }
  }

  // Place One-Way Sand Sluices along non-critical corridor tiles (Wings III+)
  const mainSet = new Set(basePath.map((p) => cellId(p.x, p.y, cols)));
  if (wing.sluiceCount > 0) {
    const pool = rng.shuffle(allCells.filter((i) => !reserved.has(i) && !mainSet.has(i)));
    for (const idx of pool) {
      if (maze.sluices.size >= wing.sluiceCount) break;
      const openDirs = DIRS.filter((d) => (maze.walls[idx] & d.bit) === 0);
      if (openDirs.length === 2) {
        maze.sluices.set(idx, rng.pick(openDirs).key);
        reserved.add(idx);
      }
    }
  }

  // Place Collapsing Flagstones on side corridors (Wings III+)
  if (wing.fragileCount > 0) {
    const pool = rng.shuffle(allCells.filter((i) => !reserved.has(i) && !mainSet.has(i)));
    for (const idx of pool.slice(0, wing.fragileCount)) {
      maze.fragileCells.add(idx);
      reserved.add(idx);
    }
  }

  // Place Solar Shards (+light pickups) strategically off the trivial line
  const shardPool = rng.shuffle(allCells.filter((i) => !reserved.has(i) && baseDistStart[i] >= 3));
  for (const idx of shardPool.slice(0, wing.shardCount)) {
    maze.shards.add(idx);
    reserved.add(idx);
  }

  refreshMazeRoutes(maze);
  return maze;
}

export function refreshMazeRoutes(maze) {
  maze.optimalPath = computeShortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, false);
  maze.parSteps = Math.max(1, maze.optimalPath.length - 1);
  maze.distFromExit = computeDistanceMap(maze, maze.exit.x, maze.exit.y, false).dist;
}
