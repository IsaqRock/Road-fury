import {
  BossKind,
  CAR_DEFS,
  CAR_SPRITE_SIZE,
  CarDef,
  CarId,
  CURB_W,
  EnemyKind,
  LEVEL_DEFS,
  LevelDef,
  TrafficKind,
} from './constants';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

export const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export type IconId =
  | 'machineGun'
  | 'rocket'
  | 'bumper'
  | 'engine'
  | 'armor'
  | 'coin'
  | 'pause'
  | 'arrowLeft'
  | 'arrowRight'
  | 'starFull'
  | 'starEmpty'
  | 'audioOn'
  | 'audioOff'
  | 'settings'
  | 'garage'
  | 'play'
  | 'back'
  | 'map'
  | 'lock'
  | 'ability'
  | 'trophy';

export interface TrafficSpriteVariant {
  kind: TrafficKind;
  sprite: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  hitboxW: number;
  hitboxH: number;
}

export interface EnemySpriteData {
  kind: EnemyKind;
  sprite: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  hitboxW: number;
  hitboxH: number;
}

export interface BossSpriteData {
  kind: BossKind;
  sprite: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  hitboxW: number;
  hitboxH: number;
}

export interface LevelTileset {
  roadTile: HTMLCanvasElement;
  sideTile: HTMLCanvasElement;
  curbLeftTile: HTMLCanvasElement;
  curbRightTile: HTMLCanvasElement;
  props: HTMLCanvasElement[];
  smallProps: HTMLCanvasElement[];
}

export interface SpriteSheet {
  levels: LevelTileset[];
  cars: Record<CarId, { sprite: HTMLCanvasElement; brake: HTMLCanvasElement; shadow: HTMLCanvasElement; dataUrl: string }>;
  traffic: Record<TrafficKind, TrafficSpriteVariant[]>;
  enemies: Record<EnemyKind, EnemySpriteData>;
  bosses: Record<BossKind, BossSpriteData>;
  mineOff: HTMLCanvasElement;
  mineOn: HTMLCanvasElement;
  icons: Record<IconId, string>;
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, ps: number, col: string) {
  ctx.fillStyle = col;
  const r2 = r * r;
  for (let dy = -r; dy <= r; dy += ps) {
    const inside = r2 - dy * dy;
    if (inside < 0) continue;
    const span = Math.floor(Math.sqrt(inside) / ps) * ps;
    ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), Math.round(span * 2 + ps), ps);
  }
}

function makeShadowFromCanvas(source: HTMLCanvasElement, alpha = 0.34): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = `rgba(6, 9, 18, ${alpha})`;
  ctx.fillRect(0, 0, source.width, source.height);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

// ===========================================================================
// BIOME TILESETS (5 distinct HD pixel-art themes!)
// ===========================================================================

function buildRoadTile(level: LevelDef): HTMLCanvasElement {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = mulberry32(42071 + level.index * 997);
  const ps = 4;

  ctx.fillStyle = level.palette.roadBase;
  ctx.fillRect(0, 0, w, h);

  // Rich aggregate pixel noise (matching reference asphalt texture!)
  for (let y = 0; y < h; y += ps) {
    for (let x = 0; x < w; x += ps) {
      const r = rand();
      if (r < 0.16) rect(ctx, x, y, ps, ps, level.palette.roadDark);
      else if (r < 0.28) rect(ctx, x, y, ps, ps, level.palette.roadLight);
      else if (r < 0.31) rect(ctx, x, y, ps, ps, level.hazard === 'ice' ? '#7dd3fc' : level.hazard === 'plasma' ? '#4c1d95' : '#2d3340');
    }
  }

  // Subtle asphalt wear patches & cracks
  const patches = 4;
  for (let i = 0; i < patches; i++) {
    const px = 24 + Math.floor(rand() * (w - 48));
    const py = 24 + Math.floor(rand() * (h - 48));
    const rx = 18 + Math.floor(rand() * 22);
    const ry = 12 + Math.floor(rand() * 14);
    for (let dy = -ry; dy <= ry; dy += ps) {
      for (let dx = -rx; dx <= rx; dx += ps) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 && rand() > 0.28) {
          rect(ctx, (px + dx + w) % w, (py + dy + h) % h, ps, ps, i % 2 === 0 ? level.palette.roadDark : level.palette.roadLight);
        }
      }
    }
  }

  // Faint longitudinal tire wear streaks
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(46, 0, 12, h);
  ctx.fillRect(198, 0, 12, h);

  // Subtle biome surface details
  if (level.hazard === 'ice') {
    for (let i = 0; i < 6; i++) {
      const ix = Math.floor(rand() * (w - 24));
      const iy = Math.floor(rand() * (h - 12));
      rect(ctx, ix, iy, 16 + Math.floor(rand() * 16), 4, 'rgba(224,242,254,0.22)');
    }
  } else if (level.hazard === 'sandstorm') {
    for (let i = 0; i < 8; i++) {
      const sx = Math.floor(rand() * (w - 30));
      const sy = Math.floor(rand() * (h - 6));
      rect(ctx, sx, sy, 20 + Math.floor(rand() * 20), 4, 'rgba(217,155,70,0.16)');
    }
  } else if (level.hazard === 'plasma') {
    for (let i = 0; i < 5; i++) {
      rect(ctx, Math.floor(rand() * (w - 16)), Math.floor(rand() * (h - 16)), 8, 4, 'rgba(34,211,238,0.22)');
    }
  }

  return canvas;
}

function buildSideTile(level: LevelDef): HTMLCanvasElement {
  const w = 160;
  const h = 160;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = mulberry32(9911 + level.index * 541);
  const ps = 4;

  ctx.fillStyle = level.palette.sideBase;
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += ps) {
    for (let x = 0; x < w; x += ps) {
      const r = rand();
      if (r < 0.22) rect(ctx, x, y, ps, ps, level.palette.sideDark);
      else if (r < 0.36) rect(ctx, x, y, ps, ps, level.palette.sideLight);
      else if (level.index === 0 && r > 0.965) rect(ctx, x, y, ps, ps, '#e2f5b0'); // sunlit grass sparkle
      else if (level.index === 2 && r > 0.94) rect(ctx, x, y, ps, ps, '#ffffff'); // fresh snow gleam
      else if (level.index === 4 && r > 0.96) rect(ctx, x, y, ps, ps, '#c084fc'); // alien spore
    }
  }

  // Biome-specific tile patterns (dunes, concrete slabs, craters)
  if (level.index === 1) {
    for (let y = 16; y < h; y += 44) {
      rect(ctx, 0, y, w, 4, 'rgba(146, 86, 26, 0.28)');
      rect(ctx, 18, y + 4, w - 36, 4, 'rgba(254, 240, 138, 0.16)');
    }
  } else if (level.index === 3) {
    for (let y = 0; y < h; y += 40) rect(ctx, 0, y, w, 2, 'rgba(10,15,28,0.4)');
    for (let x = 0; x < w; x += 40) rect(ctx, x, 0, 2, h, 'rgba(10,15,28,0.4)');
  } else if (level.index === 4) {
    disc(ctx, 46, 52, 16, 4, '#241038');
    disc(ctx, 46, 52, 12, 4, '#1b0b2c');
    disc(ctx, 120, 118, 20, 4, '#241038');
    disc(ctx, 120, 118, 12, 4, '#3b1e54');
  }

  return canvas;
}

