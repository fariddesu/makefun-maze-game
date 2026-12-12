// Progressive Cartographer's Folio state: fog-of-war discovery, sightline mapping,
// Ariadne breadcrumb trail, backtrack tracking, and dead-end ink annotations.

import { DIRS } from './config.js';
import { cellId } from './mazeGenerator.js';

export const VIS = {
  UNSEEN: 0,
  GLIMPSED: 1, // revealed via Helios Prism beam
  MAPPED: 2,   // directly seen / explored
};

export function createCartography(maze) {
  const total = maze.cols * maze.rows;
  return {
    visibility: new Uint8Array(total),
    visited: new Uint8Array(total),
    visitCount: new Uint16Array(total),
    deadEndMarks: new Set(),
    trail: [{ x: maze.start.x, y: maze.start.y }],
    mappedCount: 0,
    visitedCount: 0,
    steps: 0,
    backtracks: 0,
    totalCells: total,
  };
}

export function markCellVisibility(carto, maze, x, y, level) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return;
  const idx = cellId(x, y, maze.cols);
  if (carto.visibility[idx] < level) {
    if (carto.visibility[idx] === VIS.UNSEEN) carto.mappedCount++;
    carto.visibility[idx] = level;
  }
}

export function revealSightlines(carto, maze, x, y, maxRange = 4) {
  markCellVisibility(carto, maze, x, y, VIS.MAPPED);

  // Straight corridor sightlines in all 4 cardinal directions
  for (const dir of DIRS) {
    let cx = x;
    let cy = y;
    for (let step = 0; step < maxRange; step++) {
      const idx = cellId(cx, cy, maze.cols);
      if ((maze.walls[idx] & dir.bit) !== 0) break;
      cx += dir.dx;
      cy += dir.dy;
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) break;
      markCellVisibility(carto, maze, cx, cy, VIS.MAPPED);
    }
  }
}

export function recordPlayerStep(carto, maze, nx, ny, deadEndMap, isWarp = false) {
  const idx = cellId(nx, ny, maze.cols);
  const wasVisited = carto.visited[idx] === 1;

  carto.steps++;
  if (!wasVisited) {
    carto.visited[idx] = 1;
    carto.visitedCount++;
  } else if (!isWarp) {
    carto.backtracks++;
  }
  carto.visitCount[idx]++;
  carto.trail.push({ x: nx, y: ny, warp: isWarp });

  revealSightlines(carto, maze, nx, ny, 4);

  // Automatically ink a dead-end rune on the Folio when stepping into a cul-de-sac tip
  if (deadEndMap.isDeadEnd[idx] && deadEndMap.stepsToTip[idx] === 0) {
    carto.deadEndMarks.add(idx);
  }

  return { wasVisited, isBacktrack: wasVisited && !isWarp };
}

export function getMapCompletionPct(carto) {
  if (carto.totalCells <= 0) return 0;
  return Math.round((carto.mappedCount / carto.totalCells) * 100);
}
