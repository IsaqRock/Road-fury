import { CarId, getCarDef, UpgradesState } from './constants';

// High-detail HD pixel-art full-screen Workshop Garage renderer
// Rich material textures (brick, metal, concrete), warm overhead lighting, roll-up bay door,
// hydraulic lift, steel platform, stacked round tires, floating sparks,
// LARGE 3/4-VIEW player car (supports all 6 unlockable cars + locked silhouette!),
// global upgrade visuals, and prominent animated mechanic.

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function pxCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, step: number, col: string) {
  ctx.fillStyle = col;
  const r = Math.max(step, Math.round(radius));
  const r2 = r * r;
  const s = Math.max(1, Math.round(step));
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  for (let dy = -r; dy <= r; dy += s) {
    const inside = r2 - dy * dy;
    if (inside < 0) continue;
    const span = Math.floor(Math.sqrt(inside) / s) * s;
    ctx.fillRect(icx - span, icy + dy, span * 2 + s, s);
  }
}

export interface WorkshopFx {
  upgradeFlash: number;
  mechanicCheer: number;
}

export function renderWorkshopScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  time: number,
  upgrades: UpgradesState,
  fx: WorkshopFx,
  carId: CarId = 'sports',
  locked = false
) {
  ctx.imageSmoothingEnabled = false;

  const roofBottom = Math.round(Math.max(66, Math.min(96, H * 0.21)));
  const platformY = Math.round(H - Math.max(26, Math.min(44, H * 0.09)));
  const wallBottom = Math.round(platformY - Math.max(22, Math.min(44, H * 0.11)));
  const wainscotY = Math.round(roofBottom + (wallBottom - roofBottom) * 0.56);

  // 1. BRICK BACK WALL
  px(ctx, 0, 0, W, wallBottom, '#1f1b1a');
  const brickH = 18;
  const brickW = 46;
  for (let row = 0, y = roofBottom; y < wainscotY; row++, y += brickH + 2) {
    const off = (row % 2) * (brickW / 2 + 1);
    for (let x = -off; x < W + brickW; x += brickW + 2) {
      const n = hash2(x * 0.13, y * 0.17);
      const base =
        n < 0.2 ? '#4d322c' : n < 0.45 ? '#5b3930' : n < 0.72 ? '#462e29' : n < 0.88 ? '#654035' : '#3d2825';
      px(ctx, x, y, brickW, brickH, base);
      px(ctx, x + 2, y, brickW - 4, 2, n > 0.5 ? '#7c4f41' : '#6c4539');
      px(ctx, x, y + brickH - 3, brickW, 3, '#2d1e1b');
      if (n > 0.35) px(ctx, x + Math.round(n * 28), y + 6, 4, 3, '#2f201d');
      if (n < 0.65) px(ctx, x + Math.round((1 - n) * 26) + 6, y + 10, 3, 2, '#7b4d3f');
    }
  }

  // Lower corrugated steel wainscot panel
  px(ctx, 0, wainscotY, W, wallBottom - wainscotY, '#1d2430');
  for (let x = 0; x < W; x += 14) {
    px(ctx, x, wainscotY + 8, 6, wallBottom - wainscotY - 8, '#283244');
    px(ctx, x + 6, wainscotY + 8, 2, wallBottom - wainscotY - 8, '#364359');
    px(ctx, x + 8, wainscotY + 8, 6, wallBottom - wainscotY - 8, '#141a24');
  }
  px(ctx, 0, wainscotY - 8, W, 12, '#0a1020');
  for (let hx = 0; hx < W; hx += 28) {
    px(ctx, hx, wainscotY - 6, 14, 7, (hx / 28) % 2 === 0 ? '#eab308' : '#181c24');
  }
  px(ctx, 0, wallBottom - 16, W, 16, 'rgba(8,10,16,0.52)');
  px(ctx, 0, wallBottom - 6, W, 6, '#0a0e17');

  // Horizontal steel conduit pipes
  px(ctx, 0, roofBottom + 18, W, 8, '#0f141e');
  px(ctx, 0, roofBottom + 20, W, 3, '#64748b');
  px(ctx, 0, roofBottom + 23, W, 2, '#334155');
  for (let cx = 60; cx < W; cx += 110) {
    px(ctx, cx, roofBottom + 15, 10, 14, '#1e293b');
    px(ctx, cx + 2, roofBottom + 17, 6, 4, '#94a3b8');
  }

  // 2. LARGE ROLL-UP BAY DOOR
  const doorW = Math.round(Math.min(W * 0.48, 520));
  const doorX = Math.round(W * 0.56 - doorW / 2);
  const doorTop = roofBottom + 36;
  const doorH = wallBottom - doorTop;
  px(ctx, doorX - 16, doorTop - 12, doorW + 32, doorH + 12, '#0c1018');
  px(ctx, doorX - 10, doorTop - 6, doorW + 20, doorH + 6, '#334155');
  px(ctx, doorX - 6, doorTop - 6, 4, doorH + 6, '#64748b');
  px(ctx, doorX + doorW + 2, doorTop - 6, 4, doorH + 6, '#1e293b');
  for (let sy = doorTop + 40; sy < wallBottom - 6; sy += 24) {
    px(ctx, doorX - 14, sy, 8, 12, '#eab308');
    px(ctx, doorX + doorW + 6, sy, 8, 12, '#eab308');
  }
  const shutterBottom = wallBottom - 26;
  for (let y = doorTop; y < shutterBottom; y += 14) {
    const shade = (Math.floor((y - doorTop) / 14) % 2) === 0 ? '#3e4a5c' : '#313b4b';
    px(ctx, doorX, y, doorW, 12, shade);
    px(ctx, doorX, y, doorW, 3, '#58677e');
    px(ctx, doorX, y + 9, doorW, 3, '#202733');
  }
  const winY = doorTop + 26;
  const winCount = 5;
  const winGap = 14;
  const winW = Math.floor((doorW - winGap * (winCount + 1)) / winCount);
  for (let i = 0; i < winCount; i++) {
    const wx = doorX + winGap + i * (winW + winGap);
    px(ctx, wx - 2, winY - 2, winW + 4, 24, '#0c1018');
    px(ctx, wx, winY, winW, 20, '#7c3f2c');
    px(ctx, wx, winY + 2, winW, 8, '#c26939');
    px(ctx, wx + 4, winY + 3, 10, 14, 'rgba(254,240,138,0.28)');
  }
  px(ctx, doorX, shutterBottom, doorW, 8, '#1e293b');
  px(ctx, doorX, shutterBottom + 8, doorW, 18, '#2b1812');
  px(ctx, doorX, shutterBottom + 10, doorW, 8, '#9a3412');
  px(ctx, doorX, shutterBottom + 18, doorW, 8, '#451a03');
  px(ctx, doorX + Math.round(doorW / 2) - 22, shutterBottom - 8, 44, 6, '#94a3b8');

  // 3. CORRUGATED METAL ROOF & TRUSS
  px(ctx, 0, 0, W, roofBottom, '#12161f');
  for (let x = 0; x < W; x += 24) {
    px(ctx, x, 0, 8, roofBottom - 18, '#252e3f');
    px(ctx, x + 8, 0, 4, roofBottom - 18, '#364156');
    px(ctx, x + 12, 0, 12, roofBottom - 18, '#141923');
  }
  px(ctx, 0, roofBottom - 20, W, 20, '#0a0e17');
  px(ctx, 0, roofBottom - 16, W, 5, '#4b5563');
  px(ctx, 0, roofBottom - 14, W, 2, '#9ca3af');
  px(ctx, 0, roofBottom - 7, W, 4, '#1f2937');
  for (let rx = 16; rx < W; rx += 48) px(ctx, rx, roofBottom - 12, 4, 4, '#cbd5e1');

  for (const bx of [Math.round(W * 0.03), Math.round(W * 0.94)]) {
    px(ctx, bx, roofBottom, 34, wallBottom - roofBottom, '#0f141e');
    px(ctx, bx + 4, roofBottom, 26, wallBottom - roofBottom, '#2a3446');
    px(ctx, bx + 8, roofBottom, 6, wallBottom - roofBottom, '#475569');
    px(ctx, bx + 20, roofBottom, 8, wallBottom - roofBottom, '#18202c');
  }

  // 4. WALL DECORATIONS
  const mapX = Math.max(Math.round(W * 0.09), 64);
  const mapW = Math.min(164, Math.max(100, doorX - mapX - 24));
  if (mapW >= 96) drawWallMap(ctx, mapX, roofBottom + 44, mapW, 96);
  const pegX = doorX + doorW + 22;
  const pegW = Math.min(176, Math.round(W * 0.92) - pegX);
  if (pegW >= 96) drawToolPegboard(ctx, pegX, roofBottom + 42, pegW, 104);

  // 5. CONCRETE FLOOR
  px(ctx, 0, wallBottom, W, H - wallBottom, '#313640');
  for (let fy = wallBottom; fy < H; fy += 8) {
    const t = (fy - wallBottom) / Math.max(1, H - wallBottom);
    ctx.fillStyle = t < 0.25 ? 'rgba(10,12,18,0.28)' : t < 0.55 ? 'rgba(20,24,32,0.08)' : 'rgba(8,10,16,0.22)';
    ctx.fillRect(0, fy, W, 8);
  }
  for (let gy = wallBottom + 4; gy < H - 4; gy += 10) {
    for (let gx = 4; gx < W - 4; gx += 18) {
      const n = hash2(gx * 0.23, gy * 0.31);
      if (n > 0.72) px(ctx, gx + n * 8, gy, 4, 3, '#434a58');
      else if (n < 0.22) px(ctx, gx + n * 10, gy, 4, 3, '#232831');
    }
  }
  const stripeY = wallBottom + Math.round((H - wallBottom) * 0.56);
  px(ctx, 0, stripeY - 2, W, 14, '#11151d');
  for (let sx = 0; sx < W; sx += 36) {
    px(ctx, sx, stripeY, 18, 10, (sx / 36) % 2 === 0 ? '#ca8a04' : '#181c24');
  }

  // 6. PROPS
  drawRoundTireStack(ctx, Math.round(W * 0.06), wallBottom - 8, 3);
  drawToolCabinet(ctx, Math.round(W * 0.12), wallBottom - 98);
  drawWoodenCrate(ctx, Math.round(W * 0.78), wallBottom - 58, 60);
  drawWoodenCrate(ctx, Math.round(W * 0.79), wallBottom - 108, 48);
  drawOilDrum(ctx, Math.round(W * 0.87), wallBottom - 70);
  drawRoundTireStack(ctx, Math.round(W * 0.91), wallBottom - 6, 2);

  // 7. HYDRAULIC LIFT & PLATFORM
  const stageAvailH = Math.max(120, platformY - roofBottom - 26);
  const maxScaleByH = stageAvailH / 54;
  const maxScaleByW = (W * 0.42) / 120;
  const carScale = Math.max(2.5, Math.min(5.2, Math.floor(Math.min(maxScaleByH, maxScaleByW) * 2) / 2));
  const carPixelW = Math.round(118 * carScale);
  const carCenterX = Math.round(W * 0.56);

  const liftLeftX = carCenterX - Math.round(carPixelW * 0.56);
  const liftRightX = carCenterX + Math.round(carPixelW * 0.56) - 22;
  drawHydraulicLiftPost(ctx, liftLeftX, roofBottom + 18, platformY - 4);
  drawHydraulicLiftPost(ctx, liftRightX, roofBottom + 18, platformY - 4);

  // 8. WARM OVERHEAD LAMP
  const sway = Math.sin(time * 1.1) * 5;
  const lampX = Math.round(carCenterX + sway);
  const lampY = roofBottom + 12;
  px(ctx, carCenterX - 2, roofBottom - 2, 4, lampY - roofBottom + 4, '#0a1020');

  ctx.save();
  const flashBoost = fx.upgradeFlash > 0 ? 0.14 * fx.upgradeFlash : 0;
  ctx.fillStyle = locked
    ? `rgba(148, 163, 184, ${0.08 + flashBoost})`
    : `rgba(251, 191, 36, ${0.11 + flashBoost})`;
  ctx.beginPath();
  ctx.moveTo(lampX - 38, lampY + 18);
  ctx.lineTo(lampX + 38, lampY + 18);
  ctx.lineTo(lampX + Math.round(carPixelW * 0.85), platformY + 60);
  ctx.lineTo(lampX - Math.round(carPixelW * 0.96), platformY + 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = locked
    ? `rgba(226, 232, 240, ${0.07 + flashBoost})`
    : `rgba(254, 240, 138, ${0.13 + flashBoost})`;
  ctx.beginPath();
  ctx.moveTo(lampX - 24, lampY + 18);
  ctx.lineTo(lampX + 24, lampY + 18);
  ctx.lineTo(lampX + Math.round(carPixelW * 0.56), platformY + 42);
  ctx.lineTo(lampX - Math.round(carPixelW * 0.56), platformY + 42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  px(ctx, lampX - 46, lampY, 92, 18, '#0a1020');
  px(ctx, lampX - 42, lampY + 4, 84, 10, '#334155');
  px(ctx, lampX - 36, lampY + 4, 34, 4, '#64748b');
  px(ctx, lampX - 28, lampY - 8, 56, 10, '#1e293b');
  px(ctx, lampX - 22, lampY + 14, 44, 10, '#fef08a');
  px(ctx, lampX - 14, lampY + 16, 28, 6, '#ffffff');

  ctx.save();
  ctx.fillStyle = locked ? 'rgba(148, 163, 184, 0.14)' : 'rgba(254, 215, 102, 0.21)';
  ctx.beginPath();
  ctx.ellipse(carCenterX, platformY + 4, carPixelW * 0.64, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 9. STEEL PLATFORM
  const platW = Math.round(carPixelW * 1.14);
  const platX = Math.round(carCenterX - platW / 2);
  const platH = 22;
  px(ctx, platX - 8, platformY + platH - 2, platW + 16, 12, 'rgba(6,8,14,0.65)');
  px(ctx, platX - 12, platformY - 8, platW + 24, 12, '#4b5563');
  px(ctx, platX - 8, platformY - 6, platW + 16, 8, '#64748b');
  for (let dx = platX + 6; dx < platX + platW - 6; dx += 18) px(ctx, dx, platformY - 4, 8, 2, '#94a3b8');
  px(ctx, platX - 14, platformY + 4, platW + 28, platH - 4, '#0f172a');
  px(ctx, platX - 10, platformY + 6, platW + 20, platH - 8, '#334155');
  for (let hx = platX - 8; hx < platX + platW + 6; hx += 28) {
    px(ctx, hx, platformY + 8, 14, platH - 12, Math.floor((hx - platX) / 28) % 2 === 0 ? '#eab308' : '#111827');
  }
  px(ctx, platX - 30, platformY + 6, 18, 16, '#1f2937');
  px(ctx, platX + platW + 12, platformY + 6, 18, 16, '#1f2937');

  // 10. LARGE 3/4-VIEW PLAYER CAR (dynamic colors/shapes per CarId + locked silhouette!)
  drawThreeQuarterCar(ctx, carCenterX, platformY - 2, carScale, upgrades, time, carId, locked);

  // 11. ANIMATED MECHANIC beside platform
  const mechMaxScaleByH = Math.max(2.2, (platformY - roofBottom - 16) / 48);
  const mechScale = Math.max(2.4, Math.min(4.6, Math.min(carScale * 0.94, mechMaxScaleByH)));
  const mechX = Math.max(Math.round(mechScale * 15 + 24), Math.round(platX - Math.max(46, mechScale * 14)));
  drawAnimatedMechanic(ctx, mechX, platformY + 12, mechScale, time, fx.mechanicCheer > 0);

  // 12. AMBIENT WORKSHOP SPARKS & UPGRADE BURST
  for (let i = 0; i < 16; i++) {
    const phase = (time * (0.28 + (i % 5) * 0.08) + i * 0.19) % 1;
    const mx = lampX + Math.sin(time * 0.9 + i * 2.1) * (carPixelW * 0.48);
    const my = lampY + 26 + phase * (platformY - lampY - 20);
    ctx.save();
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
    px(ctx, mx, my, i % 4 === 0 ? 4 : 3, i % 4 === 0 ? 4 : 3, i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fbbf24' : '#fb923c');
    ctx.restore();
  }

  if (Math.sin(time * 3.7) > 0.72) {
    for (let s = 0; s < 5; s++) {
      const a = hash2(s, Math.floor(time * 12)) * Math.PI * 2;
      const dist = 6 + hash2(s + 3, Math.floor(time * 12)) * 24;
      px(ctx, liftRightX + 8 + Math.cos(a) * dist, wallBottom - 26 + Math.sin(a) * dist, 4, 4, s % 2 === 0 ? '#fef08a' : '#f97316');
    }
  }

  if (fx.upgradeFlash > 0) {
    ctx.save();
    ctx.globalAlpha = fx.upgradeFlash;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + time * 6;
      const dist = (1 - fx.upgradeFlash) * 165 + 42;
      px(ctx, Math.round(carCenterX + Math.cos(a) * dist), Math.round(platformY - carScale * 22 + Math.sin(a) * dist * 0.52), 8, 8, i % 2 === 0 ? '#facc15' : '#fb923c');
    }
    ctx.restore();
  }
}

function drawHydraulicLiftPost(ctx: CanvasRenderingContext2D, x: number, topY: number, bottomY: number) {
  const h = bottomY - topY;
  px(ctx, x - 3, topY, 28, h, '#0a1020');
  px(ctx, x, topY, 22, h, '#1d4ed8');
  px(ctx, x + 3, topY, 6, h, '#60a5fa');
  px(ctx, x + 14, topY, 6, h, '#1e3a8a');
  px(ctx, x - 6, topY - 8, 34, 10, '#0a1020');
  px(ctx, x - 3, topY - 5, 28, 6, '#64748b');
  for (let cy = bottomY - 58; cy < bottomY - 8; cy += 16) {
    px(ctx, x + 2, cy, 18, 8, '#eab308');
    px(ctx, x + 2, cy + 8, 18, 4, '#0f172a');
  }
  px(ctx, x + 24, topY + 6, 3, h - 18, '#94a3b8');
  px(ctx, x - 12, bottomY - 10, 46, 12, '#0a1020');
  px(ctx, x - 9, bottomY - 7, 40, 7, '#475569');
}

function drawWallMap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  px(ctx, x - 5, y - 5, w + 10, h + 10, '#0a1020');
  px(ctx, x - 2, y - 2, w + 4, h + 4, '#78350f');
  px(ctx, x, y, w, h, '#e2d3ad');
  px(ctx, x + 10, y + 16, Math.round(w * 0.34), Math.round(h * 0.42), '#84cc16');
  px(ctx, x + Math.round(w * 0.56), y + 36, Math.round(w * 0.3), Math.round(h * 0.38), '#65a30d');
  px(ctx, x + Math.round(w * 0.36), y + 12, Math.round(w * 0.24), Math.round(h * 0.28), '#3b82f6');
  const pts: Array<[number, number]> = [[0.12, 0.78], [0.28, 0.50], [0.48, 0.65], [0.68, 0.34], [0.86, 0.22]];
  for (let i = 0; i < pts.length - 1; i++) {
    const x1 = x + w * pts[i][0], y1 = y + h * pts[i][1];
    const x2 = x + w * pts[i + 1][0], y2 = y + h * pts[i + 1][1];
    for (let s = 0; s <= 12; s++) px(ctx, x1 + ((x2 - x1) * s) / 12 - 2, y1 + ((y2 - y1) * s) / 12 - 2, 4, 4, '#dc2626');
  }
  px(ctx, x + w * 0.12 - 4, y + h * 0.78 - 4, 8, 8, '#facc15');
  px(ctx, x + w * 0.86 - 5, y + h * 0.22 - 5, 10, 10, '#dc2626');
}

function drawToolPegboard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  px(ctx, x - 5, y - 5, w + 10, h + 10, '#0a1020');
  px(ctx, x, y, w, h, '#3a4354');
  px(ctx, x, y, w, 4, '#64748b');
  for (let py = y + 10; py < y + h - 8; py += 12) {
    for (let pxPos = x + 10; pxPos < x + w - 8; pxPos += 12) px(ctx, pxPos, py, 2, 2, '#1a202b');
  }
  for (let i = 0; i < 4; i++) {
    const wx = x + 16 + i * 16;
    px(ctx, wx, y + 16, 6, 40 + (i % 2) * 14, '#cbd5e1');
    px(ctx, wx - 2, y + 12, 10, 8, '#94a3b8');
  }
  for (let i = 0; i < 3; i++) {
    const sx = x + Math.round(w * 0.58) + i * 16;
    px(ctx, sx, y + 18, 7, 18, i % 2 === 0 ? '#dc2626' : '#facc15');
    px(ctx, sx + 2, y + 36, 3, 28, '#cbd5e1');
  }
}

function drawToolCabinet(ctx: CanvasRenderingContext2D, x: number, y: number) {
  px(ctx, x - 4, y - 4, 88, 106, '#0a1020');
  px(ctx, x, y, 80, 98, '#b91c1c');
  px(ctx, x, y, 80, 8, '#ef4444');
  for (let dy = 14; dy < 88; dy += 18) {
    px(ctx, x + 6, y + dy, 66, 14, '#991b1b');
    px(ctx, x + 16, y + dy + 5, 46, 4, '#e2e8f0');
  }
}

function drawRoundTireStack(ctx: CanvasRenderingContext2D, x: number, bottomY: number, count: number) {
  for (let i = 0; i < count; i++) {
    const ty = bottomY - (i + 1) * 19;
    px(ctx, x + 4, ty, 44, 21, '#0a0e17');
    px(ctx, x, ty + 3, 52, 15, '#0a0e17');
    px(ctx, x + 4, ty + 3, 44, 14, '#1f2937');
    px(ctx, x + 8, ty + 5, 22, 4, '#4b5563');
  }
}

function drawWoodenCrate(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  px(ctx, x - 3, y - 3, size + 6, size + 6, '#0a1020');
  px(ctx, x, y, size, size, '#b45309');
  px(ctx, x + 6, y + 6, size - 12, size - 12, '#78350f');
  for (let i = 0; i < size - 16; i += 4) px(ctx, x + 8 + i, y + 8 + i, 6, 6, '#d97706');
}

function drawOilDrum(ctx: CanvasRenderingContext2D, x: number, y: number) {
  px(ctx, x - 3, y - 3, 46, 76, '#0a1020');
  px(ctx, x, y, 40, 70, '#1e40af');
  px(ctx, x + 4, y + 2, 10, 66, '#3b82f6');
  px(ctx, x, y + 18, 40, 6, '#0f172a');
  px(ctx, x, y + 46, 40, 6, '#0f172a');
  px(ctx, x + 13, y + 29, 14, 12, '#facc15');
}

function drawAnimatedMechanic(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  floorY: number,
  s: number,
  time: number,
  cheering: boolean
) {
  const breath = Math.sin(time * 2.8);
  const bob = Math.round(breath * 1.2) * s * 0.48;
  const chestLift = breath > 0.35 ? -0.45 * s : 0;
  const blink = Math.floor(time * 1.1) % 5 === 0 && time % 1 < 0.14;
  const armWave = Math.sin(time * 2.2) * 3.0 + Math.sin(time * 4.4) * 0.7;
  const armLift = cheering ? -12 + Math.sin(time * 14) * 1.8 : armWave;
  const wrenchGleam = Math.sin(time * 3.6) > 0.72;

  const drawR = (dx: number, dy: number, w: number, h: number, col: string) =>
    px(ctx, centerX + dx * s, floorY + dy * s + bob, w * s, h * s, col);
  const drawTorso = (dx: number, dy: number, w: number, h: number, col: string) =>
    px(ctx, centerX + dx * s, floorY + dy * s + bob + chestLift, w * s, h * s, col);

  px(ctx, centerX - 13 * s, floorY - 2 * s, 26 * s, 6 * s, 'rgba(4,6,12,0.52)');
  px(ctx, centerX - 10 * s, floorY - 2 * s, 20 * s, 4 * s, 'rgba(2,4,8,0.72)');

  px(ctx, centerX - 9.5 * s, floorY - 5 * s, 8.5 * s, 5 * s, '#0a0e17');
  px(ctx, centerX - 8.5 * s, floorY - 4 * s, 6.5 * s, 3 * s, '#292524');
  px(ctx, centerX + 1 * s, floorY - 5 * s, 8.5 * s, 5 * s, '#0a0e17');
  px(ctx, centerX + 2 * s, floorY - 4 * s, 6.5 * s, 3 * s, '#292524');

  drawR(-8, -16, 7, 12, '#0a1020');
  drawR(-7, -16, 5, 11, '#1d4ed8');
  drawR(-6, -16, 2, 11, '#3b82f6');
  drawR(1, -16, 7, 12, '#0a1020');
  drawR(2, -16, 5, 11, '#1d4ed8');

  drawTorso(-9, -29, 18, 14, '#0a1020');
  drawTorso(-8, -28, 16, 12, '#eab308');
  drawTorso(-8, -28, 5, 12, '#facc15');
  drawTorso(-6, -24, 12, 9, '#1d4ed8');
  drawTorso(-5, -28, 2, 5, '#1d4ed8');
  drawTorso(3, -28, 2, 5, '#1d4ed8');
  drawTorso(-5, -24, 1.5, 1.5, '#facc15');
  drawTorso(3.5, -24, 1.5, 1.5, '#facc15');

  drawTorso(-12.5, -27, 4.5, 11, '#0a1020');
  drawTorso(-11.5, -26, 2.5, 9, '#facc15');
  drawTorso(-11.5, -18, 3, 3, '#f1c27d');

  drawTorso(-7, -41, 14, 13, '#0a1020');
  drawTorso(-6, -40, 12, 11, '#e0ac69');
  drawTorso(-6, -40, 5, 9, '#f1c27d');
  drawTorso(-4, -33, 9, 3, '#451a03');
  drawTorso(0, -32, 3, 1, '#f8fafc');
  if (!blink) {
    drawTorso(1, -36, 2, 2, '#0a1020');
    drawTorso(-3, -36, 2, 2, '#0a1020');
  }

  drawTorso(-8, -45, 16, 6, '#0a1020');
  drawTorso(-7, -44, 14, 4, '#dc2626');
  drawTorso(-2, -45, 6, 3, '#0a1020');
  drawTorso(-1, -44, 4, 2, '#38bdf8');

  const ay = Math.round(armLift);
  drawTorso(8, -27 + ay * 0.4, 5, 10, '#0a1020');
  drawTorso(9, -26 + ay * 0.4, 3, 8, '#eab308');
  drawTorso(9, -18 + ay * 0.4, 3, 3, '#f1c27d');
  drawTorso(10, -34 + ay, 5, 18, '#0a1020');
  drawTorso(11, -33 + ay, 3, 16, '#cbd5e1');
  drawTorso(8, -38 + ay, 9, 6, '#0a1020');
  drawTorso(9, -37 + ay, 7, 4, '#94a3b8');
  if (wrenchGleam) drawTorso(9, -38 + ay, 3, 2, '#ffffff');
}

// ===========================================================================
// LARGE 3/4-VIEW CAR RENDERER (front-right angle showing hood, roof, windshield & flank!)
// Supports all 6 cars with unique silhouettes, global upgrades & locked state.
// ===========================================================================
function drawThreeQuarterCar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  floorY: number,
  s: number,
  upgrades: UpgradesState,
  time: number,
  carId: CarId,
  locked: boolean
) {
  const def = getCarDef(carId);
  const body = locked ? '#1e293b' : def.bodyColor;
  const shade = locked ? '#0f172a' : def.shadeColor;
  const hi = locked ? '#475569' : def.accentColor;
  const stripe = locked ? '#020617' : def.stripeColor;
  const glass = locked ? '#0b1220' : '#1e3a8a';
  const glassRef = locked ? '#334155' : '#93c5fd';

  const ox = centerX - Math.round(58 * s);
  const oy = floorY - Math.round(48 * s);
  const bounce = Math.round(Math.sin(time * 2.5) * 0.5) * s * 0.25;

  const r = (x: number, y: number, w: number, h: number, col: string) =>
    px(ctx, ox + x * s, oy + y * s + bounce, w * s, h * s, col);

  // Heavy elliptical 3/4 ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(2,4,8,0.68)';
  px(ctx, ox + 2 * s, floorY - 3 * s, 114 * s, 9 * s, 'rgba(2,4,8,0.72)');
  px(ctx, ox + 10 * s, floorY - 7 * s, 98 * s, 6 * s, 'rgba(2,4,8,0.44)');
  ctx.restore();

  // Far-side right front peeking tire (gives real 3/4 depth!)
  pxCircle(ctx, ox + 99 * s, oy + 36 * s + bounce, 7.5 * s, s, '#070a10');
  pxCircle(ctx, ox + 99 * s, oy + 36 * s + bounce, 6 * s, s, '#1f2937');

  // --- REAR EXHAUST PIPES ---
  const exhaustCount = upgrades.engine >= 4 ? 2 : 1;
  const idleHeat = !locked && Math.sin(time * 8) > 0.35;
  r(2, 31, 9, 4, '#0a1020');
  r(3, 32, 7, 2, '#94a3b8');
  if (idleHeat) r(0, 32, 2, 2, upgrades.engine >= 4 ? '#38bdf8' : '#fb923c');
  if (exhaustCount === 2) {
    r(2, 35, 9, 4, '#0a1020');
    r(3, 36, 7, 2, '#cbd5e1');
  }

  // --- BODY SILHOUETTE (distinct per carId!) ---
  const isPickup = carId === 'pickup';
  const isTank = carId === 'tank';
  const isProto = carId === 'proto';
  const isMuscle = carId === 'muscle';
  const isRally = carId === 'rally';

  if (isTank) {
    // Armoured treaded tank hull in 3/4 view!
    r(6, 20, 102, 22, '#0a1020');
    r(8, 22, 98, 17, '#1f2937'); // dark caterpillar tread block
    for (let tx = 10; tx < 102; tx += 10) r(tx, 35, 6, 4, '#475569');
    r(10, 17, 94, 14, '#0a1020');
    r(12, 19, 90, 10, body);
    r(12, 19, 88, 3, hi);
    r(12, 26, 90, 3, shade);
    // Heavy sloped front armor face (3/4 perspective!)
    r(82, 19, 20, 13, shade);
    r(86, 22, 14, 4, stripe);
    // Rotating turret box on top
    r(28, 7, 46, 13, '#0a1020');
    r(30, 9, 42, 10, body);
    r(30, 9, 40, 3, hi);
    // Main tank cannon barrel pointing forward-right
    r(70, 11, 42, 6, '#0a1020');
    r(70, 12, 40, 3, '#94a3b8');
    r(108, 11, 6, 6, locked ? '#334155' : '#f59e0b');
    // Glowing viewport slit
    r(54, 12, 14, 3, locked ? '#334155' : '#a3e635');
  } else {
    // Main outer dark silhouette (wider front fascia for convincing 3/4 perspective!)
    r(5, 22, 102, 18, '#0a1020');
    r(14, 18, 88, 8, '#0a1020');
    // Upper cabin roof (shifted subtly inward to reveal wide front windshield!)
    const cabX = isPickup ? 24 : 18;
    const cabW = isPickup ? 38 : isProto ? 46 : 48;
    r(cabX, 10, cabW, 12, '#0a1020');

    // Side body flank (left -> rear-right)
    r(7, 23, 74, 15, body);
    r(7, 23, 74, 3, hi);
    r(7, 32, 74, 4, shade);

    // Pickup open cargo bed with dark interior floor
    if (isPickup) {
      r(7, 21, 20, 6, '#0a1020');
      r(9, 22, 16, 4, '#334155');
    }

    // 3/4 FRONT-RIGHT FASCIA & GRILLE (angled volume facing viewer!)
    r(80, 21, 25, 17, shade);
    r(82, 22, 21, 4, body);
    r(86, 28, 17, 7, '#0a1020'); // recessed front grille
    r(88, 29, 13, 5, '#1e293b');
    for (let gx = 90; gx < 100; gx += 4) r(gx, 29, 2, 5, isMuscle ? '#64748b' : '#475569');

    // 3/4 Angled HOOD top deck with racing stripe(s)
    r(56, 19, 44, 6, hi);
    r(58, 20, 40, 4, body);
    if (isMuscle || isRally || isProto) {
      r(72, 19, 12, 6, stripe);
    }

    // Cabin roof panel + glossy rim highlight
    r(cabX + 2, 12, cabW - 4, 9, body);
    r(cabX + 3, 12, cabW - 6, 3, hi);
    if (isRally) r(cabX + 10, 12, 12, 2, '#facc15');

    // Side windows
    r(cabX + 4, 14, Math.round(cabW * 0.38), 7, '#0a1020');
    r(cabX + 5, 15, Math.round(cabW * 0.38) - 2, 5, glass);
    r(cabX + 8, 15, 3, 5, glassRef);

    // WIDE 3/4 FRONT WINDSHIELD facing right-viewer!
    const wsX = cabX + Math.round(cabW * 0.48);
    r(wsX, 13, 24, 9, '#0a1020');
    r(wsX + 2, 14, 20, 7, glass);
    r(wsX + 6, 14, 4, 7, glassRef);
    r(wsX + 12, 14, 2, 7, '#e0f2fe');

    // Twin front headlights (bright warm yellow-white on 3/4 front face!)
    r(81, 24, 6, 5, '#0a1020');
    r(82, 25, 4, 3, locked ? '#334155' : isProto ? '#22d3ee' : '#fef08a');
    r(99, 25, 6, 5, '#0a1020');
    r(100, 26, 4, 3, locked ? '#334155' : isProto ? '#22d3ee' : '#fde047');
    if (!locked) {
      r(83, 25, 2, 2, '#ffffff');
      r(101, 26, 2, 2, '#ffffff');
    }

    // Rear taillight + racing spoiler (for sports/rally/proto)
    r(6, 25, 4, 6, locked ? '#334155' : '#ef4444');
    if (carId === 'sports' || isRally || isProto) {
      r(4, 13, 14, 4, '#0a1020');
      r(5, 14, 12, 2, isProto ? '#22d3ee' : hi);
      r(8, 17, 4, 5, '#1e293b');
    }

    // Side racing pinstripe & door handle
    r(9, 29, 70, 2, stripe);
    r(42, 26, 5, 2, '#cbd5e1');

    // Near-side 3/4 wheels (bigger, deeper, detailed alloy rims!)
    const wheelY = oy + 37 * s;
    for (const wx of [26, 78]) {
      const wcx = ox + wx * s;
      pxCircle(ctx, wcx, wheelY - 1 * s, 11 * s, s, '#070a10');
      pxCircle(ctx, wcx, wheelY, 9.2 * s, s, '#111827');
      pxCircle(ctx, wcx, wheelY, 7.6 * s, s, '#1f2937');
      pxCircle(ctx, wcx, wheelY, 5.2 * s, s, '#64748b');
      pxCircle(ctx, wcx, wheelY, 4.2 * s, s, locked ? '#475569' : '#cbd5e1');
      pxCircle(ctx, wcx, wheelY, 3.0 * s, s, '#1e293b');
      px(ctx, wcx - 3.5 * s, wheelY - 0.5 * s, 7 * s, 1.5 * s, locked ? '#64748b' : '#f8fafc');
      px(ctx, wcx - 0.5 * s, wheelY - 3.5 * s, 1.5 * s, 7 * s, locked ? '#64748b' : '#f8fafc');
      pxCircle(ctx, wcx, wheelY, 1.6 * s, s, locked ? '#475569' : '#facc15');
    }
  }

  // --- GLOBAL UPGRADE VISUALS (shown on unlocked cars!) ---
  if (!locked) {
    // Blindagem plates
    if (upgrades.armor >= 2 && !isTank) {
      r(14, 33, 66, 3, '#475569');
      r(16, 33, 62, 1, '#94a3b8');
    }
    if (upgrades.armor >= 3 && !isTank) {
      r(32, 26, 28, 9, '#0a1020');
      r(34, 27, 24, 7, '#64748b');
      r(35, 28, 22, 2, '#cbd5e1');
    }
    // Motor hood blower
    if (upgrades.engine >= 2 && !isTank) {
      r(68, 15, 16, 6, '#0a1020');
      r(70, 16, 12, 4, '#94a3b8');
      r(81, 17, 3, 3, upgrades.engine >= 5 ? '#38bdf8' : '#ef4444');
    }
    // Para-choque bullbar/ram plow on 3/4 front face!
    if (upgrades.bumper >= 1) {
      const bW = 6 + upgrades.bumper * 1.4;
      r(101, 22, bW, 16, '#0a1020');
      r(103, 24, bW - 3, 12, upgrades.bumper >= 4 ? '#facc15' : '#94a3b8');
      if (upgrades.bumper >= 3) {
        r(101 + bW, 25, 5, 3, '#e2e8f0');
        r(101 + bW, 32, 5, 3, '#e2e8f0');
      }
    }
    // Roof Metralhadora turret
    if (!isTank) {
      const mg = upgrades.machineGun;
      r(32, 6, 18, 6, '#0a1020');
      r(34, 7, 14, 4, mg >= 5 ? '#facc15' : '#64748b');
      const bLen = 14 + mg * 3;
      r(50, 6, bLen, 4, '#0a1020');
      r(50, 7, bLen - 2, 2, '#e2e8f0');
      if (mg >= 4) r(50, 10, bLen, 3, '#94a3b8');
    }
    // Roof Foguete pod
    if (upgrades.rocket >= 1 && !isTank) {
      r(19, 5, 12, 6, '#0a1020');
      r(20, 6, 10, 4, '#334155');
      r(31, 6, 4, 3, '#ef4444');
    }
  } else {
    // Crisp floating pixel PADLOCK silhouette badge above locked vehicle!
    const lx = centerX;
    const ly = oy - 6 * s + Math.sin(time * 2.4) * 3;
    px(ctx, lx - 14, ly - 18, 28, 16, '#0a1020');
    px(ctx, lx - 10, ly - 26, 20, 12, '#94a3b8');
    px(ctx, lx - 6, ly - 22, 12, 8, '#1e293b');
    px(ctx, lx - 16, ly - 12, 32, 24, '#0a1020');
    px(ctx, lx - 12, ly - 8, 24, 16, '#facc15');
    px(ctx, lx - 12, ly - 8, 24, 4, '#fef08a');
    px(ctx, lx - 3, ly - 2, 6, 7, '#0a1020');
  }
}