function buildCurbTile(level: LevelDef, rightSide: boolean): HTMLCanvasElement {
  const h = 144;
  const [canvas, ctx] = makeCanvas(CURB_W, h);
  const stripeH = 36;
  for (let y = 0; y < h; y += stripeH) {
    const isA = (y / stripeH) % 2 === 0;
    const base = isA ? level.palette.curbA : level.palette.curbB;
    const shade = isA ? '#00000033' : '#0000001c';
    rect(ctx, 0, y, CURB_W, stripeH, base);
    rect(ctx, 0, y, CURB_W, 3, 'rgba(255,255,255,0.28)');
    rect(ctx, rightSide ? CURB_W - 6 : 0, y, 6, stripeH, shade);
    rect(ctx, rightSide ? CURB_W - 3 : 0, y, 3, h, '#0a1020');
    rect(ctx, rightSide ? 0 : CURB_W - 3, y, 3, h, '#0a1020');
  }
  return canvas;
}

function buildTreeSprite(radius: number, seed: number, cDark: string, cMid: string, cLight: string, cSpec: string): HTMLCanvasElement {
  const size = radius * 2 + 28;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = Math.floor(size / 2);
  const cy = Math.floor(size / 2);
  const rand = mulberry32(seed);
  const ps = 4;

  // Soft cast shadow on ground
  disc(ctx, cx + 6, cy + 7, radius, ps, 'rgba(8, 16, 12, 0.35)');
  // Base dark silhouette outline
  disc(ctx, cx, cy, radius + 2, ps, '#0c1f10');
  // Shaded foliage clusters
  disc(ctx, cx, cy, radius, ps, cDark);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4;
    disc(ctx, cx + Math.cos(a) * radius * 0.34, cy + Math.sin(a) * radius * 0.34, Math.round(radius * 0.52), ps, cMid);
  }
  // Upper-left sunlit canopy crown
  disc(ctx, cx - radius * 0.22, cy - radius * 0.24, Math.round(radius * 0.62), ps, cLight);
  disc(ctx, cx - radius * 0.28, cy - radius * 0.3, Math.round(radius * 0.32), ps, cSpec);
  return canvas;
}

function buildCactusOrRock(isCactus: boolean, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(84, 84);
  const rand = mulberry32(seed);
  if (isCactus) {
    disc(ctx, 48, 48, 16, 4, 'rgba(56, 30, 8, 0.3)');
    rect(ctx, 20, 32, 44, 16, '#0d2b12');
    rect(ctx, 32, 16, 20, 52, '#0d2b12');
    rect(ctx, 24, 36, 36, 8, '#16a34a');
    rect(ctx, 36, 20, 12, 44, '#16a34a');
    rect(ctx, 36, 20, 4, 40, '#4ade80');
    rect(ctx, 40, 36, 4, 8, '#4ade80');
    // tiny desert flower
    if (rand() > 0.45) rect(ctx, 40, 20, 6, 6, '#facc15');
  } else {
    disc(ctx, 46, 46, 22, 4, 'rgba(42, 24, 10, 0.34)');
    disc(ctx, 42, 42, 22, 4, '#291a10');
    disc(ctx, 42, 42, 18, 4, '#9a6b3e');
    disc(ctx, 36, 36, 12, 4, '#c48f58');
    disc(ctx, 34, 34, 6, 4, '#e6bd8a');
  }
  return canvas;
}

function buildSnowPine(radius: number, seed: number): HTMLCanvasElement {
  const size = radius * 2 + 28;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = Math.floor(size / 2);
  const cy = Math.floor(size / 2);
  disc(ctx, cx + 6, cy + 8, radius, 4, 'rgba(30, 58, 95, 0.28)');
  // Star-like pine boughs top-down
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (seed % 7) * 0.1;
    const lx = cx + Math.cos(a) * radius * 0.56;
    const ly = cy + Math.sin(a) * radius * 0.56;
    disc(ctx, lx, ly, Math.round(radius * 0.42), 4, '#0c2420');
  }
  disc(ctx, cx, cy, Math.round(radius * 0.78), 4, '#14532d');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (seed % 7) * 0.1;
    const lx = cx + Math.cos(a) * radius * 0.48;
    const ly = cy + Math.sin(a) * radius * 0.48;
    disc(ctx, lx, ly, Math.round(radius * 0.28), 4, '#166534');
    disc(ctx, lx - 3, ly - 3, Math.round(radius * 0.18), 4, '#e0f2fe');
  }
  disc(ctx, cx - 2, cy - 2, Math.round(radius * 0.34), 4, '#f8fafc');
  return canvas;
}

function buildPortContainer(color: string, shade: string, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(84, 128);
  rect(ctx, 14, 18, 62, 102, 'rgba(2, 6, 14, 0.5)');
  rect(ctx, 8, 8, 64, 106, '#070a12');
  rect(ctx, 12, 12, 56, 98, color);
  rect(ctx, 12, 12, 12, 98, shade);
  for (let y = 18; y < 104; y += 10) {
    rect(ctx, 16, y, 48, 3, 'rgba(0,0,0,0.32)');
    rect(ctx, 16, y + 3, 48, 2, 'rgba(255,255,255,0.22)');
  }
  if (seed % 2 === 0) {
    rect(ctx, 22, 46, 36, 18, '#facc15');
    rect(ctx, 26, 50, 28, 10, '#0a1020');
  }
  return canvas;
}

function buildAlienCrystal(color: string, glow: string, seed: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(88, 88);
  disc(ctx, 46, 48, 26, 4, `${glow}33`);
  const off = seed % 2 === 0 ? 4 : -4;
  disc(ctx, 44, 44, 18, 4, '#090314');
  // Jagged crystal shards
  rect(ctx, 30, 18, 14, 48, '#090314');
  rect(ctx, 34, 22, 6, 40, color);
  rect(ctx, 34, 22, 3, 28, glow);
  rect(ctx, 44 + off, 28, 18, 34, '#090314');
  rect(ctx, 48 + off, 32, 10, 26, color);
  rect(ctx, 48 + off, 32, 4, 18, '#ffffff');
  rect(ctx, 18, 36, 16, 22, '#090314');
  rect(ctx, 22, 40, 8, 14, glow);
  return canvas;
}

function buildLevelTileset(level: LevelDef): LevelTileset {
  const roadTile = buildRoadTile(level);
  const sideTile = buildSideTile(level);
  const curbLeftTile = buildCurbTile(level, false);
  const curbRightTile = buildCurbTile(level, true);

  let props: HTMLCanvasElement[] = [];
  let smallProps: HTMLCanvasElement[] = [];

  if (level.index === 0) {
    props = [
      buildTreeSprite(34, 101, '#1e521d', '#2e7d2c', '#58b33c', '#8de065'),
      buildTreeSprite(28, 202, '#1c4d1b', '#2b7329', '#4ea836', '#7ed45b'),
      buildTreeSprite(38, 303, '#215920', '#338831', '#60bd42', '#9be874'),
    ];
    smallProps = [
      buildTreeSprite(18, 404, '#1b471a', '#2d7a2b', '#4fa637', '#7dd45a'),
      buildTreeSprite(14, 505, '#20521e', '#348231', '#5bb83e', '#8ae068'),
    ];
  } else if (level.index === 1) {
    props = [buildCactusOrRock(true, 111), buildCactusOrRock(false, 222), buildCactusOrRock(true, 333)];
    smallProps = [buildCactusOrRock(false, 444), buildCactusOrRock(false, 555)];
  } else if (level.index === 2) {
    props = [buildSnowPine(34, 121), buildSnowPine(28, 232), buildSnowPine(38, 343)];
    smallProps = [buildSnowPine(18, 454), buildSnowPine(15, 565)];
  } else if (level.index === 3) {
    props = [
      buildPortContainer('#b91c1c', '#7f1d1d', 1),
      buildPortContainer('#1d4ed8', '#1e3a8a', 2),
      buildPortContainer('#ca8a04', '#854d0e', 3),
    ];
    smallProps = [
      buildTreeSprite(16, 616, '#1e293b', '#334155', '#475569', '#64748b'),
      buildTreeSprite(14, 717, '#0f172a', '#1e293b', '#334155', '#f59e0b'),
    ];
  } else {
    props = [
      buildAlienCrystal('#a855f7', '#e879f9', 1),
      buildAlienCrystal('#06b6d4', '#67e8f9', 2),
      buildAlienCrystal('#7c3aed', '#c4b5fd', 3),
    ];
    smallProps = [
      buildAlienCrystal('#22d3ee', '#cffafe', 4),
      buildAlienCrystal('#c026d3', '#f5d0fe', 5),
    ];
  }

  return { roadTile, sideTile, curbLeftTile, curbRightTile, props, smallProps };
}

