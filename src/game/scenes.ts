// Dedicated HD pixel-art canvas renderers for:
// 1. Loading Screen: animated night-highway background with rushing perspective lights & drifting smoke,
//    fast realistic spinning side-view pixel tire with deep tread grooves & metallic rim reflection,
//    and the user's PNG logo LARGE & STATIONARY in the center hubcap while the wheel spins around it.
// 2. Initial (Showcase) Screen: 3-layer sunset city skyline with twinkling windows, soft halo sun,
//    drifting clouds, moving perspective highway, lit street lamps, light ambient spark shower,
//    and the player's currently selected car featured prominently!

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Crisp stepped pixel-art filled circle
function pxDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  step: number,
  col: string
) {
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

// Draw chunky stepped pixel radial bars (tread lugs, grooves, or spokes)
function drawPixelRingArcs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  count: number,
  angleOffset: number,
  thickness: number,
  step: number,
  col: string
) {
  ctx.fillStyle = col;
  const steps = Math.max(4, Math.round((rOuter - rInner) / step));
  for (let i = 0; i < count; i++) {
    const a = angleOffset + (i * Math.PI * 2) / count;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let j = 0; j <= steps; j++) {
      const rr = rInner + ((rOuter - rInner) * j) / steps;
      const sx = Math.round((cx + cos * rr) / step) * step;
      const sy = Math.round((cy + sin * rr) / step) * step;
      ctx.fillRect(sx - Math.round(thickness / 2), sy - Math.round(thickness / 2), thickness, thickness);
    }
  }
}

// Draw a curved metallic specular highlight arc on the rim lip
function drawRimArcHighlight(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  thickness: number,
  step: number,
  col: string
) {
  ctx.fillStyle = col;
  const count = Math.max(8, Math.round(((endAngle - startAngle) * radius) / step));
  for (let i = 0; i <= count; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / count;
    const sx = Math.round((cx + Math.cos(a) * radius) / step) * step;
    const sy = Math.round((cy + Math.sin(a) * radius) / step) * step;
    ctx.fillRect(sx - Math.round(thickness / 2), sy - Math.round(thickness / 2), thickness, thickness);
  }
}

