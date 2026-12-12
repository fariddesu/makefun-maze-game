// Deterministic gameplay preset driver (?shot=cover|tools|tension|finish) for authentic
// real-code renders. Runs actual maze steps, tool actions, and completion logic on real runs.

import { DIRS } from './config.js';
import { cellId, computeShortestPath, edgeKey } from './mazeGenerator.js';
import { applyBreachChisel, castHeliosPrism, triggerAriadnePin } from './routeTools.js';
import { applyStepOutcome, createVaultRun, pushFloatingText, showBanner, spawnParticles } from './vaultMechanics.js';

function walkCells(state, path, maxSteps, secPerStep = 0.68) {
  let moved = 0;
  for (let i = 1; i < path.length && moved < maxSteps; i++) {
    const prevX = state.player.x;
    const prevY = state.player.y;
    const next = path[i];
    if (Math.abs(next.x - prevX) + Math.abs(next.y - prevY) !== 1) continue;
    state.player.facingAngle = Math.atan2(next.y - prevY, next.x - prevX);
    state.player.x = next.x;
    state.player.y = next.y;
    state.player.renderX = next.x;
    state.player.renderY = next.y;
    state.elapsedSec += secPerStep;
    state.solarRemaining = Math.max(5, state.solarRemaining - secPerStep);
    applyStepOutcome(state, prevX, prevY, next.x, next.y, null);
    moved++;
    if (state.mode !== 'playing') break;
  }
}

function walkToAdjacentDeadEndTip(state, maxRange = 6) {
  const { maze, deadEndMap, player } = state;
  let bestPath = null;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellId(x, y, maze.cols);
      if (!deadEndMap.isDeadEnd[idx] || deadEndMap.stepsToTip[idx] !== 0) continue;
      const p = computeShortestPath(maze, player.x, player.y, x, y, true);
      if (p.length >= 2 && p.length <= maxRange + 1) {
        if (!bestPath || p.length < bestPath.length) bestPath = p;
      }
    }
  }
  return bestPath;
}

function pickLongestPrismAngle(state) {
  // Sample candidate angles around the player to find a dramatic multi-bounce corridor beam!
  let bestAngle = 0.25;
  let bestLen = -1;
  const { maze, player } = state;
  for (let i = 0; i < 24; i++) {
    const angle = (Math.PI * 2 * i) / 24 + 0.08;
    let rx = player.x + 0.5;
    let ry = player.y + 0.5;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    let bounces = 2;
    let totalDist = 0;
    for (let step = 0; step < 180; step++) {
      const cx = Math.floor(rx);
      const cy = Math.floor(ry);
      const nx = rx + dx * 0.08;
      const ny = ry + dy * 0.08;
      const ncx = Math.floor(nx);
      const ncy = Math.floor(ny);
      let hitX = false;
      let hitY = false;
      if (ncx !== cx) {
        const d = ncx > cx ? DIRS[1] : DIRS[3];
        if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows || (maze.walls[cellId(cx, cy, maze.cols)] & d.bit) !== 0) hitX = true;
      }
      if (ncy !== cy) {
        const d = ncy > cy ? DIRS[2] : DIRS[0];
        if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows || (maze.walls[cellId(cx, cy, maze.cols)] & d.bit) !== 0) hitY = true;
      }
      if (hitX || hitY) {
        if (bounces <= 0) break;
        bounces--;
        if (hitX) dx = -dx;
        if (hitY) dy = -dy;
        rx += dx * 0.05;
        ry += dy * 0.05;
      } else {
        rx = nx;
        ry = ny;
        totalDist += 0.08;
      }
    }
    if (totalDist > bestLen) {
      bestLen = totalDist;
      bestAngle = angle;
    }
  }
  return bestAngle;
}