// ===========================================================================
// 6 DETAILED HD 72×72 PLAYER CARS (top-down, rich volume, reflections, outline!)
// ===========================================================================

function buildPlayerCarSprite(def: CarDef) {
  const S = CAR_SPRITE_SIZE; // 72
  const [canvas, ctx] = makeCanvas(S, S);
  const [brakeCanvas, bCtx] = makeCanvas(S, S);

  const B = def.bodyColor;
  const D = def.shadeColor;
  const H = def.accentColor;
  const ST = def.stripeColor;
  const OUT = '#060912';

  const drawWheel = (wx: number, wy: number, w = 8, h = 15) => {
    rect(ctx, wx - 1, wy - 1, w + 2, h + 2, OUT);
    rect(ctx, wx, wy, w, h, '#141923');
    rect(ctx, wx + 1, wy + 2, w - 2, 3, '#2d3748');
    rect(ctx, wx + 1, wy + h - 5, w - 2, 3, '#2d3748');
  };

  if (def.id === 'tank') {
    // Heavy armored tracks
    rect(ctx, 11, 7, 13, 58, OUT);
    rect(ctx, 48, 7, 13, 58, OUT);
    rect(ctx, 13, 9, 9, 54, '#1e242f');
    rect(ctx, 50, 9, 9, 54, '#1e242f');
    for (let ty = 11; ty < 60; ty += 6) {
      rect(ctx, 13, ty, 9, 3, '#475569');
      rect(ctx, 50, ty, 9, 3, '#475569');
    }
    // Thick armored hull
    rect(ctx, 20, 10, 32, 52, OUT);
    rect(ctx, 22, 12, 28, 48, B);
    rect(ctx, 22, 12, 28, 5, H);
    rect(ctx, 22, 54, 28, 6, D);
    rect(ctx, 24, 15, 24, 3, ST);
    // Armor rivets
    for (const rx of [24, 46]) {
      for (const ry of [18, 34, 50]) rect(ctx, rx, ry, 2, 2, '#e2e8f0');
    }
    // Armored turret dome
    rect(ctx, 23, 22, 26, 26, OUT);
    rect(ctx, 25, 24, 22, 22, D);
    rect(ctx, 26, 25, 20, 14, B);
    rect(ctx, 28, 26, 12, 4, H);
    rect(ctx, 30, 31, 12, 10, '#1e293b');
    rect(ctx, 32, 33, 8, 6, '#334155');
    // Headlights
    rect(ctx, 23, 12, 6, 3, '#fef08a');
    rect(ctx, 43, 12, 6, 3, '#fef08a');
    // Brake lights
    rect(bCtx, 23, 57, 7, 3, '#ef4444');
    rect(bCtx, 42, 57, 7, 3, '#ef4444');
  } else if (def.id === 'pickup') {
    drawWheel(13, 14);
    drawWheel(51, 14);
    drawWheel(13, 44);
    drawWheel(51, 44);
    // Wide armored pickup chassis
    rect(ctx, 17, 6, 38, 60, OUT);
    rect(ctx, 19, 8, 34, 56, B);
    // Front bullbar
    rect(ctx, 19, 5, 34, 4, '#334155');
    rect(ctx, 21, 6, 30, 2, '#cbd5e1');
    // Sculpted hood + racing stripes
    rect(ctx, 21, 10, 30, 16, B);
    rect(ctx, 21, 10, 6, 16, H);
    rect(ctx, 31, 10, 10, 16, ST);
    rect(ctx, 28, 12, 4, 8, D);
    rect(ctx, 40, 12, 4, 8, D);
    // Cab roof & glossy windshield
    rect(ctx, 21, 25, 30, 10, OUT);
    rect(ctx, 23, 27, 26, 7, '#0f2854');
    rect(ctx, 25, 28, 10, 4, '#60a5fa');
    rect(ctx, 27, 28, 3, 4, '#dbeafe');
    rect(ctx, 22, 34, 28, 10, B);
    rect(ctx, 23, 35, 10, 8, H);
    // Cargo bed with roll-cage bars
    rect(ctx, 22, 44, 28, 18, '#0f172a');
    rect(ctx, 24, 46, 24, 14, '#1e293b');
    for (let by = 48; by < 60; by += 4) rect(ctx, 25, by, 22, 2, '#334155');
    rect(ctx, 22, 44, 3, 18, '#cbd5e1');
    rect(ctx, 47, 44, 3, 18, '#cbd5e1');
    // Headlights & taillights
    rect(ctx, 20, 8, 7, 3, '#fef08a');
    rect(ctx, 45, 8, 7, 3, '#fef08a');
    rect(bCtx, 20, 61, 8, 4, '#ff2e2e');
    rect(bCtx, 44, 61, 8, 4, '#ff2e2e');
  } else if (def.id === 'proto') {
    // Sleek futuristic wide-wing prototype hypercar
    drawWheel(13, 14, 7, 14);
    drawWheel(52, 14, 7, 14);
    drawWheel(11, 43, 9, 17);
    drawWheel(52, 43, 9, 17);
    // Aerodynamic outer silhouette
    rect(ctx, 22, 4, 28, 6, OUT);
    rect(ctx, 18, 9, 36, 52, OUT);
    rect(ctx, 13, 28, 46, 28, OUT);
    // Body fill & glowing cyan aero trim
    rect(ctx, 24, 6, 24, 6, B);
    rect(ctx, 20, 11, 32, 48, B);
    rect(ctx, 15, 30, 42, 24, D);
    rect(ctx, 16, 31, 10, 22, B);
    rect(ctx, 46, 31, 10, 22, B);
    // Specular edge & glowing neon rails
    rect(ctx, 25, 8, 8, 44, H);
    rect(ctx, 18, 30, 2, 24, ST);
    rect(ctx, 52, 30, 2, 24, ST);
    rect(ctx, 35, 7, 2, 50, ST);
    // Tear-drop fighter canopy glass
    rect(ctx, 24, 19, 24, 24, OUT);
    rect(ctx, 26, 21, 20, 20, '#0c2747');
    rect(ctx, 28, 22, 9, 12, '#38bdf8');
    rect(ctx, 30, 23, 4, 8, '#e0f2fe');
    // Rear twin jet vents & carbon spoiler
    rect(ctx, 14, 57, 44, 7, OUT);
    rect(ctx, 16, 59, 40, 3, '#1e293b');
    rect(ctx, 17, 59, 38, 1, ST);
    rect(ctx, 27, 62, 6, 3, '#22d3ee');
    rect(ctx, 39, 62, 6, 3, '#22d3ee');
    // Headlights
    rect(ctx, 22, 7, 6, 2, '#67e8f9');
    rect(ctx, 44, 7, 6, 2, '#67e8f9');
    // Neon brake bar
    rect(bCtx, 18, 60, 36, 4, '#f43f5e');
  } else {
    // Sports / Muscle / Rally sculpted HD silhouette with distinct hood, glass, spoiler & racing stripes
    drawWheel(14, 13, 7, 14);
    drawWheel(51, 13, 7, 14);
    drawWheel(13, 43, 8, 16);
    drawWheel(51, 43, 8, 16);

    const extraW = def.id === 'muscle' ? 2 : 0;
    rect(ctx, 19 - extraW, 6, 34 + extraW * 2, 60, OUT);
    rect(ctx, 17 - extraW, 11, 38 + extraW * 2, 50, OUT);
    // Main chassis gradient (left sunlit -> mid -> right shaded)
    rect(ctx, 21 - extraW, 8, 30 + extraW * 2, 56, B);
    rect(ctx, 19 - extraW, 12, 34 + extraW * 2, 48, B);
    rect(ctx, 19 - extraW, 12, 7, 48, H);
    rect(ctx, 46 + extraW, 12, 6, 48, D);
    rect(ctx, 21, 56, 30, 8, D);

    // Distinct hood & stripe detailing per car!
    if (def.id === 'sports') {
      // Twin dark hood vents & sleek center crease
      rect(ctx, 25, 14, 5, 9, OUT);
      rect(ctx, 42, 14, 5, 9, OUT);
      rect(ctx, 26, 15, 3, 7, '#1e293b');
      rect(ctx, 43, 15, 3, 7, '#1e293b');
      rect(ctx, 34, 8, 4, 16, D);
      // Carbon side mirrors
      rect(ctx, 15, 28, 4, 5, OUT);
      rect(ctx, 53, 28, 4, 5, OUT);
    } else if (def.id === 'muscle') {
      // Bold dual center racing stripes + exposed chrome supercharger!
      rect(ctx, 29, 8, 5, 56, ST);
      rect(ctx, 38, 8, 5, 56, ST);
      rect(ctx, 30, 14, 12, 10, OUT);
      rect(ctx, 32, 16, 8, 6, '#94a3b8');
      rect(ctx, 33, 16, 4, 2, '#ffffff');
    } else if (def.id === 'rally') {
      // Diagonal yellow/white rally livery + quad roof foglamps!
      rect(ctx, 22, 9, 28, 7, ST);
      rect(ctx, 19, 32, 34, 5, '#ffffff');
      rect(ctx, 26, 22, 4, 3, '#fef08a');
      rect(ctx, 32, 22, 4, 3, '#fef08a');
      rect(ctx, 38, 22, 4, 3, '#fef08a');
      rect(ctx, 44, 22, 4, 3, '#fef08a');
    }

    // Windshield (layered dark blue glass with crisp diagonal specular reflection)
    rect(ctx, 22, 23, 28, 12, OUT);
    rect(ctx, 24, 25, 24, 8, '#0f2854');
    rect(ctx, 24, 25, 24, 2, '#1d4ed8');
    rect(ctx, 27, 25, 5, 8, '#60a5fa');
    rect(ctx, 33, 25, 2, 8, '#dbeafe');

    // Cabin roof panel with glossy highlight
    rect(ctx, 24, 33, 24, 14, D);
    rect(ctx, 25, 34, 22, 12, B);
    rect(ctx, 26, 35, 9, 10, H);
    rect(ctx, 31, 36, 10, 8, ST === '#0f172a' ? B : ST);

    // Rear glass window
    rect(ctx, 24, 47, 24, 7, OUT);
    rect(ctx, 26, 48, 20, 5, '#0c2044');
    rect(ctx, 28, 48, 5, 4, '#3b82f6');

    // Sculpted rear GT spoiler wing
    rect(ctx, 16, 56, 40, 8, OUT);
    rect(ctx, 18, 58, 36, 4, def.id === 'rally' ? '#facc15' : D);
    rect(ctx, 19, 58, 34, 2, def.id === 'rally' ? '#fef08a' : H);

    // Glowing front headlights
    rect(ctx, 21, 8, 7, 3, '#fef08a');
    rect(ctx, 22, 8, 3, 2, '#ffffff');
    rect(ctx, 44, 8, 7, 3, '#fef08a');
    rect(ctx, 47, 8, 3, 2, '#ffffff');

    // Taillights & bright brake light overlay
    rect(ctx, 21, 61, 8, 3, '#7f1d1d');
    rect(ctx, 43, 61, 8, 3, '#7f1d1d');
    rect(bCtx, 20, 60, 10, 4, '#ff2e2e');
    rect(bCtx, 42, 60, 10, 4, '#ff2e2e');
  }

  return {
    sprite: canvas,
    brake: brakeCanvas,
    shadow: makeShadowFromCanvas(canvas, 0.38),
    dataUrl: canvas.toDataURL('image/png'),
  };
}

