// Topological cul-de-sac analyzer that powers Solstice Vault's "dead end you can feel coming"
// environmental foreshadowing (floor grit, compass quiver, acoustic hollowing, subtle draft).

import { DIRS } from './config.js';
import { cellId } from './mazeGenerator.js';

export function analyzeDeadEnds(maze) {
  const { cols, rows, walls } = maze;
  const total = cols * rows;
  const degree = new Uint8Array(total);
  const pruned = new Uint8Array(total);
  const depthFromTip = new Int16Array(total).fill(-1);

  const protectedCells = new Set([
    cellId(maze.start.x, maze.start.y, cols),
    cellId(maze.exit.x, maze.exit.y, cols),
  ]);
  for (const r of maze.relays) {
    if (!r.lit) protectedCells.add(cellId(r.x, r.y, cols));
  }
  for (const m of maze.mirrors) {
    protectedCells.add(cellId(m.a.x, m.a.y, cols));
    protectedCells.add(cellId(m.b.x, m.b.y, cols));
  }

  const queue = [];
  for (let i = 0; i < total; i++) {
    let open = 0;
    for (const d of DIRS) {
      if ((walls[i] & d.bit) === 0) open++;
    }
    degree[i] = open;
    if (open <= 1 && !protectedCells.has(i)) {
      pruned[i] = 1;
      depthFromTip[i] = 0;
      queue.push(i);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % cols;
    const y = (idx - x) / cols;

    for (const d of DIRS) {
      if ((walls[idx] & d.bit) !== 0) continue;
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const nIdx = cellId(nx, ny, cols);
      if (pruned[nIdx] || protectedCells.has(nIdx)) continue;
      degree[nIdx] = Math.max(0, degree[nIdx] - 1);
      if (degree[nIdx] <= 1) {
        pruned[nIdx] = 1;
        depthFromTip[nIdx] = depthFromTip[idx] + 1;
        queue.push(nIdx);
      }
    }
  }

  return {
    isDeadEnd: pruned,
    stepsToTip: depthFromTip, // 0 = dead-end tip, 1 = one step before tip, 2 = two steps before tip
  };
}

export function evaluateDeadEndFeel(deadEndMap, maze, x, y) {
  const idx = cellId(x, y, maze.cols);
  if (!deadEndMap.isDeadEnd[idx]) {
    return {
      active: false,
      isTip: false,
      intensity: 0,
      stepsToTip: -1,
      cueText: '',
      compassJitter: 0,
      acousticDamp: 0,
    };
  }

  const stepsToTip = deadEndMap.stepsToTip[idx];
  const intensity = stepsToTip === 0 ? 1.0 : stepsToTip === 1 ? 0.72 : stepsToTip === 2 ? 0.45 : 0.25;
  const cueText =
    stepsToTip === 0
      ? 'DEAD END — TURN BACK OR BREACH'
      : stepsToTip === 1
        ? 'STAGNANT DRAFT — BLIND WALL AHEAD'
        : 'HOLLOW ECHO — CORRIDOR NARROWS';

  return {
    active: true,
    isTip: stepsToTip === 0,
    intensity,
    stepsToTip,
    cueText,
    compassJitter: intensity * 0.45,
    acousticDamp: intensity,
  };
}