export function renderLoadingTireScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  time: number,
  progress: number, // 0..1 while filling lights
  launchT: number, // 0..1 after reaching 100% (car shoots upward!)
  carImg: HTMLCanvasElement | null,
  logoImg: HTMLImageElement | null = null
) {
  ctx.imageSmoothingEnabled = false;

  const horizonY = Math.round(H * 0.44);
  const vanishX = Math.round(W * 0.5);

  // 1. Animated Night-Highway Background (sky bands, distant skyline glow, rushing lights & lane dashes)
  const skyBands = ['#04070f', '#060c1b', '#091226', '#0d1832', '#132040', '#182447'];
  const skyBandH = Math.ceil(horizonY / skyBands.length) + 1;
  for (let i = 0; i < skyBands.length; i++) {
    px(ctx, 0, i * skyBandH, W, skyBandH, skyBands[i]);
  }

  // Crisp twinkling night stars
  for (let i = 0; i < 42; i++) {
    const sx = Math.round(hash1(i * 19.3) * W);
    const sy = Math.round(hash1(i * 31.7) * (horizonY - 18));
    const tw = Math.sin(time * (1.4 + (i % 5) * 0.5) + i * 2.1);
    if (tw > 0.1) {
      px(ctx, sx, sy, i % 6 === 0 ? 3 : 2, i % 6 === 0 ? 3 : 2, i % 4 === 0 ? '#bae6fd' : '#f8fafc');
    }
  }

  // Subtle distant night city skyline silhouettes & glowing orange/cyan horizon haze
  ctx.save();
  ctx.globalAlpha = 0.24;
  px(ctx, 0, horizonY - 22, W, 24, launchT > 0 ? '#22c55e' : '#f59e0b');
  ctx.globalAlpha = 0.16;
  px(ctx, 0, horizonY - 46, W, 30, '#38bdf8');
  ctx.restore();

  for (let i = 0; i < 20; i++) {
    const bx = Math.round((i / 20) * W) - 4;
    const bw = Math.round(W / 18) + 2;
    const bh = Math.round(24 + hash1(i * 7.7) * (H * 0.15));
    const by = horizonY - bh;
    px(ctx, bx, by, bw, bh, '#060a14');
    if (hash1(i * 3.1) > 0.35) {
      for (let wy = by + 6; wy < horizonY - 6; wy += 9) {
        for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) {
          if (hash1(wx * 0.5 + wy * 0.9) > 0.72) {
            px(ctx, wx, wy, 3, 3, (wx + wy) % 3 === 0 ? '#38bdf8' : '#fbbf24');
          }
        }
      }
    }
  }

  // Ground dark terrain flanks
  const groundH = H - horizonY;
  px(ctx, 0, horizonY, W, groundH, '#070b14');

  // Night-highway perspective trapezoid
  const roadTopHalf = Math.max(14, Math.round(W * 0.025));
  const roadBotHalf = Math.round(W * 0.48);
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(vanishX - roadTopHalf, horizonY);
  ctx.lineTo(vanishX + roadTopHalf, horizonY);
  ctx.lineTo(vanishX + roadBotHalf, H);
  ctx.lineTo(vanishX - roadBotHalf, H);
  ctx.closePath();
  ctx.fill();

  // Fast-scrolling lane markings, asphalt streaks & red/white side barrier flickers
  const highwaySpeed = launchT > 0 ? 3.8 : 1.7 + progress * 1.45;
  const scroll = (time * highwaySpeed) % 1;
  const strips = 26;
  for (let i = 0; i < strips; i++) {
    const z0 = (i + scroll) / strips;
    const z1 = Math.min(1, z0 + 1 / strips);
    const p0 = Math.pow(z0, 2.0);
    const p1 = Math.pow(z1, 2.0);
    const y0 = horizonY + p0 * groundH;
    const y1 = horizonY + p1 * groundH;
    const sh = Math.max(2, Math.ceil(y1 - y0));
    const hw0 = roadTopHalf + (roadBotHalf - roadTopHalf) * p0;

    if (i % 2 === 0) {
      px(ctx, vanishX - hw0, y0, hw0 * 2, sh, 'rgba(30,41,59,0.22)');
      // Outer glowing barrier ticks
      const tickW = Math.max(3, Math.round(3 + p0 * 10));
      px(ctx, vanishX - hw0 - tickW, y0, tickW, sh, i % 4 === 0 ? '#ef4444' : '#f8fafc');
      px(ctx, vanishX + hw0, y0, tickW, sh, i % 4 === 0 ? '#ef4444' : '#f8fafc');
      // Center yellow dashed line + outer white lane dashes
      const dashW = Math.max(2, Math.round(hw0 * 0.025));
      const dashH = Math.max(2, Math.round(sh * 0.65));
      px(ctx, vanishX - dashW * 0.5, y0, dashW, dashH, '#facc15');
      px(ctx, vanishX - hw0 * 0.48 - dashW * 0.4, y0, Math.max(2, dashW * 0.8), dashH, '#94a3b8');
      px(ctx, vanishX + hw0 * 0.48 - dashW * 0.4, y0, Math.max(2, dashW * 0.8), dashH, '#94a3b8');
    }
  }

  // Rushing perspective speed light streaks (street lamps + oncoming/tail lights!)
  for (let i = 0; i < 16; i++) {
    const isLeft = i % 2 === 0;
    const side = isLeft ? -1 : 1;
    const z = (time * (0.95 + (i % 4) * 0.3) + i * 0.23) % 1;
    const p = Math.pow(z, 2.2);
    const ly = horizonY + p * groundH;
    const hw = roadTopHalf + (roadBotHalf - roadTopHalf) * p;
    const streakLen = Math.round(12 + p * 84);
    const streakH = Math.max(2, Math.round(2 + p * 7));
    const col = i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#fef08a' : '#38bdf8';
    const laneOffset = i < 8 ? 1.12 : 0.72 + (i % 2) * 0.14;
    const lx = vanishX + side * hw * laneOffset;
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, 0.2 + p * 0.75);
    px(ctx, lx - streakLen * 0.5, ly - streakH * 0.5, streakLen, streakH, col);
    px(ctx, lx - streakLen * 0.2, ly - Math.max(1, streakH * 0.25), streakLen * 0.4, Math.max(2, streakH * 0.5), '#ffffff');
    ctx.restore();
  }

  // Subtle horizontal speed lines whipping across edges of screen
  for (let i = 0; i < 14; i++) {
    const frac = hash1(i * 11.3);
    const speed = 420 + (i % 4) * 180;
    const sx = W - (((time * speed + i * 190) % (W + 180)) - 90);
    const sy = Math.round(frac * H);
    if (Math.abs(sy - H * 0.43) < H * 0.22 && Math.abs(sx - W * 0.5) < W * 0.22) continue;
    ctx.save();
    ctx.globalAlpha = 0.22 + progress * 0.18;
    px(ctx, sx, sy, 36 + (i % 3) * 28, 2, i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#facc15' : '#e2e8f0');
    ctx.restore();
  }

  // 2. Tire sizing & studio spotlight behind tire
  const tireR = Math.round(Math.max(70, Math.min(H * 0.24, W * 0.20)));
  const tireCx = Math.round(W * 0.5);
  const tireCy = Math.round(H * 0.43);
  const step = Math.max(2, Math.round(tireR / 36));
  const floorY = tireCy + tireR + step * 2;

  ctx.save();
  ctx.globalAlpha = 0.36;
  pxDisc(ctx, tireCx, tireCy, Math.round(tireR * 1.48), step * 2, '#02040a');
  ctx.globalAlpha = launchT > 0 ? 0.34 : 0.18;
  pxDisc(
    ctx,
    tireCx,
    tireCy,
    Math.round(tireR * 1.24),
    step * 2,
    launchT > 0 ? '#22c55e' : '#f59e0b'
  );
  ctx.globalAlpha = launchT > 0 ? 0.2 : 0.12;
  pxDisc(
    ctx,
    tireCx,
    tireCy,
    Math.round(tireR * 1.07),
    step * 2,
    launchT > 0 ? '#86efac' : '#fde047'
  );
  ctx.restore();

  // Floor contact shadow under tire
  if (launchT < 0.88) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.78 * (1 - launchT * 0.85));
    px(ctx, tireCx - Math.round(tireR * 1.05), floorY - step, Math.round(tireR * 2.1), step * 5, '#02040a');
    ctx.restore();
  }

  // Drifting pixel smoke clouds billowing outward behind & beneath the fast-spinning tire!
  if (launchT < 0.92) {
    const wispCount = 22;
    const smokeFade = 1 - launchT * 0.6;
    for (let i = 0; i < wispCount; i++) {
      const life = ((time * (0.62 + (i % 4) * 0.18) + i / wispCount) % 1);
      const side = i % 3 === 0 ? 1 : -1;
      const spreadX = side * (tireR * 0.15 + life * tireR * 1.65);
      const sx = tireCx + spreadX + Math.sin(time * 4 + i * 1.7) * step * 2.5;
      const sy = floorY - step * 2 - life * tireR * 0.32 + Math.cos(time * 3 + i) * step * 1.5;
      const r = Math.round((6 + life * 18 + (i % 3) * 3) * (step * 0.56));
      const alpha = Math.sin(life * Math.PI) * (0.22 + progress * 0.26) * smokeFade;
      if (alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha;
        const col = i % 3 === 0 ? '#f1f5f9' : i % 3 === 1 ? '#cbd5e1' : '#94a3b8';
        pxDisc(ctx, sx, sy, Math.max(step * 2, r), step, col);
        ctx.restore();
      }
    }
    // Glowing hot orange sparks kicked back off the spinning tire contact patch!
    if (progress > 0.22) {
      for (let s = 0; s < 8; s++) {
        const sp = (time * 3.8 + s * 0.37) % 1;
        const sx = tireCx - tireR * 0.12 - sp * tireR * 1.3;
        const sy = floorY - step - Math.sin(sp * Math.PI) * tireR * 0.28 + (s % 3 - 1) * 4;
        px(ctx, sx, sy, step * 1.6, step * 1.1, s % 2 === 0 ? '#fef08a' : '#f97316');
      }
    }
  }

  // 3. FAST realistic spinning pixel-art side-view tire
  const spinSpeed = launchT > 0 ? 18.0 : 6.2 + progress * 8.5;
  const angle = time * spinSpeed;

  ctx.save();
  ctx.globalAlpha = launchT > 0 ? Math.max(0.18, 1 - launchT * 0.85) : 1;

  // Heavy outer dark pixel silhouette
  pxDisc(ctx, tireCx, tireCy, tireR + step * 2, step, '#02040a');
  // Base tread rubber
  pxDisc(ctx, tireCx, tireCy, tireR, step, '#18202f');

  // Deep carved alternating tread grooves & raised rubber lugs
  drawPixelRingArcs(ctx, tireCx, tireCy, tireR - step * 4.2, tireR + step * 0.6, 20, angle, step * 3, step, '#050811');
  drawPixelRingArcs(ctx, tireCx, tireCy, tireR - step * 3.4, tireR - step * 0.2, 20, angle + Math.PI / 20, step * 2, step, '#334155');
  drawPixelRingArcs(ctx, tireCx, tireCy, tireR - step * 2.4, tireR - step * 0.8, 20, angle + Math.PI / 20 + 0.04, step, step, '#64748b');

  // Sculpted volumetric rubber sidewall bevel bands
  pxDisc(ctx, tireCx, tireCy, Math.round(tireR * 0.86), step, '#090d16');
  pxDisc(ctx, tireCx, tireCy, Math.round(tireR * 0.83), step, '#232c3d');
  pxDisc(ctx, tireCx, tireCy, Math.round(tireR * 0.78), step, '#161f2e');
  pxDisc(ctx, tireCx, tireCy, Math.round(tireR * 0.73), step, '#0f1624');
  // Specular rubber sheen arc
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(tireR * 0.81), Math.PI * 1.08, Math.PI * 1.56, step * 2, step, '#475569');
  // Subtle motion-blur arc streaks inside spinning rubber
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(tireR * 0.76), angle, angle + 0.8, step, step, '#334155');
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(tireR * 0.76), angle + Math.PI, angle + Math.PI + 0.8, step, step, '#334155');

  // Machined metallic outer rim barrel & beveled lip
  const rimR = Math.round(tireR * 0.65);
  pxDisc(ctx, tireCx, tireCy, rimR + step, step, '#050811');
  pxDisc(ctx, tireCx, tireCy, rimR, step, '#64748b');
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.94), step, '#cbd5e1');
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.89), step, '#f8fafc');
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.84), step, '#475569');
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.79), step, '#0d1424');

  // Drilled brake rotor disc & stationary glowing red racing caliper
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.68), step, '#1e293b');
  pxDisc(ctx, tireCx, tireCy, Math.round(rimR * 0.62), step, '#334155');
  px(ctx, tireCx + Math.round(rimR * 0.34), tireCy - Math.round(rimR * 0.36), Math.round(rimR * 0.30), Math.round(rimR * 0.56), '#991b1b');
  px(ctx, tireCx + Math.round(rimR * 0.38), tireCy - Math.round(rimR * 0.28), Math.round(rimR * 0.16), Math.round(rimR * 0.40), '#ef4444');

  // Rotating 6 sculpted machined alloy spokes
  drawPixelRingArcs(ctx, tireCx, tireCy, Math.round(rimR * 0.52), Math.round(rimR * 0.83), 6, angle, step * 5, step, '#050811');
  drawPixelRingArcs(ctx, tireCx, tireCy, Math.round(rimR * 0.54), Math.round(rimR * 0.81), 6, angle, Math.round(step * 3.4), step, '#94a3b8');
  drawPixelRingArcs(ctx, tireCx, tireCy, Math.round(rimR * 0.55), Math.round(rimR * 0.79), 6, angle - 0.05, Math.round(step * 1.8), step, '#f8fafc');

  // Rotating golden lug bolts ring
  for (let i = 0; i < 6; i++) {
    const la = angle + (i * Math.PI * 2) / 6 + Math.PI / 6;
    const lx = tireCx + Math.cos(la) * rimR * 0.72;
    const ly = tireCy + Math.sin(la) * rimR * 0.72;
    px(ctx, lx - step, ly - step, step * 2, step * 2, '#facc15');
    px(ctx, lx - step * 0.5, ly - step * 0.5, step, step, '#fef9c3');
  }

  // Sweeping specular metallic glint along outer rim lip
  drawRimArcHighlight(
    ctx,
    tireCx,
    tireCy,
    Math.round(rimR * 0.91),
    Math.PI * 1.06 + Math.sin(time * 2.2) * 0.16,
    Math.PI * 1.48 + Math.sin(time * 2.2) * 0.16,
    step * 2,
    step,
    '#ffffff'
  );
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(rimR * 0.91), Math.PI * 0.16, Math.PI * 0.36, step, step, '#e2e8f0');

  // 4. LARGE STATIONARY center hubcap holding the user's untouched PNG logo!
  const hubR = Math.round(rimR * 0.67);
  pxDisc(ctx, tireCx, tireCy, hubR + step * 2, step, '#050811');
  pxDisc(ctx, tireCx, tireCy, hubR + step, step, '#cbd5e1');
  pxDisc(ctx, tireCx, tireCy, hubR, step, '#0a1224');
  pxDisc(ctx, tireCx, tireCy, Math.round(hubR * 0.94), step, '#101d38');
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(hubR * 0.96), 0, Math.PI * 2, step, step, '#facc15');
  drawRimArcHighlight(ctx, tireCx, tireCy, Math.round(hubR * 0.96), Math.PI * 1.1, Math.PI * 1.55, step, step, '#fef08a');

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const maxBox = Math.round(hubR * 1.68);
    const iw = logoImg.naturalWidth;
    const ih = logoImg.naturalHeight;
    const fit = Math.min(maxBox / iw, maxBox / ih);
    const drawW = Math.round(iw * fit);
    const drawH = Math.round(ih * fit);
    ctx.drawImage(logoImg, Math.round(tireCx - drawW / 2), Math.round(tireCy - drawH / 2), drawW, drawH);
  }
  ctx.restore();

  // 5. At 100%, player's car launches STRAIGHT UP off the top leaving dense smoke!
  if (launchT > 0) {
    const ease = Math.pow(launchT, 1.55);
    const carSize = Math.round(Math.max(100, Math.min(144, H * 0.22)));
    const startY = H + carSize * 0.2;
    const endY = -carSize * 1.3;
    const carY = startY + (endY - startY) * ease;
    const carX = Math.round(W * 0.5);

    for (let i = 0; i < 28; i++) {
      const trailT = i / 28;
      const py = carY + carSize * 0.42 + trailT * (H - carY + 40);
      if (py < -60 || py > H + 80) continue;
      const spread = (1 - trailT) * 4 + trailT * 28;
      const puffR = Math.round((10 + trailT * 26) * (0.85 + hash1(i * 3.1) * 0.35));
      const wobble = Math.sin(time * 12 + i * 1.7) * 6;
      const alpha = Math.max(0.08, (1 - trailT * 0.88) * 0.92);
      ctx.save();
      ctx.globalAlpha = alpha;
      pxDisc(ctx, carX - carSize * 0.22 - spread * 0.3 + wobble, py + hash1(i * 7.2) * 14, puffR, 4, i % 3 === 0 ? '#e2e8f0' : '#f8fafc');
      pxDisc(ctx, carX + carSize * 0.22 + spread * 0.3 - wobble, py + hash1(i * 4.9) * 14, puffR, 4, i % 3 === 1 ? '#e2e8f0' : '#ffffff');
      ctx.restore();
    }

    const flameH = Math.round(30 + (Math.sin(time * 42) * 0.5 + 0.5) * 28);
    for (const dx of [-carSize * 0.16, carSize * 0.16]) {
      px(ctx, carX + dx - 8, carY + carSize * 0.36, 16, flameH, '#f97316');
      px(ctx, carX + dx - 5, carY + carSize * 0.36, 10, Math.round(flameH * 0.7), '#facc15');
      px(ctx, carX + dx - 3, carY + carSize * 0.36, 6, Math.round(flameH * 0.4), '#ffffff');
    }

    if (carImg) {
      ctx.drawImage(carImg, Math.round(carX - carSize / 2), Math.round(carY - carSize / 2), carSize, carSize);
    } else {
      px(ctx, carX - 24, carY - 40, 48, 80, '#dc2626');
    }
  }
}