// ===========================================================================
// TRAFFIC VEHICLES (HD pixel art, crisp outlines, bright bikes!)
// ===========================================================================

function buildTrafficCar(body: string, shade: string, hi: string): TrafficSpriteVariant {
  const [canvas, ctx] = makeCanvas(72, 108);
  rect(ctx, 13, 16, 8, 16, '#070a12');
  rect(ctx, 51, 16, 8, 16, '#070a12');
  rect(ctx, 13, 72, 8, 16, '#070a12');
  rect(ctx, 51, 72, 8, 16, '#070a12');
  rect(ctx, 16, 8, 40, 92, '#070a12');
  rect(ctx, 18, 10, 36, 88, body);
  rect(ctx, 18, 10, 7, 88, hi);
  rect(ctx, 47, 10, 7, 88, shade);
  // Windshield & rear glass
  rect(ctx, 22, 28, 28, 14, '#070a12');
  rect(ctx, 24, 30, 24, 10, '#1e3a8a');
  rect(ctx, 27, 30, 6, 10, '#93c5fd');
  rect(ctx, 22, 44, 28, 22, shade);
  rect(ctx, 24, 46, 24, 18, body);
  rect(ctx, 24, 46, 8, 18, hi);
  rect(ctx, 22, 68, 28, 10, '#070a12');
  rect(ctx, 24, 70, 24, 6, '#172554');
  // Headlights & taillights
  rect(ctx, 20, 10, 7, 4, '#fef08a');
  rect(ctx, 45, 10, 7, 4, '#fef08a');
  rect(ctx, 20, 94, 7, 4, '#ef4444');
  rect(ctx, 45, 94, 7, 4, '#ef4444');
  return { kind: 'car', sprite: canvas, shadow: makeShadowFromCanvas(canvas, 0.34), hitboxW: 44, hitboxH: 90 };
}

