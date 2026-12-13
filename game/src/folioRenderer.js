// Brass & Vellum "Cartographer's Folio" side-panel renderer:
// Literally inks & fills discovered corridors as you go, tracks Ariadne trail, dead-end X marks,
// breached walls, map completion %, and a live brass compass rose that quivers in dead ends.

import { DIRS, PALETTE, VIEWPORT } from './config.js';
import { VIS, getMapCompletionPct } from './cartography.js';
import { cellId, edgeKey } from './mazeGenerator.js';

export function renderCartographerFolio(ctx, state) {
  const { maze, carto, player, deadEndSignal, clock } = state;
  const panelX = VIEWPORT.width - VIEWPORT.folioWidth;
  const panelY = VIEWPORT.hudHeight;
  const panelW = VIEWPORT.folioWidth;
  const panelH = VIEWPORT.height - VIEWPORT.hudHeight;

  // Mahogany & brass binding frame
  ctx.fillStyle = PALETTE.folioFrame;
  ctx.fillRect(panelX, panelY, panelW, panelH);

  ctx.strokeStyle = PALETTE.folioBrass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(panelX + 1, panelY);
  ctx.lineTo(panelX + 1, panelY + panelH);
  ctx.stroke();

  // Inner gilded solar vellum parchment sheet with bold brass double-frame
  const pad = 14;
  const sheetX = panelX + pad;
  const sheetY = panelY + 12;
  const sheetW = panelW - pad * 2;
  const sheetH = panelH - 24;

  const vGrad = ctx.createLinearGradient(sheetX, sheetY, sheetX + sheetW, sheetY + sheetH);
  vGrad.addColorStop(0, '#fbf3dd');
  vGrad.addColorStop(1, '#ecd9ad');
  ctx.fillStyle = vGrad;
  ctx.beginPath();
  ctx.roundRect(sheetX, sheetY, sheetW, sheetH, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.folioBrassBright;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Inner ornamental hairline border
  ctx.strokeStyle = 'rgba(156, 112, 38, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(sheetX + 6, sheetY + 6, sheetW - 12, sheetH - 12);

  // Prominent Lapis & Solar-Gold Header Plate (instantly legible at 768x480 thumbnail scale!)
  const hdrX = sheetX + 12;
  const hdrY = sheetY + 11;
  const hdrW = sheetW - 24;
  const hdrH = 46;
  ctx.fillStyle = '#18253f';
  ctx.beginPath();
  ctx.roundRect(hdrX, hdrY, hdrW, hdrH, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.folioBrassBright;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText("CARTOGRAPHER'S FOLIO", sheetX + sheetW / 2, hdrY + 22);

  ctx.fillStyle = '#e6c475';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(`WING ${state.wing.code} · ${state.wing.name.toUpperCase()}`, sheetX + sheetW / 2, hdrY + 38);

  // Map viewport on vellum (fills as you go!)
  const mapPadX = 14;
  const mapBoxX = sheetX + mapPadX;
  const mapBoxY = sheetY + 64;
  const mapBoxW = sheetW - mapPadX * 2;
  const mapBoxH = 256;

  // Uncharted parchment chart grid background (clear contrast against bright charted corridors!)
  ctx.fillStyle = '#c4b18a';
  ctx.beginPath();
  ctx.roundRect(mapBoxX, mapBoxY, mapBoxW, mapBoxH, 5);
  ctx.fill();
  ctx.strokeStyle = '#997c4a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crisp drafting meridian lines across uncharted vellum
  ctx.save();
  ctx.strokeStyle = 'rgba(100, 76, 44, 0.22)';
  ctx.lineWidth = 1;
  for (let gx = mapBoxX + 24; gx < mapBoxX + mapBoxW; gx += 24) {
    ctx.beginPath();
    ctx.moveTo(gx, mapBoxY);
    ctx.lineTo(gx, mapBoxY + mapBoxH);
    ctx.stroke();
  }
  for (let gy = mapBoxY + 24; gy < mapBoxY + mapBoxH; gy += 24) {
    ctx.beginPath();
    ctx.moveTo(mapBoxX, gy);
    ctx.lineTo(mapBoxX + mapBoxW, gy);
    ctx.stroke();
  }
  ctx.restore();

  const cellSize = Math.floor(Math.min((mapBoxW - 16) / maze.cols, (mapBoxH - 16) / maze.rows));
  const mw = cellSize * maze.cols;
  const mh = cellSize * maze.rows;
  const mx0 = Math.floor(mapBoxX + (mapBoxW - mw) / 2);
  const my0 = Math.floor(mapBoxY + (mapBoxH - mh) / 2);

  // Fill explored cells onto the vellum parchment!
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellId(x, y, maze.cols);
      const vis = carto.visibility[idx];
      if (vis === VIS.UNSEEN) continue;
      const cx = mx0 + x * cellSize;
      const cy = my0 + y * cellSize;

      if (maze.collapsedCells.has(idx)) {
        ctx.fillStyle = '#735b46';
      } else if (vis === VIS.MAPPED) {
        // Strong contrast: walked corridors gleam crisp ivory vs seen-only warm parchment vs tan uncharted!
        ctx.fillStyle = carto.visited[idx] ? '#fffdf5' : '#eadbb9';
      } else {
        ctx.fillStyle = '#d8c8a2'; // glimpsed via Helios Prism
      }
      ctx.fillRect(cx, cy, cellSize, cellSize);
    }
  }

  // Ink walls around discovered cells
  ctx.lineCap = 'square';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellId(x, y, maze.cols);
      const vis = carto.visibility[idx];
      const cx = mx0 + x * cellSize;
      const cy = my0 + y * cellSize;

      const drawInkEdge = (x1, y1, x2, y2, eKey, wallBit, neighborVis) => {
        if (vis === VIS.UNSEEN && neighborVis === VIS.UNSEEN) return;
        if (eKey && maze.breachedEdges.has(eKey)) {
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          return;
        }
        if (eKey && eKey === maze.gateEdge && !maze.gateOpen) {
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          return;
        }
        if ((maze.walls[idx] & wallBit) !== 0) {
          ctx.strokeStyle = eKey && maze.crackedEdges.has(eKey) ? '#b45309' : PALETTE.vellumWall;
          ctx.lineWidth = eKey && maze.crackedEdges.has(eKey) ? 2.1 : 1.7;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      };

      if (y === 0) drawInkEdge(cx, cy, cx + cellSize, cy, '', DIRS[0].bit, VIS.UNSEEN);
      if (x === 0) drawInkEdge(cx, cy, cx, cy + cellSize, '', DIRS[3].bit, VIS.UNSEEN);

      const eKey = x + 1 < maze.cols ? edgeKey(x, y, x + 1, y) : '';
      const eVis = x + 1 < maze.cols ? carto.visibility[cellId(x + 1, y, maze.cols)] : VIS.UNSEEN;
      drawInkEdge(cx + cellSize, cy, cx + cellSize, cy + cellSize, eKey, DIRS[1].bit, eVis);

      const sKey = y + 1 < maze.rows ? edgeKey(x, y, x, y + 1) : '';
      const sVis = y + 1 < maze.rows ? carto.visibility[cellId(x, y + 1, maze.cols)] : VIS.UNSEEN;
      drawInkEdge(cx, cy + cellSize, cx + cellSize, cy + cellSize, sKey, DIRS[2].bit, sVis);
    }
  }

  // Optimal Par dashed teal path on Folio at finish (100% unobstructed route comparison!)
  if (state.mode === 'finished' && maze.optimalPath.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = Math.max(2.2, cellSize * 0.2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    maze.optimalPath.forEach((pt, i) => {
      const tx = mx0 + (pt.x + 0.5) * cellSize;
      const ty = my0 + (pt.y + 0.5) * cellSize;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Ink Ariadne breadcrumb trail on the Folio (bolder vermilion line for instant thumbnail legibility)
  if (carto.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(2.3, cellSize * 0.22);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < carto.trail.length; i++) {
      const pt = carto.trail[i];
      const tx = mx0 + (pt.x + 0.5) * cellSize;
      const ty = my0 + (pt.y + 0.5) * cellSize;
      if (i === 0 || pt.warp) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Dead-end X ink runes recorded on the Folio (bold crimson X matching legend)
  ctx.save();
  ctx.strokeStyle = PALETTE.vellumDanger;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  for (const idx of carto.deadEndMarks) {
    const dx = mx0 + ((idx % maze.cols) + 0.5) * cellSize;
    const dy = my0 + (Math.floor(idx / maze.cols) + 0.5) * cellSize;
    const s = Math.max(3.5, cellSize * 0.28);
    ctx.beginPath();
    ctx.moveTo(dx - s, dy - s);
    ctx.lineTo(dx + s, dy + s);
    ctx.moveTo(dx + s, dy - s);
    ctx.lineTo(dx - s, dy + s);
    ctx.stroke();
  }
  ctx.restore();

  // Relays & Pin on Folio
  for (const relay of maze.relays) {
    const rx = mx0 + (relay.x + 0.5) * cellSize;
    const ry = my0 + (relay.y + 0.5) * cellSize;
    ctx.fillStyle = relay.lit ? '#0d9488' : '#d97706';
    ctx.beginPath();
    ctx.arc(rx, ry, Math.max(3, cellSize * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.pin.active) {
    const px = mx0 + (state.pin.x + 0.5) * cellSize;
    const py = my0 + (state.pin.y + 0.5) * cellSize;
    ctx.fillStyle = '#e05347';
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3.5, cellSize * 0.26), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Exit Solar Oculus Beacon on Folio (radiant solar-gold emblem matching main viewport!)
  {
    const ex = mx0 + (maze.exit.x + 0.5) * cellSize;
    const ey = my0 + (maze.exit.y + 0.5) * cellSize;
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.34)';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(8, cellSize * 0.62), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#18253f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(5, cellSize * 0.38), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(2.2, cellSize * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player dot on Folio
  {
    const px = mx0 + (player.renderX + 0.5) * cellSize;
    const py = my0 + (player.renderY + 0.5) * cellSize;
    ctx.fillStyle = '#1e3a5f';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4, cellSize * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // When Vault is finished, lower Folio hosts the docked Victory Summary Plaque (drawn in hudRenderer)
  // so the full 2.5D maze AND this top Folio route-comparison map both remain 100% unobstructed!
  if (state.mode === 'finished') {
    return;
  }

  // High-Contrast Map Progress Block (bold title, large percentage & solar-gold fill for 768x480 thumbnails!)
  const pct = getMapCompletionPct(carto);
  const barY = mapBoxY + mapBoxH + 10;
  ctx.fillStyle = '#18253f';
  ctx.beginPath();
  ctx.roundRect(mapBoxX, barY, mapBoxW, 44, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.folioBrass;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MAP CHARTED', mapBoxX + 10, barY + 17);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% (${carto.mappedCount}/${carto.totalCells})`, mapBoxX + mapBoxW - 10, barY + 18);

  ctx.fillStyle = '#0d1526';
  ctx.beginPath();
  ctx.roundRect(mapBoxX + 10, barY + 25, mapBoxW - 20, 12, 6);
  ctx.fill();
  const progGrad = ctx.createLinearGradient(mapBoxX + 10, 0, mapBoxX + mapBoxW - 10, 0);
  progGrad.addColorStop(0, '#d97706');
  progGrad.addColorStop(1, '#fde047');
  ctx.fillStyle = progGrad;
  ctx.beginPath();
  ctx.roundRect(mapBoxX + 10, barY + 25, Math.max(10, ((mapBoxW - 20) * pct) / 100), 12, 6);
  ctx.fill();

  // Live Brass Compass Rose & Dead-End Acoustic Gauge
  const compassY = barY + 102;
  const compassX = sheetX + 74;
  const cRad = 40;

  ctx.save();
  ctx.fillStyle = '#25201a';
  ctx.beginPath();
  ctx.arc(compassX, compassY, cRad + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = deadEndSignal.active ? '#dc2626' : PALETTE.folioBrass;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8f0dc';
  ctx.beginPath();
  ctx.arc(compassX, compassY, cRad - 2, 0, Math.PI * 2);
  ctx.fill();

  // Cardinal ticks
  ctx.fillStyle = '#6b5333';
  ctx.font = '800 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', compassX, compassY - cRad + 10);
  ctx.fillText('S', compassX, compassY + cRad - 10);
  ctx.fillText('W', compassX - cRad + 10, compassY);
  ctx.fillText('E', compassX + cRad - 10, compassY);

  // Needle points toward Solar Oculus Exit, quivering amber-red when inside a dead-end corridor!
  const trueBearing = Math.atan2(maze.exit.y - player.renderY, maze.exit.x - player.renderX);
  const quiver = deadEndSignal.active ? Math.sin(clock * 22) * deadEndSignal.compassJitter : 0;
  ctx.translate(compassX, compassY);
  ctx.rotate(trueBearing + quiver);

  ctx.fillStyle = deadEndSignal.active ? '#dc2626' : '#d97706';
  ctx.beginPath();
  ctx.moveTo(cRad - 10, 0);
  ctx.lineTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.moveTo(-(cRad - 14), 0);
  ctx.lineTo(0, -5);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.folioBrass;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Live Bearing & Acoustic Sensor Readout beside Compass
  const infoX = compassX + cRad + 16;
  const distSteps = maze.distFromExit ? maze.distFromExit[cellId(player.x, player.y, maze.cols)] : 0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.vellumInk;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('OCULUS BEARING', infoX, compassY - 22);

  ctx.fillStyle = '#b45309';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText(`${Math.max(0, distSteps)} steps`, infoX, compassY - 2);

  ctx.fillStyle = deadEndSignal.active ? '#b91c1c' : '#574631';
  ctx.font = '700 11px system-ui, sans-serif';
  const statusLine = deadEndSignal.isTip
    ? 'CUL-DE-SAC TIP!'
    : deadEndSignal.active
      ? 'HOLLOW DRAFT...'
      : maze.gateOpen
        ? 'ROUTE OPEN'
        : `RELAYS ${maze.relays.filter((r) => r.lit).length}/${maze.relays.length}`;
  ctx.fillText(statusLine, infoX, compassY + 18);

  ctx.fillStyle = '#6b573d';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(`Par: ${maze.parSteps} · Breaches: ${state.toolsUsed.chisel}`, infoX, compassY + 35);

  // Cartography Legend at bottom of Folio
  const legY = compassY + 66;
  ctx.strokeStyle = 'rgba(130, 96, 48, 0.3)';
  ctx.beginPath();
  ctx.moveTo(mapBoxX, legY - 12);
  ctx.lineTo(mapBoxX + mapBoxW, legY - 12);
  ctx.stroke();

  const legendItems = [
    { color: '#f59e0b', ring: '#18253f', label: 'Solar Oculus Exit' },
    { color: PALETTE.threadCrimson, label: 'Ariadne Trail' },
    { color: '#b45309', label: 'Cracked Wall (Chisel)' },
    { color: PALETTE.vellumDanger, cross: true, label: 'Marked Dead End' },
  ];

  ctx.font = '600 11px system-ui, sans-serif';
  legendItems.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = mapBoxX + col * (mapBoxW / 2) + 6;
    const ly = legY + row * 24 + 6;

    if (item.cross) {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx - 4, ly - 4);
      ctx.lineTo(lx + 4, ly + 4);
      ctx.moveTo(lx + 4, ly - 4);
      ctx.lineTo(lx - 4, ly + 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (item.ring) {
        ctx.strokeStyle = item.ring;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.fillStyle = PALETTE.vellumInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, lx + 11, ly);
  });

  // Concise objective reminder strip at base of Folio
  const footY = sheetY + sheetH - 46;
  ctx.fillStyle = 'rgba(43, 52, 70, 0.08)';
  ctx.beginPath();
  ctx.roundRect(mapBoxX, footY, mapBoxW, 34, 5);
  ctx.fill();
  ctx.fillStyle = '#4a3a27';
  ctx.font = '600 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Wrong turns cost Solar Dial (-1.4s).', sheetX + sheetW / 2, footY + 11);
  ctx.fillText('Use Chisel, Prism & Pin to bend the route.', sheetX + sheetW / 2, footY + 24);
}
