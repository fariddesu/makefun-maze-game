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

  // ---- TOP HUD BAR (Royal Lapis & Burnished Solar-Gold Observatory Crest) ----
  ctx.fillStyle = '#111b30';
  ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.hudHeight);
  ctx.fillStyle = PALETTE.folioBrassBright;
  ctx.fillRect(0, VIEWPORT.hudHeight - 2.5, VIEWPORT.width, 2.5);

  // Mini Solar Crest emblem beside title
  ctx.save();
  ctx.translate(22, 32);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 8; r++) {
    const a = (Math.PI * 2 * r) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
    ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.restore();

  // Title Emblem
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 17px Georgia, serif';
  ctx.fillText('SOLSTICE VAULT', 40, 29);
  ctx.fillStyle = '#d4b46a';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(`SOLAR OBSERVATORY · #${state.baseSeed % 100000}`, 40, 46);

  // Wing Selector Pills (I - V)
  const wingStartX = 212;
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

  // ---- DOCKED VICTORY PLAQUE (sits inside lower Cartographer's Folio — maze stays 100% unobstructed!) ----
  if (state.mode === 'finished' && state.summary) {
    const sum = state.summary;
    const panelX = VIEWPORT.width - VIEWPORT.folioWidth;
    const x0 = panelX + 24;
    const y0 = VIEWPORT.hudHeight + 344;
    const cw = VIEWPORT.folioWidth - 48;
    const ch = VIEWPORT.height - y0 - 22;

    ctx.fillStyle = '#141d2e';
    ctx.beginPath();
    ctx.roundRect(x0, y0, cw, ch, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.folioBrassBright;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Grade Seal (top-right inside docked card)
    const sealX = x0 + cw - 36;
    const sealY = y0 + 40;
    ctx.fillStyle = sum.grade.startsWith('S') ? '#0f766e' : sum.grade === 'A' ? '#1d4ed8' : '#b45309';
    ctx.beginPath();
    ctx.arc(sealX, sealY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.font = '900 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sum.grade, sealX, sealY + 1);

    // Header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.fillText('SOLAR OCULUS REACHED', x0 + 14, y0 + 26);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px Georgia, serif';
    ctx.fillText(sum.wingName, x0 + 14, y0 + 48);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px system-ui, sans-serif';
    const parNote = sum.deltaSteps <= 0 ? 'Beat/Met Par!' : `+${sum.deltaSteps} over Par`;
    ctx.fillText(`S requires <= Par (${sum.parSteps}) · ${parNote}`, x0 + 14, y0 + 64);

    // Compact 3 rows x 2 cols metrics grid
    const cells = [
      { label: 'FINISH TIME', val: formatRunTime(sum.timeSec), col: '#f8fafc' },
      { label: 'STEPS / PAR', val: `${sum.steps} / ${sum.parSteps}`, col: sum.deltaSteps <= 0 ? '#5eead4' : '#fde68a' },
      { label: 'BACKTRACKS', val: String(sum.backtracks), col: sum.backtracks <= 2 ? '#86efac' : '#fca5a5' },
      { label: 'MAP CHARTED', val: `${sum.mapPct}%`, col: '#fde68a' },
      { label: 'SOLAR LEFT', val: `${sum.solarLeft.toFixed(1)}s`, col: '#fbbf24' },
      { label: 'TOOLS USED', val: `C:${sum.breaches} P:${sum.prisms} A:${sum.pins}`, col: '#cbd5e1' },
    ];

    const colW = (cw - 36) / 2;
    cells.forEach((m, i) => {
      const colIdx = i % 2;
      const rowIdx = Math.floor(i / 2);
      const mx = x0 + 14 + colIdx * (colW + 8);
      const my = y0 + 76 + rowIdx * 54;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(mx, my, colW, 46, 7);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, mx + colW / 2, my + 16);
      ctx.fillStyle = m.col;
      ctx.font = '800 15px ui-monospace, monospace';
      ctx.fillText(m.val, mx + colW / 2, my + 36);
    });

    // Route color key
    const keyY = y0 + 248;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x0 + 16, keyY - 3, 14, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Your Route', x0 + 36, keyY - 1);

    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x0 + cw / 2 + 4, keyY - 1);
    ctx.lineTo(x0 + cw / 2 + 22, keyY - 1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillText('Optimal Par', x0 + cw / 2 + 28, keyY - 1);

    // Stacked primary + secondary buttons cleanly inside docked Folio card
    const primaryId = sum.hasNextWing ? 'nextWing' : 'seed';
    const primaryLabel = sum.hasNextWing ? 'NEXT WING [ENTER]' : 'NEW SEED RUN [ENTER]';

    const btn1Y = y0 + 270;
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.roundRect(x0 + 14, btn1Y, cw - 28, 38, 7);
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryLabel, x0 + cw / 2, btn1Y + 19);
    buttons.push({ id: primaryId, x: x0 + 14, y: btn1Y, w: cw - 28, h: 38 });

    const btn2Y = btn1Y + 46;
    ctx.fillStyle = '#293548';
    ctx.beginPath();
    ctx.roundRect(x0 + 14, btn2Y, cw - 28, 34, 7);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('REPLAY WING [R]', x0 + cw / 2, btn2Y + 17);
    buttons.push({ id: 'retry', x: x0 + 14, y: btn2Y, w: cw - 28, h: 34 });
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
