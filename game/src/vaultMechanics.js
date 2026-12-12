// Run state lifecycle: Solar Dial stakes, wing mechanics (relays, sluices, collapsing tiles,
// Astral Mirrors, Eclipse Umbra sweep), particle bursts, and S+/S/A/B/C run grading.

import { WINGS } from './config.js';
import { createCartography, getMapCompletionPct, recordPlayerStep, revealSightlines } from './cartography.js';
import { analyzeDeadEnds, evaluateDeadEndFeel } from './deadEndSense.js';
import { cellId, generateVaultMaze } from './mazeGenerator.js';
import { createPlayer } from './playerMotion.js';
import { deriveWingSeed } from './random.js';

export function createVaultRun(wingIndex = 0, baseSeed = 20261212) {
  const safeWing = Math.max(0, Math.min(WINGS.length - 1, wingIndex));
  const wing = WINGS[safeWing];
  const seed = deriveWingSeed(baseSeed, safeWing);
  const maze = generateVaultMaze(wing, seed);
  const deadEndMap = analyzeDeadEnds(maze);
  const carto = createCartography(maze);
  const player = createPlayer(maze.start);

  // Reveal initial entrance & mark start visited
  const startIdx = cellId(maze.start.x, maze.start.y, maze.cols);
  carto.visited[startIdx] = 1;
  carto.visitedCount = 1;
  carto.visitCount[startIdx] = 1;
  revealSightlines(carto, maze, maze.start.x, maze.start.y, 4);

  const state = {
    mode: 'playing', // 'playing' | 'finished' | 'eclipsed'
    wingIndex: safeWing,
    baseSeed,
    wing,
    maze,
    deadEndMap,
    carto,
    player,
    selectedTool: 'chisel',
    charges: { ...wing.charges },
    toolsUsed: { chisel: 0, prism: 0, pin: 0 },
    pin: { active: false, x: 0, y: 0 },
    elapsedSec: 0,
    solarRemaining: wing.solarBudget,
    solarMax: wing.solarBudget,
    umbraCol: -1.4,
    deadEndSignal: evaluateDeadEndFeel(deadEndMap, maze, player.x, player.y),
    shardsFound: 0,
    activeBeams: [],
    rewindArcs: [],
    particles: [],
    floatingTexts: [],
    bannerText: `${wing.code}. ${wing.name} — ${wing.subtitle}`,
    bannerTimer: 4.5,
    finishFlash: 0,
    summary: null,
    clock: 0,
  };

  return state;
}

export function spawnParticles(state, wx, wy, color, count = 12, speed = 2.4) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (i % 3) * 0.21;
    const mag = speed * (0.45 + ((i * 37) % 10) / 14);
    state.particles.push({
      x: wx,
      y: wy,
      vx: Math.cos(a) * mag,
      vy: Math.sin(a) * mag,
      size: 2.5 + (i % 3) * 1.3,
      color,
      life: 0.55 + (i % 4) * 0.14,
      maxLife: 0.95,
    });
  }
}

export function pushFloatingText(state, wx, wy, text, color = '#fde68a') {
  // Prevent overlapping stacked labels (especially during rapid backtracking)
  const isBacktrack = text.includes('BACKTRACK');
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const existing = state.floatingTexts[i];
    const close = Math.hypot(existing.x - wx, existing.y - wy) < 1.8;
    if ((isBacktrack && existing.text.includes('BACKTRACK')) || close) {
      state.floatingTexts.splice(i, 1);
    }
  }
  state.floatingTexts.push({
    x: wx,
    y: wy,
    text,
    color,
    life: 1.45,
    maxLife: 1.45,
  });
}

export function showBanner(state, text, duration = 2.8) {
  state.bannerText = text;
  state.bannerTimer = duration;
}

