// Solstice Vault main entry: canvas scaling, unified Keyboard + Mouse controls,
// instant turn-buffered movement, tool activation, and 60fps animation loop.

import { DIR_BY_KEY, VIEWPORT, WINGS } from './config.js';
import { createAudioSynth } from './audioSynth.js';
import { renderCartographerFolio } from './folioRenderer.js';
import { renderHudAndOverlays } from './hudRenderer.js';
import { canTraverseStep, findMappedWalkPath, updatePlayerInterpolation } from './playerMotion.js';
import { applyBreachChisel, castHeliosPrism, findBreachTarget, triggerAriadnePin } from './routeTools.js';
import { buildPresetState } from './shotPresets.js';
import {
  applyStepOutcome,
  createVaultRun,
  pushFloatingText,
  showBanner,
  spawnParticles,
  stepVaultTimers,
} from './vaultMechanics.js';
import { computeVaultLayout, renderVaultWorld, screenToMazeCell } from './worldRenderer.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const audio = createAudioSynth();
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed')) || 20261212;

let state = shotParam ? buildPresetState(shotParam, seedParam) ?? createVaultRun(0, seedParam) : createVaultRun(0, seedParam);
let lastLayout = computeVaultLayout(state.maze);
let hitButtons = [];
let scaleState = { scale: 1, offX: 0, offY: 0 };

const heldKeys = new Set();
const mouse = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2, insideWorld: false };

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);

  const scale = Math.min(vw / VIEWPORT.width, vh / VIEWPORT.height);
  scaleState = {
    dpr,
    scale,
    offX: (vw - VIEWPORT.width * scale) / 2,
    offY: (vh - VIEWPORT.height * scale) / 2,
  };
}

function clientToLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left - scaleState.offX) / scaleState.scale,
    y: (clientY - rect.top - scaleState.offY) / scaleState.scale,
  };
}

function attemptStep(dirKey) {
  if (state.mode !== 'playing') return false;
  const { maze, player } = state;
  const dir = DIR_BY_KEY[dirKey];
  if (!dir) return false;

  player.facingKey = dirKey;
  player.facingAngle = Math.atan2(dir.dy, dir.dx);

  const check = canTraverseStep(maze, player.x, player.y, dirKey);
  if (!check.ok) {
    player.bumpX = dir.dx;
    player.bumpY = dir.dy;
    player.bumpTimer = 0.12;
    audio.playBump();
    if (check.reason === 'gate') {
      showBanner(state, 'SUN-GATE SEALED — LIGHT SOLAR RELAYS WITH HELIOS PRISM [2] OR STEP ON THEM', 2.8);
    } else if (check.reason === 'sluice') {
      showBanner(state, 'ONE-WAY SAND SLUICE — CANNOT REVERSE AGAINST THE CURRENT', 2.2);
    } else if (check.reason === 'collapsed') {
      showBanner(state, 'COLLAPSED FLAGSTONE — ROUTE SEALED BEHIND YOU', 2.2);
    }
    return false;
  }

  const prevX = player.x;
  const prevY = player.y;
  player.x = check.nx;
  player.y = check.ny;
  player.moveCooldown = 0.105; // brisk, instant-feeling continuous traversal
  player.stepPulse = 1.0;

  spawnParticles(state, prevX + 0.5, prevY + 0.5, 'rgba(217, 200, 166, 0.7)', 4, 1.1);
  applyStepOutcome(state, prevX, prevY, check.nx, check.ny, audio);
  if (state.mode === 'finished') {
    announce(`Vault cleared in ${state.summary.steps} steps, grade ${state.summary.grade}`);
  }
  return true;
}

function activateCurrentTool(aimAngle, clickedWallDir = null) {
  if (state.mode !== 'playing') return;
  audio.unlock();

  if (state.selectedTool === 'chisel') {
    const target = findBreachTarget(state.maze, state.player, aimAngle, clickedWallDir);
    const res = applyBreachChisel(state, target);
    if (res.ok) {
      spawnParticles(state, res.midX + 0.5, res.midY + 0.5, '#f2b857', 22, 3.2);
      pushFloatingText(state, res.midX + 0.5, res.midY + 0.25, res.label, '#fde68a');
      showBanner(state, 'WALL BREACHED — NEW SHORTCUT CARVED INTO THE VAULT', 2.4);
      audio.playBreach();
    } else {
      showBanner(state, res.reason, 2.0);
      audio.playBump();
    }
    return;
  }

  if (state.selectedTool === 'prism') {
    const res = castHeliosPrism(state, aimAngle);
    if (res.ok) {
      audio.playPrism();
      if (res.gateUnlocked) {
        showBanner(state, 'SOLAR RELAY IGNITED — SUN-GATE TO THE OCULUS IS NOW OPEN!', 3.2);
        pushFloatingText(state, state.player.x + 0.5, state.player.y + 0.15, 'SUN-GATE OPEN!', '#5eead4');
        audio.playRelay();
      } else if (res.litRelays.length > 0) {
        showBanner(state, 'SOLAR RELAY LIT BY PRISM BEAM!', 2.5);
        audio.playRelay();
      } else {
        pushFloatingText(state, state.player.x + 0.5, state.player.y + 0.2, `PRISM REVEALED ${res.revealedCount}`, '#fef08a');
      }
    } else {
      showBanner(state, res.reason, 2.0);
      audio.playBump();
    }
    return;
  }

  if (state.selectedTool === 'pin') {
    invokePinAction();
  }
}