// ===========================================================================
// 3-LAYER SUNSET CITY + FEATURED PLAYER CAR + AMBIENT SPARK SHOWER
// ===========================================================================

interface BuildingDef {
  xFrac: number;
  wFrac: number;
  hFrac: number;
  antenna: boolean;
  waterTower?: boolean;
  spire?: boolean;
  tint: string;
  litSeed: number;
}

const FAR_BUILDINGS: BuildingDef[] = [
  { xFrac: -0.02, wFrac: 0.08, hFrac: 0.21, antenna: false, tint: '#5a2b5e', litSeed: 1.1 },
  { xFrac: 0.05, wFrac: 0.07, hFrac: 0.30, antenna: true, tint: '#632e60', litSeed: 2.3 },
  { xFrac: 0.11, wFrac: 0.08, hFrac: 0.24, antenna: false, tint: '#58295c', litSeed: 3.7 },
  { xFrac: 0.18, wFrac: 0.06, hFrac: 0.34, spire: true, antenna: true, tint: '#683161', litSeed: 4.9 },
  { xFrac: 0.24, wFrac: 0.07, hFrac: 0.25, antenna: false, tint: '#5d2b5e', litSeed: 5.5 },
  { xFrac: 0.30, wFrac: 0.06, hFrac: 0.19, antenna: false, tint: '#6c3462', litSeed: 6.1 },
  { xFrac: 0.36, wFrac: 0.05, hFrac: 0.14, antenna: false, tint: '#783c63', litSeed: 6.8 },
  { xFrac: 0.59, wFrac: 0.05, hFrac: 0.14, antenna: false, tint: '#783c63', litSeed: 7.0 },
  { xFrac: 0.64, wFrac: 0.06, hFrac: 0.20, antenna: false, tint: '#6c3462', litSeed: 7.3 },
  { xFrac: 0.69, wFrac: 0.07, hFrac: 0.29, spire: true, antenna: true, tint: '#632e60', litSeed: 8.8 },
  { xFrac: 0.76, wFrac: 0.07, hFrac: 0.33, antenna: false, tint: '#683161', litSeed: 9.4 },
  { xFrac: 0.82, wFrac: 0.09, hFrac: 0.25, antenna: true, tint: '#5d2b5e', litSeed: 10.2 },
  { xFrac: 0.90, wFrac: 0.12, hFrac: 0.27, antenna: false, tint: '#5a2b5e', litSeed: 11.6 },
];