function buildTrafficPickup(body: string, shade: string, hi: string): TrafficSpriteVariant {
  const [canvas, ctx] = makeCanvas(76, 128);
  rect(ctx, 11, 18, 9, 18, '#070a12');
  rect(ctx, 56, 18, 9, 18, '#070a12');
  rect(ctx, 11, 86, 9, 18, '#070a12');
  rect(ctx, 56, 86, 9, 18, '#070a12');
  rect(ctx, 15, 8, 46, 112, '#070a12');
  rect(ctx, 17, 10, 42, 108, body);
  rect(ctx, 17, 10, 8, 108, hi);
  rect(ctx, 51, 10, 8, 108, shade);
  // Windshield & cab
  rect(ctx, 21, 32, 34, 14, '#070a12');
  rect(ctx, 23, 34, 30, 10, '#1e3a8a');
  rect(ctx, 26, 34, 7, 10, '#93c5fd');
  rect(ctx, 22, 48, 32, 20, body);
  rect(ctx, 24, 50, 10, 16, hi);
  // Truck bed
  rect(ctx, 21, 70, 34, 42, '#0f172a');
  rect(ctx, 24, 73, 28, 36, '#334155');
  for (let y = 78; y < 108; y += 8) rect(ctx, 26, y, 24, 3, '#1e293b');
  rect(ctx, 20, 10, 8, 4, '#fef08a');
  rect(ctx, 48, 10, 8, 4, '#fef08a');
  rect(ctx, 20, 114, 8, 4, '#ef4444');
  rect(ctx, 48, 114, 8, 4, '#ef4444');
  return { kind: 'pickup', sprite: canvas, shadow: makeShadowFromCanvas(canvas, 0.34), hitboxW: 50, hitboxH: 112 };
}

function buildTrafficTruck(body: string, shade: string, trailer: string): TrafficSpriteVariant {
  const [canvas, ctx] = makeCanvas(86, 198);
  for (const wy of [18, 60, 152]) {
    rect(ctx, 10, wy, 9, 20, '#070a12');
    rect(ctx, 67, wy, 9, 20, '#070a12');
  }
  // Cab
  rect(ctx, 15, 8, 56, 46, '#070a12');
  rect(ctx, 18, 11, 50, 40, body);
  rect(ctx, 18, 11, 10, 40, '#f8fafc44');
  rect(ctx, 60, 11, 8, 40, shade);
  rect(ctx, 22, 16, 42, 12, '#070a12');
  rect(ctx, 25, 18, 36, 8, '#1e3a8a');
  rect(ctx, 28, 18, 10, 8, '#7dd3fc');
  // Huge ribbed cargo trailer
  rect(ctx, 14, 54, 58, 134, '#070a12');
  rect(ctx, 17, 57, 52, 128, trailer);
  rect(ctx, 17, 57, 8, 128, '#ffffff38');
  rect(ctx, 61, 57, 8, 128, '#0000002c');
  for (let y = 70; y < 180; y += 18) {
    rect(ctx, 18, y, 50, 3, 'rgba(0,0,0,0.22)');
  }
  rect(ctx, 19, 11, 9, 4, '#fef08a');
  rect(ctx, 58, 11, 9, 4, '#fef08a');
  rect(ctx, 18, 182, 10, 4, '#ef4444');
  rect(ctx, 58, 182, 10, 4, '#ef4444');
  return { kind: 'truck', sprite: canvas, shadow: makeShadowFromCanvas(canvas, 0.36), hitboxW: 62, hitboxH: 178 };
}

function buildTrafficBike(body: string, hi: string): TrafficSpriteVariant {
  // Enlarged high-contrast bike with bright outline so it pops unmistakably from asphalt!
  const [canvas, ctx] = makeCanvas(64, 120);
  rect(ctx, 18, 8, 28, 104, '#f8fafc'); // bright outer halo outline
  rect(ctx, 20, 10, 24, 100, '#070a12');
  // Wheels
  rect(ctx, 27, 13, 10, 24, '#1e293b');
  rect(ctx, 27, 83, 10, 24, '#1e293b');
  // Bike fairing
  rect(ctx, 23, 28, 18, 56, body);
  rect(ctx, 25, 30, 6, 52, hi);
  // Handlebars
  rect(ctx, 12, 34, 40, 8, '#070a12');
  rect(ctx, 14, 36, 36, 4, '#cbd5e1');
  // Rider helmet & jacket
  rect(ctx, 20, 48, 24, 24, '#070a12');
  rect(ctx, 22, 50, 20, 20, '#334155');
  disc(ctx, 32, 56, 10, 2, '#070a12');
  disc(ctx, 32, 56, 8, 2, hi);
  rect(ctx, 27, 50, 10, 4, '#38bdf8');
  rect(ctx, 28, 13, 8, 5, '#fef08a');
  rect(ctx, 28, 101, 8, 5, '#ef4444');
  return { kind: 'bike', sprite: canvas, shadow: makeShadowFromCanvas(canvas, 0.34), hitboxW: 48, hitboxH: 108 };
}

// ===========================================================================
// ARMED ENEMIES (buggy, interceptor, gunvan)
// ===========================================================================

function buildEnemySprites(): Record<EnemyKind, EnemySpriteData> {
  // Buggy (agile desert/gang raider)
  const [bC, bCtx] = makeCanvas(72, 100);
  rect(bCtx, 10, 14, 10, 18, '#070a12');
  rect(bCtx, 52, 14, 10, 18, '#070a12');
  rect(bCtx, 10, 66, 10, 20, '#070a12');
  rect(bCtx, 52, 66, 10, 20, '#070a12');
  rect(bCtx, 18, 12, 36, 76, '#070a12');
  rect(bCtx, 21, 15, 30, 70, '#7c2d12');
  rect(bCtx, 22, 16, 10, 68, '#ea580c');
  rect(bCtx, 24, 30, 24, 34, '#1e293b');
  rect(bCtx, 26, 32, 20, 4, '#facc15');
  rect(bCtx, 26, 58, 20, 4, '#facc15');
  rect(bCtx, 32, 82, 8, 12, '#94a3b8'); // rear-facing turret barrel pointing down
  rect(bCtx, 23, 82, 6, 4, '#ef4444');
  rect(bCtx, 43, 82, 6, 4, '#ef4444');

  // Interceptor (fast black/red armed muscle sedan)
  const [iC, iCtx] = makeCanvas(76, 112);
  rect(iCtx, 12, 16, 9, 18, '#070a12');
  rect(iCtx, 55, 16, 9, 18, '#070a12');
  rect(iCtx, 12, 74, 9, 18, '#070a12');
  rect(iCtx, 55, 74, 9, 18, '#070a12');
  rect(iCtx, 16, 8, 44, 94, '#070a12');
  rect(iCtx, 19, 11, 38, 88, '#1e1b2e');
  rect(iCtx, 19, 11, 8, 88, '#4c1d95');
  rect(iCtx, 35, 11, 6, 88, '#dc2626');
  rect(iCtx, 23, 56, 30, 14, '#070a12');
  rect(iCtx, 25, 58, 26, 10, '#ef4444');
  rect(iCtx, 34, 86, 8, 16, '#cbd5e1');
  rect(iCtx, 20, 92, 9, 5, '#fef08a');
  rect(iCtx, 47, 92, 9, 5, '#fef08a');

  // Gunvan (heavy purple/steel armored blocker van)
  const [gC, gCtx] = makeCanvas(86, 138);
  rect(gCtx, 10, 18, 10, 22, '#070a12');
  rect(gCtx, 66, 18, 10, 22, '#070a12');
  rect(gCtx, 10, 92, 10, 22, '#070a12');
  rect(gCtx, 66, 92, 10, 22, '#070a12');
  rect(gCtx, 14, 10, 58, 118, '#070a12');
  rect(gCtx, 17, 13, 52, 112, '#3b0764');
  rect(gCtx, 17, 13, 12, 112, '#6b21a8');
  rect(gCtx, 20, 20, 46, 10, '#facc15');
  rect(gCtx, 22, 42, 42, 54, '#1e293b');
  rect(gCtx, 25, 45, 36, 48, '#475569');
  rect(gCtx, 22, 104, 42, 12, '#070a12');
  rect(gCtx, 25, 106, 36, 8, '#dc2626');

  return {
    buggy: { kind: 'buggy', sprite: bC, shadow: makeShadowFromCanvas(bC, 0.36), hitboxW: 44, hitboxH: 82 },
    interceptor: { kind: 'interceptor', sprite: iC, shadow: makeShadowFromCanvas(iC, 0.36), hitboxW: 48, hitboxH: 94 },
    gunvan: { kind: 'gunvan', sprite: gC, shadow: makeShadowFromCanvas(gC, 0.38), hitboxW: 58, hitboxH: 120 },
  };
}