function invokePinAction() {
  if (state.mode !== 'playing') return;
  const res = triggerAriadnePin(state);
  if (!res.ok) {
    showBanner(state, res.reason, 2.0);
    audio.playBump();
    return;
  }
  if (res.mode === 'placed') {
    spawnParticles(state, res.x + 0.5, res.y + 0.5, '#f59e0b', 14, 2.2);
    pushFloatingText(state, res.x + 0.5, res.y + 0.2, 'ARIADNE PIN SET', '#fde68a');
    showBanner(state, 'ARIADNE PIN PLANTED — PRESS [E] OR RIGHT-CLICK TO REWIND HERE', 2.6);
    audio.playPin(false);
  } else {
    spawnParticles(state, res.to.x + 0.5, res.to.y + 0.5, '#f43f5e', 18, 2.8);
    pushFloatingText(state, res.to.x + 0.5, res.to.y + 0.2, 'REWOUND TO PIN!', '#fda4af');
    audio.playPin(true);
  }
}

function handleButtonAction(btnId) {
  audio.unlock();
  if (btnId.startsWith('wing:')) {
    const idx = Number(btnId.split(':')[1]);
    state = createVaultRun(idx, state.baseSeed);
    announce(`Loaded Wing ${state.wing.code}: ${state.wing.name}`);
    return;
  }
  if (btnId.startsWith('tool:')) {
    state.selectedTool = btnId.split(':')[1];
    return;
  }
  if (btnId === 'retry') {
    state = createVaultRun(state.wingIndex, state.baseSeed);
    return;
  }
  if (btnId === 'seed') {
    const nextSeed = ((state.baseSeed * 1664525 + 1013904223) >>> 0) % 999983;
    state = createVaultRun(state.wingIndex, nextSeed || 424242);
    return;
  }
  if (btnId === 'nextWing') {
    const nextIdx = Math.min(WINGS.length - 1, state.wingIndex + 1);
    state = createVaultRun(nextIdx, state.baseSeed);
    return;
  }
  if (btnId === 'mute') {
    audio.toggleMute();
  }
}

const KEY_TO_DIR = {
  ArrowUp: 'N',
  KeyW: 'N',
  ArrowRight: 'E',
  KeyD: 'E',
  ArrowDown: 'S',
  KeyS: 'S',
  ArrowLeft: 'W',
  KeyA: 'W',
};

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();

  if (e.code === 'KeyR') {
    state = createVaultRun(state.wingIndex, state.baseSeed);
    return;
  }
  if (e.code === 'KeyM') {
    audio.toggleMute();
    return;
  }
  if (e.code === 'Digit1') {
    state.selectedTool = 'chisel';
    return;
  }
  if (e.code === 'Digit2') {
    state.selectedTool = 'prism';
    return;
  }
  if (e.code === 'Digit3') {
    state.selectedTool = 'pin';
    return;
  }
  if (e.code === 'KeyE') {
    invokePinAction();
    return;
  }
  if (e.code === 'Enter') {
    if (state.mode === 'finished') {
      handleButtonAction(state.summary?.hasNextWing ? 'nextWing' : 'seed');
    } else if (state.mode === 'eclipsed') {
      handleButtonAction('retry');
    }
    return;
  }
  if (e.code === 'Space' && state.mode === 'playing') {
    const aim = mouse.insideWorld
      ? Math.atan2(
          mouse.y - (lastLayout.oy + (state.player.renderY + 0.5) * lastLayout.tile),
          mouse.x - (lastLayout.ox + (state.player.renderX + 0.5) * lastLayout.tile),
        )
      : state.player.facingAngle;
    activateCurrentTool(aim);
    return;
  }

  const dir = KEY_TO_DIR[e.code];
  if (dir) {
    heldKeys.add(dir);
    state.player.pathQueue = [];
    if (state.player.moveCooldown <= 0) {
      attemptStep(dir);
    } else {
      state.player.bufferedDir = dir;
    }
  }
});