export function applyStepOutcome(state, prevX, prevY, nx, ny, audio) {
  const { maze, carto, player } = state;

  // Collapsing flagstone triggers as you step OFF it!
  const prevIdx = cellId(prevX, prevY, maze.cols);
  if (maze.fragileCells.has(prevIdx) && !maze.collapsedCells.has(prevIdx)) {
    maze.collapsedCells.add(prevIdx);
    spawnParticles(state, prevX + 0.5, prevY + 0.5, '#8c7a6b', 10, 1.8);
    pushFloatingText(state, prevX + 0.5, prevY + 0.35, 'STONE COLLAPSED', '#fca5a5');
  }

  const stepMeta = recordPlayerStep(carto, maze, nx, ny, state.deadEndMap, false);
  const newIdx = cellId(nx, ny, maze.cols);

  // Wrong turns / backtracks visibly cost Solar Dial charge!
  if (stepMeta.isBacktrack) {
    state.solarRemaining = Math.max(0, state.solarRemaining - 1.4);
    pushFloatingText(state, nx + 0.5, ny + 0.25, '-1.4s BACKTRACK', '#f87171');
  }

  // Collect Solar Shard (+6s Solar Dial boost)
  if (maze.shards.has(newIdx) && !maze.collectedShards.has(newIdx)) {
    maze.collectedShards.add(newIdx);
    state.shardsFound++;
    state.solarRemaining = Math.min(state.solarMax, state.solarRemaining + 6);
    spawnParticles(state, nx + 0.5, ny + 0.5, '#fbbf24', 16, 2.8);
    pushFloatingText(state, nx + 0.5, ny + 0.2, '+6s SOLAR SHARD', '#fde68a');
    if (audio) audio.playShard();
  }

  // Stepping directly onto a Solar Relay also ignites it
  for (const relay of maze.relays) {
    if (!relay.lit && relay.x === nx && relay.y === ny) {
      relay.lit = true;
      spawnParticles(state, nx + 0.5, ny + 0.5, '#2dd4bf', 18, 3.0);
      if (maze.relays.every((r) => r.lit)) {
        maze.gateOpen = true;
        showBanner(state, 'SUN-GATE UNLOCKED — THE SOLAR OCULUS AWAITS!', 3.2);
        pushFloatingText(state, nx + 0.5, ny + 0.2, 'SUN-GATE OPEN!', '#5eead4');
      } else {
        showBanner(state, 'SOLAR RELAY LIT — IGNITE REMAINING RELAYS', 2.4);
      }
      if (audio) audio.playRelay();
    }
  }

  // Stepping onto an Astral Mirror warps to its twin archway
  const twinIdx = maze.mirrorLink.get(newIdx);
  if (twinIdx !== undefined) {
    const tx = twinIdx % maze.cols;
    const ty = Math.floor(twinIdx / maze.cols);
    player.x = tx;
    player.y = ty;
    player.renderX = tx;
    player.renderY = ty;
    player.pathQueue = [];
    carto.trail.push({ x: tx, y: ty, warp: true });
    revealSightlines(carto, maze, tx, ty, 4);
    spawnParticles(state, tx + 0.5, ty + 0.5, '#2dd4bf', 18, 3.2);
    pushFloatingText(state, tx + 0.5, ty + 0.2, 'ASTRAL WARP', '#5eead4');
    if (audio) audio.playRelay();
  }

  // Evaluate cul-de-sac feel at final player tile
  state.deadEndSignal = evaluateDeadEndFeel(state.deadEndMap, maze, player.x, player.y);
  if (audio) {
    audio.playStep(state.deadEndSignal.acousticDamp, stepMeta.isBacktrack);
    if (state.deadEndSignal.isTip) audio.playDeadEndWarn();
  }

  // Check Solar Oculus Exit victory!
  if (player.x === maze.exit.x && player.y === maze.exit.y) {
    completeVaultRun(state, audio);
  }
}

export function completeVaultRun(state, audio) {
  state.mode = 'finished';
  state.finishFlash = 1.0;
  state.player.pathQueue = [];
  state.floatingTexts = [];

  // Reveal entire vault at finish so the player can inspect their route vs optimal Par!
  const { maze, carto } = state;
  for (let i = 0; i < carto.visibility.length; i++) {
    if (carto.visibility[i] === 0) carto.visibility[i] = 1;
  }

  const ratio = carto.steps / Math.max(1, maze.parSteps);
  const solarPct = state.solarRemaining / Math.max(1, state.solarMax);
  // Strict Par discipline: S / S+ require meeting or beating Par (steps <= parSteps)!
  let grade = 'C';
  if (carto.steps <= maze.parSteps && carto.backtracks === 0 && solarPct >= 0.45) grade = 'S+';
  else if (carto.steps <= maze.parSteps && carto.backtracks <= 2 && solarPct >= 0.25) grade = 'S';
  else if (ratio <= 1.25 && solarPct >= 0.18) grade = 'A';
  else if (ratio <= 1.65) grade = 'B';

  state.summary = {
    grade,
    timeSec: state.elapsedSec,
    steps: carto.steps,
    parSteps: maze.parSteps,
    deltaSteps: carto.steps - maze.parSteps,
    backtracks: carto.backtracks,
    mapPct: getMapCompletionPct(carto),
    solarLeft: state.solarRemaining,
    breaches: state.toolsUsed.chisel,
    prisms: state.toolsUsed.prism,
    pins: state.toolsUsed.pin,
    shards: state.shardsFound,
    wingName: `${state.wing.code}. ${state.wing.name}`,
    hasNextWing: state.wingIndex < WINGS.length - 1,
  };

  spawnParticles(state, maze.exit.x + 0.5, maze.exit.y + 0.5, '#fbbf24', 36, 4.4);
  spawnParticles(state, maze.exit.x + 0.5, maze.exit.y + 0.5, '#2dd4bf', 24, 3.2);
  if (audio) audio.playVictory();
}

export function stepVaultTimers(state, dt, audio) {
  state.clock += dt;
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.finishFlash > 0) state.finishFlash = Math.max(0, state.finishFlash - dt * 1.4);

  // Update visual effects even on finish screen
  for (let i = state.activeBeams.length - 1; i >= 0; i--) {
    state.activeBeams[i].life -= dt;
    if (state.activeBeams[i].life <= 0) state.activeBeams.splice(i, 1);
  }
  for (let i = state.rewindArcs.length - 1; i >= 0; i--) {
    state.rewindArcs[i].life -= dt;
    if (state.rewindArcs[i].life <= 0) state.rewindArcs.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy *= 0.93;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const f = state.floatingTexts[i];
    f.y -= dt * 0.7;
    f.life -= dt;
    if (f.life <= 0) state.floatingTexts.splice(i, 1);
  }

  if (state.mode !== 'playing') return;

  state.elapsedSec += dt;
  let drainRate = 1.0;

  // Wing V Creeping Eclipse Umbra sweeps eastward
  if (state.wing.umbraSpeed > 0) {
    state.umbraCol += state.wing.umbraSpeed * dt;
    if (state.player.x + 0.5 < state.umbraCol) {
      drainRate = 4.2; // heavy drain if caught inside the Eclipse Umbra!
    }
  }

  state.solarRemaining = Math.max(0, state.solarRemaining - dt * drainRate);
  if (state.solarRemaining <= 0) {
    state.mode = 'eclipsed';
    state.player.pathQueue = [];
    if (audio) audio.playEclipseFail();
  }
}