// ===========================================================================
// 5 UNIQUE PROPORTIONAL BOSSES
// ===========================================================================

function buildBossSprites(): Record<BossKind, BossSpriteData> {
  // 1. Carrão Blindado (wide menacing dark armored muscle colossus)
  const [aC, aCtx] = makeCanvas(136, 198);
  for (const wy of [28, 130]) {
    rect(aCtx, 10, wy, 18, 36, '#050811');
    rect(aCtx, 108, wy, 18, 36, '#050811');
  }
  rect(aCtx, 20, 12, 96, 174, '#050811');
  rect(aCtx, 24, 16, 88, 166, '#1f2937');
  rect(aCtx, 24, 16, 16, 166, '#475569');
  rect(aCtx, 96, 16, 16, 166, '#0f172a');
  // Blood-red racing stripes & armor plates
  rect(aCtx, 52, 16, 12, 166, '#b91c1c');
  rect(aCtx, 72, 16, 12, 166, '#b91c1c');
  rect(aCtx, 20, 168, 96, 18, '#050811'); // massive front cowcatcher facing player!
  for (let x = 24; x < 110; x += 14) rect(aCtx, x, 172, 10, 12, '#facc15');
  // Smoked armored windshield
  rect(aCtx, 32, 118, 72, 24, '#050811');
  rect(aCtx, 36, 122, 64, 16, '#7f1d1d');
  rect(aCtx, 40, 124, 18, 12, '#ef4444');
  // Twin roof cannons
  rect(aCtx, 36, 66, 22, 46, '#050811');
  rect(aCtx, 78, 66, 22, 46, '#050811');
  rect(aCtx, 42, 72, 10, 56, '#cbd5e1');
  rect(aCtx, 84, 72, 10, 56, '#cbd5e1');
  // Glowing red headlights
  rect(aCtx, 28, 162, 18, 8, '#fef08a');
  rect(aCtx, 90, 162, 18, 8, '#fef08a');

  // 2. Caminhão-Comboio (massive desert war rig)
  const [cC, cCtx] = makeCanvas(146, 256);
  for (const wy of [28, 96, 168, 206]) {
    rect(cCtx, 6, wy, 16, 30, '#050811');
    rect(cCtx, 124, wy, 16, 30, '#050811');
  }
  rect(cCtx, 18, 12, 110, 232, '#050811');
  rect(cCtx, 22, 16, 102, 148, '#78350f');
  rect(cCtx, 22, 16, 18, 148, '#b45309');
  rect(cCtx, 106, 16, 18, 148, '#451a03');
  // Fuel tanks & roof gun deck
  rect(cCtx, 32, 34, 82, 38, '#334155');
  rect(cCtx, 38, 40, 70, 26, '#64748b');
  for (const gx of [42, 92]) {
    rect(cCtx, gx, 88, 12, 42, '#cbd5e1');
    rect(cCtx, gx - 4, 82, 20, 16, '#050811');
    rect(cCtx, gx, 86, 12, 8, '#ef4444');
  }
  // Cab facing player
  rect(cCtx, 22, 168, 102, 68, '#9a3412');
  rect(cCtx, 26, 172, 94, 16, '#050811');
  rect(cCtx, 30, 175, 86, 10, '#f59e0b');
  // Spiked ram bumper
  rect(cCtx, 12, 232, 122, 16, '#050811');
  for (let x = 18; x < 126; x += 18) rect(cCtx, x, 240, 10, 14, '#e2e8f0');

  // 3. Limpa-Neve Gigante (huge industrial orange/yellow snowplow with giant blade)
  const [sC, sCtx] = makeCanvas(168, 220);
  for (const wy of [26, 106]) {
    rect(sCtx, 14, wy, 20, 56, '#050811');
    rect(sCtx, 134, wy, 20, 56, '#050811');
    for (let ty = wy + 6; ty < wy + 50; ty += 10) {
      rect(sCtx, 18, ty, 12, 5, '#475569');
      rect(sCtx, 138, ty, 12, 5, '#475569');
    }
  }
  rect(sCtx, 28, 16, 112, 152, '#050811');
  rect(sCtx, 32, 20, 104, 144, '#d97706');
  rect(sCtx, 32, 20, 20, 144, '#f59e0b');
  rect(sCtx, 116, 20, 20, 144, '#92400e');
  // Cab + hazard stripes
  rect(sCtx, 42, 48, 84, 68, '#1e293b');
  rect(sCtx, 48, 54, 72, 26, '#38bdf8');
  rect(sCtx, 52, 56, 18, 20, '#bae6fd');
  for (let hx = 34; hx < 130; hx += 16) {
    rect(sCtx, hx, 126, 8, 12, '#facc15');
    rect(sCtx, hx + 8, 126, 8, 12, '#0a1020');
  }
  // Rotating warning beacons on roof
  rect(sCtx, 48, 28, 16, 14, '#facc15');
  rect(sCtx, 104, 28, 16, 14, '#ef4444');
  // MASSIVE angled steel plow blade
  rect(sCtx, 6, 164, 156, 42, '#050811');
  rect(sCtx, 10, 168, 148, 34, '#64748b');
  rect(sCtx, 12, 170, 144, 10, '#cbd5e1');
  for (let x = 14; x < 152; x += 18) rect(sCtx, x, 198, 10, 14, '#e2e8f0');

  // 4. Helicóptero de Ataque (military gunship; spinning rotor drawn dynamically!)
  const [hC, hCtx] = makeCanvas(184, 198);
  // Tail boom going up
  rect(hCtx, 80, 10, 24, 74, '#050811');
  rect(hCtx, 84, 14, 16, 66, '#334155');
  rect(hCtx, 66, 14, 52, 14, '#050811');
  rect(hCtx, 70, 18, 44, 6, '#475569');
  // Weapon stub wings
  rect(hCtx, 12, 86, 160, 28, '#050811');
  rect(hCtx, 16, 90, 152, 20, '#3f6212');
  rect(hCtx, 16, 90, 152, 5, '#65a30d');
  // Rocket pods under stub wings
  for (const px of [20, 44, 122, 146]) {
    rect(hCtx, px, 84, 18, 38, '#050811');
    rect(hCtx, px + 3, 87, 12, 32, '#1e293b');
    rect(hCtx, px + 5, 114, 8, 8, '#ef4444');
  }
  // Armored gunship fuselage
  rect(hCtx, 64, 56, 56, 116, '#050811');
  rect(hCtx, 68, 60, 48, 108, '#365314');
  rect(hCtx, 68, 60, 14, 108, '#65a30d');
  // Tinted armored cockpit canopy facing player
  rect(hCtx, 74, 122, 36, 40, '#050811');
  rect(hCtx, 78, 126, 28, 32, '#0284c7');
  rect(hCtx, 82, 128, 10, 18, '#7dd3fc');
  // Chin autocannon
  rect(hCtx, 86, 168, 12, 22, '#050811');
  rect(hCtx, 89, 170, 6, 18, '#e2e8f0');

  // 5. Nave Extraterrestre (glowing metallic UFO saucer!)
  const [uC, uCtx] = makeCanvas(196, 196);
  const cx = 98;
  const cy = 98;
  disc(uCtx, cx, cy, 86, 4, '#22d3ee33');
  disc(uCtx, cx, cy, 76, 4, '#090314');
  disc(uCtx, cx, cy, 70, 4, '#475569');
  disc(uCtx, cx - 4, cy - 4, 62, 4, '#64748b');
  // Outer alien energy ring segments
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    disc(uCtx, cx + Math.cos(a) * 52, cy + Math.sin(a) * 52, 8, 2, i % 2 === 0 ? '#22d3ee' : '#e879f9');
  }
  disc(uCtx, cx, cy, 38, 4, '#090314');
  disc(uCtx, cx, cy, 34, 4, '#4c1d95');
  disc(uCtx, cx - 2, cy - 2, 26, 4, '#7c3aed');
  disc(uCtx, cx - 4, cy - 4, 14, 4, '#c4b5fd');
  disc(uCtx, cx - 6, cy - 6, 6, 2, '#ffffff');

  return {
    armored_car: { kind: 'armored_car', sprite: aC, shadow: makeShadowFromCanvas(aC, 0.42), hitboxW: 96, hitboxH: 170 },
    convoy_truck: { kind: 'convoy_truck', sprite: cC, shadow: makeShadowFromCanvas(cC, 0.42), hitboxW: 108, hitboxH: 224 },
    snowplow: { kind: 'snowplow', sprite: sC, shadow: makeShadowFromCanvas(sC, 0.42), hitboxW: 140, hitboxH: 190 },
    attack_heli: { kind: 'attack_heli', sprite: hC, shadow: makeShadowFromCanvas(hC, 0.34), hitboxW: 120, hitboxH: 140 },
    alien_ufo: { kind: 'alien_ufo', sprite: uC, shadow: makeShadowFromCanvas(uC, 0.32), hitboxW: 136, hitboxH: 136 },
  };
}