window.addEventListener('keyup', (e) => {
  const dir = KEY_TO_DIR[e.code];
  if (dir) heldKeys.delete(dir);
});

canvas.addEventListener('mousemove', (e) => {
  const pt = clientToLogical(e.clientX, e.clientY);
  mouse.x = pt.x;
  mouse.y = pt.y;
  mouse.insideWorld =
    pt.x >= lastLayout.ox &&
    pt.x <= lastLayout.ox + lastLayout.boardW &&
    pt.y >= lastLayout.oy &&
    pt.y <= lastLayout.oy + lastLayout.boardH;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  audio.unlock();
  invokePinAction();
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  audio.unlock();
  const pt = clientToLogical(e.clientX, e.clientY);
  mouse.x = pt.x;
  mouse.y = pt.y;

  // 1. Check HUD / Dock / Finish Overlay clickable buttons first
  for (const b of hitButtons) {
    if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
      handleButtonAction(b.id);
      return;
    }
  }

  if (state.mode !== 'playing') return;

  // 2. Inside main maze world: aim tool OR click-to-walk on mapped corridors!
  const hitCell = screenToMazeCell(lastLayout, state.maze, pt.x, pt.y);
  if (!hitCell) return;

  const pxScreen = lastLayout.ox + (state.player.renderX + 0.5) * lastLayout.tile;
  const pyScreen = lastLayout.oy + (state.player.renderY + 0.5) * lastLayout.tile;
  const aimAngle = Math.atan2(pt.y - pyScreen, pt.x - pxScreen);

  if (state.selectedTool === 'prism') {
    activateCurrentTool(aimAngle);
    return;
  }

  if (state.selectedTool === 'pin' && hitCell.cx === state.player.x && hitCell.cy === state.player.y) {
    invokePinAction();
    return;
  }

  // If clicking adjacent wall border while Chisel is armed, breach it; otherwise click-to-walk!
  if (state.selectedTool === 'chisel') {
    const dx = hitCell.cx - state.player.x;
    const dy = hitCell.cy - state.player.y;
    const isNeighbor = Math.abs(dx) + Math.abs(dy) === 1;
    if (isNeighbor) {
      const dirKey = dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N';
      const check = canTraverseStep(state.maze, state.player.x, state.player.y, dirKey);
      if (!check.ok && check.reason === 'wall') {
        activateCurrentTool(aimAngle, dirKey);
        return;
      }
    }
  }

  // Smooth click-to-walk along mapped corridors
  const walkDirs = findMappedWalkPath(state.maze, state.carto, state.player.x, state.player.y, hitCell.cx, hitCell.cy);
  if (walkDirs.length > 0) {
    state.player.pathQueue = walkDirs;
  } else {
    activateCurrentTool(aimAngle);
  }
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function renderFrame() {
  ctx.save();
  ctx.setTransform(scaleState.dpr, 0, 0, scaleState.dpr, 0, 0);
  ctx.fillStyle = '#0c111b';
  ctx.fillRect(0, 0, canvas.width / scaleState.dpr, canvas.height / scaleState.dpr);

  ctx.translate(scaleState.offX, scaleState.offY);
  ctx.scale(scaleState.scale, scaleState.scale);

  lastLayout = renderVaultWorld(ctx, state, mouse);
  renderCartographerFolio(ctx, state);
  hitButtons = renderHudAndOverlays(ctx, state, audio.isMuted());

  ctx.restore();
}

// Expose deterministic inspection hook for automated playtesting
window.__solstice = {
  getState: () => state,
  renderNow: renderFrame,
  loadPreset: (name, seed = seedParam) => {
    const built = buildPresetState(name, seed);
    if (built) {
      state = built;
      renderFrame();
    }
  },
};

let lastTs = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  // Keep static preset frames deterministic when ?shot=... is used
  if (!shotParam) {
    stepVaultTimers(state, dt, audio);
    updatePlayerInterpolation(state.player, dt);

    if (state.mode === 'playing' && state.player.moveCooldown <= 0) {
      if (state.player.bufferedDir) {
        const d = state.player.bufferedDir;
        state.player.bufferedDir = null;
        attemptStep(d);
      } else if (heldKeys.size > 0) {
        const lastHeld = Array.from(heldKeys)[heldKeys.size - 1];
        attemptStep(lastHeld);
      } else if (state.player.pathQueue.length > 0) {
        const nextDir = state.player.pathQueue.shift();
        if (!attemptStep(nextDir)) state.player.pathQueue = [];
      }
    }
  }

  renderFrame();
  requestAnimationFrame(tick);
}

renderFrame();
requestAnimationFrame(tick);