const MID_BUILDINGS: BuildingDef[] = [
  { xFrac: -0.02, wFrac: 0.09, hFrac: 0.19, antenna: false, waterTower: true, tint: '#351b45', litSeed: 12.1 },
  { xFrac: 0.06, wFrac: 0.07, hFrac: 0.24, antenna: true, tint: '#3d1e4c', litSeed: 13.4 },
  { xFrac: 0.12, wFrac: 0.08, hFrac: 0.20, antenna: false, tint: '#311940', litSeed: 14.7 },
  { xFrac: 0.20, wFrac: 0.06, hFrac: 0.26, spire: true, antenna: false, tint: '#391d49', litSeed: 15.9 },
  { xFrac: 0.26, wFrac: 0.07, hFrac: 0.16, antenna: true, tint: '#42204f', litSeed: 16.3 },
  { xFrac: 0.33, wFrac: 0.05, hFrac: 0.11, antenna: false, tint: '#482452', litSeed: 16.9 },
  { xFrac: 0.62, wFrac: 0.05, hFrac: 0.12, antenna: false, tint: '#482452', litSeed: 17.2 },
  { xFrac: 0.67, wFrac: 0.07, hFrac: 0.17, antenna: false, waterTower: true, tint: '#42204f', litSeed: 17.8 },
  { xFrac: 0.73, wFrac: 0.08, hFrac: 0.25, spire: true, antenna: true, tint: '#351b45', litSeed: 18.2 },
  { xFrac: 0.81, wFrac: 0.07, hFrac: 0.21, antenna: false, tint: '#3d1e4c', litSeed: 19.5 },
  { xFrac: 0.88, wFrac: 0.07, hFrac: 0.27, antenna: true, tint: '#311940', litSeed: 20.1 },
  { xFrac: 0.94, wFrac: 0.08, hFrac: 0.20, antenna: false, tint: '#351b45', litSeed: 20.9 },
];