function buildMineSprite(on: boolean): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(56, 56);
  disc(ctx, 28, 28, 22, 2, '#070a12');
  disc(ctx, 28, 28, 18, 2, '#334155');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rect(ctx, 28 + Math.cos(a) * 18 - 3, 28 + Math.sin(a) * 18 - 3, 6, 6, '#e2e8f0');
  }
  disc(ctx, 28, 28, 9, 2, '#070a12');
  disc(ctx, 28, 28, 6, 2, on ? '#ef4444' : '#7f1d1d');
  if (on) disc(ctx, 26, 26, 3, 2, '#fef08a');
  return canvas;
}

// ===========================================================================
// CRISP PIXEL ART UI ICONS
// ===========================================================================

function buildIcon(id: IconId): string {
  const [c, ctx] = makeCanvas(32, 32);
  const O = '#060912';
  switch (id) {
    case 'machineGun':
      rect(ctx, 3, 12, 20, 9, O);
      rect(ctx, 21, 13, 9, 5, O);
      rect(ctx, 5, 14, 16, 5, '#94a3b8');
      rect(ctx, 5, 14, 16, 2, '#e2e8f0');
      rect(ctx, 22, 14, 7, 3, '#cbd5e1');
      rect(ctx, 8, 21, 6, 6, '#facc15');
      break;
    case 'rocket':
      rect(ctx, 11, 3, 10, 20, O);
      rect(ctx, 13, 5, 6, 16, '#e2e8f0');
      rect(ctx, 13, 5, 6, 6, '#ef4444');
      rect(ctx, 7, 17, 6, 7, '#dc2626');
      rect(ctx, 19, 17, 6, 7, '#dc2626');
      rect(ctx, 13, 23, 6, 6, '#facc15');
      rect(ctx, 14, 24, 4, 3, '#ffffff');
      break;
    case 'bumper':
      rect(ctx, 4, 10, 24, 12, O);
      rect(ctx, 6, 12, 20, 8, '#facc15');
      rect(ctx, 10, 12, 4, 8, O);
      rect(ctx, 18, 12, 4, 8, O);
      rect(ctx, 6, 6, 4, 4, '#e2e8f0');
      rect(ctx, 14, 6, 4, 4, '#e2e8f0');
      rect(ctx, 22, 6, 4, 4, '#e2e8f0');
      break;
    case 'engine':
      rect(ctx, 6, 8, 20, 16, O);
      rect(ctx, 8, 10, 16, 12, '#64748b');
      rect(ctx, 10, 12, 12, 8, '#cbd5e1');
      rect(ctx, 11, 5, 10, 5, '#ef4444');
      rect(ctx, 4, 13, 4, 6, '#facc15');
      rect(ctx, 24, 13, 4, 6, '#facc15');
      break;
    case 'armor':
      rect(ctx, 6, 4, 20, 18, O);
      rect(ctx, 10, 20, 12, 8, O);
      rect(ctx, 8, 6, 16, 14, '#2563eb');
      rect(ctx, 12, 20, 8, 5, '#1d4ed8');
      rect(ctx, 14, 8, 4, 14, '#facc15');
      rect(ctx, 10, 12, 12, 4, '#facc15');
      break;
    case 'coin':
      disc(ctx, 16, 16, 12, 2, O);
      disc(ctx, 16, 16, 10, 2, '#facc15');
      disc(ctx, 16, 16, 7, 2, '#eab308');
      rect(ctx, 14, 10, 4, 12, '#fef9c3');
      break;
    case 'pause':
      rect(ctx, 7, 6, 7, 20, O);
      rect(ctx, 18, 6, 7, 20, O);
      rect(ctx, 9, 8, 3, 16, '#ffffff');
      rect(ctx, 20, 8, 3, 16, '#ffffff');
      break;
    case 'arrowLeft':
      rect(ctx, 17, 6, 5, 20, O);
      rect(ctx, 12, 10, 5, 12, O);
      rect(ctx, 7, 13, 5, 6, O);
      rect(ctx, 18, 8, 3, 16, '#facc15');
      rect(ctx, 13, 12, 5, 8, '#facc15');
      rect(ctx, 9, 14, 4, 4, '#ffffff');
      break;
    case 'arrowRight':
      rect(ctx, 10, 6, 5, 20, O);
      rect(ctx, 15, 10, 5, 12, O);
      rect(ctx, 20, 13, 5, 6, O);
      rect(ctx, 11, 8, 3, 16, '#facc15');
      rect(ctx, 14, 12, 5, 8, '#facc15');
      rect(ctx, 19, 14, 4, 4, '#ffffff');
      break;
    case 'starFull':
      rect(ctx, 13, 3, 6, 24, O);
      rect(ctx, 5, 11, 22, 7, O);
      rect(ctx, 14, 5, 4, 19, '#facc15');
      rect(ctx, 7, 13, 18, 4, '#facc15');
      rect(ctx, 9, 20, 14, 5, '#eab308');
      rect(ctx, 14, 6, 2, 6, '#fef9c3');
      break;
    case 'starEmpty':
      rect(ctx, 13, 3, 6, 24, '#0f172a');
      rect(ctx, 5, 11, 22, 7, '#0f172a');
      rect(ctx, 14, 6, 4, 17, '#334155');
      rect(ctx, 8, 13, 16, 3, '#334155');
      break;
    case 'audioOn':
      rect(ctx, 6, 12, 7, 9, '#f8fafc');
      rect(ctx, 12, 8, 6, 17, '#f8fafc');
      rect(ctx, 21, 11, 3, 10, '#facc15');
      rect(ctx, 26, 7, 3, 18, '#facc15');
      break;
    case 'audioOff':
      rect(ctx, 6, 12, 7, 9, '#94a3b8');
      rect(ctx, 12, 8, 6, 17, '#94a3b8');
      rect(ctx, 21, 11, 3, 3, '#ef4444');
      rect(ctx, 24, 14, 3, 3, '#ef4444');
      rect(ctx, 27, 17, 3, 3, '#ef4444');
      rect(ctx, 27, 11, 3, 3, '#ef4444');
      rect(ctx, 21, 17, 3, 3, '#ef4444');
      break;
    case 'settings':
      disc(ctx, 16, 16, 11, 2, '#94a3b8');
      rect(ctx, 13, 2, 6, 28, '#cbd5e1');
      rect(ctx, 2, 13, 28, 6, '#cbd5e1');
      disc(ctx, 16, 16, 5, 2, '#0a1020');
      break;
    case 'garage':
      rect(ctx, 4, 14, 24, 14, '#0a1020');
      rect(ctx, 6, 6, 20, 8, '#dc2626');
      rect(ctx, 4, 10, 24, 4, '#facc15');
      rect(ctx, 8, 16, 16, 12, '#1e293b');
      rect(ctx, 8, 18, 16, 2, '#94a3b8');
      rect(ctx, 8, 22, 16, 2, '#94a3b8');
      break;
    case 'play':
      rect(ctx, 8, 5, 5, 22, O);
      rect(ctx, 13, 9, 6, 14, O);
      rect(ctx, 19, 13, 6, 6, O);
      rect(ctx, 10, 7, 4, 18, '#ffffff');
      rect(ctx, 14, 11, 5, 10, '#facc15');
      rect(ctx, 19, 14, 4, 4, '#fef08a');
      break;
    case 'back':
      rect(ctx, 16, 6, 6, 20, O);
      rect(ctx, 10, 10, 6, 12, O);
      rect(ctx, 5, 13, 6, 6, O);
      rect(ctx, 17, 8, 4, 16, '#ffffff');
      rect(ctx, 11, 12, 6, 8, '#ffffff');
      rect(ctx, 7, 14, 4, 4, '#facc15');
      break;
    case 'map':
      rect(ctx, 3, 6, 26, 20, O);
      rect(ctx, 5, 8, 7, 16, '#22c55e');
      rect(ctx, 12, 8, 8, 16, '#3b82f6');
      rect(ctx, 20, 8, 7, 16, '#f59e0b');
      rect(ctx, 7, 18, 4, 4, '#ef4444');
      rect(ctx, 15, 12, 4, 4, '#facc15');
      rect(ctx, 22, 10, 4, 4, '#ffffff');
      break;
    case 'lock':
      rect(ctx, 10, 4, 12, 10, '#94a3b8');
      rect(ctx, 13, 7, 6, 7, '#0a1020');
      rect(ctx, 6, 13, 20, 15, O);
      rect(ctx, 8, 15, 16, 11, '#facc15');
      rect(ctx, 14, 19, 4, 5, O);
      break;
    case 'ability':
      rect(ctx, 14, 3, 8, 10, O);
      rect(ctx, 9, 12, 14, 6, O);
      rect(ctx, 10, 17, 8, 12, O);
      rect(ctx, 16, 5, 4, 9, '#38bdf8');
      rect(ctx, 11, 14, 10, 3, '#e0f2fe');
      rect(ctx, 12, 17, 4, 9, '#facc15');
      break;
    case 'trophy':
      rect(ctx, 8, 4, 16, 14, O);
      rect(ctx, 10, 6, 12, 10, '#facc15');
      rect(ctx, 12, 8, 4, 6, '#fef9c3');
      rect(ctx, 14, 18, 4, 5, '#ca8a04');
      rect(ctx, 9, 23, 14, 5, O);
      rect(ctx, 11, 24, 10, 3, '#eab308');
      break;
  }
  return c.toDataURL('image/png');
}

