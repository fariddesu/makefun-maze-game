// Instant-response grid movement with turn buffering, corner-assist, and mapped click-to-walk.

import { DIR_BY_KEY, DIRS } from './config.js';
import { VIS } from './cartography.js';
import { cellId, edgeKey } from './mazeGenerator.js';

export function createPlayer(startCell) {
  return {
    x: startCell.x,
    y: startCell.y,
    renderX: startCell.x,
    renderY: startCell.y,
    facingAngle: 0,
    facingKey: 'E',
    moveCooldown: 0,
    bufferedDir: null,
    bumpX: 0,
    bumpY: 0,
    bumpTimer: 0,
    stepPulse: 0,
    pathQueue: [],
  };
}

export function canTraverseStep(maze, x, y, dirKey) {
  const dir = DIR_BY_KEY[dirKey];
  if (!dir) return { ok: false, reason: 'invalid' };
  const idx = cellId(x, y, maze.cols);

  // One-way sand sluice check
  const sluiceDir = maze.sluices.get(idx);
  if (sluiceDir && sluiceDir !== dirKey) {
    return { ok: false, reason: 'sluice' };
  }

  if ((maze.walls[idx] & dir.bit) !== 0) {
    return { ok: false, reason: 'wall' };
  }

  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) {
    return { ok: false, reason: 'bounds' };
  }

  // Locked Brass Sun-Gate check
  if (maze.gateEdge && !maze.gateOpen && edgeKey(x, y, nx, ny) === maze.gateEdge) {
    return { ok: false, reason: 'gate' };
  }

  // Collapsed flagstone check
  if (maze.collapsedCells.has(cellId(nx, ny, maze.cols))) {
    return { ok: false, reason: 'collapsed' };
  }

  return { ok: true, nx, ny, dir };
}

export function findMappedWalkPath(maze, carto, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const total = maze.cols * maze.rows;
  const targetIdx = cellId(tx, ty, maze.cols);
  if (carto.visibility[targetIdx] === VIS.UNSEEN) return [];

  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const parentDir = new Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const startIdx = cellId(sx, sy, maze.cols);
  visited[startIdx] = 1;
  queue[tail++] = startIdx;

  while (head < tail) {
    const idx = queue[head++];
    if (idx === targetIdx) break;
    const x = idx % maze.cols;
    const y = (idx - x) / maze.cols;

    for (const d of DIRS) {
      const check = canTraverseStep(maze, x, y, d.key);
      if (!check.ok) continue;
      const nIdx = cellId(check.nx, check.ny, maze.cols);
      if (visited[nIdx] || carto.visibility[nIdx] === VIS.UNSEEN) continue;
      visited[nIdx] = 1;
      parent[nIdx] = idx;
      parentDir[nIdx] = d.key;
      queue[tail++] = nIdx;
    }
  }

  if (!visited[targetIdx]) return [];
  const dirs = [];
  let cur = targetIdx;
  while (cur !== startIdx && cur !== -1) {
    dirs.push(parentDir[cur]);
    cur = parent[cur];
  }
  dirs.reverse();
  return dirs;
}

export function updatePlayerInterpolation(player, dt) {
  const speed = 18.5; // crisp, zero-sluggishness visual snap
  const t = Math.min(1, dt * speed);
  player.renderX += (player.x - player.renderX) * t;
  player.renderY += (player.y - player.renderY) * t;
  if (Math.abs(player.x - player.renderX) < 0.004) player.renderX = player.x;
  if (Math.abs(player.y - player.renderY) < 0.004) player.renderY = player.y;

  if (player.moveCooldown > 0) player.moveCooldown = Math.max(0, player.moveCooldown - dt);
  if (player.bumpTimer > 0) player.bumpTimer = Math.max(0, player.bumpTimer - dt);
  if (player.stepPulse > 0) player.stepPulse = Math.max(0, player.stepPulse - dt * 4.5);
}