const NEAR_BUILDINGS: BuildingDef[] = [
  { xFrac: -0.02, wFrac: 0.08, hFrac: 0.18, antenna: true, tint: '#160d26', litSeed: 21.1 },
  { xFrac: 0.05, wFrac: 0.08, hFrac: 0.13, antenna: false, waterTower: true, tint: '#1d1230', litSeed: 22.4 },
  { xFrac: 0.12, wFrac: 0.07, hFrac: 0.22, antenna: false, tint: '#140b23', litSeed: 23.7 },
  { xFrac: 0.18, wFrac: 0.08, hFrac: 0.14, antenna: true, tint: '#1b102d', litSeed: 24.9 },
  { xFrac: 0.26, wFrac: 0.05, hFrac: 0.09, antenna: false, tint: '#221536', litSeed: 25.3 },
  { xFrac: 0.70, wFrac: 0.05, hFrac: 0.09, antenna: false, tint: '#221536', litSeed: 26.8 },
  { xFrac: 0.74, wFrac: 0.08, hFrac: 0.16, antenna: true, tint: '#1a0f2b', litSeed: 27.2 },
  { xFrac: 0.82, wFrac: 0.07, hFrac: 0.23, antenna: true, waterTower: true, tint: '#140b23', litSeed: 28.5 },
  { xFrac: 0.88, wFrac: 0.07, hFrac: 0.14, antenna: false, tint: '#1d1230', litSeed: 29.9 },
  { xFrac: 0.94, wFrac: 0.08, hFrac: 0.19, antenna: false, tint: '#160d26', litSeed: 30.6 },
];

const CLOUDS = [
  { x0: 0.06, yFrac: 0.13, w: 120, h: 24, spd: 8 },
  { x0: 0.34, yFrac: 0.08, w: 156, h: 26, spd: 5.5 },
  { x0: 0.68, yFrac: 0.16, w: 132, h: 22, spd: 9.5 },
  { x0: 0.86, yFrac: 0.25, w: 102, h: 18, spd: 6.5 },
  { x0: 0.18, yFrac: 0.28, w: 114, h: 20, spd: 8.5 },
];

