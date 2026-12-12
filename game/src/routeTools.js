// Route-changing brass tools controlled via Keyboard (1/2/3/E) + Mouse (aim/click/right-click):
// 1. Breach Chisel — shatters cracked masonry or thin interior walls to carve new shortcuts.
// 2. Helios Prism  — fires a bouncing solar beam toward cursor to reveal fog & ignite Solar Relays.
// 3. Ariadne Pin   — drops a brass recall anchor and rewinds you out of traps along your thread.

import { DIRS } from './config.js';
import { VIS, markCellVisibility, revealSightlines } from './cartography.js';
import { analyzeDeadEnds } from './deadEndSense.js';
import { cellId, edgeKey, openWall, refreshMazeRoutes } from './mazeGenerator.js';

export function findBreachTarget(maze, playerCell, aimAngle, clickedWallDir = null) {
  const candidates = [];
  for (const dir of DIRS) {
    const nx = playerCell.x + dir.dx;
    const ny = playerCell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    const idx = cellId(playerCell.x, playerCell.y, maze.cols);
    if ((maze.walls[idx] & dir.bit) === 0) continue; // already open
    const key = edgeKey(playerCell.x, playerCell.y, nx, ny);
    if (key === maze.gateEdge && !maze.gateOpen) continue; // locked Sun-Gate requires Relay, not chisel
    const dirAngle = Math.atan2(dir.dy, dir.dx);
    let diff = Math.abs(dirAngle - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const isCracked = maze.crackedEdges.has(key);
    candidates.push({ dir, nx, ny, key, diff, isCracked });
  }
  if (candidates.length === 0) return null;

  if (clickedWallDir) {
    const exact = candidates.find((c) => c.dir.key === clickedWallDir);
    if (exact) return exact;
  }

  candidates.sort((a, b) => {
    const aBias = a.isCracked ? a.diff - 0.35 : a.diff;
    const bBias = b.isCracked ? b.diff - 0.35 : b.diff;
    return aBias - bBias;
  });
  return candidates[0];
}

export function applyBreachChisel(state, target) {
  if (!target) {
    return { ok: false, reason: 'Face or click an interior wall to breach.' };
  }
  if (state.charges.chisel <= 0) {
    return { ok: false, reason: 'No Breach Chisel charges left.' };
  }

  const { maze, player, carto } = state;
  openWall(maze, player.x, player.y, target.dir);
  maze.crackedEdges.delete(target.key);
  maze.breachedEdges.add(target.key);
  state.charges.chisel--;
  state.toolsUsed.chisel++;

  // Recompute dead-end topology & optimal route after carving a real shortcut!
  refreshMazeRoutes(maze);
  state.deadEndMap = analyzeDeadEnds(maze);
  carto.deadEndMarks.delete(cellId(player.x, player.y, maze.cols));
  revealSightlines(carto, maze, player.x, player.y, 4);

  const midX = player.x + target.dir.dx * 0.5;
  const midY = player.y + target.dir.dy * 0.5;
  return {
    ok: true,
    cracked: target.isCracked,
    midX,
    midY,
    label: target.isCracked ? 'SHORTCUT BREACHED!' : 'WALL SHATTERED!',
  };
}

export function castHeliosPrism(state, aimAngle) {
  if (state.charges.prism <= 0) {
    return { ok: false, reason: 'No Helios Prism charges left.' };
  }

  const { maze, carto, player } = state;
  state.charges.prism--;
  state.toolsUsed.prism++;

  // Raymarch in cell coordinates (center of player cell = x + 0.5, y + 0.5), up to 2 reflections
  let rx = player.x + 0.5;
  let ry = player.y + 0.5;
  let dx = Math.cos(aimAngle);
  let dy = Math.sin(aimAngle);
  if (Math.abs(dx) < 1e-4) dx = dx >= 0 ? 1e-4 : -1e-4;
  if (Math.abs(dy) < 1e-4) dy = dy >= 0 ? 1e-4 : -1e-4;

  const points = [{ x: rx, y: ry }];
  const revealedCells = [];
  const litRelays = [];
  let bouncesLeft = 2;
  let steps = 0;
  const maxSteps = 220;
  const stepSize = 0.08;

  while (steps < maxSteps) {
    steps++;
    const cx = Math.floor(rx);
    const cy = Math.floor(ry);
    const nx = rx + dx * stepSize;
    const ny = ry + dy * stepSize;
    const ncx = Math.floor(nx);
    const ncy = Math.floor(ny);

    if (cx >= 0 && cy >= 0 && cx < maze.cols && cy < maze.rows) {
      markCellVisibility(carto, maze, cx, cy, VIS.MAPPED);
      revealedCells.push({ x: cx, y: cy });
      // Also softly glimpse adjacent neighbors along beam so the Folio blooms visibly
      for (const d of DIRS) {
        if ((maze.walls[cellId(cx, cy, maze.cols)] & d.bit) === 0) {
          markCellVisibility(carto, maze, cx + d.dx, cy + d.dy, VIS.GLIMPSED);
        }
      }

      // Check Solar Relay ignition!
      for (const relay of maze.relays) {
        if (!relay.lit && relay.x === cx && relay.y === cy) {
          relay.lit = true;
          litRelays.push(relay);
        }
      }
    }

    // Check wall collision when crossing cell boundary
    let hitX = false;
    let hitY = false;

    if (ncx !== cx) {
      const dir = ncx > cx ? DIRS[1] : DIRS[3]; // E or W
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows || (maze.walls[cellId(cx, cy, maze.cols)] & dir.bit) !== 0) {
        hitX = true;
      }
    }
    if (ncy !== cy) {
      const dir = ncy > cy ? DIRS[2] : DIRS[0]; // S or N
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows || (maze.walls[cellId(cx, cy, maze.cols)] & dir.bit) !== 0) {
        hitY = true;
      }
    }

    if (hitX || hitY) {
      points.push({ x: rx, y: ry });
      if (bouncesLeft <= 0) break;
      bouncesLeft--;
      if (hitX) dx = -dx;
      if (hitY) dy = -dy;
      rx += dx * stepSize * 0.6;
      ry += dy * stepSize * 0.6;
    } else {
      rx = nx;
      ry = ny;
    }

    if (rx < 0.05 || ry < 0.05 || rx > maze.cols - 0.05 || ry > maze.rows - 0.05) {
      points.push({ x: Math.max(0.05, Math.min(maze.cols - 0.05, rx)), y: Math.max(0.05, Math.min(maze.rows - 0.05, ry)) });
      break;
    }
  }
  points.push({ x: rx, y: ry });

  // Open the Sun-Gate if all Solar Relays are now lit
  let gateUnlocked = false;
  if (!maze.gateOpen && maze.relays.length > 0 && maze.relays.every((r) => r.lit)) {
    maze.gateOpen = true;
    gateUnlocked = true;
  }

  state.activeBeams.push({
    points,
    life: 2.2,
    maxLife: 2.2,
  });

  return {
    ok: true,
    points,
    litRelays,
    gateUnlocked,
    revealedCount: revealedCells.length,
  };
}