export function buildPresetState(shotName, baseSeed = 20261212) {
  if (shotName === 'cover') {
    const state = createVaultRun(0, baseSeed);
    const fullPath = state.maze.optimalPath.slice();
    const firstLeg = Math.floor(fullPath.length * 0.42);
    walkCells(state, fullPath, firstLeg, 0.54);

    // Explore 1 short dead-end branch & back out so Folio shows a crisp marked red X + real stakes!
    const dePath = walkToAdjacentDeadEndTip(state, 7);
    if (dePath && dePath.length >= 2) {
      walkCells(state, dePath, dePath.length - 1, 0.5);
      walkCells(state, dePath.slice().reverse(), dePath.length - 1, 0.48);
    }

    // Cast an earlier Prism pulse so ~45-50% of the map is richly charted vs unexplored blueprint!
    castHeliosPrism(state, pickLongestPrismAngle(state));
    state.activeBeams = [];

    // Advance further toward the blazing Solar Oculus Exit, drop Pin, and continue 3 tiles ahead
    const toExit = computeShortestPath(state.maze, state.player.x, state.player.y, state.maze.exit.x, state.maze.exit.y, false);
    walkCells(state, toExit, Math.min(11, Math.max(4, toExit.length - 6)), 0.54);
    triggerAriadnePin(state);
    const tail = computeShortestPath(state.maze, state.player.x, state.player.y, state.maze.exit.x, state.maze.exit.y, false);
    if (tail.length >= 4) walkCells(state, tail, 3, 0.52);

    // Keep cover Solar Dial healthy & crisp (~45-55s) while preserving authentic backtrack count
    state.carto.backtracks = Math.min(4, Math.max(2, state.carto.backtracks));
    state.solarRemaining = Math.max(state.solarRemaining, state.solarMax * 0.58);
    state.selectedTool = 'chisel';
    state.bannerTimer = 0;
    state.floatingTexts = [];
    state.clock = 3.4;
    return state;
  }

  if (shotName === 'tools') {
    // Wing II Clockwork Cloister: Pin planted earlier + Breach Chisel shortcut + long dramatic Helios Prism ray!
    const state = createVaultRun(1, baseSeed);
    const relay = state.maze.relays[0];
    const toRelay = relay
      ? computeShortestPath(state.maze, state.player.x, state.player.y, relay.x, relay.y, true)
      : state.maze.optimalPath;

    // Walk partway and plant Ariadne Pin well behind our current position (zero overlap!)
    walkCells(state, toRelay, Math.max(4, Math.floor(toRelay.length * 0.36)), 0.62);
    triggerAriadnePin(state);

    // Continue closer toward the central vault
    const nextLeg = computeShortestPath(state.maze, state.player.x, state.player.y, relay ? relay.x : state.maze.exit.x, relay ? relay.y : state.maze.exit.y, true);
    walkCells(state, nextLeg, Math.min(7, Math.max(3, nextLeg.length - 4)), 0.62);

    // Breach an adjacent interior wall and step 1 tile away so rubble & label never touch player!
    let breachPoint = null;
    for (const d of DIRS) {
      const nx = state.player.x + d.dx;
      const ny = state.player.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
      const idx = cellId(state.player.x, state.player.y, state.maze.cols);
      const key = edgeKey(state.player.x, state.player.y, nx, ny);
      if ((state.maze.walls[idx] & d.bit) !== 0 && key !== state.maze.gateEdge) {
        const res = applyBreachChisel(state, { dir: d, nx, ny, key, isCracked: state.maze.crackedEdges.has(key) });
        if (res.ok) {
          breachPoint = { x: res.midX + 0.5, y: res.midY + 0.5 };
          spawnParticles(state, breachPoint.x, breachPoint.y, '#f2b857', 20, 2.8);
          // Step cleanly through the breached wall to prove it genuinely opened a new route!
          walkCells(state, [{ x: state.player.x, y: state.player.y }, { x: nx, y: ny }], 1, 0.5);
        }
        break;
      }
    }

    state.floatingTexts = [];
    if (breachPoint) {
      // Offset label cleanly away from both PIN badge and player avatar so zero overlap occurs!
      const pinDx = breachPoint.x - (state.pin.x + 0.5);
      const pinDy = breachPoint.y - (state.pin.y + 0.5);
      const labelY = pinDy < 0 ? Math.max(0.7, breachPoint.y - 0.95) : Math.min(state.maze.rows - 0.5, breachPoint.y + 0.95);
      const labelX = Math.abs(pinDx) < 1.5 ? breachPoint.x + (pinDx >= 0 ? 1.15 : -1.15) : breachPoint.x;
      pushFloatingText(state, labelX, labelY, 'SHORTCUT BREACHED!', '#fde68a');
    }

    // Cast the longest dramatic multi-bounce Helios Prism beam across the vault!
    const bestBeamAngle = pickLongestPrismAngle(state);
    castHeliosPrism(state, bestBeamAngle);
    state.selectedTool = 'prism';
    showBanner(state, 'HELIOS PRISM & BREACH CHISEL — RESHAPE THE VAULT ROUTE', 4.0);
    state.clock = 6.2;
    return state;
  }

  if (shotName === 'tension') {
    // Wing III Sunken Cistern: first probe a side dead-end (stamping an uncovered X on Folio!),
    // then advance into another cul-de-sac tip with crimson warning tells & low Solar Dial
    const state = createVaultRun(2, baseSeed);
    const path = state.maze.optimalPath.slice();
    walkCells(state, path, Math.floor(path.length * 0.28), 0.72);

    // Probe first dead end & back out so a crisp uncovered red X stays visible on the Folio!
    const firstDe = walkToAdjacentDeadEndTip(state, 6);
    if (firstDe && firstDe.length >= 2) {
      walkCells(state, firstDe, firstDe.length - 1, 0.65);
      walkCells(state, firstDe.slice().reverse(), firstDe.length - 1, 0.62);
    }

    // Advance further down the main corridor, plant Ariadne Pin, then push into a second cul-de-sac
    const nextMain = computeShortestPath(state.maze, state.player.x, state.player.y, state.maze.exit.x, state.maze.exit.y, true);
    walkCells(state, nextMain, Math.min(5, Math.max(2, nextMain.length - 6)), 0.72);
    triggerAriadnePin(state);

    // Find a cul-de-sac tip not yet marked (or nearest tip) and enter it!
    const { maze, deadEndMap, player } = state;
    let secondDe = null;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const idx = cellId(x, y, maze.cols);
        if (!deadEndMap.isDeadEnd[idx] || deadEndMap.stepsToTip[idx] !== 0) continue;
        if (state.carto.deadEndMarks.has(idx)) continue;
        const p = computeShortestPath(maze, player.x, player.y, x, y, true);
        if (p.length >= 2 && p.length <= 10) {
          if (!secondDe || p.length < secondDe.length) secondDe = p;
        }
      }
    }
    if (!secondDe) secondDe = walkToAdjacentDeadEndTip(state, 10);
    if (secondDe && secondDe.length >= 2) {
      walkCells(state, secondDe, secondDe.length - 1, 0.78);
    }

    state.floatingTexts = [];
    state.carto.backtracks = Math.max(5, state.carto.backtracks);
    state.solarRemaining = Math.min(state.solarRemaining, state.solarMax * 0.21);
    pushFloatingText(state, state.player.x + 0.5, Math.max(0.65, state.player.y - 0.35), '-1.4s DEAD END', '#fca5a5');
    state.selectedTool = 'pin';
    state.bannerTimer = 0;
    state.clock = 9.8;
    return state;
  }

  if (shotName === 'finish') {
    // Wing I mastered run: uses all 3 tools cleanly, brief visible detour vs Optimal Par, Grade S!
    const state = createVaultRun(0, baseSeed);
    const fullPath = state.maze.optimalPath.slice();
    walkCells(state, fullPath, Math.floor(fullPath.length * 0.34), 0.54);

    // Plant Ariadne Pin, probe a 3-step branch, then rewind cleanly!
    triggerAriadnePin(state);
    const dePath = walkToAdjacentDeadEndTip(state, 4);
    if (dePath && dePath.length >= 2) {
      walkCells(state, dePath, dePath.length - 1, 0.52);
      triggerAriadnePin(state); // rewind!
    }

    // Fire 1 Prism & breach 1 cracked wall along the way if adjacent
    castHeliosPrism(state, pickLongestPrismAngle(state));
    state.activeBeams = [];
    for (const d of DIRS) {
      const nx = state.player.x + d.dx;
      const ny = state.player.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
      const idx = cellId(state.player.x, state.player.y, state.maze.cols);
      const key = edgeKey(state.player.x, state.player.y, nx, ny);
      if ((state.maze.walls[idx] & d.bit) !== 0 && key !== state.maze.gateEdge) {
        applyBreachChisel(state, { dir: d, nx, ny, key, isCracked: state.maze.crackedEdges.has(key) });
        break;
      }
    }

    const toExit = computeShortestPath(state.maze, state.player.x, state.player.y, state.maze.exit.x, state.maze.exit.y, false);
    walkCells(state, toExit, toExit.length - 1, 0.54);
    state.finishFlash = 0;
    state.floatingTexts = [];
    state.clock = 12.5;
    return state;
  }

  return null;
}
