// Top Observatory HUD Bar, Bottom Interactive Tool Dock, Dead-End Sensor Pill,
// and Finish / Eclipse Summary Overlay with hit-tested interactive buttons.

import { PALETTE, TOOLS, VIEWPORT, WINGS } from './config.js';

export function formatRunTime(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

export function renderHudAndOverlays(ctx, state, audioMuted) {
  const buttons = [];

  // ---- TOP HUD BAR ----
  ctx.fillStyle = '#131a29';
  ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.hudHeight);
  ctx.fillStyle = PALETTE.folioBrass;
  ctx.fillRect(0, VIEWPORT.hudHeight - 2, VIEWPORT.width, 2);

  // Title Emblem
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 18px Georgia, serif';
  ctx.fillText('SOLSTICE VAULT', 18, 28);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(`SEED #${state.baseSeed % 100000}`, 18, 46);

  // Wing Selector Pills (I - V)
  const wingStartX = 204;
  WINGS.forEach((w, i) => {
    const bx = wingStartX + i * 36;
    const by = 16;
    const bw = 30;
    const bh = 34;
    const active = i === state.wingIndex;
    ctx.fillStyle = active ? '#b45309' : '#1e293b';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    ctx.strokeStyle = active ? '#fde68a' : '#334155';
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    ctx.fillStyle = active ? '#fffbeb' : '#cbd5e1';
    ctx.font = '800 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(w.code, bx + bw / 2, by + bh / 2);
    buttons.push({ id: `wing:${i}`, x: bx, y: by, w: bw, h: bh });
  });

  // Live Timed & Counted Telemetry Pills: TIMER, STEPS/PAR, BACKTRACKS
  const drawStat = (x, w, label, value, valueColor, borderColor = '#334155') => {
    ctx.fillStyle = '#1b2436';
    ctx.beginPath();
    ctx.roundRect(x, 11, w, 46, 7);
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x + w / 2, 24);

    ctx.fillStyle = valueColor;
    ctx.font = '800 17px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillText(value, x + w / 2, 46);
  };

  drawStat(402, 116, 'RUN TIME', formatRunTime(state.elapsedSec), '#f8fafc');
  drawStat(528, 122, 'STEPS / PAR', `${state.carto.steps} / ${state.maze.parSteps}`, '#fde68a');
  drawStat(
    660,
    108,
    'BACKTRACKS',
    String(state.carto.backtracks),
    state.carto.backtracks > 0 ? '#fca5a5' : '#86efac',
    state.carto.backtracks >= 4 ? '#dc2626' : '#334155',
  );

  // SOLAR DIAL Gauge (wrong-turn stakes meter!)
  const dialX = 780;
  const dialW = 248;
  const ratio = Math.max(0, Math.min(1, state.solarRemaining / Math.max(1, state.solarMax)));
  const lowSolar = ratio < 0.28;

  ctx.fillStyle = '#1b2436';
  ctx.beginPath();
  ctx.roundRect(dialX, 11, dialW, 46, 7);
  ctx.fill();
  ctx.strokeStyle = lowSolar ? '#ef4444' : '#c79a4b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = lowSolar ? '#fca5a5' : '#ecd08c';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText('SOLAR DIAL (LIGHT LEFT)', dialX + 12, 25);

  ctx.textAlign = 'right';
  ctx.fillStyle = lowSolar ? '#f87171' : '#fef3c7';
  ctx.font = '800 13px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillText(`${state.solarRemaining.toFixed(1)}s`, dialX + dialW - 12, 25);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(dialX + 12, 33, dialW - 24, 14, 7);
  ctx.fill();

  const barGrad = ctx.createLinearGradient(dialX + 12, 0, dialX + dialW - 12, 0);
  if (lowSolar) {
    barGrad.addColorStop(0, '#dc2626');
    barGrad.addColorStop(1, '#f97316');
  } else {
    barGrad.addColorStop(0, '#f59e0b');
    barGrad.addColorStop(1, '#fde047');
  }
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(dialX + 12, 33, Math.max(6, (dialW - 24) * ratio), 14, 7);
  ctx.fill();

  // Action Buttons (Retry, New Seed, SFX)
  const topActions = [
    { id: 'retry', label: 'RETRY [R]', x: 1042, w: 76 },
    { id: 'seed', label: 'NEW SEED', x: 1124, w: 76 },
    { id: 'mute', label: audioMuted ? 'SFX OFF' : 'SFX ON', x: 1206, w: 60 },
  ];
  for (const act of topActions) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(act.x, 16, act.w, 34, 6);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(act.label, act.x + act.w / 2, 33);
    buttons.push({ id: act.id, x: act.x, y: 16, w: act.w, h: 34 });
  }

  // ---- BOTTOM TOOL DOCK (under main vault) ----
  const dockW = VIEWPORT.width - VIEWPORT.folioWidth;
  const dockY = VIEWPORT.height - VIEWPORT.footerHeight;
  ctx.fillStyle = '#131a29';
  ctx.fillRect(0, dockY, dockW, VIEWPORT.footerHeight);
  ctx.fillStyle = 'rgba(199, 154, 75, 0.5)';
  ctx.fillRect(0, dockY, dockW, 1.5);

  TOOLS.forEach((tool, idx) => {
    const tx = 16 + idx * 198;
    const ty = dockY + 7;
    const tw = 188;
    const th = 40;
    const selected = state.selectedTool === tool.id;
    const count = state.charges[tool.id];
    const pinActive = tool.id === 'pin' && state.pin.active;

    ctx.fillStyle = selected ? '#233148' : '#182132';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? tool.color : '#334155';
    ctx.lineWidth = selected ? 2.2 : 1;
    ctx.stroke();

    // Hotkey badge
    ctx.fillStyle = selected ? tool.color : '#334155';
    ctx.beginPath();
    ctx.roundRect(tx + 7, ty + 8, 22, 24, 5);
    ctx.fill();
    ctx.fillStyle = selected ? '#111827' : '#e2e8f0';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tool.hotkey, tx + 18, ty + 20);

    // Name & description
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(pinActive ? 'Rewind to Pin [E]' : tool.name, tx + 36, ty + 14);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(tool.shortDesc, tx + 36, ty + 29);

    // Charge pill
    ctx.fillStyle = count > 0 || pinActive ? 'rgba(251, 191, 36, 0.2)' : 'rgba(100, 116, 139, 0.25)';
    ctx.beginPath();
    ctx.roundRect(tx + tw - 34, ty + 9, 27, 22, 5);
    ctx.fill();
    ctx.fillStyle = count > 0 || pinActive ? '#fde68a' : '#64748b';
    ctx.font = '800 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pinActive ? 'ON' : `x${count}`, tx + tw - 20.5, ty + 20);

    buttons.push({ id: `tool:${tool.id}`, x: tx, y: ty, w: tw, h: th });
  });

  // Right side of Bottom Dock: Dead-End Acoustic Sensor Pill OR Controls Hint
  const rightX = 616;
  const rightW = dockW - rightX - 16;
  if (state.deadEndSignal.active && state.mode === 'playing') {
    const isTip = state.deadEndSignal.isTip;
    ctx.fillStyle = isTip ? 'rgba(153, 27, 27, 0.92)' : 'rgba(146, 64, 14, 0.88)';
    ctx.beginPath();
    ctx.roundRect(rightX, dockY + 8, rightW, 38, 7);
    ctx.fill();
    ctx.strokeStyle = isTip ? '#fca5a5' : '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.deadEndSignal.cueText, rightX + rightW / 2, dockY + 27);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD/Arrows move · Click wall/aim · E/Right-Click Pin', dockW - 16, dockY + 27);
  }

  // ---- VICTORY / FINISH PLAQUE (lands with route comparison + grade!) ----
  if (state.mode === 'finished' && state.summary) {
    const sum = state.summary;
    const cx = dockW / 2;
    const cy = VIEWPORT.hudHeight + (VIEWPORT.height - VIEWPORT.hudHeight - VIEWPORT.footerHeight) / 2;
    const cw = 468;
    const ch = 336;
    const x0 = cx - cw / 2;
    const y0 = cy - ch / 2;

    // Soft vignette behind plaque while keeping revealed maze + Optimal vs Player routes visible around edges!
    ctx.fillStyle = 'rgba(10, 15, 26, 0.34)';
    ctx.fillRect(0, VIEWPORT.hudHeight, dockW, VIEWPORT.height - VIEWPORT.hudHeight - VIEWPORT.footerHeight);

    ctx.fillStyle = 'rgba(18, 25, 40, 0.95)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.folioBrassBright;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Grade Seal
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(x0 + cw - 54, y0 + 56, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.font = '900 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sum.grade, x0 + cw - 54, y0 + 57);

    // Header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('SOLAR OCULUS REACHED · VAULT CLEARED', x0 + 26, y0 + 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px Georgia, serif';
    ctx.fillText(sum.wingName, x0 + 26, y0 + 66);

    // Metrics Grid (2 rows x 3 cols)
    const cells = [
      { label: 'FINISH TIME', val: formatRunTime(sum.timeSec), col: '#f8fafc' },
      { label: 'STEPS / PAR', val: `${sum.steps} / ${sum.parSteps}`, col: sum.deltaSteps <= 4 ? '#5eead4' : '#fde68a' },
      { label: 'BACKTRACKS', val: String(sum.backtracks), col: sum.backtracks <= 2 ? '#86efac' : '#fca5a5' },
      { label: 'MAP CHARTED', val: `${sum.mapPct}%`, col: '#fde68a' },
      { label: 'SOLAR LEFT', val: `${sum.solarLeft.toFixed(1)}s`, col: '#fbbf24' },
      { label: 'TOOLS USED', val: `C:${sum.breaches} P:${sum.prisms} A:${sum.pins}`, col: '#cbd5e1' },
    ];

    cells.forEach((m, i) => {
      const colIdx = i % 3;
      const rowIdx = Math.floor(i / 3);
      const mx = x0 + 24 + colIdx * 144;
      const my = y0 + 96 + rowIdx * 68;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(mx, my, 134, 56, 8);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, mx + 67, my + 20);
      ctx.fillStyle = m.col;
      ctx.font = '800 17px ui-monospace, monospace';
      ctx.fillText(m.val, mx + 67, my + 43);
    });

    // Route legend strip
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Maze revealed behind: Crimson = Your Route · Dashed Teal = Optimal Par Route', cx, y0 + 250);

    // Primary & Secondary CTA Buttons
    const btnY = y0 + 272;
    const primaryId = sum.hasNextWing ? 'nextWing' : 'seed';
    const primaryLabel = sum.hasNextWing ? 'NEXT WING [ENTER]' : 'NEW SEED RUN [ENTER]';

    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.roundRect(x0 + 28, btnY, 240, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryLabel, x0 + 148, btnY + 22);
    buttons.push({ id: primaryId, x: x0 + 28, y: btnY, w: 240, h: 44 });

    ctx.fillStyle = '#293548';
    ctx.beginPath();
    ctx.roundRect(x0 + 282, btnY, 158, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('REPLAY [R]', x0 + 361, btnY + 22);
    buttons.push({ id: 'retry', x: x0 + 282, y: btnY, w: 158, h: 44 });
  }

  // ---- ECLIPSE FAILURE OVERLAY (Solar Dial hit 0) ----
  if (state.mode === 'eclipsed') {
    const cx = dockW / 2;
    const cy = VIEWPORT.hudHeight + (VIEWPORT.height - VIEWPORT.hudHeight - VIEWPORT.footerHeight) / 2;
    ctx.fillStyle = 'rgba(10, 8, 22, 0.72)';
    ctx.fillRect(0, VIEWPORT.hudHeight, dockW, VIEWPORT.height - VIEWPORT.hudHeight - VIEWPORT.footerHeight);

    ctx.fillStyle = '#1b1426';
    ctx.beginPath();
    ctx.roundRect(cx - 210, cy - 110, 420, 220, 14);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 24px Georgia, serif';
    ctx.fillText('ECLIPSE SEALED THE VAULT', cx, cy - 42);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Steps: ${state.carto.steps} · Backtracks: ${state.carto.backtracks} · Time: ${formatRunTime(state.elapsedSec)}`, cx, cy - 8);
    ctx.fillText('Wrong turns drained your Solar Dial before reaching the Oculus.', cx, cy + 16);

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(cx - 110, cy + 40, 220, 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('RETRY WING [R]', cx, cy + 62);
    buttons.push({ id: 'retry', x: cx - 110, y: cy + 40, w: 220, h: 44 });
  }

  return buttons;
}