function drawBuildingLayer(
  ctx: CanvasRenderingContext2D,
  buildings: BuildingDef[],
  W: number,
  H: number,
  horizonY: number,
  vanishX: number,
  time: number,
  layer: 'far' | 'mid' | 'near'
) {
  for (const b of buildings) {
    const bx = Math.round(b.xFrac * W);
    const bw = Math.round(b.wFrac * W);
    const bh = Math.round(b.hFrac * H);
    const by = horizonY - bh + (layer === 'near' ? 4 : layer === 'mid' ? 2 : 0);

    px(ctx, bx, by, bw, bh + 6, b.tint);

    if (b.spire) {
      px(ctx, bx + Math.round(bw * 0.2), by - 10, Math.round(bw * 0.6), 10, b.tint);
      px(ctx, bx + Math.round(bw * 0.36), by - 18, Math.round(bw * 0.28), 8, b.tint);
    }

    const facingRight = bx + bw * 0.5 < vanishX;
    if (layer === 'far') {
      px(ctx, bx, by, bw, 2, '#d97a66');
    } else if (layer === 'mid') {
      px(ctx, facingRight ? bx + bw - 3 : bx, by, 3, bh, '#b85038');
      px(ctx, bx, by, bw, 2, '#8b3e5d');
    } else {
      px(ctx, facingRight ? bx + bw - 3 : bx, by, 3, bh, '#d97706');
      px(ctx, bx, by, bw, 3, '#3b1f4c');
    }

    if (b.waterTower && bw >= 42) {
      const tx = bx + Math.round(bw * 0.22);
      px(ctx, tx + 2, by - 8, 2, 8, b.tint);
      px(ctx, tx + 12, by - 8, 2, 8, b.tint);
      px(ctx, tx, by - 20, 16, 12, layer === 'near' ? '#241438' : b.tint);
      px(ctx, tx + 2, by - 24, 12, 4, layer === 'near' ? '#120a1f' : b.tint);
    }

    if (b.antenna) {
      const ax = bx + Math.round(bw * 0.5) - 2;
      const ah = layer === 'near' ? 28 : layer === 'mid' ? 24 : 20;
      px(ctx, ax, by - ah, 3, ah, b.tint);
      if (Math.sin(time * 2.4 + b.litSeed * 1.3) > 0.15) {
        px(ctx, ax - 1, by - ah - 3, 5, 4, '#ef4444');
        ctx.save();
        ctx.globalAlpha = 0.3;
        px(ctx, ax - 3, by - ah - 5, 9, 8, '#f87171');
        ctx.restore();
      }
    }

    const stepY = layer === 'far' ? 12 : layer === 'mid' ? 13 : 14;
    const stepX = layer === 'far' ? 10 : layer === 'mid' ? 10 : 11;
    const wW = layer === 'far' ? 3 : layer === 'mid' ? 4 : 5;
    const wH = layer === 'far' ? 4 : layer === 'mid' ? 5 : 6;
    for (let wy = by + 10; wy < horizonY - 10; wy += stepY) {
      for (let wx = bx + 6; wx < bx + bw - 8; wx += stepX) {
        const h = hash1(wx * 0.4 + wy * 0.8 + b.litSeed);
        const blink = Math.sin(time * (0.9 + h * 2.0) + h * 22.0);
        if (h > (layer === 'far' ? 0.78 : layer === 'mid' ? 0.7 : 0.64)) {
          if (blink > -0.45) {
            px(ctx, wx, wy, wW, wH, h > 0.88 ? '#fef08a' : blink > 0.5 ? '#fbbf24' : '#f97316');
          }
        } else if (layer !== 'far' && h < 0.08 && blink > -0.3) {
          px(ctx, wx, wy, wW, wH, '#38bdf8');
        }
      }
    }
  }
}