// Helper to draw the new slim metallic missile (smaller than player car!) with fins, nose cone & animated flame
export function drawSlimMissile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);

  // Soft shadow offset
  ctx.fillStyle = 'rgba(5, 8, 18, 0.35)';
  ctx.fillRect(-20, -2, 42, 10);

  // Animated jet exhaust flame
  const flick = Math.sin(time * 55) * 0.5 + 0.5;
  const fLen = Math.round(22 + flick * 18);
  ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
  ctx.fillRect(-22 - fLen, -9, fLen + 10, 18);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(-22 - fLen, -5, fLen, 10);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-22 - Math.round(fLen * 0.72), -3, Math.round(fLen * 0.72), 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-22 - Math.round(fLen * 0.36), -2, Math.round(fLen * 0.36), 4);

  // Rear stabilizer fins (crisp slim silhouette)
  ctx.fillStyle = '#060912';
  ctx.fillRect(-22, -11, 12, 6);
  ctx.fillRect(-22, 5, 12, 6);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-20, -9, 8, 4);
  ctx.fillRect(-20, 5, 8, 4);

  // Slim metallic fuselage (~44px long x 12px wide — clearly smaller than the 108px car!)
  ctx.fillStyle = '#060912';
  ctx.fillRect(-22, -6, 36, 12);
  ctx.fillRect(14, -4, 8, 8);
  ctx.fillRect(22, -2, 5, 4);

  // Shaded brushed steel body
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-20, -4, 34, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-20, -4, 34, 3);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-20, 2, 34, 2);

  // Red band & metallic nose cone
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-10, -4, 6, 8);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(14, -2, 6, 4);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(20, -1, 5, 2);

  ctx.restore();
}

let cachedSheet: SpriteSheet | null = null;

export function getSpriteSheet(): SpriteSheet {
  if (cachedSheet) return cachedSheet;

  const levels = LEVEL_DEFS.map((lvl) => buildLevelTileset(lvl));

  const cars = {} as SpriteSheet['cars'];
  for (const def of CAR_DEFS) {
    cars[def.id] = buildPlayerCarSprite(def);
  }

  const traffic: Record<TrafficKind, TrafficSpriteVariant[]> = {
    car: [
      buildTrafficCar('#2563eb', '#1e3a8a', '#60a5fa'),
      buildTrafficCar('#16a34a', '#14532d', '#4ade80'),
      buildTrafficCar('#e2e8f0', '#94a3b8', '#ffffff'),
      buildTrafficCar('#ca8a04', '#854d0e', '#fde047'),
    ],
    pickup: [
      buildTrafficPickup('#0d9488', '#115e59', '#5eead4'),
      buildTrafficPickup('#b91c1c', '#7f1d1d', '#f87171'),
    ],
    truck: [
      buildTrafficTruck('#1d4ed8', '#1e3a8a', '#cbd5e1'),
      buildTrafficTruck('#ca8a04', '#854d0e', '#fde68a'),
    ],
    bike: [
      buildTrafficBike('#dc2626', '#fca5a5'),
      buildTrafficBike('#f59e0b', '#fef08a'),
    ],
  };

  const enemies = buildEnemySprites();
  const bosses = buildBossSprites();

  const iconIds: IconId[] = [
    'machineGun',
    'rocket',
    'bumper',
    'engine',
    'armor',
    'coin',
    'pause',
    'arrowLeft',
    'arrowRight',
    'starFull',
    'starEmpty',
    'audioOn',
    'audioOff',
    'settings',
    'garage',
    'play',
    'back',
    'map',
    'lock',
    'ability',
    'trophy',
  ];
  const icons = {} as Record<IconId, string>;
  for (const id of iconIds) {
    icons[id] = buildIcon(id);
  }

  cachedSheet = {
    levels,
    cars,
    traffic,
    enemies,
    bosses,
    mineOff: buildMineSprite(false),
    mineOn: buildMineSprite(true),
    icons,
  };
  return cachedSheet;
}