export function triggerAriadnePin(state) {
  const { player, pin, carto, maze } = state;

  // If no pin placed yet: drop anchor at current junction
  if (!pin.active) {
    if (state.charges.pin <= 0) {
      return { ok: false, reason: 'No Ariadne Pin charges left.' };
    }
    state.charges.pin--;
    state.toolsUsed.pin++;
    pin.active = true;
    pin.x = player.x;
    pin.y = player.y;
    return { ok: true, mode: 'placed', x: pin.x, y: pin.y };
  }

  // If standing on the pin already, reclaim it cleanly
  if (player.x === pin.x && player.y === pin.y) {
    return { ok: false, reason: 'Move away first, then press E or Right-Click to rewind.' };
  }

  // Snap-rewind back to the brass pin without incurring backtrack solar drain!
  const from = { x: player.x, y: player.y };
  const to = { x: pin.x, y: pin.y };
  player.x = to.x;
  player.y = to.y;
  player.targetX = to.x;
  player.targetY = to.y;
  player.pathQueue = [];
  carto.trail.push({ x: to.x, y: to.y, warp: true });
  revealSightlines(carto, maze, to.x, to.y, 4);
  pin.active = false;

  state.rewindArcs.push({
    fromX: from.x + 0.5,
    fromY: from.y + 0.5,
    toX: to.x + 0.5,
    toY: to.y + 0.5,
    life: 0.75,
    maxLife: 0.75,
  });

  return { ok: true, mode: 'rewound', from, to };
}