export function renderSunsetCityScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  time: number,
  featuredCarSprite: HTMLCanvasElement | null = null,
  accentColor = '#facc15'
) {
  ctx.imageSmoothingEnabled = false;

  const horizonY = Math.round(H * 0.54);
  const vanishX = Math.round(W * 0.5);

  // 1. Soft layered sunset sky gradient
  const skyBands = [
    '#140f2b', '#1d1338', '#281644', '#371a4e', '#491e52',
    '#5e2253', '#762650', '#8f2a4a', '#aa3442', '#c44638',
    '#d95f2e', '#e97d28', '#f39c2e', '#f9be46', '#fde07b',
  ];
  const bandH = Math.ceil(horizonY / skyBands.length) + 1;
  for (let i = 0; i < skyBands.length; i++) {
    px(ctx, 0, i * (bandH - 1), W, bandH, skyBands[i]);
  }

  for (let i = 0; i < 34; i++) {
    const sx = Math.round(hash1(i * 13.7) * W);
    const sy = Math.round(hash1(i * 29.1) * horizonY * 0.44);
    if (Math.sin(time * (1.1 + (i % 4) * 0.45) + i * 2.1) > 0) {
      px(ctx, sx, sy, i % 5 === 0 ? 4 : 2, i % 5 === 0 ? 4 : 2, i % 3 === 0 ? '#fef08a' : '#f8fafc');
    }
  }

  // 2. Soft glowing sunset sun
  const sunR = Math.round(Math.max(52, Math.min(H * 0.17, W * 0.12)));
  const sunY = horizonY - Math.round(sunR * 0.22);
  const pulse = 1 + Math.sin(time * 0.9) * 0.025;
  ctx.save();
  ctx.globalAlpha = 0.10;
  pxDisc(ctx, vanishX, sunY, Math.round(sunR * 2.35 * pulse), 4, '#f97316');
  ctx.globalAlpha = 0.15;
  pxDisc(ctx, vanishX, sunY, Math.round(sunR * 1.85 * pulse), 4, '#fb923c');
  ctx.globalAlpha = 0.20;
  pxDisc(ctx, vanishX, sunY, Math.round(sunR * 1.45 * pulse), 4, '#fbbf24');
  ctx.globalAlpha = 0.26;
  pxDisc(ctx, vanishX, sunY, Math.round(sunR * 1.18), 4, '#fde047');
  ctx.restore();

  pxDisc(ctx, vanishX, sunY, sunR, 4, '#fbbf24');
  pxDisc(ctx, vanishX, sunY - Math.round(sunR * 0.06), Math.round(sunR * 0.88), 4, '#fde047');
  pxDisc(ctx, vanishX, sunY - Math.round(sunR * 0.14), Math.round(sunR * 0.70), 4, '#fef08a');
  pxDisc(ctx, vanishX, sunY - Math.round(sunR * 0.20), Math.round(sunR * 0.48), 4, '#fef9c3');

  // 3. Drifting pixel clouds
  for (const c of CLOUDS) {
    const wrapW = W + c.w * 2;
    const cx = (((c.x0 * W + time * c.spd) % wrapW) + wrapW) % wrapW - c.w;
    const cy = Math.round(c.yFrac * H);
    const cw = Math.round(c.w * Math.max(0.85, W / 960));
    const ch = Math.round(c.h * Math.max(0.85, H / 540));
    px(ctx, cx + cw * 0.14, cy, cw * 0.72, ch * 0.65, '#6b2a58');
    px(ctx, cx + cw * 0.28, cy - ch * 0.45, cw * 0.40, ch * 0.55, '#59234e');
    px(ctx, cx, cy + ch * 0.28, cw, ch * 0.52, '#8b3050');
    px(ctx, cx + cw * 0.06, cy + ch * 0.66, cw * 0.88, ch * 0.28, '#f59e0b');
    px(ctx, cx + cw * 0.18, cy + ch * 0.80, cw * 0.64, ch * 0.18, '#fde047');
  }

  // 4. Three skyline depth layers
  drawBuildingLayer(ctx, FAR_BUILDINGS, W, H, horizonY, vanishX, time, 'far');
  ctx.save();
  ctx.globalAlpha = 0.20;
  px(ctx, 0, horizonY - Math.round(H * 0.13), W, Math.round(H * 0.13), '#f97316');
  ctx.restore();
  drawBuildingLayer(ctx, MID_BUILDINGS, W, H, horizonY, vanishX, time, 'mid');
  ctx.save();
  ctx.globalAlpha = 0.14;
  px(ctx, 0, horizonY - Math.round(H * 0.07), W, Math.round(H * 0.07), '#fbbf24');
  ctx.restore();
  drawBuildingLayer(ctx, NEAR_BUILDINGS, W, H, horizonY, vanishX, time, 'near');

  ctx.save();
  ctx.globalAlpha = 0.48;
  px(ctx, 0, horizonY - 8, W, 10, '#f59e0b');
  ctx.restore();
  px(ctx, 0, horizonY - 2, W, 4, '#fef08a');

  // 5. Twilight ground plain
  const groundH = H - horizonY;
  for (let i = 0; i < 10; i++) {
    const gy = horizonY + Math.round((groundH * i) / 10);
    const gh = Math.ceil(groundH / 10) + 1;
    px(ctx, 0, gy, W, gh, i < 2 ? '#29172e' : i < 4 ? '#1e1930' : i < 7 ? '#15202e' : '#0f242c');
  }

  // 6. Moving perspective highway
  const roadTopHalf = Math.max(12, Math.round(W * 0.016));
  const roadBotHalf = Math.round(W * 0.42);
  ctx.fillStyle = '#362333';
  ctx.beginPath();
  ctx.moveTo(vanishX - roadTopHalf * 1.4, horizonY);
  ctx.lineTo(vanishX + roadTopHalf * 1.4, horizonY);
  ctx.lineTo(vanishX + roadBotHalf * 1.14, H);
  ctx.lineTo(vanishX - roadBotHalf * 1.14, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f2636';
  ctx.beginPath();
  ctx.moveTo(vanishX - roadTopHalf, horizonY);
  ctx.lineTo(vanishX + roadTopHalf, horizonY);
  ctx.lineTo(vanishX + roadBotHalf, H);
  ctx.lineTo(vanishX - roadBotHalf, H);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(vanishX - roadTopHalf * 0.8, horizonY);
  ctx.lineTo(vanishX + roadTopHalf * 0.8, horizonY);
  ctx.lineTo(vanishX + roadBotHalf * 0.28, horizonY + groundH * 0.62);
  ctx.lineTo(vanishX - roadBotHalf * 0.28, horizonY + groundH * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const scroll = (time * 0.82) % 1;
  const strips = 36;
  for (let i = 0; i < strips; i++) {
    const z0 = (i + scroll) / strips;
    const z1 = Math.min(1, z0 + 1 / strips);
    const p0 = Math.pow(z0, 2.0);
    const p1 = Math.pow(z1, 2.0);
    const y0 = horizonY + p0 * groundH;
    const y1 = horizonY + p1 * groundH;
    const sh = Math.max(2, Math.ceil(y1 - y0));
    const hw0 = roadTopHalf + (roadBotHalf - roadTopHalf) * p0;
    const curbW = Math.max(3, Math.round(hw0 * 0.055));
    const isRed = i % 2 === 0;
    px(ctx, vanishX - hw0 - curbW, y0, curbW, sh, isRed ? '#dc2626' : '#f1f5f9');
    px(ctx, vanishX + hw0, y0, curbW, sh, isRed ? '#dc2626' : '#f1f5f9');
    if (i % 2 === 0) {
      px(ctx, vanishX - hw0, y0, hw0 * 2, sh, 'rgba(10,16,32,0.16)');
      const dashW = Math.max(2, Math.round(hw0 * 0.028));
      const dashH = Math.max(2, Math.round(sh * 0.72));
      px(ctx, vanishX - dashW * 0.5, y0, dashW, dashH, '#facc15');
      const sideW = Math.max(2, Math.round(dashW * 0.75));
      px(ctx, vanishX - hw0 * 0.46 - sideW * 0.5, y0, sideW, dashH, '#e2e8f0');
      px(ctx, vanishX + hw0 * 0.46 - sideW * 0.5, y0, sideW, dashH, '#e2e8f0');
    }
  }

  for (let s = 0; s < 24; s++) {
    const p = Math.pow(s / 24, 2);
    const y = horizonY + p * groundH;
    const hw = roadTopHalf + (roadBotHalf - roadTopHalf) * p;
    px(ctx, vanishX - hw, y, Math.max(2, Math.round(2 + p * 3)), Math.ceil(groundH / 16), '#f8fafc');
    px(ctx, vanishX + hw - 2, y, Math.max(2, Math.round(2 + p * 3)), Math.ceil(groundH / 16), '#f8fafc');
  }

  // 7. Perspective lit street lamps
  const lampCount = 6;
  const lampScroll = (time * 0.30) % 1;
  for (let i = 0; i < lampCount; i++) {
    const z = (i + lampScroll) / lampCount;
    const p = Math.pow(z, 2.05);
    const baseY = horizonY + p * groundH;
    const hw = roadTopHalf + (roadBotHalf - roadTopHalf) * p;
    const poleOffset = hw * 1.13;
    const poleH = Math.round(24 + p * Math.min(200, H * 0.36));
    const poleW = Math.max(2, Math.round(2 + p * 7));
    const armLen = Math.round(8 + p * 38);
    const bulbR = Math.max(3, Math.round(3 + p * 10));

    for (const side of [-1, 1]) {
      const lx = Math.round(vanishX + side * poleOffset);
      const topY = baseY - poleH;
      const headX = lx - side * armLen;
      ctx.save();
      ctx.globalAlpha = 0.16 + p * 0.18;
      pxDisc(ctx, headX, Math.round(baseY - 2), Math.round(armLen * 0.9), 4, '#fbbf24');
      ctx.restore();
      px(ctx, lx - Math.round(poleW / 2), topY, poleW, poleH, '#0f172a');
      px(ctx, lx - Math.round(poleW / 2) + 1, topY, Math.max(1, Math.round(poleW * 0.35)), poleH, '#334155');
      px(ctx, side === -1 ? lx : headX, topY, armLen, Math.max(2, Math.round(poleW * 0.7)), '#1e293b');
      ctx.save();
      ctx.globalAlpha = 0.24;
      pxDisc(ctx, headX, topY + bulbR, bulbR * 3.0, 4, '#f59e0b');
      ctx.globalAlpha = 0.44;
      pxDisc(ctx, headX, topY + bulbR, bulbR * 1.7, 3, '#fde047');
      ctx.restore();
      px(ctx, headX - Math.round(bulbR * 0.7), topY + Math.max(2, Math.round(poleW * 0.5)), Math.round(bulbR * 1.4), Math.max(3, Math.round(bulbR * 0.8)), '#fef9c3');
    }
  }

  // 8. Prominently Featured Selected Player Car cruising on the dusk highway!
  if (featuredCarSprite) {
    const carSize = Math.round(Math.max(92, Math.min(138, H * 0.25)));
    const swayX = Math.sin(time * 0.95) * Math.min(38, W * 0.045);
    const swayAngle = Math.cos(time * 0.95) * 0.18;
    const carX = Math.round(vanishX + swayX);
    const carY = Math.round(horizonY + groundH * 0.34);

    // Subtle soft glowing spotlight pool under featured car
    ctx.save();
    ctx.globalAlpha = 0.22;
    pxDisc(ctx, carX, carY + carSize * 0.16, Math.round(carSize * 0.72), 4, accentColor);
    ctx.restore();

    // Subtle drifting white smoke plumes curling behind rear tires
    for (let i = 0; i < 8; i++) {
      const life = ((time * 1.15 + i / 8) % 1);
      const sx = carX + (i % 2 === 0 ? -1 : 1) * (carSize * 0.18 + life * 20) - swayAngle * life * 50;
      const sy = carY + carSize * 0.34 + life * 48;
      ctx.save();
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.38;
      pxDisc(ctx, sx, sy, Math.round(6 + life * 13), 4, i % 2 === 0 ? '#f8fafc' : '#cbd5e1');
      ctx.restore();
    }

    // Twin headlight beams forward toward the horizon
    ctx.save();
    ctx.translate(carX, carY);
    ctx.rotate(swayAngle);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-carSize * 0.22, -carSize * 0.34);
    ctx.lineTo(-carSize * 0.42, -carSize * 1.05);
    ctx.lineTo(-carSize * 0.04, -carSize * 1.05);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(carSize * 0.22, -carSize * 0.34);
    ctx.lineTo(carSize * 0.04, -carSize * 1.05);
    ctx.lineTo(carSize * 0.42, -carSize * 1.05);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(4,7,14,0.55)';
    ctx.fillRect(Math.round(-carSize * 0.32), Math.round(-carSize * 0.42 + 8), Math.round(carSize * 0.64), Math.round(carSize * 0.86));

    // Twin pulsing exhaust flames
    const fl = Math.round(8 + (Math.sin(time * 28) * 0.5 + 0.5) * 10);
    px(ctx, -carSize * 0.16 - 4, carSize * 0.38, 8, fl, '#f97316');
    px(ctx, carSize * 0.16 - 4, carSize * 0.38, 8, fl, '#f97316');
    px(ctx, -carSize * 0.16 - 2, carSize * 0.38, 4, fl * 0.65, '#fef08a');
    px(ctx, carSize * 0.16 - 2, carSize * 0.38, 4, fl * 0.65, '#fef08a');

    ctx.drawImage(featuredCarSprite, Math.round(-carSize / 2), Math.round(-carSize / 2), carSize, carSize);
    ctx.restore();
  }

  // 9. Light ambient spark shower drifting across the twilight air
  for (let i = 0; i < 24; i++) {
    const life = ((time * (0.22 + (i % 5) * 0.06) + hash1(i * 4.7)) % 1);
    const sx = ((hash1(i * 9.3) * W + time * (18 + (i % 4) * 10)) % (W + 40)) - 20;
    const sy = H - life * H * 1.08 + Math.sin(time * 2.2 + i) * 10;
    const sz = i % 4 === 0 ? 4 : 3;
    ctx.save();
    ctx.globalAlpha = Math.sin(life * Math.PI) * (i % 3 === 0 ? 0.85 : 0.55);
    const col = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#fde047';
    px(ctx, sx, sy, sz, sz, col);
    if (i % 5 === 0) {
      px(ctx, sx - 2, sy + 2, 2, 2, '#f97316');
    }
    ctx.restore();
  }
}
