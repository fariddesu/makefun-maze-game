// 2.5D architectural Canvas renderer for Solstice Vault:
// Beveled slate-indigo stone walls, warm sunlit travertine corridors, twilight exploration veil,
// dead-end floor distress, bouncing Helios Prism beams, and radiant Solar Oculus exit.

import { DIRS, PALETTE, VIEWPORT } from './config.js';
import { VIS } from './cartography.js';
import { cellId, edgeKey } from './mazeGenerator.js';
import { findBreachTarget } from './routeTools.js';

export function computeVaultLayout(maze) {
  const areaX = 16;
  const areaY = VIEWPORT.hudHeight + 14;
  const areaW = VIEWPORT.width - VIEWPORT.folioWidth - 32;
  const areaH = VIEWPORT.height - VIEWPORT.hudHeight - VIEWPORT.footerHeight - 28;

  const tile = Math.floor(Math.min(areaW / maze.cols, areaH / maze.rows));
  const boardW = tile * maze.cols;
  const boardH = tile * maze.rows;
  const ox = Math.floor(areaX + (areaW - boardW) / 2);
  const oy = Math.floor(areaY + (areaH - boardH) / 2);

  return { areaX, areaY, areaW, areaH, ox, oy, tile, boardW, boardH };
}

export function screenToMazeCell(layout, maze, mx, my) {
  const gx = (mx - layout.ox) / layout.tile;
  const gy = (my - layout.oy) / layout.tile;
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return null;
  return { cx, cy, fx: gx - cx, fy: gy - cy };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderVaultWorld(ctx, state, mouse) {
  const { maze, carto, player, deadEndMap, clock } = state;
  const layout = computeVaultLayout(maze);
  const { ox, oy, tile, boardW, boardH } = layout;

  // Deep architectural observatory chamber backdrop
  const bgGrad = ctx.createRadialGradient(
    ox + boardW * 0.55,
    oy + boardH * 0.45,
    40,
    ox + boardW * 0.5,
    oy + boardH * 0.5,
    boardW * 0.78,
  );
  bgGrad.addColorStop(0, '#1a2335');
  bgGrad.addColorStop(1, '#0e131e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, VIEWPORT.hudHeight, VIEWPORT.width - VIEWPORT.folioWidth, VIEWPORT.height - VIEWPORT.hudHeight);

  // Subtle brass plinth frame around the vault
  ctx.save();
  ctx.fillStyle = '#0a0f18';
  drawRoundedRect(ctx, ox - 10, oy - 10, boardW + 20, boardH + 22, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(199, 154, 75, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const wallThick = Math.max(6, Math.round(tile * 0.19));
  const bevelH = Math.max(4, Math.round(wallThick * 0.65));

  // 1. Floor tiles (Sunlit Travertine for explored, Twilight Slate for unseen, Warm Distress for dead ends)
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellId(x, y, maze.cols);
      const vis = carto.visibility[idx];
      const px = ox + x * tile;
      const py = oy + y * tile;
      const isAlt = (x + y) % 2 === 1;

      if (maze.collapsedCells.has(idx)) {
        ctx.fillStyle = PALETTE.floorCollapsed;
        ctx.fillRect(px, py, tile, tile);
        ctx.fillStyle = '#241d19';
        ctx.fillRect(px + tile * 0.18, py + tile * 0.18, tile * 0.64, tile * 0.64);
        continue;
      }

      if (vis === VIS.MAPPED) {
        const isDead = deadEndMap.isDeadEnd[idx] === 1;
        const tipDist = deadEndMap.stepsToTip[idx];
        if (carto.visited[idx]) {
          // Bright sunlit ivory-gold for walked corridors (high contrast vs unwalked & unexplored!)
          ctx.fillStyle = isAlt ? '#f4e8ca' : '#faf0d7';
        } else {
          // Cooler sandstone tone for seen-but-unwalked corridors
          ctx.fillStyle = isAlt ? '#cfc09e' : '#d8cab0';
        }
        ctx.fillRect(px, py, tile, tile);

        // Subtle sandstone paver inlay lines (warm gold on visited, muted on seen)
        ctx.strokeStyle = carto.visited[idx] ? 'rgba(180, 134, 58, 0.24)' : 'rgba(105, 88, 62, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2.5, py + 2.5, tile - 5, tile - 5);

        // Dead-end visual foreshadowing: jagged branching stone fractures & rubble grit (distinct from arrows)
        if (isDead && tipDist >= 0 && tipDist <= 2) {
          const alpha = tipDist === 0 ? 0.36 : tipDist === 1 ? 0.22 : 0.12;
          ctx.fillStyle = `rgba(184, 72, 48, ${alpha})`;
          ctx.fillRect(px, py, tile, tile);

          // Asymmetric branching masonry fracture + corner stone debris specks
          ctx.strokeStyle = `rgba(92, 42, 30, ${alpha + 0.22})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(px + tile * 0.18, py + tile * 0.22);
          ctx.lineTo(px + tile * 0.42, py + tile * 0.46);
          ctx.lineTo(px + tile * 0.34, py + tile * 0.78);
          ctx.moveTo(px + tile * 0.42, py + tile * 0.46);
          ctx.lineTo(px + tile * 0.74, py + tile * 0.54);
          ctx.lineTo(px + tile * 0.84, py + tile * 0.76);
          ctx.stroke();

          ctx.fillStyle = `rgba(110, 56, 38, ${alpha + 0.24})`;
          ctx.fillRect(px + tile * 0.66, py + tile * 0.24, 3, 3);
          ctx.fillRect(px + tile * 0.22, py + tile * 0.66, 2.5, 2.5);
          ctx.fillRect(px + tile * 0.72, py + tile * 0.74, 2.5, 2.5);
        }
      } else if (vis === VIS.GLIMPSED) {
        // Prism-glimpsed corridors read clearly as illuminated stone survey tiles
        ctx.fillStyle = isAlt ? '#6a7a93' : '#7486a1';
        ctx.fillRect(px, py, tile, tile);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.24)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
      } else {
        // Unexplored blueprint survey grid (readable map texture, never dark empty space!)
        ctx.fillStyle = isAlt ? '#24344d' : '#293b56';
        ctx.fillRect(px, py, tile, tile);
        ctx.strokeStyle = 'rgba(148, 196, 232, 0.17)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
        // Fine cartographic sub-crosshair tick at tile center
        const mcx = px + tile * 0.5;
        const mcy = py + tile * 0.5;
        ctx.strokeStyle = 'rgba(214, 180, 114, 0.14)';
        ctx.beginPath();
        ctx.moveTo(mcx - 3.5, mcy);
        ctx.lineTo(mcx + 3.5, mcy);
        ctx.moveTo(mcx, mcy - 3.5);
        ctx.lineTo(mcx, mcy + 3.5);
        ctx.stroke();
      }

      // Fragile flagstone pattern (Wings III+)
      if (maze.fragileCells.has(idx) && vis > VIS.UNSEEN) {
        ctx.strokeStyle = 'rgba(145, 78, 36, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px + tile * 0.2, py + tile * 0.25);
        ctx.lineTo(px + tile * 0.52, py + tile * 0.52);
        ctx.lineTo(px + tile * 0.82, py + tile * 0.3);
        ctx.moveTo(px + tile * 0.52, py + tile * 0.52);
        ctx.lineTo(px + tile * 0.35, py + tile * 0.82);
        ctx.stroke();
      }

      // One-way Sand Sluice directional brass chevrons (Wings III+)
      const sluiceDir = maze.sluices.get(idx);
      if (sluiceDir && vis > VIS.UNSEEN) {
        const cx = px + tile / 2;
        const cy = py + tile / 2;
        const rot = sluiceDir === 'E' ? 0 : sluiceDir === 'S' ? Math.PI / 2 : sluiceDir === 'W' ? Math.PI : -Math.PI / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = '#c47a2c';
        ctx.lineWidth = 2.2;
        for (const off of [-6, 4]) {
          ctx.beginPath();
          ctx.moveTo(off - 5, -7);
          ctx.lineTo(off + 3, 0);
          ctx.lineTo(off - 5, 7);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  // 1b. Engraved topographic survey contour arcs & major meridian lines across unexplored blueprint
  // Draws the eye toward the Solar Oculus and ensures unexplored area reads as a live chart in thumbnails!
  {
    const ex = ox + (maze.exit.x + 0.5) * tile;
    const ey = oy + (maze.exit.y + 0.5) * tile;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, boardW, boardH);
    ctx.clip();

    // Clip contour arcs strictly to unexplored tiles so explored sunlit stone stays razor-clean
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (carto.visibility[cellId(x, y, maze.cols)] === VIS.UNSEEN) {
          ctx.rect(ox + x * tile, oy + y * tile, tile, tile);
        }
      }
    }
    ctx.clip();

    // Major architectural blueprint meridian rules every 2 tiles
    ctx.strokeStyle = 'rgba(148, 210, 240, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 2; x < maze.cols; x += 2) {
      ctx.beginPath();
      ctx.moveTo(ox + x * tile, oy);
      ctx.lineTo(ox + x * tile, oy + boardH);
      ctx.stroke();
    }
    for (let y = 2; y < maze.rows; y += 2) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + y * tile);
      ctx.lineTo(ox + boardW, oy + y * tile);
      ctx.stroke();
    }

    // Concentric astrolabe elevation contour rings radiating outward from the Solar Oculus
    const maxRadius = Math.hypot(boardW, boardH);
    for (let r = tile * 1.4; r < maxRadius; r += tile * 1.55) {
      ctx.strokeStyle = r < tile * 4.8 ? 'rgba(45, 212, 191, 0.24)' : 'rgba(214, 180, 114, 0.16)';
      ctx.lineWidth = r < tile * 4.8 ? 1.5 : 1.1;
      ctx.setLineDash(r < tile * 4.8 ? [8, 5] : [4, 7]);
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Entrance stone medallion
  {
    const sx = ox + (maze.start.x + 0.5) * tile;
    const sy = oy + (maze.start.y + 0.5) * tile;
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 70, 97, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, tile * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#364661';
    ctx.font = `700 ${Math.max(9, Math.floor(tile * 0.2))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IN', sx, sy);
    ctx.restore();
  }

  // 3. Optimal Par Path overlay (shown on finish so the player compares their route vs optimal!)
  if (state.mode === 'finished' && maze.optimalPath.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.95)';
    ctx.lineWidth = Math.max(4.5, tile * 0.15);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    maze.optimalPath.forEach((p, i) => {
      const px = ox + (p.x + 0.5) * tile;
      const py = oy + (p.y + 0.5) * tile;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // 4. Ariadne Crimson Breadcrumb Thread (high-contrast dual-stroke trail so explored path pops in thumbnails!)
  if (carto.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Soft warm halo underlay for crisp separation against stone pavers
    ctx.strokeStyle = state.mode === 'finished' ? 'rgba(255, 248, 231, 0.62)' : 'rgba(255, 250, 235, 0.72)';
    ctx.lineWidth = Math.max(6.2, tile * 0.18);
    ctx.beginPath();
    for (let i = 0; i < carto.trail.length; i++) {
      const pt = carto.trail[i];
      const px = ox + (pt.x + 0.5) * tile;
      const py = oy + (pt.y + 0.5) * tile;
      if (i === 0 || pt.warp) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Bold vermilion-crimson Ariadne thread
    ctx.strokeStyle = state.mode === 'finished' ? 'rgba(239, 68, 68, 0.96)' : 'rgba(220, 56, 44, 0.92)';
    ctx.lineWidth = Math.max(3.8, tile * 0.115);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Solar Shards, Solar Relays, Astral Mirrors, and Ariadne Pin
  for (const idx of maze.shards) {
    if (maze.collectedShards.has(idx)) continue;
    const x = idx % maze.cols;
    const y = (idx - x) / maze.cols;
    if (carto.visibility[idx] === VIS.UNSEEN) continue;
    const cx = ox + (x + 0.5) * tile;
    const cy = oy + (y + 0.5) * tile + Math.sin(clock * 3.5 + x) * 2;
    const r = tile * 0.19;
    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const relay of maze.relays) {
    const cx = ox + (relay.x + 0.5) * tile;
    const cy = oy + (relay.y + 0.5) * tile;
    const r = tile * 0.27;
    ctx.save();
    ctx.fillStyle = relay.lit ? 'rgba(20, 184, 166, 0.35)' : 'rgba(251, 191, 36, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = relay.lit ? '#14b8a6' : '#3a4962';
    ctx.strokeStyle = relay.lit ? '#99f6e4' : '#f59e0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = relay.lit ? '#ffffff' : '#fde68a';
    ctx.font = `700 ${Math.max(8, Math.floor(tile * 0.2))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(relay.lit ? 'ON' : 'R' + relay.id, cx, cy);
    ctx.restore();
  }

  for (const m of maze.mirrors) {
    for (const pt of [m.a, m.b]) {
      const idx = cellId(pt.x, pt.y, maze.cols);
      if (carto.visibility[idx] === VIS.UNSEEN && state.mode !== 'finished') continue;
      const cx = ox + (pt.x + 0.5) * tile;
      const cy = oy + (pt.y + 0.5) * tile;
      ctx.save();
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, tile * 0.28, tile * 0.2, clock * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
      ctx.fill();
      ctx.restore();
    }
  }

  if (state.pin.active) {
    const px = ox + (state.pin.x + 0.5) * tile;
    const py = oy + (state.pin.y + 0.5) * tile;
    ctx.save();
    ctx.strokeStyle = '#e05347';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, tile * 0.25 + Math.sin(clock * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(px, py, tile * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 6. RADIANT SOLAR OCULUS EXIT (luminous multi-layer beacon + sunburst rays visible even in tiny thumbnails!)
  {
    const ex = ox + (maze.exit.x + 0.5) * tile;
    const ey = oy + (maze.exit.y + 0.5) * tile;
    const pulse = 1 + Math.sin(clock * 3.2) * 0.07;
    const locked = !maze.gateOpen;

    ctx.save();
    // Wide outer atmospheric beacon glow (immediately draws eye at 768x480 and 256x160!)
    const outerAura = ctx.createRadialGradient(ex, ey, tile * 0.15, ex, ey, tile * 2.25 * pulse);
    outerAura.addColorStop(0, locked ? 'rgba(251, 191, 36, 0.92)' : 'rgba(254, 249, 195, 0.98)');
    outerAura.addColorStop(0.24, locked ? 'rgba(245, 158, 11, 0.56)' : 'rgba(251, 191, 36, 0.72)');
    outerAura.addColorStop(0.55, locked ? 'rgba(217, 119, 6, 0.24)' : 'rgba(20, 184, 166, 0.42)');
    outerAura.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = outerAura;
    ctx.beginPath();
    ctx.arc(ex, ey, tile * 2.25 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Live 8-ray compass sunburst & shockwave halo around Solar Oculus during gameplay
    ctx.translate(ex, ey);
    for (let r = 0; r < 8; r++) {
      const ang = (Math.PI * 2 * r) / 8 + clock * 0.22;
      const inner = tile * 0.42;
      const outer = tile * (r % 2 === 0 ? 1.18 : 0.84) * pulse;
      ctx.strokeStyle = locked
        ? r % 2 === 0
          ? 'rgba(253, 224, 71, 0.72)'
          : 'rgba(245, 158, 11, 0.52)'
        : r % 2 === 0
          ? 'rgba(254, 243, 199, 0.85)'
          : 'rgba(45, 212, 191, 0.72)';
      ctx.lineWidth = r % 2 === 0 ? 2.6 : 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.stroke();
    }

    // Outer luminous turquoise ring
    ctx.strokeStyle = locked ? 'rgba(251, 191, 36, 0.65)' : 'rgba(94, 234, 212, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, tile * 0.62 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating outer brass & turquoise astrolabe ring
    ctx.rotate(clock * 0.75);
    ctx.strokeStyle = locked ? '#fbbf24' : PALETTE.exitOuter;
    ctx.lineWidth = 3.6;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, tile * 0.41, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner molten-gold sun core
    ctx.fillStyle = PALETTE.exitCore;
    ctx.beginPath();
    ctx.arc(0, 0, tile * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, tile * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Celebratory Solar Oculus burst & radiant sunburst rays on Victory!
    if (state.mode === 'finished') {
      ctx.save();
      const burst = ctx.createRadialGradient(ex, ey, tile * 0.2, ex, ey, tile * 2.95);
      burst.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
      burst.addColorStop(0.32, 'rgba(251, 191, 36, 0.52)');
      burst.addColorStop(0.68, 'rgba(20, 184, 166, 0.28)');
      burst.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = burst;
      ctx.beginPath();
      ctx.arc(ex, ey, tile * 2.95, 0, Math.PI * 2);
      ctx.fill();

      // Concentric golden shockwave rings + 12 sunlit celebration rays
      ctx.translate(ex, ey);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, tile * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, tile * 1.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let r = 0; r < 12; r++) {
        const ang = (Math.PI * 2 * r) / 12 + clock * 0.25;
        const inner = tile * 0.52;
        const outer = tile * (r % 2 === 0 ? 1.95 : 1.35);
        ctx.strokeStyle = r % 2 === 0 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(94, 234, 212, 0.62)';
        ctx.lineWidth = r % 2 === 0 ? 2.8 : 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 7. 2.5D Extruded Masonry Walls (crisp drop shadow + beveled south face + top cap + cracked shortcuts)
  function drawWallSegment(x1, y1, x2, y2, kind, lit) {
    const isHoriz = y1 === y2;
    const half = wallThick / 2;

    if (kind === 'breached') {
      // Unmistakable shattered masonry rubble chips + amber breach seam marking carved shortcut
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const chips = [
        [-6, -5, 4],
        [5, -3, 3.5],
        [-3, 6, 3.5],
        [6, 5, 3],
      ];
      ctx.fillStyle = '#b45309';
      for (const [dx, dy, r] of chips) {
        ctx.fillRect(mx + dx - r / 2, my + dy - r / 2, r, r);
      }
      ctx.restore();
      return;
    }

    const rx = Math.min(x1, x2) - half;
    const ry = Math.min(y1, y2) - half;
    const rw = isHoriz ? Math.abs(x2 - x1) + wallThick : wallThick;
    const rh = isHoriz ? wallThick : Math.abs(y2 - y1) + wallThick;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(8, 12, 20, 0.42)';
    ctx.fillRect(rx + 2, ry + bevelH + 2, rw, rh);

    if (kind === 'gate') {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(rx, ry + bevelH, rw, rh);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
      return;
    }

    if (kind === 'cracked') {
      // Fractured masonry shortcut wall with unmistakable warm amber fracture glow
      ctx.fillStyle = '#4e3522';
      ctx.fillRect(rx, ry + bevelH, rw, rh);
      ctx.fillStyle = lit ? PALETTE.crackedWall : '#4c3b2c';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = lit ? PALETTE.crackedGlow : 'rgba(242, 184, 87, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.moveTo(mx - 6, my - 3);
      ctx.lineTo(mx, my + 2);
      ctx.lineTo(mx + 6, my - 2);
      ctx.stroke();
      return;
    }

    // Standard beveled architectural stone wall (blueprint edge highlight stays crisp on unexplored cells!)
    ctx.fillStyle = lit ? PALETTE.wallBevel : '#2c3d59';
    ctx.fillRect(rx, ry + bevelH, rw, rh);
    ctx.fillStyle = lit ? PALETTE.wallTop : '#192538';
    ctx.fillRect(rx, ry, rw, rh);
    // Crisp top specular highlight edge for instant figure-ground readability
    ctx.fillStyle = lit ? PALETTE.wallTopHighlight : 'rgba(136, 178, 222, 0.36)';
    ctx.fillRect(rx + 1, ry + 1, rw - 2, 2);
  }

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellId(x, y, maze.cols);
      const vis = carto.visibility[idx];
      const px = ox + x * tile;
      const py = oy + y * tile;

      // North outer border
      if (y === 0) drawWallSegment(px, py, px + tile, py, 'solid', vis > 0);
      // West outer border
      if (x === 0) drawWallSegment(px, py, px, py + tile, 'solid', vis > 0);

      // East edge
      const eKey = x + 1 < maze.cols ? edgeKey(x, y, x + 1, y) : '';
      const eVis = vis > 0 || (x + 1 < maze.cols && carto.visibility[cellId(x + 1, y, maze.cols)] > 0);
      if (maze.breachedEdges.has(eKey)) {
        drawWallSegment(px + tile, py, px + tile, py + tile, 'breached', true);
      } else if (eKey && eKey === maze.gateEdge && !maze.gateOpen) {
        drawWallSegment(px + tile, py, px + tile, py + tile, 'gate', true);
      } else if ((maze.walls[idx] & DIRS[1].bit) !== 0) {
        drawWallSegment(px + tile, py, px + tile, py + tile, maze.crackedEdges.has(eKey) ? 'cracked' : 'solid', eVis);
      }

      // South edge
      const sKey = y + 1 < maze.rows ? edgeKey(x, y, x, y + 1) : '';
      const sVis = vis > 0 || (y + 1 < maze.rows && carto.visibility[cellId(x, y + 1, maze.cols)] > 0);
      if (maze.breachedEdges.has(sKey)) {
        drawWallSegment(px, py + tile, px + tile, py + tile, 'breached', true);
      } else if (sKey && sKey === maze.gateEdge && !maze.gateOpen) {
        drawWallSegment(px, py + tile, px + tile, py + tile, 'gate', true);
      } else if ((maze.walls[idx] & DIRS[2].bit) !== 0) {
        drawWallSegment(px, py + tile, px + tile, py + tile, maze.crackedEdges.has(sKey) ? 'cracked' : 'solid', sVis);
      }
    }
  }

  // 7b. Top-layer World Badges (drawn ABOVE all 2.5D walls so EXIT & PIN are never occluded or clipped!)
  {
    const ex = ox + (maze.exit.x + 0.5) * tile;
    const ey = oy + (maze.exit.y + 0.5) * tile;
    const locked = !maze.gateOpen;
    const badgeText = locked ? 'SEALED EXIT' : 'EXIT';
    ctx.save();
    ctx.font = '900 12px system-ui, sans-serif';
    const tw = ctx.measureText(badgeText).width + 18;
    // Flip below the orb when exit sits on row 0 so the badge never clips the top frame!
    const badgeY = maze.exit.y === 0 ? ey + tile * 0.66 : ey - tile * 0.66;
    const bx = Math.max(ox + 4, Math.min(ox + boardW - tw - 4, ex - tw / 2));
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = locked ? 'rgba(120, 53, 15, 0.96)' : 'rgba(13, 128, 118, 0.98)';
    drawRoundedRect(ctx, bx, badgeY - 10.5, tw, 21, 5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + tw / 2, badgeY);
    ctx.restore();
  }

  if (state.pin.active) {
    const px = ox + (state.pin.x + 0.5) * tile;
    const py = oy + (state.pin.y + 0.5) * tile;
    const pillY = state.pin.y === 0 ? py + tile * 0.44 : py - tile * 0.46;
    ctx.save();
    ctx.font = '800 9.5px system-ui, sans-serif';
    const pw = 28;
    ctx.fillStyle = 'rgba(153, 27, 27, 0.94)';
    drawRoundedRect(ctx, px - pw / 2, pillY - 7.5, pw, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PIN', px, pillY);
    ctx.restore();
  }

  // 8. Wing V Creeping Eclipse Umbra Sweep
  if (state.wing.umbraSpeed > 0 && state.umbraCol > 0) {
    const umbraW = Math.min(boardW, state.umbraCol * tile);
    const uGrad = ctx.createLinearGradient(ox + umbraW - tile * 1.4, 0, ox + umbraW + 8, 0);
    uGrad.addColorStop(0, 'rgba(20, 10, 36, 0.78)');
    uGrad.addColorStop(0.75, 'rgba(65, 20, 88, 0.56)');
    uGrad.addColorStop(1, 'rgba(236, 72, 153, 0)');
    ctx.fillStyle = uGrad;
    ctx.fillRect(ox, oy, umbraW + 8, boardH);
  }

  // 9. Active Tool Preview (Chisel breach highlight OR Prism mouse aim laser sight)
  const pxCenter = ox + (player.renderX + 0.5) * tile;
  const pyCenter = oy + (player.renderY + 0.5) * tile;

  if (state.mode === 'playing' && mouse.insideWorld) {
    const aimAngle = Math.atan2(mouse.y - pyCenter, mouse.x - pxCenter);
    if (state.selectedTool === 'chisel' && state.charges.chisel > 0) {
      const target = findBreachTarget(maze, player, aimAngle);
      if (target) {
        const wx = ox + (player.x + 0.5 + target.dir.dx * 0.5) * tile;
        const wy = oy + (player.y + 0.5 + target.dir.dy * 0.5) * tile;
        ctx.save();
        ctx.strokeStyle = target.isCracked ? '#fde68a' : '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wx, wy, tile * 0.24 + Math.sin(clock * 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (state.selectedTool === 'prism' && state.charges.prism > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(pxCenter, pyCenter);
      ctx.lineTo(pxCenter + Math.cos(aimAngle) * tile * 2.4, pyCenter + Math.sin(aimAngle) * tile * 2.4);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10. Active Helios Prism bouncing golden beams & Ariadne rewind arcs
  for (const beam of state.activeBeams) {
    const alpha = Math.min(1, beam.life / (beam.maxLife * 0.45));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(251, 191, 36, ${alpha * 0.38})`;
    ctx.lineWidth = 13;
    ctx.beginPath();
    beam.points.forEach((p, i) => {
      const bx = ox + p.x * tile;
      const by = oy + p.y * tile;
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    });
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  for (const arc of state.rewindArcs) {
    const alpha = arc.life / arc.maxLife;
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${alpha})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + arc.fromX * tile, oy + arc.fromY * tile);
    ctx.lineTo(ox + arc.toX * tile, oy + arc.toY * tile);
    ctx.stroke();
    ctx.restore();
  }

  // 11. Explorer Avatar with warm lantern glow & directional mantle
  {
    const bumpOffX = player.bumpTimer > 0 ? player.bumpX * 4 * (player.bumpTimer / 0.12) : 0;
    const bumpOffY = player.bumpTimer > 0 ? player.bumpY * 4 * (player.bumpTimer / 0.12) : 0;
    const cx = pxCenter + bumpOffX;
    const cy = pyCenter + bumpOffY;

    // Lantern light halo — dims & turns amber-warm inside a dead end!
    const deInt = state.deadEndSignal.intensity;
    const haloRadius = tile * (1.85 - deInt * 0.55);
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloRadius);
    halo.addColorStop(0, deInt > 0.4 ? 'rgba(248, 113, 113, 0.34)' : 'rgba(254, 240, 138, 0.34)');
    halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // Explorer figure (cobalt-brass astrolabe hood + crimson cartographer cape)
    const r = tile * (0.29 + player.stepPulse * 0.04);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(10, 15, 25, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 4, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(player.facingAngle);
    ctx.fillStyle = PALETTE.playerMantle;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Brass direction visor / lantern tip
    ctx.fillStyle = PALETTE.playerGold;
    ctx.beginPath();
    ctx.moveTo(r * 1.15, 0);
    ctx.lineTo(r * 0.25, -r * 0.58);
    ctx.lineTo(r * 0.25, r * 0.58);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.playerBody;
    ctx.beginPath();
    ctx.arc(-r * 0.08, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 12. Particles & floating callouts
  for (const p of state.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(ox + p.x * tile, oy + p.y * tile, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const f of state.floatingTexts) {
    const a = Math.max(0, Math.min(1, f.life / 0.6));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '800 12.5px system-ui, sans-serif';
    const fx = Math.max(ox + 72, Math.min(ox + boardW - 72, ox + f.x * tile));
    const fy = Math.max(oy + 18, Math.min(oy + boardH - 14, oy + f.y * tile));
    const tw = ctx.measureText(f.text).width + 14;
    ctx.fillStyle = 'rgba(13, 19, 32, 0.86)';
    drawRoundedRect(ctx, fx - tw / 2, fy - 11, tw, 20, 5);
    ctx.fill();
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy - 0.5);
    ctx.restore();
  }

  // Celebratory route-comparison legend strip at top of revealed vault on Victory (leaves maze 100% open!)
  if (state.mode === 'finished') {
    const msg = 'VAULT CLEARED · CRIMSON = YOUR ROUTE · DASHED TEAL = OPTIMAL PAR ROUTE';
    ctx.save();
    ctx.font = '800 12px system-ui, sans-serif';
    const bw = Math.min(boardW - 20, ctx.measureText(msg).width + 30);
    const bx = ox + (boardW - bw) / 2;
    const by = oy + 8;
    ctx.fillStyle = 'rgba(13, 22, 36, 0.92)';
    drawRoundedRect(ctx, bx, by, bw, 28, 7);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, bx + bw / 2, by + 14);
    ctx.restore();
  }

  // 13. Subtle wing subtitle / event banner at top of vault
  if (state.bannerTimer > 0 && state.bannerText && state.mode === 'playing') {
    const alpha = Math.min(1, state.bannerTimer / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 13px system-ui, sans-serif';
    const bw = Math.min(boardW - 24, ctx.measureText(state.bannerText).width + 32);
    const bx = ox + (boardW - bw) / 2;
    const by = oy + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    drawRoundedRect(ctx, bx, by, bw, 30, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 208, 140, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.bannerText, bx + bw / 2, by + 15);
    ctx.restore();
  }

  // Golden finish flash bloom
  if (state.finishFlash > 0) {
    ctx.fillStyle = `rgba(254, 243, 199, ${state.finishFlash * 0.45})`;
    ctx.fillRect(0, VIEWPORT.hudHeight, VIEWPORT.width - VIEWPORT.folioWidth, VIEWPORT.height - VIEWPORT.hudHeight);
  }

  return layout;
}
