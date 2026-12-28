import { RoadFuryAudio } from './audio';
import {
  BOSS_WARNING_DURATION,
  CAR_ANCHOR_Y,
  CAR_BODY_H,
  CAR_BODY_W,
  CAR_MAX_Y,
  CAR_MIN_Y,
  CAR_RENDER_SIZE,
  CarId,
  CURB_W,
  DEFAULT_SETTINGS,
  DEFAULT_UPGRADES,
  EnemyKind,
  EnemyRole,
  GameScreen,
  GameSettings,
  getCarDef,
  getDerivedStats,
  getUpgradePrice,
  HazardKind,
  HudSnapshot,
  INITIAL_MONEY,
  LANE_COUNT,
  LEVEL_DEFS,
  LevelDef,
  LOADING_CHARGE_DURATION,
  LOADING_DURATION,
  LOADING_LAUNCH_DURATION,
  PHYSICS,
  ROAD_WIDTH_RATIO,
  SPEED_TO_KMH,
  TRAFFIC_STATS,
  TrafficKind,
  UpgradeKey,
  UpgradesState,
  VIRTUAL_H,
  VIRTUAL_W,
} from './constants';
import { BAYER_4X4, drawSlimMissile, getSpriteSheet, SpriteSheet, TrafficSpriteVariant } from './sprites';

const BEST_SCORE_KEY = 'road_fury_best_score_v5';
const MONEY_KEY = 'road_fury_money_v5';
const UPGRADES_KEY = 'road_fury_upgrades_v5';
const SETTINGS_KEY = 'road_fury_settings_v5';
const PROGRESS_KEY = 'road_fury_progress_v5';

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  age: number;
  life: number;
  tinted?: string;
}

interface TireMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  width: number;
}

interface PropItem {
  offsetFromEdge: number;
  side: 'left' | 'right';
  y: number;
  small: boolean;
  variant: number;
}

interface HazardPatch {
  relX: number;
  y: number;
  radius: number;
  kind: HazardKind;
  phase: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface TrafficEntity {
  lane: number;
  relX: number;
  y: number;
  speed: number;
  variant: TrafficSpriteVariant;
  hp: number;
  maxHp: number;
  bounty: number;
  hitFlash: number;
}

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  role: EnemyRole;
  lane: number;
  attackLane: number;
  relX: number;
  y: number;
  targetY: number;
  vx: number;
  speed: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  laneShiftTimer: number;
  chaserState: 'cruise' | 'telegraph' | 'lunge' | 'recover';
  chaserTimer: number;
  hitFlash: number;
  bounty: number;
  hitboxW: number;
  hitboxH: number;
}

interface Projectile {
  fromPlayer: boolean;
  isRocket: boolean;
  x: number; // relative to road center
  y: number;
  vx: number;
  vy: number;
  dirX?: number;
  dirY?: number;
  speed?: number;
  accel?: number;
  maxSpeed?: number;
  spiralPhase?: number;
  damage: number;
  radius: number;
  life: number;
  trailAccum: number;
  tint?: string;
}

interface MineEntity {
  x: number;
  y: number;
  hp: number;
  blinkPhase: number;
}

interface ExplosionFx {
  x: number;
  y: number;
  age: number;
  life: number;
  maxRadius: number;
  ringColor?: string;
}

interface RingWave {
  x: number;
  y: number;
  age: number;
  life: number;
  maxRadius: number;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  color: string;
  size: number;
}

interface SpeedLine {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  life: number;
  scale: number;
}

interface BossState {
  active: boolean;
  relX: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  attackPhase: 1 | 2;
  state: 'ENTERING' | 'PATROL' | 'CHARGE_TELEGRAPH' | 'CHARGING' | 'RETREAT';
  stateTimer: number;
  fireTimer: number;
  mineTimer: number;
  chargeTargetX: number;
  rotorAngle: number;
}

interface SavedProgress {
  unlockedLevels: number;
  unlockedCars: CarId[];
  selectedCar: CarId;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function approach(current: number, target: number, delta: number): number {
  if (current < target) return Math.min(current + delta, target);
  if (current > target) return Math.max(current - delta, target);
  return target;
}

export function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      musicVolume: typeof parsed.musicVolume === 'number' ? clamp(Math.round(parsed.musicVolume), 0, 100) : 60,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp(Math.round(parsed.sfxVolume), 0, 100) : 80,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedUpgrades(): UpgradesState {
  try {
    const raw = window.localStorage.getItem(UPGRADES_KEY);
    if (!raw) return { ...DEFAULT_UPGRADES };
    const p = JSON.parse(raw) as Partial<UpgradesState>;
    return {
      machineGun: typeof p.machineGun === 'number' ? clamp(Math.round(p.machineGun), 1, 5) : 1,
      rocket: typeof p.rocket === 'number' ? clamp(Math.round(p.rocket), 1, 5) : 1,
      bumper: typeof p.bumper === 'number' ? clamp(Math.round(p.bumper), 0, 5) : 0,
      engine: typeof p.engine === 'number' ? clamp(Math.round(p.engine), 1, 5) : 1,
      armor: typeof p.armor === 'number' ? clamp(Math.round(p.armor), 1, 5) : 1,
    };
  } catch {
    return { ...DEFAULT_UPGRADES };
  }
}

function loadSavedProgress(): SavedProgress {
  const fallback: SavedProgress = {
    unlockedLevels: 1,
    unlockedCars: ['sports'],
    selectedCar: 'sports',
  };
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<SavedProgress>;
    const unlockedLevels = typeof p.unlockedLevels === 'number' ? clamp(Math.round(p.unlockedLevels), 1, 5) : 1;
    const validCars: CarId[] = ['sports', 'muscle', 'pickup', 'rally', 'tank', 'proto'];
    const unlockedCars = Array.isArray(p.unlockedCars)
      ? Array.from(new Set(['sports' as CarId, ...p.unlockedCars.filter((c): c is CarId => validCars.includes(c))]))
      : ['sports' as CarId];
    const selectedCar = p.selectedCar && unlockedCars.includes(p.selectedCar) ? p.selectedCar : 'sports';
    return { unlockedLevels, unlockedCars, selectedCar };
  } catch {
    return fallback;
  }
}

export class RoadFuryEngine {
  private displayCanvas: HTMLCanvasElement;
  private displayCtx: CanvasRenderingContext2D;
  private bufferCanvas: HTMLCanvasElement;
  private bufferCtx: CanvasRenderingContext2D;
  private sprites: SpriteSheet;
  private audio: RoadFuryAudio;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private logicalW = VIRTUAL_W;
  private logicalH = VIRTUAL_H;
  private roadW = 540;
  private laneW = 108;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private animTime = 0;

  private screen: GameScreen = 'LOADING';
  private loadingElapsed = 0;
  private input: InputState = { up: false, down: false, left: false, right: false, drift: false };
  private touchInput: InputState = { up: false, down: false, left: false, right: false, drift: false };

  // Persistent progression
  private upgrades: UpgradesState = { ...DEFAULT_UPGRADES };
  private money = INITIAL_MONEY;
  private bestScore = 0;
  private unlockedLevels = 1;
  private unlockedCars: CarId[] = ['sports'];
  private selectedCar: CarId = 'sports';
  private currentLevelIndex = 0;
  private rewardCarUnlocked: CarId | null = null;

  // World & entities
  private roadScroll = 0;
  private distance = 0;
  private elapsedTime = 0;
  private props: PropItem[] = [];
  private hazards: HazardPatch[] = [];
  private weather: WeatherParticle[] = [];
  private traffic: TrafficEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private mines: MineEntity[] = [];
  private explosions: ExplosionFx[] = [];
  private ringWaves: RingWave[] = [];
  private trafficSpawnTimer = 0.7;
  private enemySpawnTimer = 2.6;
  private hazardSpawnTimer = 4.2;
  private windTimer = 0;
  private windForce = 0;
  private nextEnemyId = 1;
  private tireMarks: TireMark[] = [];
  private smokePuffs: SmokePuff[] = [];
  private sparks: Spark[] = [];
  private speedLines: SpeedLine[] = [];
  private floatingTexts: FloatingText[] = [];

  // Player car state (smooth 35° steering with inertia; 70° wild drift!)
  private carRelX = 0;
  private carY = CAR_ANCHOR_Y;
  private carVx = 0;
  private carHeading = 0;
  private carAngularVel = 0;
  private carSpeed: number = PHYSICS.baseCruiseSpeed;
  private currentGrip: number = PHYSICS.lateralGripNormal;
  private driftReleasedAt = -1;
  private steerInputVisual = 0;
  private prevRearLeft: { x: number; y: number } | null = null;
  private prevRearRight: { x: number; y: number } | null = null;
  private smokeSpawnAccum = 0;
  private smokeLingerTimer = 0;
  private sparkSpawnAccum = 0;
  private shakeIntensity = 0;
  private shakeTimer = 0;
  private bumpCooldown = 0;
  private playerHitFlash = 0;
  private onCurb = false;
  private oilSlipTimer = 0;

  // Player combat & car ability (E) state
  private hp = 100;
  private maxHp = 100;
  private mgCooldown = 0;
  private turretRecoil = 0;
  private muzzleFlashTimer = 0;
  private rocketCooldown = 0;
  private rocketMaxCooldown = 4.5;
  private abilityCooldown = 0;
  private abilityMaxCooldown = 9.0;
  private abilityActiveTimer = 0;
  private freezeEnemiesTimer = 0;
  private slowMoTimer = 0;
  private runMoneyEarned = 0;
  private enemiesDestroyed = 0;
  private chaserAttackCooldown = 3.2;

  // Drift scoring, 3 spark tiers & turbo state
  private isDrifting = false;
  private driftTime = 0;
  private driftTier: 0 | 1 | 2 | 3 = 0;
  private activeDriftPoints = 0;
  private comboMultiplier = 1;
  private driftGauge = 0;
  private score = 0;
  private bestDriftCombo = 0;
  private turboTimer = 0;
  private turboMaxDuration = 1.4;
  private turbosUsed = 0;
  private bumpsCount = 0;

  // 2-Phase Boss state
  private bossWarningTimer = 0;
  private bossDefeated = false;
  private bossDeathTimer = 0;
  private boss: BossState = {
    active: false,
    relX: 0,
    y: -340,
    vx: 0,
    hp: 1150,
    maxHp: 1150,
    hitFlash: 0,
    attackPhase: 1,
    state: 'ENTERING',
    stateTimer: 0,
    fireTimer: 1.4,
    mineTimer: 2.8,
    chargeTargetX: 0,
    rotorAngle: 0,
  };

  private demoClock = 0;

  constructor(canvas: HTMLCanvasElement, initialSettings: GameSettings, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.displayCanvas = canvas;
    const dCtx = canvas.getContext('2d');
    if (!dCtx) throw new Error('Canvas 2D context unavailable');
    this.displayCtx = dCtx;
    this.displayCtx.imageSmoothingEnabled = false;

    this.bufferCanvas = document.createElement('canvas');
    this.bufferCanvas.width = this.logicalW;
    this.bufferCanvas.height = this.logicalH;
    const bCtx = this.bufferCanvas.getContext('2d')!;
    bCtx.imageSmoothingEnabled = false;
    this.bufferCtx = bCtx;

    this.sprites = getSpriteSheet();
    this.audio = new RoadFuryAudio();
    this.audio.setVolumes(initialSettings.musicVolume, initialSettings.sfxVolume);
    this.audio.setMusicMode('menu', 0);
    this.onHudUpdate = onHudUpdate;

    this.upgrades = loadSavedUpgrades();
    const progress = loadSavedProgress();
    this.unlockedLevels = progress.unlockedLevels;
    this.unlockedCars = progress.unlockedCars;
    this.selectedCar = progress.selectedCar;

    try {
      const savedBest = window.localStorage.getItem(BEST_SCORE_KEY);
      if (savedBest) this.bestScore = Math.max(0, parseInt(savedBest, 10) || 0);
      const savedMoney = window.localStorage.getItem(MONEY_KEY);
      if (savedMoney !== null) {
        const parsed = parseInt(savedMoney, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) this.money = parsed;
      }
    } catch {
      // keep defaults
    }

    this.resizeViewport();
    this.initSpeedLines();
    this.initWeather();
    this.resetRunState(true);
    this.emitHud(true);
  }

  private getCurrentLevel(): LevelDef {
    return LEVEL_DEFS[clamp(this.currentLevelIndex, 0, LEVEL_DEFS.length - 1)];
  }

  private persistMoney() {
    try {
      window.localStorage.setItem(MONEY_KEY, String(Math.round(this.money)));
    } catch {
      // ignore
    }
  }

  private persistUpgrades() {
    try {
      window.localStorage.setItem(UPGRADES_KEY, JSON.stringify(this.upgrades));
    } catch {
      // ignore
    }
  }

  private persistProgress() {
    try {
      window.localStorage.setItem(
        PROGRESS_KEY,
        JSON.stringify({
          unlockedLevels: this.unlockedLevels,
          unlockedCars: this.unlockedCars,
          selectedCar: this.selectedCar,
        })
      );
    } catch {
      // ignore
    }
  }

  public selectCar(carId: CarId): boolean {
    if (!this.unlockedCars.includes(carId)) {
      this.audio.playDenied();
      return false;
    }
    this.selectedCar = carId;
    this.persistProgress();
    this.audio.playUiConfirm();
    this.emitHud(true);
    return true;
  }

  public selectLevel(levelIndex: number): boolean {
    if (levelIndex < 0 || levelIndex >= LEVEL_DEFS.length) return false;
    if (levelIndex + 1 > this.unlockedLevels) {
      this.audio.playDenied();
      return false;
    }
    this.currentLevelIndex = levelIndex;
    this.audio.playUiSelect();
    this.emitHud(true);
    return true;
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    const level = this.upgrades[key];
    const price = getUpgradePrice(key, level);
    if (price === null || this.money < price) {
      this.audio.playDenied();
      return false;
    }
    this.money -= price;
    this.upgrades = { ...this.upgrades, [key]: level + 1 };
    this.persistMoney();
    this.persistUpgrades();
    this.audio.playUpgrade();
    this.emitHud(true);
    return true;
  }

  public getLaneCenterRelX(lane: number): number {
    return -this.roadW / 2 + this.laneW * (lane + 0.5);
  }

  public resizeViewport() {
    const w = Math.max(360, window.innerWidth);
    const h = Math.max(360, window.innerHeight);
    const aspect = w / h;
    const desiredLogicalW = Math.max(VIRTUAL_W, Math.round((VIRTUAL_H * aspect) / 3) * 3);

    this.logicalW = desiredLogicalW;
    this.logicalH = VIRTUAL_H;

    const rawRoadW = Math.max(450, Math.min(this.logicalW * ROAD_WIDTH_RATIO, this.logicalW - 96));
    const laneSnap = Math.max(90, Math.round(rawRoadW / (LANE_COUNT * 3)) * 3);
    this.laneW = laneSnap;
    this.roadW = laneSnap * LANE_COUNT;

    this.bufferCanvas.width = this.logicalW;
    this.bufferCanvas.height = this.logicalH;
    this.bufferCtx.imageSmoothingEnabled = false;

    this.displayCanvas.width = this.logicalW;
    this.displayCanvas.height = this.logicalH;
    this.displayCtx.imageSmoothingEnabled = false;

    for (const tv of this.traffic) {
      tv.relX = this.getLaneCenterRelX(tv.lane);
    }

    this.initProps();
    this.initSpeedLines();
    this.initWeather();
  }

  private initProps() {
    this.props = [];
    const span = Math.max(120, Math.ceil((this.logicalW - this.roadW - CURB_W * 2) / 2) + 80);

    for (const side of ['left', 'right'] as const) {
      const cols = Math.max(2, Math.ceil(span / 120));
      for (let c = 0; c < cols; c++) {
        const colBase = 52 + c * 116;
        let y = -40 + (c % 2) * 58;
        while (y < this.logicalH + 160) {
          const small = Math.random() < (c === 0 ? 0.44 : 0.34);
          this.props.push({
            offsetFromEdge: Math.max(40, colBase + Math.round((Math.random() - 0.5) * 30)),
            side,
            y: Math.round(y),
            small,
            variant: Math.floor(Math.random() * (small ? 2 : 3)),
          });
          y += small ? 76 + Math.random() * 56 : 114 + Math.random() * 78;
        }
      }
    }
  }

  private initWeather() {
    this.weather = [];
    const lvl = this.getCurrentLevel();
    const count = lvl.index === 1 ? 42 : lvl.index === 2 ? 56 : lvl.index === 4 ? 32 : lvl.index === 3 ? 28 : 0;
    for (let i = 0; i < count; i++) {
      this.weather.push({
        x: Math.random() * this.logicalW,
        y: Math.random() * this.logicalH,
        vx: lvl.index === 1 ? 360 + Math.random() * 240 : lvl.index === 2 ? -95 + Math.random() * 60 : (Math.random() - 0.5) * 40,
        vy: lvl.index === 1 ? 90 + Math.random() * 90 : lvl.index === 2 ? 210 + Math.random() * 140 : lvl.index === 3 ? 520 + Math.random() * 180 : 120 + Math.random() * 90,
        size: lvl.index === 1 ? 14 : lvl.index === 2 ? 5 : lvl.index === 3 ? 3 : 4,
        alpha: lvl.index === 1 ? 0.28 : lvl.index === 2 ? 0.65 : lvl.index === 3 ? 0.32 : 0.55,
      });
    }
  }

  private initSpeedLines() {
    this.speedLines = [];
    const half = this.roadW / 2;
    for (let i = 0; i < 14; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.speedLines.push({
        x: side * (half - 16 - Math.random() * 64),
        y: Math.random() * this.logicalH,
        len: 32 + Math.random() * 52,
        speed: 820 + Math.random() * 440,
      });
    }
  }

  private resetRunState(forDemo: boolean) {
    const lvl = this.getCurrentLevel();
    const stats = getDerivedStats(this.upgrades, this.selectedCar);
    this.carRelX = 0;
    this.carY = CAR_ANCHOR_Y;
    this.carVx = 0;
    this.carHeading = 0;
    this.carAngularVel = 0;
    this.carSpeed = forDemo ? 480 : PHYSICS.baseCruiseSpeed;
    this.currentGrip = PHYSICS.lateralGripNormal;
    this.steerInputVisual = 0;
    this.prevRearLeft = null;
    this.prevRearRight = null;
    this.smokeSpawnAccum = 0;
    this.smokeLingerTimer = 0;
    this.sparkSpawnAccum = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.bumpCooldown = 0;
    this.playerHitFlash = 0;
    this.onCurb = false;
    this.oilSlipTimer = 0;

    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.mgCooldown = 0.25;
    this.turretRecoil = 0;
    this.muzzleFlashTimer = 0;
    this.rocketMaxCooldown = stats.rocketCooldown;
    this.rocketCooldown = 0;
    this.abilityMaxCooldown = stats.abilityCooldown;
    this.abilityCooldown = 0;
    this.abilityActiveTimer = 0;
    this.freezeEnemiesTimer = 0;
    this.slowMoTimer = 0;
    this.runMoneyEarned = 0;
    this.enemiesDestroyed = 0;
    this.chaserAttackCooldown = 3.2;
    this.rewardCarUnlocked = null;

    this.distance = 0;
    this.elapsedTime = 0;
    this.isDrifting = false;
    this.driftTime = 0;
    this.driftTier = 0;
    this.activeDriftPoints = 0;
    this.comboMultiplier = 1;
    this.driftGauge = 0;
    this.score = 0;
    this.bestDriftCombo = 0;
    this.turboTimer = 0;
    this.turboMaxDuration = 1.4;
    this.turbosUsed = 0;
    this.bumpsCount = 0;

    this.traffic = [];
    this.enemies = [];
    this.hazards = [];
    this.projectiles = [];
    this.mines = [];
    this.explosions = [];
    this.ringWaves = [];
    this.trafficSpawnTimer = 0.8;
    this.enemySpawnTimer = 2.4;
    this.hazardSpawnTimer = 3.6;
    this.windTimer = 0;
    this.windForce = 0;
    this.tireMarks = [];
    this.smokePuffs = [];
    this.sparks = [];
    this.floatingTexts = [];
    this.driftReleasedAt = -1;

    this.bossWarningTimer = 0;
    this.bossDefeated = false;
    this.bossDeathTimer = 0;
    this.boss = {
      active: false,
      relX: 0,
      y: -340,
      vx: 0,
      hp: lvl.bossHp,
      maxHp: lvl.bossHp,
      hitFlash: 0,
      attackPhase: 1,
      state: 'ENTERING',
      stateTimer: 0,
      fireTimer: 1.3,
      mineTimer: 2.8,
      chargeTargetX: 0,
      rotorAngle: 0,
    };
    this.initProps();
    this.initWeather();
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);
      this.animTime += dt;
      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.dispose();
  }

  public setScreen(next: GameScreen) {
    if (this.screen === 'LOADING' && this.loadingElapsed < LOADING_DURATION) {
      return;
    }
    this.screen = next;
    if (next === 'PLAYING') {
      this.audio.unlock();
      this.audio.setPlaying(true, this.boss.active, this.currentLevelIndex);
      this.lastTimestamp = performance.now();
    } else if (next === 'GARAGE') {
      this.audio.setPlaying(false, false);
      this.audio.setMusicMode('garage', this.currentLevelIndex);
    } else if (next === 'SHOWCASE' || next === 'MAP') {
      this.audio.setPlaying(false, false);
      this.audio.setMusicMode('menu', this.currentLevelIndex);
    } else {
      this.audio.setPlaying(false, false);
    }
    this.emitHud(true);
  }

  public startGame(levelIndex?: number) {
    if (this.screen === 'LOADING' && this.loadingElapsed < LOADING_DURATION) return;
    if (typeof levelIndex === 'number') {
      if (levelIndex + 1 > this.unlockedLevels) {
        this.audio.playDenied();
        return;
      }
      this.currentLevelIndex = clamp(levelIndex, 0, LEVEL_DEFS.length - 1);
    }
    this.audio.unlock();
    this.audio.playUiConfirm();
    this.resetRunState(false);
    this.screen = 'PLAYING';
    this.audio.setPlaying(true, false, this.currentLevelIndex);
    const lvl = this.getCurrentLevel();
    this.spawnFloatingText(0, this.carY - 140, `FASE ${lvl.number}: ${lvl.name.toUpperCase()}`, '#facc15', 0.92);
    this.emitHud(true);
  }

  public returnToShowcase() {
    if (this.screen === 'LOADING' && this.loadingElapsed < LOADING_DURATION) return;
    this.clearInputs();
    this.resetRunState(true);
    this.screen = 'SHOWCASE';
    this.audio.setPlaying(false, false);
    this.audio.setMusicMode('menu', this.currentLevelIndex);
    this.emitHud(true);
  }

  public setSettings(settings: GameSettings) {
    this.audio.setVolumes(settings.musicVolume, settings.sfxVolume);
  }

  public setMuted(muted: boolean) {
    this.audio.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public playUiSelect() {
    this.audio.playUiSelect();
  }

  public playUiConfirm() {
    this.audio.playUiConfirm();
  }

  public activateAbility() {
    if (this.screen !== 'PLAYING') return;
    if (this.abilityCooldown > 0) {
      this.audio.playDenied();
      return;
    }
    const car = getCarDef(this.selectedCar);
    this.abilityMaxCooldown = car.abilityCooldown;
    this.abilityCooldown = car.abilityCooldown;
    this.abilityActiveTimer = car.abilityDuration;
    this.audio.playAbility();
    this.shake(10, 0.25);

    this.ringWaves.push({
      x: this.carRelX,
      y: this.carY,
      age: 0,
      life: 0.55,
      maxRadius: car.id === 'rally' ? 420 : car.id === 'proto' ? 520 : 180,
      color:
        car.id === 'sports'
          ? '#facc15'
          : car.id === 'muscle'
            ? '#f97316'
            : car.id === 'pickup'
              ? '#22d3ee'
              : car.id === 'rally'
                ? '#7dd3fc'
                : car.id === 'tank'
                  ? '#a3e635'
                  : '#c084fc',
    });

    if (car.id === 'sports') {
      // Turbo Extra!
      this.turboMaxDuration = car.abilityDuration;
      this.turboTimer = car.abilityDuration;
      this.turbosUsed += 1;
      this.driftGauge = 100;
      this.audio.playTurbo(3);
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'TURBO EXTRA!', '#facc15', 1.25);
    } else if (car.id === 'muscle') {
      // Investida — ramming dash destroys everything touched!
      this.turboTimer = Math.max(this.turboTimer, car.abilityDuration * 0.75);
      this.turboMaxDuration = Math.max(this.turboMaxDuration, car.abilityDuration * 0.75);
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'INVESTIDA!', '#fb923c', 1.25);
    } else if (car.id === 'pickup') {
      // Escudo temporário!
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'ESCUDO!', '#22d3ee', 1.25);
    } else if (car.id === 'rally') {
      // Crio — congela inimigos e boss!
      this.freezeEnemiesTimer = car.abilityDuration;
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'CONGELADO!', '#7dd3fc', 1.25);
    } else if (car.id === 'tank') {
      // Rajada em leque (5 heavy straight projectiles in fan spread)!
      const stats = getDerivedStats(this.upgrades, this.selectedCar);
      const fanAngles = [-0.46, -0.23, 0, 0.23, 0.46];
      for (const offset of fanAngles) {
        const ang = this.carHeading + offset;
        const fx = Math.sin(ang);
        const fy = -Math.cos(ang);
        this.projectiles.push({
          fromPlayer: true,
          isRocket: false,
          x: this.carRelX + fx * 52,
          y: this.carY + fy * 52,
          vx: fx * 860,
          vy: fy * 860,
          damage: stats.mgDamage * 3.8,
          radius: 22,
          life: 1.4,
          trailAccum: 0,
          tint: '#a3e635',
        });
      }
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'RAJADA!', '#a3e635', 1.25);
    } else if (car.id === 'proto') {
      // Câmera lenta!
      this.slowMoTimer = car.abilityDuration;
      this.spawnFloatingText(this.carRelX, this.carY - 120, 'CÂMERA LENTA!', '#c084fc', 1.2);
    }

    this.emitHud(true);
  }

  public fireRocket() {
    if (this.screen !== 'PLAYING') return;
    if (this.rocketCooldown > 0) {
      this.audio.playDenied();
      return;
    }
    const stats = getDerivedStats(this.upgrades, this.selectedCar);
    this.rocketMaxCooldown = stats.rocketCooldown;
    this.rocketCooldown = stats.rocketCooldown;
    this.audio.playRocketLaunch();
    this.shake(6, 0.14);

    // Slim metallic missile flying strictly STRAIGHT ahead along carHeading (NO homing!)
    const forwardX = Math.sin(this.carHeading);
    const forwardY = -Math.cos(this.carHeading);
    const initialSpeed = 380;
    this.turretRecoil = 8;
    this.muzzleFlashTimer = 0.12;

    this.projectiles.push({
      fromPlayer: true,
      isRocket: true,
      x: this.carRelX + forwardX * 52,
      y: this.carY + forwardY * 52,
      vx: forwardX * initialSpeed,
      vy: forwardY * initialSpeed,
      dirX: forwardX,
      dirY: forwardY,
      speed: initialSpeed,
      accel: 1280,
      maxSpeed: 1120,
      spiralPhase: 0,
      damage: stats.rocketDamage,
      radius: stats.rocketRadius,
      life: 2.5,
      trailAccum: 0,
    });
    const calloutSide = this.carRelX > 60 ? -1 : 1;
    this.spawnFloatingText(this.carRelX + calloutSide * 104, this.carY - 12, 'MÍSSIL!', '#fde047', 0.95);
    this.emitHud(true);
  }

  public setGameplayKey(code: string, pressed: boolean) {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.up = pressed;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.down = pressed;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = pressed;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = pressed;
        break;
      case 'Space':
        this.input.drift = pressed;
        break;
      case 'KeyF':
        if (pressed) this.fireRocket();
        break;
      case 'KeyE':
        if (pressed) this.activateAbility();
        break;
    }
  }

  public setTouchControl(control: keyof InputState, pressed: boolean) {
    this.touchInput[control] = pressed;
  }

  public clearInputs() {
    this.input = { up: false, down: false, left: false, right: false, drift: false };
    this.touchInput = { up: false, down: false, left: false, right: false, drift: false };
  }

  private getEffectiveInput(): InputState {
    if (this.screen !== 'PLAYING' && this.screen !== 'VICTORY' && this.screen !== 'DEFEAT') {
      const wave = Math.sin(this.demoClock * 1.4);
      return {
        up: true,
        down: false,
        left: wave < -0.14,
        right: wave > 0.14,
        drift: true,
      };
    }
    return {
      up: this.input.up || this.touchInput.up,
      down: this.input.down || this.touchInput.down,
      left: this.input.left || this.touchInput.left,
      right: this.input.right || this.touchInput.right,
      drift: this.input.drift || this.touchInput.drift,
    };
  }

  private getRearWheelRelativePositions(): { left: { x: number; y: number }; right: { x: number; y: number } } {
    const cos = Math.cos(this.carHeading);
    const sin = Math.sin(this.carHeading);
    const localY = 36;
    const localX = 24;
    return {
      left: {
        x: this.carRelX + (-localX * cos - localY * sin),
        y: this.carY + (-localX * sin + localY * cos),
      },
      right: {
        x: this.carRelX + (localX * cos - localY * sin),
        y: this.carY + (localX * sin + localY * cos),
      },
    };
  }

  private spawnTrafficWave() {
    const spawnY = -220;
    const blockedLanes = new Set<number>();
    for (const tv of this.traffic) {
      if (tv.y < spawnY + 340) blockedLanes.add(tv.lane);
    }
    if (blockedLanes.size >= LANE_COUNT - 1) return;

    const freeLanes: number[] = [];
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!blockedLanes.has(l)) freeLanes.push(l);
    }
    if (freeLanes.length === 0) return;

    for (let i = freeLanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [freeLanes[i], freeLanes[j]] = [freeLanes[j], freeLanes[i]];
    }

    const spawnCount = Math.max(1, Math.min(freeLanes.length - 1, Math.random() < 0.5 ? 2 : 1));
    const kinds: TrafficKind[] = ['car', 'car', 'car', 'pickup', 'pickup', 'truck', 'bike', 'bike'];

    for (let s = 0; s < spawnCount; s++) {
      const lane = freeLanes[s];
      if (this.traffic.some((tv) => tv.lane === lane && tv.y < 140)) continue;

      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const variants = this.sprites.traffic[kind];
      const variant = variants[Math.floor(Math.random() * variants.length)];

      let speed = 250;
      if (kind === 'truck') speed = 175 + Math.random() * 35;
      else if (kind === 'pickup') speed = 215 + Math.random() * 45;
      else if (kind === 'car') speed = 240 + Math.random() * 55;
      else if (kind === 'bike') speed = 305 + Math.random() * 55;

      const tStats = TRAFFIC_STATS[kind];
      this.traffic.push({
        lane,
        relX: this.getLaneCenterRelX(lane),
        y: spawnY - s * (90 + Math.random() * 110),
        speed,
        variant,
        hp: tStats.hp,
        maxHp: tStats.hp,
        bounty: tStats.bounty,
        hitFlash: 0,
      });
    }
  }

  private spawnHazardPatch() {
    const lvl = this.getCurrentLevel();
    if (lvl.hazard === 'sandstorm') return; // desert uses wind gusts + dust storm overlay
    const lane = Math.floor(Math.random() * LANE_COUNT);
    this.hazards.push({
      relX: this.getLaneCenterRelX(lane),
      y: -120,
      radius: 44 + Math.random() * 18,
      kind: lvl.hazard,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnArmedEnemy() {
    const lvl = this.getCurrentLevel();
    const maxEnemies = this.boss.active ? 1 : Math.min(5, 3 + Math.floor(lvl.index / 2));
    if (this.enemies.length >= maxEnemies) return;

    const occupiedLanes = new Set<number>();
    for (const e of this.enemies) {
      if (e.y < 360) occupiedLanes.add(e.lane);
    }
    const candidates: number[] = [];
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!occupiedLanes.has(l)) candidates.push(l);
    }
    if (candidates.length === 0) return;
    const lane = candidates[Math.floor(Math.random() * candidates.length)];

    const hasChaser = this.enemies.some((e) => e.role === 'chaser');
    const r = Math.random();
    let role: EnemyRole;
    if (!hasChaser && r < 0.28) role = 'chaser';
    else if (r < 0.48) role = 'runner';
    else if (r < 0.78) role = 'shooter';
    else role = 'blocker';

    const kind: EnemyKind = role === 'blocker' ? 'gunvan' : role === 'shooter' ? 'interceptor' : 'buggy';
    const spr = this.sprites.enemies[kind];
    const baseHp = role === 'blocker' ? 195 : role === 'shooter' ? 115 : role === 'chaser' ? 95 : 75;
    const hp = Math.round(baseHp * lvl.enemyHpScale);
    const bounty = Math.round((role === 'blocker' ? 280 : role === 'shooter' ? 175 : role === 'chaser' ? 220 : 110) * (1 + lvl.index * 0.15));
    const relX = this.getLaneCenterRelX(lane);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      role,
      lane,
      attackLane: lane,
      relX,
      y: -140,
      targetY: role === 'blocker' ? 210 + Math.random() * 80 : role === 'shooter' ? 165 + Math.random() * 110 : 215 + Math.random() * 90,
      vx: 0,
      speed: role === 'runner' ? 185 + Math.random() * 45 : 260,
      hp,
      maxHp: hp,
      fireTimer: 1.15 + Math.random() * 0.75,
      laneShiftTimer: 2.5 + Math.random() * 1.6,
      chaserState: 'cruise',
      chaserTimer: 1.4,
      hitFlash: 0,
      bounty,
      hitboxW: spr.hitboxW,
      hitboxH: spr.hitboxH,
    });
  }

  private awardMoney(amount: number, x: number, y: number) {
    this.money += amount;
    this.runMoneyEarned += amount;
    this.persistMoney();
    this.spawnFloatingText(x, y, `+$${amount}`, '#4ade80', 1.0);
  }

  private isShieldActive(): boolean {
    return this.selectedCar === 'pickup' && this.abilityActiveTimer > 0;
  }

  private isRamDashActive(): boolean {
    return this.selectedCar === 'muscle' && this.abilityActiveTimer > 0;
  }

  private damagePlayer(rawAmount: number, impactX: number, impactY: number, bounceDir: number, breakMsg?: string) {
    if (this.isShieldActive()) {
      this.spawnSparks(impactX, impactY, bounceDir, 8, '#22d3ee');
      this.spawnFloatingText(this.carRelX, this.carY - 96, 'BLOQUEADO!', '#67e8f9', 0.9);
      return;
    }
    const stats = getDerivedStats(this.upgrades, this.selectedCar);
    const dmg = Math.max(2, Math.round(rawAmount * (1 - stats.damageReduction)));
    this.hp = Math.max(0, this.hp - dmg);
    this.playerHitFlash = 0.22;
    this.shake(12, 0.22);
    this.audio.playBump();
    this.spawnSparks(impactX, impactY, bounceDir, 12, '#fde047');
    this.bumpsCount += 1;

    if (breakMsg && this.activeDriftPoints > 0) {
      this.spawnFloatingText(this.carRelX, this.carY - 96, breakMsg, '#ef4444', 1.0);
      this.activeDriftPoints = 0;
      this.driftTime = 0;
      this.driftTier = 0;
      this.comboMultiplier = 1;
      this.driftGauge = Math.max(0, this.driftGauge - 40);
    }

    if (this.hp <= 0 && this.screen === 'PLAYING') {
      this.spawnExplosion(this.carRelX, this.carY, 100, true, '#ef4444');
      this.audio.playDefeat();
      this.audio.setPlaying(false, false);
      this.saveBestScore();
      this.screen = 'DEFEAT';
      this.emitHud(true);
    }
  }

  private saveBestScore() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
  }

  private spawnExplosion(x: number, y: number, maxRadius: number, big = false, ringColor?: string) {
    this.explosions.push({ x, y, age: 0, life: big ? 0.56 : 0.38, maxRadius, ringColor });
    this.ringWaves.push({
      x,
      y,
      age: 0,
      life: big ? 0.48 : 0.32,
      maxRadius: maxRadius * 1.45,
      color: ringColor ?? '#fde047',
    });
    this.shake(big ? 18 : 10, big ? 0.34 : 0.2);
    this.audio.playExplosion(big);
    this.spawnSparks(x, y, Math.random() < 0.5 ? 1 : -1, big ? 22 : 12, '#fde047');
    const puffCount = big ? 9 : 4;
    for (let i = 0; i < puffCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 130;
      this.smokePuffs.push({
        x: x + Math.cos(a) * 14,
        y: y + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
        radius: 14,
        maxRadius: big ? 54 : 36,
        age: 0,
        life: 0.68 + Math.random() * 0.35,
        tinted: i % 2 === 0 ? '#475569' : '#1f2937',
      });
    }
  }

  private triggerBossEncounter() {
    if (this.bossWarningTimer > 0 || this.boss.active || this.bossDefeated) return;
    const lvl = this.getCurrentLevel();
    this.bossWarningTimer = BOSS_WARNING_DURATION;
    this.audio.playBossSiren();
    this.audio.setBossMode(true);
    this.spawnFloatingText(0, this.logicalH * 0.4, `ALERTA! ${lvl.bossName.toUpperCase()}!`, '#ef4444', 1.15);
    this.emitHud(true);
  }

  private update(dt: number) {
    if (this.screen === 'PAUSED') return;

    if (this.screen === 'LOADING') {
      this.loadingElapsed = Math.min(LOADING_DURATION, this.loadingElapsed + dt);
      if (this.loadingElapsed >= LOADING_DURATION) {
        this.screen = 'SHOWCASE';
        this.audio.setMusicMode('menu', this.currentLevelIndex);
        this.emitHud(true);
      }
    }

    const lvl = this.getCurrentLevel();
    const isPlaying = this.screen === 'PLAYING';
    const isDemo = this.screen !== 'PLAYING' && this.screen !== 'VICTORY' && this.screen !== 'DEFEAT';
    const stats = getDerivedStats(this.upgrades, this.selectedCar);

    if (isDemo) this.demoClock += dt;

    const inp = this.getEffectiveInput();
    if (isPlaying) this.elapsedTime += dt;

    if (this.playerHitFlash > 0) this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
    if (this.muzzleFlashTimer > 0) this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    if (this.turretRecoil > 0) this.turretRecoil = Math.max(0, this.turretRecoil - dt * 52);
    if (this.rocketCooldown > 0 && isPlaying) this.rocketCooldown = Math.max(0, this.rocketCooldown - dt);
    if (this.abilityCooldown > 0 && isPlaying) this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    if (this.abilityActiveTimer > 0 && isPlaying) this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
    if (this.freezeEnemiesTimer > 0 && isPlaying) this.freezeEnemiesTimer = Math.max(0, this.freezeEnemiesTimer - dt);
    if (this.slowMoTimer > 0 && isPlaying) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    if (this.oilSlipTimer > 0) this.oilSlipTimer = Math.max(0, this.oilSlipTimer - dt);
    if (this.chaserAttackCooldown > 0 && isPlaying) this.chaserAttackCooldown = Math.max(0, this.chaserAttackCooldown - dt);

    const enemyTimeScale = this.freezeEnemiesTimer > 0 ? 0.06 : this.slowMoTimer > 0 ? 0.3 : 1.0;
    const enemyDt = dt * enemyTimeScale;

    const turboActive = this.turboTimer > 0;
    if (turboActive) this.turboTimer = Math.max(0, this.turboTimer - dt);

    // Desert sandstorm lateral wind gusts
    if (isPlaying && lvl.hazard === 'sandstorm') {
      this.windTimer += dt;
      this.windForce = Math.sin(this.windTimer * 0.72) * 95 * (Math.sin(this.windTimer * 0.25) > 0 ? 1 : 0.4);
    } else {
      this.windForce = 0;
    }

    const maxAllowedSpeed = stats.maxSpeed + (turboActive ? PHYSICS.turboBonusSpeed : 0);

    // 1. Speed & Fluid Steering Physics (smooth 35° curve w/ inertia vs wild 70° drift!)
    if (this.screen === 'VICTORY' || this.screen === 'DEFEAT') {
      this.carSpeed = approach(this.carSpeed, 80, 320 * dt);
      this.carHeading = approach(this.carHeading, 0, 5 * dt);
      this.carAngularVel = 0;
      this.carVx = approach(this.carVx, 0, 520 * dt);
    } else {
      if (turboActive) {
        this.carSpeed = approach(this.carSpeed, maxAllowedSpeed, 880 * dt);
      } else if (inp.up) {
        this.carSpeed = approach(this.carSpeed, maxAllowedSpeed, stats.accelRate * dt);
      } else if (inp.down) {
        this.carSpeed = approach(this.carSpeed, PHYSICS.minSpeed, PHYSICS.brakeRate * dt);
      } else {
        const target = isDemo ? 490 : PHYSICS.baseCruiseSpeed;
        const rate = this.carSpeed > stats.maxSpeed ? PHYSICS.turboDrag : PHYSICS.coastDecel;
        this.carSpeed = approach(this.carSpeed, target, rate * dt);
      }

      const steerDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const yDir = isPlaying ? (inp.down ? 1 : 0) - (inp.up ? 1 : 0) : 0;

      if (isPlaying) {
        if (yDir !== 0) {
          this.carY = clamp(this.carY + yDir * 330 * dt, CAR_MIN_Y, CAR_MAX_Y);
        }
      } else {
        this.carY = approach(this.carY, CAR_ANCHOR_Y, 160 * dt);
      }

      this.steerInputVisual = approach(this.steerInputVisual, steerDir, 12 * dt);

      const wantsDrift = (inp.drift || this.oilSlipTimer > 0) && this.carSpeed >= PHYSICS.driftMinSpeed;
      const steerMaxAng = wantsDrift ? PHYSICS.maxHeadingDrift : PHYSICS.maxHeadingGrip; // 70° vs 35°!
      const steerRate = wantsDrift ? PHYSICS.steerRateDrift : PHYSICS.steerRateGrip;
      const returnRate = wantsDrift ? PHYSICS.headingReturnDrift : PHYSICS.headingReturnGrip;

      // Smooth rotational inertia & auto-center on release
      if (steerDir !== 0) {
        const isCounter = Math.sign(steerDir) !== Math.sign(this.carHeading) && Math.abs(this.carHeading) > 0.08;
        const targetAngVel = steerDir * steerRate * (isCounter ? 1.5 : 1.0);
        const accelAng = wantsDrift ? PHYSICS.steerAccelDrift : PHYSICS.steerAccelGrip;
        this.carAngularVel = approach(this.carAngularVel, targetAngVel, accelAng * dt);
        this.carHeading += this.carAngularVel * dt;
      } else {
        this.carAngularVel = approach(this.carAngularVel, 0, (wantsDrift ? 5.5 : 16.0) * dt);
        this.carHeading = approach(this.carHeading, 0, returnRate * dt);
      }
      this.carHeading = clamp(this.carHeading, -steerMaxAng, steerMaxAng);

      if (wantsDrift && Math.abs(this.carHeading) > 0.35 && !turboActive) {
        this.carSpeed = Math.max(PHYSICS.minSpeed + 40, this.carSpeed - 38 * dt);
      }

      // Authentic curve-arc lateral motion coupled to carHeading + biome grip multiplier (Snow is icy!)
      const effectiveGripMult = this.oilSlipTimer > 0 ? 0.35 : lvl.gripMultiplier;
      const targetGrip = (wantsDrift ? PHYSICS.lateralGripDrift : PHYSICS.lateralGripNormal) * effectiveGripMult;
      this.currentGrip = approach(this.currentGrip, targetGrip, 10 * dt);

      const slipFactor = wantsDrift ? PHYSICS.lateralSlipDrift : PHYSICS.lateralSlipNormal;
      const headingVx = Math.sin(this.carHeading) * this.carSpeed * slipFactor;
      const lerpAlpha = 1 - Math.exp(-this.currentGrip * dt);
      this.carVx += (headingVx - this.carVx) * lerpAlpha;

      // Apply desert crosswind gently during gameplay
      if (isPlaying && this.windForce !== 0) {
        this.carVx += this.windForce * dt * 1.4;
      }

      // Soft centering in demo mode
      if (!isPlaying) {
        this.carVx += -this.carRelX * 0.032 * dt * 26;
      }

      this.carRelX += this.carVx * dt;

      const travelAngle = Math.atan2(this.carVx, Math.max(120, this.carSpeed));
      const slipAngle = Math.abs(this.carHeading - travelAngle);
      const effectiveDrift =
        wantsDrift && (Math.abs(this.carHeading) > PHYSICS.driftSlipThreshold || slipAngle > 0.09 || steerDir !== 0);
      const wasDrifting = this.isDrifting;
      this.isDrifting = effectiveDrift;

      if (effectiveDrift) this.smokeLingerTimer = 0.28;
      else if (this.smokeLingerTimer > 0) this.smokeLingerTimer = Math.max(0, this.smokeLingerTimer - dt);

      const roadHalf = this.roadW / 2;
      const curbLimit = roadHalf - CAR_BODY_W * 0.48;
      this.onCurb = Math.abs(this.carRelX) > curbLimit - 8;

      const wallLimit = roadHalf + PHYSICS.curbOuterMargin - CAR_BODY_W * 0.42;
      this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

      if (Math.abs(this.carRelX) > wallLimit) {
        const hitLeft = this.carRelX < 0;
        this.carRelX = hitLeft ? -wallLimit : wallLimit;
        this.carVx = hitLeft ? Math.abs(this.carVx) * 0.42 + 95 : -(Math.abs(this.carVx) * 0.42 + 95);
        this.carHeading = hitLeft ? Math.max(this.carHeading * -0.2, 0.06) : Math.min(this.carHeading * -0.2, -0.06);
        this.carAngularVel = 0;
        this.carSpeed = Math.max(PHYSICS.minSpeed + 30, this.carSpeed * 0.88);

        if (isPlaying && this.bumpCooldown <= 0) {
          this.bumpCooldown = PHYSICS.bumpCooldown;
          this.damagePlayer(6, hitLeft ? this.carRelX - 24 : this.carRelX + 24, this.carY, hitLeft ? 1 : -1, 'COMBO PERDIDO!');
        }
      }

      // 2. Active Gameplay: Progress, Weapons, Hazards, Traffic, Enemies, 2-Phase Boss
      if (isPlaying) {
        this.distance = Math.min(lvl.distance, this.distance + this.carSpeed * dt * 0.068);
        if (!this.boss.active && this.bossWarningTimer <= 0 && !this.bossDefeated) {
          if (this.elapsedTime >= lvl.bossTriggerTime || this.distance >= lvl.distance) {
            this.triggerBossEncounter();
          }
        }

        if (this.bossWarningTimer > 0) {
          this.bossWarningTimer = Math.max(0, this.bossWarningTimer - dt);
          if (this.bossWarningTimer === 0 && !this.boss.active) {
            this.boss.active = true;
            this.boss.y = -320;
            this.boss.relX = 0;
            this.boss.state = 'ENTERING';
            this.boss.stateTimer = 0;
          }
        }

        // Straight-ahead automatic roof machine gun
        this.mgCooldown = Math.max(0, this.mgCooldown - dt);
        if (this.mgCooldown <= 0) {
          this.mgCooldown = stats.mgInterval;
          this.muzzleFlashTimer = 0.08;
          this.turretRecoil = 6;
          this.audio.playGunshot();
          const forwardX = Math.sin(this.carHeading);
          const forwardY = -Math.cos(this.carHeading);
          const perpX = -forwardY;
          const perpY = forwardX;
          const spd = 1020;
          const offsets = stats.mgBarrels === 2 ? [-9, 9] : [0];
          for (const off of offsets) {
            this.projectiles.push({
              fromPlayer: true,
              isRocket: false,
              x: this.carRelX + forwardX * 44 + perpX * off,
              y: this.carY + forwardY * 44 + perpY * off,
              vx: forwardX * spd,
              vy: forwardY * spd,
              damage: stats.mgDamage,
              radius: 14,
              life: 1.05,
              trailAccum: 0,
            });
          }
        }

        // Biome road hazards (oil, ice, puddles, plasma)
        this.hazardSpawnTimer -= dt;
        if (this.hazardSpawnTimer <= 0) {
          this.spawnHazardPatch();
          this.hazardSpawnTimer = lvl.hazard === 'ice' ? 2.6 + Math.random() * 1.4 : 4.2 + Math.random() * 2.2;
        }
        for (let i = this.hazards.length - 1; i >= 0; i--) {
          const hz = this.hazards[i];
          hz.phase += dt * 4;
          hz.y += this.carSpeed * dt;
          if (Math.hypot(this.carRelX - hz.relX, this.carY - hz.y) < hz.radius + 20) {
            if (hz.kind === 'oil' || hz.kind === 'ice') {
              this.oilSlipTimer = Math.max(this.oilSlipTimer, hz.kind === 'ice' ? 0.5 : 0.75);
            } else if (hz.kind === 'puddle') {
              this.carSpeed = Math.max(PHYSICS.minSpeed + 20, this.carSpeed * (1 - 0.8 * dt));
            } else if (hz.kind === 'plasma' && this.bumpCooldown <= 0) {
              this.bumpCooldown = 0.55;
              this.damagePlayer(8, hz.relX, hz.y, Math.random() < 0.5 ? 1 : -1, 'PLASMA!');
            }
          }
          if (hz.y > this.logicalH + 140) this.hazards.splice(i, 1);
        }

        // Traffic spawning & collision
        this.trafficSpawnTimer -= dt;
        if (this.trafficSpawnTimer <= 0) {
          this.spawnTrafficWave();
          this.trafficSpawnTimer = this.boss.active ? 1.9 + Math.random() * 0.9 : 0.95 + Math.random() * 0.65;
        }

        for (let i = this.traffic.length - 1; i >= 0; i--) {
          const tv = this.traffic[i];
          tv.y += (this.carSpeed - tv.speed * enemyTimeScale) * dt;
          if (tv.hitFlash > 0) tv.hitFlash = Math.max(0, tv.hitFlash - dt);

          const pHalfW = CAR_BODY_W * 0.44;
          const pHalfH = CAR_BODY_H * 0.44;
          const tHalfW = tv.variant.hitboxW * 0.5;
          const tHalfH = tv.variant.hitboxH * 0.5;

          const dx = this.carRelX - tv.relX;
          const dy = this.carY - tv.y;
          if (Math.abs(dx) < pHalfW + tHalfW && Math.abs(dy) < pHalfH + tHalfH) {
            if (this.isRamDashActive()) {
              this.destroyTraffic(i);
              continue;
            }
            tv.hitFlash = 0.22;
            tv.hp -= stats.ramDamage;
            const pushDir = dx >= 0 ? 1 : -1;
            const overlapX = pHalfW + tHalfW - Math.abs(dx);
            if (overlapX < 42) {
              this.carRelX += pushDir * (overlapX + 12);
              this.carVx = pushDir * 220;
            } else {
              tv.y -= 36;
            }
            this.carSpeed = Math.max(PHYSICS.minSpeed, this.carSpeed * stats.ramSlowFactor);
            this.turboTimer = 0;

            if (this.bumpCooldown <= 0) {
              this.bumpCooldown = PHYSICS.bumpCooldown;
              this.damagePlayer(
                10 * stats.ramSelfDamageScale,
                (this.carRelX + tv.relX) * 0.5,
                (this.carY + tv.y) * 0.5,
                pushDir,
                'BATIDA! COMBO PERDIDO'
              );
            }

            if (tv.hp <= 0) {
              this.destroyTraffic(i);
              continue;
            }
          }

          if (tv.y > this.logicalH + 260 || tv.y < -520) this.traffic.splice(i, 1);
        }

        // Enemies spawning & AI
        this.enemySpawnTimer -= enemyDt;
        if (this.enemySpawnTimer <= 0 && !this.bossDefeated) {
          this.spawnArmedEnemy();
          this.enemySpawnTimer = this.boss.active ? 5.6 : Math.max(1.8, 3.2 - lvl.index * 0.25);
        }

        let anyChaserActive = this.enemies.some((en) => en.role === 'chaser' && (en.chaserState === 'telegraph' || en.chaserState === 'lunge'));
        const playerLane = clamp(Math.floor((this.carRelX + this.roadW / 2) / this.laneW), 0, LANE_COUNT - 1);

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

          if (e.role === 'runner') {
            e.y += (this.carSpeed - e.speed * enemyTimeScale) * dt * 0.65;
            if (e.y > this.logicalH + 180) {
              this.enemies.splice(i, 1);
              continue;
            }
          } else if (e.role === 'shooter') {
            e.y = approach(e.y, e.targetY, 175 * enemyDt);
            e.laneShiftTimer -= enemyDt;
            if (e.laneShiftTimer <= 0) {
              e.laneShiftTimer = 4.0 + Math.random() * 2.0;
              const dir = Math.random() < 0.5 ? -1 : 1;
              const nextLane = clamp(e.lane + dir, 0, LANE_COUNT - 1);
              if (!this.enemies.some((o) => o !== e && o.lane === nextLane && Math.abs(o.y - e.y) < 130)) {
                e.lane = nextLane;
              }
            }
            e.fireTimer -= enemyDt;
            if (e.fireTimer <= 0 && e.y > 40 && e.y < this.carY - 50) {
              e.fireTimer = (1.55 + Math.random() * 0.35) / lvl.enemyFireScale;
              this.projectiles.push({
                fromPlayer: false,
                isRocket: false,
                x: e.relX,
                y: e.y + 42,
                vx: 0,
                vy: 460,
                damage: 10 + lvl.index * 2,
                radius: 9,
                life: 2.8,
                trailAccum: 0,
              });
            }
          } else if (e.role === 'blocker') {
            e.y = approach(e.y, e.targetY, 150 * enemyDt);
            e.laneShiftTimer -= enemyDt;
            if (e.laneShiftTimer <= 0) {
              e.laneShiftTimer = 2.6 + Math.random() * 1.4;
              if (e.lane !== playerLane) {
                const stepDir = Math.sign(playerLane - e.lane);
                const candidate = clamp(e.lane + stepDir, 0, LANE_COUNT - 1);
                if (!this.enemies.some((o) => o !== e && o.lane === candidate && Math.abs(o.y - e.y) < 150)) {
                  e.lane = candidate;
                }
              }
            }
          } else if (e.role === 'chaser') {
            if (e.chaserState === 'cruise') {
              e.y = approach(e.y, e.targetY, 180 * enemyDt);
              if (!anyChaserActive && this.chaserAttackCooldown <= 0 && e.y > 90 && e.y < this.carY - 120) {
                e.chaserState = 'telegraph';
                e.chaserTimer = 0.9;
                e.attackLane = playerLane;
                e.lane = playerLane;
                anyChaserActive = true;
                this.spawnFloatingText(e.relX, e.y - 68, '!', '#facc15', 1.35);
              }
            } else if (e.chaserState === 'telegraph') {
              e.y = approach(e.y, e.targetY - 24, 90 * enemyDt);
              e.chaserTimer -= enemyDt;
              if (e.chaserTimer <= 0) {
                e.chaserState = 'lunge';
                e.chaserTimer = 1.0;
              }
            } else if (e.chaserState === 'lunge') {
              e.y += 520 * enemyDt;
              e.chaserTimer -= enemyDt;
              if (e.chaserTimer <= 0 || e.y > this.carY + 120 || e.y > this.logicalH - 120) {
                e.chaserState = 'recover';
                e.chaserTimer = 1.2;
                this.chaserAttackCooldown = 4.0 + Math.random() * 1.4;
              }
            } else if (e.chaserState === 'recover') {
              e.y = approach(e.y, e.targetY, 210 * enemyDt);
              e.chaserTimer -= enemyDt;
              if (e.chaserTimer <= 0) e.chaserState = 'cruise';
            }
          }

          const targetX = this.getLaneCenterRelX(e.lane);
          const dxLane = targetX - e.relX;
          const maxShiftSpd = e.role === 'blocker' ? 145 : e.chaserState === 'telegraph' ? 235 : 185;
          const desiredVx = clamp(dxLane * 4.2, -maxShiftSpd, maxShiftSpd);
          e.vx += (desiredVx - e.vx) * Math.min(1, enemyDt * 6.5);
          e.relX = clamp(e.relX + e.vx * enemyDt, -this.roadW / 2 + 52, this.roadW / 2 - 52);

          const dx = this.carRelX - e.relX;
          const dy = this.carY - e.y;
          if (Math.abs(dx) < CAR_BODY_W * 0.44 + e.hitboxW * 0.45 && Math.abs(dy) < CAR_BODY_H * 0.44 + e.hitboxH * 0.45) {
            if (this.isRamDashActive()) {
              this.spawnExplosion(e.relX, e.y, 88, true, '#fb923c');
              this.enemiesDestroyed += 1;
              this.score += e.bounty;
              this.awardMoney(e.bounty, e.relX, e.y);
              this.enemies.splice(i, 1);
              continue;
            }
            const pushDir = dx >= 0 ? 1 : -1;
            this.carRelX += pushDir * 28;
            this.carVx = pushDir * 210;
            e.relX -= pushDir * 28;
            e.hp -= stats.ramDamage;
            e.hitFlash = 0.2;
            this.carSpeed = Math.max(PHYSICS.minSpeed, this.carSpeed * stats.ramSlowFactor);
            if (this.bumpCooldown <= 0) {
              this.bumpCooldown = PHYSICS.bumpCooldown;
              this.damagePlayer(14 * stats.ramSelfDamageScale, (this.carRelX + e.relX) * 0.5, (this.carY + e.y) * 0.5, pushDir, 'BATIDA!');
            }
            if (e.hp <= 0) {
              this.spawnExplosion(e.relX, e.y, 78, false);
              this.enemiesDestroyed += 1;
              this.score += e.bounty;
              this.awardMoney(e.bounty, e.relX, e.y);
              this.enemies.splice(i, 1);
              continue;
            }
          }
        }

        // 2-Phase Boss AI
        if (this.boss.active && !this.bossDefeated) {
          this.updateBoss(enemyDt, dt, stats.ramDamage, stats.ramSelfDamageScale);
        }

        // Boss Death Cinematic -> Victory + Unlock Next Level & Reward Car!
        if (this.bossDefeated && this.bossDeathTimer > 0) {
          this.bossDeathTimer -= dt;
          if (Math.random() < 0.38) {
            this.spawnExplosion(
              this.boss.relX + (Math.random() - 0.5) * 120,
              this.boss.y + (Math.random() - 0.5) * 160,
              96,
              true,
              lvl.index === 4 ? '#22d3ee' : '#facc15'
            );
          }
          if (this.bossDeathTimer <= 0) {
            this.boss.active = false;
            this.awardMoney(lvl.rewardMoney, this.boss.relX, this.boss.y);
            if (lvl.number + 1 > this.unlockedLevels && lvl.number < 5) {
              this.unlockedLevels = lvl.number + 1;
            }
            if (!this.unlockedCars.includes(lvl.rewardCar)) {
              this.unlockedCars = [...this.unlockedCars, lvl.rewardCar];
              this.rewardCarUnlocked = lvl.rewardCar;
            }
            this.persistProgress();
            this.saveBestScore();
            this.audio.playFinish();
            this.audio.setPlaying(false, false);
            this.screen = 'VICTORY';
            this.emitHud(true);
          }
        }

        // Mines scroll & collision
        for (let i = this.mines.length - 1; i >= 0; i--) {
          const m = this.mines[i];
          m.blinkPhase += dt * 7;
          m.y += this.carSpeed * 0.72 * dt;

          if (Math.hypot(m.x - this.carRelX, m.y - this.carY) < 42) {
            this.spawnExplosion(m.x, m.y, 78, true);
            if (!this.isRamDashActive()) {
              this.damagePlayer(20 + lvl.index * 3, m.x, m.y, Math.random() < 0.5 ? 1 : -1, 'MINA!');
            }
            this.mines.splice(i, 1);
            continue;
          }
          if (m.y > this.logicalH + 80) this.mines.splice(i, 1);
        }

        // Projectiles update & collisions
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          const pDt = p.fromPlayer ? dt : enemyDt;
          p.life -= pDt;

          if (p.isRocket && p.accel && p.maxSpeed && p.dirX !== undefined && p.dirY !== undefined) {
            p.speed = Math.min(p.maxSpeed, (p.speed ?? 380) + p.accel * pDt);
            p.vx = p.dirX * p.speed;
            p.vy = p.dirY * p.speed;
            p.spiralPhase = (p.spiralPhase ?? 0) + pDt * 28;
          }
          p.x += p.vx * pDt;
          p.y += p.vy * pDt;

          // Spiral smoke trail for the new slim missile!
          if (p.isRocket) {
            p.trailAccum += pDt;
            if (p.trailAccum >= 0.014) {
              p.trailAccum = 0;
              const ang = Math.atan2(p.vy, p.vx);
              const pxNorm = -Math.sin(ang);
              const pyNorm = Math.cos(ang);
              const spiralAmp = Math.sin(p.spiralPhase ?? 0) * 14;
              const sx = p.x - Math.cos(ang) * 26 + pxNorm * spiralAmp;
              const sy = p.y - Math.sin(ang) * 26 + pyNorm * spiralAmp;
              this.smokePuffs.push({
                x: sx,
                y: sy,
                vx: pxNorm * spiralAmp * 1.4,
                vy: 20,
                radius: 8,
                maxRadius: 24,
                age: 0,
                life: 0.52,
                tinted: '#e2e8f0',
              });
              this.sparks.push({
                x: p.x - Math.cos(ang) * 24,
                y: p.y - Math.sin(ang) * 24,
                vx: -Math.cos(ang) * 90 + (Math.random() - 0.5) * 60,
                vy: -Math.sin(ang) * 90 + (Math.random() - 0.5) * 60,
                age: 0,
                life: 0.16,
                color: Math.random() < 0.5 ? '#fde047' : '#f97316',
                size: 4,
              });
            }
          }

          let hit = false;

          if (p.fromPlayer) {
            // Boss collision
            if (this.boss.active && !this.bossDefeated) {
              const bs = this.sprites.bosses[lvl.bossKind];
              if (Math.abs(p.x - this.boss.relX) < bs.hitboxW * 0.54 && Math.abs(p.y - this.boss.y) < bs.hitboxH * 0.54) {
                hit = true;
                if (p.isRocket) {
                  this.detonateRocket(p.x, p.y, p.damage, p.radius);
                } else {
                  this.boss.hp = Math.max(0, this.boss.hp - p.damage);
                  this.boss.hitFlash = 0.14;
                  this.spawnSparks(p.x, p.y, Math.random() < 0.5 ? 1 : -1, 5, '#fde047');
                  this.checkBossPhaseAndDefeat();
                }
              }
            }

            if (!hit) {
              for (let j = this.enemies.length - 1; j >= 0; j--) {
                const e = this.enemies[j];
                if (Math.abs(p.x - e.relX) < e.hitboxW * 0.54 + p.radius * 0.45 && Math.abs(p.y - e.y) < e.hitboxH * 0.54 + p.radius * 0.45) {
                  hit = true;
                  if (p.isRocket) {
                    this.detonateRocket(p.x, p.y, p.damage, p.radius);
                  } else {
                    e.hp -= p.damage;
                    e.hitFlash = 0.16;
                    this.spawnSparks(p.x, p.y, Math.random() < 0.5 ? 1 : -1, 6, '#fde047');
                    if (e.hp <= 0) {
                      this.spawnExplosion(e.relX, e.y, 82, false);
                      this.enemiesDestroyed += 1;
                      this.score += e.bounty;
                      this.awardMoney(e.bounty, e.relX, e.y);
                      this.enemies.splice(j, 1);
                    }
                  }
                  break;
                }
              }
            }

            if (!hit) {
              for (let j = this.traffic.length - 1; j >= 0; j--) {
                const tv = this.traffic[j];
                const halfW = tv.variant.hitboxW * 0.52 + p.radius * 0.42;
                const halfH = tv.variant.hitboxH * 0.52 + p.radius * 0.42;
                if (Math.abs(p.x - tv.relX) < halfW && Math.abs(p.y - tv.y) < halfH) {
                  hit = true;
                  if (p.isRocket) {
                    this.detonateRocket(p.x, p.y, p.damage, p.radius);
                  } else {
                    tv.hp -= p.damage;
                    tv.hitFlash = 0.16;
                    this.spawnSparks(p.x, p.y, Math.random() < 0.5 ? 1 : -1, 6, '#fde047');
                    if (tv.hp <= 0) this.destroyTraffic(j);
                  }
                  break;
                }
              }
            }

            if (!hit) {
              for (let j = this.mines.length - 1; j >= 0; j--) {
                const m = this.mines[j];
                if (Math.hypot(p.x - m.x, p.y - m.y) < 38) {
                  hit = true;
                  m.hp -= p.damage;
                  if (p.isRocket) {
                    this.detonateRocket(p.x, p.y, p.damage, p.radius);
                  } else if (m.hp <= 0) {
                    this.spawnExplosion(m.x, m.y, 64, false);
                    this.mines.splice(j, 1);
                  }
                  break;
                }
              }
            }
          } else {
            if (Math.abs(p.x - this.carRelX) < CAR_BODY_W * 0.45 && Math.abs(p.y - this.carY) < CAR_BODY_H * 0.45) {
              hit = true;
              this.damagePlayer(p.damage, p.x, p.y, p.vx >= 0 ? 1 : -1);
            }
          }

          if (hit || p.life <= 0 || p.y < -120 || p.y > this.logicalH + 120 || Math.abs(p.x) > this.logicalW) {
            this.projectiles.splice(i, 1);
          }
        }

        // 3-Tier Drift Scoring, Sparks & Turbo Release!
        if (this.isDrifting) {
          this.driftTime += dt;
          const intensity = clamp(Math.abs(this.carHeading) / PHYSICS.maxHeadingDrift, 0.36, 1.0);
          const prevTier = this.driftTier;
          if (this.driftTime >= PHYSICS.driftTier3Time) this.driftTier = 3;
          else if (this.driftTime >= PHYSICS.driftTier2Time) this.driftTier = 2;
          else if (this.driftTime >= PHYSICS.driftTier1Time) this.driftTier = 1;
          else this.driftTier = 0;

          if (this.driftTier > prevTier) {
            const tierColor = this.driftTier === 3 ? '#38bdf8' : this.driftTier === 2 ? '#fb923c' : '#fef08a';
            const tierName = this.driftTier === 3 ? 'DRIFT MÁX!' : this.driftTier === 2 ? 'NÍVEL 2!' : 'NÍVEL 1!';
            this.spawnFloatingText(this.carRelX, this.carY - 108, tierName, tierColor, 0.95);
          }

          this.comboMultiplier = this.driftTier === 3 ? 4 : this.driftTier === 2 ? 3 : this.driftTier === 1 ? 2 : 1;
          this.activeDriftPoints += (100 + intensity * 135) * this.comboMultiplier * stats.driftBonus * dt;

          if (!turboActive) {
            this.driftGauge = Math.min(100, this.driftGauge + PHYSICS.gaugeFillRate * intensity * stats.driftBonus * dt);
          }

          // Emit 3-tier colored drift sparks behind rear tires!
          if (this.driftTier >= 1) {
            this.sparkSpawnAccum += dt;
            if (this.sparkSpawnAccum >= 0.032) {
              this.sparkSpawnAccum = 0;
              const wheels = this.getRearWheelRelativePositions();
              const sparkCol =
                this.driftTier === 3
                  ? Math.random() < 0.5 ? '#22d3ee' : '#e0f2fe'
                  : this.driftTier === 2
                    ? Math.random() < 0.5 ? '#f97316' : '#facc15'
                    : Math.random() < 0.5 ? '#ffffff' : '#fef08a';
              this.spawnSparks(wheels.left.x, wheels.left.y, -Math.sign(this.carHeading) || 1, 2, sparkCol, this.driftTier >= 3 ? 8 : 6);
              this.spawnSparks(wheels.right.x, wheels.right.y, -Math.sign(this.carHeading) || 1, 2, sparkCol, this.driftTier >= 3 ? 8 : 6);
            }
          }
        } else {
          if (wasDrifting && this.activeDriftPoints >= 15) {
            const banked = Math.round(this.activeDriftPoints);
            this.score += banked;
            if (banked > this.bestDriftCombo) this.bestDriftCombo = banked;
            this.audio.playDriftBank();
            const label = banked >= 700 ? `INSANO +${banked}` : banked >= 350 ? `DRIFT +${banked}` : `+${banked}`;
            this.spawnFloatingText(this.carRelX, this.carY - 96, label, '#facc15', banked >= 500 ? 1.15 : 1.0);
            if (banked >= 120) this.awardMoney(Math.round(banked * 0.08), this.carRelX + 42, this.carY - 58);

            const releasedTier = this.driftTier;
            this.activeDriftPoints = 0;
            this.driftTime = 0;
            this.driftTier = 0;
            this.comboMultiplier = 1;
            this.driftReleasedAt = this.elapsedTime;

            if (releasedTier >= 1 || this.driftGauge >= PHYSICS.turboThreshold) {
              const boostBonus = this.selectedCar === 'sports' ? 0.35 : 0;
              const ratio = releasedTier === 3 ? 1.0 : releasedTier === 2 ? 0.68 : releasedTier === 1 ? 0.35 : 0.25;
              this.turboMaxDuration = PHYSICS.turboDurationMin + ratio * (PHYSICS.turboDurationMax - PHYSICS.turboDurationMin) + boostBonus;
              this.turboTimer = this.turboMaxDuration;
              this.turbosUsed += 1;
              this.driftGauge = 0;
              this.shake(6 + releasedTier * 2, 0.2);
              this.audio.playTurbo(Math.max(1, releasedTier));
              const tCol = releasedTier === 3 ? '#38bdf8' : releasedTier === 2 ? '#fb923c' : '#ffffff';
              this.spawnFloatingText(this.carRelX, this.carY - 144, releasedTier === 3 ? 'SUPER TURBO!' : 'TURBO!', tCol, 1.35);
            }
          } else if (this.elapsedTime - this.driftReleasedAt > 0.25) {
            this.driftGauge = Math.max(0, this.driftGauge - PHYSICS.gaugeDrainRate * dt);
          }
        }

        const driftAudioInt = this.isDrifting ? clamp(Math.abs(this.carHeading) / 0.95, 0.28, 1.0) : 0;
        this.audio.updateContinuous(this.carSpeed / stats.maxSpeed, driftAudioInt, turboActive, this.driftTier);
      }
    }

    // World scroll strictly follows real carSpeed!
    const scrollDelta = this.carSpeed * dt;
    this.roadScroll += scrollDelta;

    for (const pr of this.props) {
      pr.y += scrollDelta;
      if (pr.y > this.logicalH + 140) {
        pr.y = -130 - Math.random() * 80;
        pr.small = Math.random() < 0.38;
        pr.variant = Math.floor(Math.random() * (pr.small ? 2 : 3));
      }
    }

    // Weather particles (sandstorm streaks, snow flakes, rain, alien spores)
    for (const wp of this.weather) {
      wp.x += wp.vx * dt;
      wp.y += (wp.vy + scrollDelta * 0.16) * dt;
      if (wp.y > this.logicalH + 20) {
        wp.y = -20;
        wp.x = Math.random() * this.logicalW;
      }
      if (wp.x > this.logicalW + 30) wp.x = -30;
      if (wp.x < -30) wp.x = this.logicalW + 30;
    }

    // Tire marks & dense white dithered smoke (matching image_4ef6fa3b.png!)
    const wheels = this.getRearWheelRelativePositions();
    const hardBrake = inp.down && this.carSpeed > 220 && isPlaying;
    const endScreen = this.screen === 'VICTORY' || this.screen === 'DEFEAT';
    const emitSmoke = (this.isDrifting || this.smokeLingerTimer > 0 || hardBrake) && !endScreen;

    if ((this.isDrifting || hardBrake) && this.prevRearLeft && this.prevRearRight && !endScreen) {
      const intensity = this.isDrifting ? clamp(Math.abs(this.carHeading) / 0.72, 0.58, 0.96) : 0.45;
      this.tireMarks.push({
        x1: this.prevRearLeft.x,
        y1: this.prevRearLeft.y + scrollDelta,
        x2: wheels.left.x,
        y2: wheels.left.y,
        alpha: 0.56 * intensity,
        width: this.isDrifting ? 11 : 7,
      });
      this.tireMarks.push({
        x1: this.prevRearRight.x,
        y1: this.prevRearRight.y + scrollDelta,
        x2: wheels.right.x,
        y2: wheels.right.y,
        alpha: 0.56 * intensity,
        width: this.isDrifting ? 11 : 7,
      });
    }
    this.prevRearLeft = { ...wheels.left };
    this.prevRearRight = { ...wheels.right };

    for (let i = this.tireMarks.length - 1; i >= 0; i--) {
      const m = this.tireMarks[i];
      m.y1 += scrollDelta;
      m.y2 += scrollDelta;
      if (m.y1 > this.logicalH + 60 && m.y2 > this.logicalH + 60) this.tireMarks.splice(i, 1);
    }
    if (this.tireMarks.length > 520) this.tireMarks.splice(0, this.tireMarks.length - 520);

    if (emitSmoke) {
      const spawnRate = this.isDrifting ? 0.015 : 0.045;
      this.smokeSpawnAccum += dt;
      while (this.smokeSpawnAccum >= spawnRate) {
        this.smokeSpawnAccum -= spawnRate;
        const driftSign = Math.sign(this.carHeading) || (Math.random() < 0.5 ? -1 : 1);
        const tierBoost = this.driftTier * 6;
        for (const w of [wheels.left, wheels.right]) {
          this.smokePuffs.push({
            x: w.x + (Math.random() - 0.5) * 10,
            y: w.y + (Math.random() - 0.5) * 8,
            vx: -driftSign * (42 + Math.random() * 64) + (Math.random() - 0.5) * 52,
            vy: (Math.random() - 0.5) * 32,
            radius: 15 + Math.random() * 6,
            maxRadius: (this.isDrifting ? 50 + tierBoost : 26) + Math.random() * 18,
            age: 0,
            life: (this.isDrifting ? 0.88 : 0.48) + Math.random() * 0.38,
          });
        }
      }
    }

    if (this.onCurb && isPlaying) {
      this.sparkSpawnAccum += dt;
      if (this.sparkSpawnAccum >= 0.048) {
        this.sparkSpawnAccum = 0;
        const leftSide = this.carRelX < 0;
        const half = this.roadW / 2;
        this.spawnSparks(leftSide ? -half + 4 : half - 4, this.carY + 34, leftSide ? 1 : -1, 3, '#fde047');
      }
      if (this.shakeTimer < 0.05) this.shake(2.5, 0.06);
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.age += dt;
      s.x += s.vx * dt;
      s.y += scrollDelta * (s.tinted ? 0.35 : 0.94) + s.vy * dt;
      s.radius = s.radius + (s.maxRadius - s.radius) * Math.min(1, dt * 4.5);
      if (s.age >= s.life || s.y > this.logicalH + 110) this.smokePuffs.splice(i, 1);
    }
    if (this.smokePuffs.length > 280) this.smokePuffs.splice(0, this.smokePuffs.length - 280);

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].age += dt;
      if (this.explosions[i].age >= this.explosions[i].life) this.explosions.splice(i, 1);
    }

    for (let i = this.ringWaves.length - 1; i >= 0; i--) {
      this.ringWaves[i].age += dt;
      if (this.ringWaves[i].age >= this.ringWaves[i].life) this.ringWaves.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.age += dt;
      sp.x += sp.vx * dt;
      sp.y += (sp.vy + scrollDelta * 0.45) * dt;
      if (sp.age >= sp.life) this.sparks.splice(i, 1);
    }

    for (const sl of this.speedLines) {
      sl.y += (sl.speed + scrollDelta * 0.9) * dt;
      if (sl.y > this.logicalH + sl.len) sl.y = -sl.len - Math.random() * 120;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      ft.y += ft.vy * dt;
      if (ft.age >= ft.life) this.floatingTexts.splice(i, 1);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private destroyTraffic(index: number) {
    const tv = this.traffic[index];
    if (!tv) return;
    const isBig = tv.variant.kind === 'truck' || tv.variant.kind === 'pickup';
    this.spawnExplosion(tv.relX, tv.y, tv.variant.kind === 'truck' ? 105 : isBig ? 82 : 68, tv.variant.kind === 'truck');
    this.enemiesDestroyed += 1;
    this.score += tv.bounty;
    this.awardMoney(tv.bounty, tv.relX, tv.y);
    this.traffic.splice(index, 1);
  }

  private detonateRocket(x: number, y: number, damage: number, radius: number) {
    // Expanding ring explosion on missile impact!
    this.spawnExplosion(x, y, radius * 1.28, true, '#38bdf8');
    this.ringWaves.push({ x, y, age: 0, life: 0.48, maxRadius: radius * 1.9, color: '#facc15' });
    this.shake(20, 0.38);

    const lvl = this.getCurrentLevel();
    if (this.boss.active && !this.bossDefeated && Math.hypot(x - this.boss.relX, y - this.boss.y) < radius + 90) {
      this.boss.hp = Math.max(0, this.boss.hp - damage);
      this.boss.hitFlash = 0.24;
      this.checkBossPhaseAndDefeat();
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (Math.hypot(x - e.relX, y - e.y) < radius + 48) {
        e.hp -= damage;
        e.hitFlash = 0.22;
        if (e.hp <= 0) {
          this.spawnExplosion(e.relX, e.y, 74, false);
          this.enemiesDestroyed += 1;
          this.score += e.bounty;
          this.awardMoney(e.bounty, e.relX, e.y);
          this.enemies.splice(i, 1);
        }
      }
    }
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const tv = this.traffic[i];
      if (Math.hypot(x - tv.relX, y - tv.y) < radius + Math.max(tv.variant.hitboxW, tv.variant.hitboxH) * 0.42) {
        tv.hp -= damage;
        tv.hitFlash = 0.22;
        if (tv.hp <= 0) this.destroyTraffic(i);
      }
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      if (Math.hypot(x - this.mines[i].x, y - this.mines[i].y) < radius + 38) {
        this.mines.splice(i, 1);
      }
    }
    if (lvl.index === 4 && Math.random() < 0.15) {
      this.spawnSparks(x, y, 1, 8, '#c084fc');
    }
  }

  private checkBossPhaseAndDefeat() {
    const b = this.boss;
    if (b.attackPhase === 1 && b.hp > 0 && b.hp <= b.maxHp * 0.5) {
      b.attackPhase = 2;
      this.audio.playBossPhase();
      this.shake(16, 0.35);
      this.ringWaves.push({ x: b.relX, y: b.y, age: 0, life: 0.6, maxRadius: 240, color: '#ef4444' });
      this.spawnFloatingText(b.relX, b.y + 80, 'FASE 2! FÚRIA!', '#ef4444', 1.35);
    }
    if (b.hp <= 0 && !this.bossDefeated) {
      this.bossDefeated = true;
      this.bossDeathTimer = 2.0;
      this.score += 2000 + this.currentLevelIndex * 500;
      this.spawnExplosion(b.relX, b.y, 130, true, '#facc15');
      this.spawnFloatingText(b.relX, b.y, 'CHEFÃO DESTRUÍDO!', '#facc15', 1.3);
    }
  }

  private updateBoss(enemyDt: number, realDt: number, playerRamDamage: number, playerRamSelfScale: number) {
    const b = this.boss;
    const lvl = this.getCurrentLevel();
    const bs = this.sprites.bosses[lvl.bossKind];
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - realDt);
    b.rotorAngle += enemyDt * 22;

    const maxOffset = Math.max(80, this.roadW / 2 - 96);
    const p2 = b.attackPhase === 2;
    b.stateTimer += enemyDt;

    if (b.state === 'ENTERING') {
      b.y = approach(b.y, 195, 175 * enemyDt);
      if (b.y >= 193) {
        b.state = 'PATROL';
        b.stateTimer = 0;
      }
    } else if (b.state === 'PATROL') {
      const trackSpeed = p2 ? 2.8 : 1.85;
      const desired = clamp(this.carRelX * (p2 ? 0.96 : 0.8), -maxOffset, maxOffset);
      b.vx += ((desired - b.relX) * trackSpeed - b.vx) * Math.min(1, enemyDt * 3.8);
      b.relX = clamp(b.relX + b.vx * enemyDt, -maxOffset, maxOffset);
      b.y = 195 + Math.sin(b.stateTimer * (p2 ? 3.2 : 1.8)) * 18;

      b.fireTimer -= enemyDt;
      if (b.fireTimer <= 0) {
        b.fireTimer = p2 ? Math.max(0.45, 0.72 - lvl.index * 0.05) : Math.max(0.75, 1.08 - lvl.index * 0.06);
        const spread = p2 ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.24, 0, 0.24];
        const shotTint = lvl.bossKind === 'alien_ufo' ? '#22d3ee' : lvl.bossKind === 'snowplow' ? '#7dd3fc' : '#ef4444';
        for (const ang of spread) {
          this.projectiles.push({
            fromPlayer: false,
            isRocket: false,
            x: b.relX + Math.sin(ang) * 44,
            y: b.y + bs.hitboxH * 0.45,
            vx: Math.sin(ang) * (p2 ? 480 : 410),
            vy: Math.cos(ang) * (p2 ? 480 : 410),
            damage: 12 + lvl.index * 2 + (p2 ? 4 : 0),
            radius: 10,
            life: 3.0,
            trailAccum: 0,
            tint: shotTint,
          });
        }
      }

      b.mineTimer -= enemyDt;
      if (b.mineTimer <= 0) {
        b.mineTimer = p2 ? 1.85 : 2.7;
        const dropCount = p2 && (lvl.bossKind === 'convoy_truck' || lvl.bossKind === 'snowplow') ? 2 : 1;
        for (let k = 0; k < dropCount; k++) {
          this.mines.push({
            x: b.relX + (Math.random() - 0.5) * 90,
            y: b.y + bs.hitboxH * 0.48,
            hp: 35,
            blinkPhase: 0,
          });
        }
      }

      if (b.stateTimer >= (p2 ? 4.4 : 6.2)) {
        b.state = 'CHARGE_TELEGRAPH';
        b.stateTimer = 0;
        b.chargeTargetX = clamp(this.carRelX, -maxOffset, maxOffset);
        this.spawnFloatingText(b.relX, b.y + 135, p2 ? 'INVESTIDA DUPLA!' : 'INVESTIDA!', '#ef4444', 1.1);
      }
    } else if (b.state === 'CHARGE_TELEGRAPH') {
      b.relX = approach(b.relX, b.chargeTargetX, (p2 ? 320 : 240) * enemyDt);
      if (b.stateTimer >= (p2 ? 0.78 : 1.05)) {
        b.state = 'CHARGING';
        b.stateTimer = 0;
        this.audio.playTurbo(2);
      }
    } else if (b.state === 'CHARGING') {
      b.y += (p2 ? 680 : 540) * enemyDt;
      if (b.y > this.logicalH - 200 || b.stateTimer >= 1.2) {
        b.state = 'RETREAT';
        b.stateTimer = 0;
      }
    } else if (b.state === 'RETREAT') {
      b.y = approach(b.y, 195, (p2 ? 340 : 280) * enemyDt);
      if (b.y <= 199) {
        b.state = 'PATROL';
        b.stateTimer = 0;
      }
    }

    if (
      Math.abs(this.carRelX - b.relX) < CAR_BODY_W * 0.45 + bs.hitboxW * 0.46 &&
      Math.abs(this.carY - b.y) < CAR_BODY_H * 0.45 + bs.hitboxH * 0.46
    ) {
      const pushDir = this.carRelX >= b.relX ? 1 : -1;
      this.carRelX += pushDir * 44;
      this.carVx = pushDir * 300;
      this.carY = Math.min(CAR_MAX_Y, this.carY + 42);
      b.hp = Math.max(0, b.hp - (this.isRamDashActive() ? playerRamDamage * 2.2 : playerRamDamage * 0.7));
      b.hitFlash = 0.14;
      if (this.bumpCooldown <= 0) {
        this.bumpCooldown = PHYSICS.bumpCooldown + 0.15;
        this.damagePlayer((22 + lvl.index * 3) * playerRamSelfScale, this.carRelX, this.carY, pushDir, 'COLOSSO!');
      }
      this.checkBossPhaseAndDefeat();
    }
  }

  private spawnSparks(relX: number, y: number, bounceDir: number, count: number, color = '#fde047', size = 6) {
    for (let i = 0; i < count; i++) {
      this.sparks.push({
        x: relX,
        y: y + (Math.random() - 0.5) * 24,
        vx: bounceDir * (90 + Math.random() * 210) + (Math.random() - 0.5) * 140,
        vy: -110 + Math.random() * 240,
        age: 0,
        life: 0.16 + Math.random() * 0.18,
        color,
        size,
      });
    }
  }

  private spawnFloatingText(relX: number, y: number, text: string, color: string, scale = 1) {
    const maxOffset = Math.max(80, this.roadW / 2 - 110);
    this.floatingTexts.push({
      x: clamp(relX, -maxOffset, maxOffset),
      y,
      vy: -74,
      text,
      color,
      age: 0,
      life: 0.95,
      scale,
    });
  }

  private shake(intensity: number, duration: number) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private emitHud(force: boolean) {
    if (!force && this.screen === 'PAUSED') return;
    const lvl = this.getCurrentLevel();
    const car = getCarDef(this.selectedCar);
    const progressByDist = this.distance / lvl.distance;
    const progressByTime = this.elapsedTime / lvl.bossTriggerTime;
    const progress = this.boss.active || this.bossDefeated ? 1 : clamp(Math.max(progressByDist, progressByTime), 0, 1);

    this.onHudUpdate({
      screen: this.screen,
      loadingProgress: clamp(this.loadingElapsed / LOADING_CHARGE_DURATION, 0, 1),
      loadingLaunchProgress: clamp((this.loadingElapsed - LOADING_CHARGE_DURATION) / LOADING_LAUNCH_DURATION, 0, 1),
      levelIndex: this.currentLevelIndex,
      levelName: lvl.name,
      unlockedLevels: this.unlockedLevels,
      unlockedCars: [...this.unlockedCars],
      selectedCar: this.selectedCar,
      speedKmh: Math.round(this.carSpeed * SPEED_TO_KMH),
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      money: Math.round(this.money),
      runMoneyEarned: Math.round(this.runMoneyEarned),
      enemiesDestroyed: this.enemiesDestroyed,
      activeDriftPoints: Math.round(this.activeDriftPoints),
      comboMultiplier: this.comboMultiplier,
      driftGauge: Math.round(this.driftGauge),
      driftTier: this.driftTier,
      isDrifting: this.isDrifting,
      turboActive: this.turboTimer > 0,
      turboRatio: this.turboTimer > 0 ? this.turboTimer / Math.max(0.1, this.turboMaxDuration) : 0,
      rocketReady: this.rocketCooldown <= 0,
      rocketCooldownRatio:
        this.rocketCooldown <= 0 ? 1 : clamp(1 - this.rocketCooldown / Math.max(0.1, this.rocketMaxCooldown), 0, 1),
      abilityReady: this.abilityCooldown <= 0,
      abilityActive: this.abilityActiveTimer > 0,
      abilityCooldownRatio:
        this.abilityCooldown <= 0 ? 1 : clamp(1 - this.abilityCooldown / Math.max(0.1, this.abilityMaxCooldown), 0, 1),
      abilityName: car.abilityName,
      progress,
      bestDriftCombo: Math.round(this.bestDriftCombo),
      turbosUsed: this.turbosUsed,
      bumpsCount: this.bumpsCount,
      elapsedTime: this.elapsedTime,
      bossWarning: this.bossWarningTimer > 0,
      bossActive: this.boss.active && !this.bossDefeated,
      bossName: lvl.bossName,
      bossPhase: this.boss.attackPhase,
      bossHp: Math.round(this.boss.hp),
      bossMaxHp: this.boss.maxHp,
      bossDefeated: this.bossDefeated,
      rewardCarUnlocked: this.rewardCarUnlocked,
      upgrades: { ...this.upgrades },
    });
  }

  private render() {
    const ctx = this.bufferCtx;
    ctx.imageSmoothingEnabled = false;

    const W = this.logicalW;
    const H = this.logicalH;
    if (this.screen === 'LOADING' || this.screen === 'SHOWCASE' || this.screen === 'GARAGE' || this.screen === 'MAP') {
      ctx.fillStyle = '#080c16';
      ctx.fillRect(0, 0, W, H);
      this.displayCtx.imageSmoothingEnabled = false;
      this.displayCtx.fillStyle = '#080c16';
      this.displayCtx.fillRect(0, 0, this.displayCanvas.width, this.displayCanvas.height);
      return;
    }

    const lvl = this.getCurrentLevel();
    const tileset = this.sprites.levels[lvl.index];
    const centerX = Math.round(W / 2);
    const roadLeft = Math.round(centerX - this.roadW / 2);
    const roadRight = Math.round(centerX + this.roadW / 2);

    const sx = this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity) : 0;
    const sy = this.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeIntensity) : 0;

    ctx.save();
    ctx.translate(sx, sy);

    // 1. Biome side terrain tiling
    const sTile = tileset.sideTile;
    const sw = sTile.width;
    const sh = sTile.height;
    const sOffY = Math.floor(this.roadScroll) % sh;
    for (let x = (centerX % sw) - sw; x < W + sw; x += sw) {
      if (x >= roadLeft && x + sw <= roadRight) continue;
      for (let y = sOffY - sh; y < H + sh; y += sh) {
        ctx.drawImage(sTile, x, y);
      }
    }

    // 2. 5-lane biome highway asphalt
    const rTile = tileset.roadTile;
    const rw = rTile.width;
    const rh = rTile.height;
    const rOffY = Math.floor(this.roadScroll) % rh;
    ctx.save();
    ctx.beginPath();
    ctx.rect(roadLeft, -20, this.roadW, H + 40);
    ctx.clip();
    for (let x = roadLeft; x < roadRight; x += rw) {
      for (let y = rOffY - rh; y < H + rh; y += rh) {
        ctx.drawImage(rTile, x, y);
      }
    }

    ctx.fillStyle = lvl.palette.roadDark;
    ctx.fillRect(roadLeft, 0, 8, H);
    ctx.fillRect(roadRight - 8, 0, 8, H);

    const dashPeriod = 144;
    const dashLen = 68;
    const dashOff = Math.floor(this.roadScroll) % dashPeriod;
    ctx.fillStyle = lvl.palette.laneLine;
    for (let laneDiv = 1; laneDiv < LANE_COUNT; laneDiv++) {
      const lx = Math.round(roadLeft + this.laneW * laneDiv) - 3;
      for (let y = dashOff - dashPeriod; y < H + dashPeriod; y += dashPeriod) {
        ctx.fillRect(lx, y, 6, dashLen);
      }
    }
    ctx.restore();

    // 3. Biome striped curbs
    const cLeft = tileset.curbLeftTile;
    const cRight = tileset.curbRightTile;
    const ch = cLeft.height;
    const cOff = Math.floor(this.roadScroll) % ch;
    for (let y = cOff - ch; y < H + ch; y += ch) {
      ctx.drawImage(cLeft, roadLeft - CURB_W, y);
      ctx.drawImage(cRight, roadRight, y);
    }

    // 4. Road hazards (oil slicks, ice sheets, puddles, glowing alien plasma)
    for (const hz of this.hazards) {
      const hx = Math.round(centerX + hz.relX);
      const hy = Math.round(hz.y);
      ctx.save();
      if (hz.kind === 'oil') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.beginPath();
        ctx.ellipse(hx, hy, hz.radius, hz.radius * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
        ctx.fillRect(hx - 16, hy - 8, 18, 6);
      } else if (hz.kind === 'ice') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.beginPath();
        ctx.ellipse(hx, hy, hz.radius * 1.15, hz.radius * 0.78, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(hx - 20, hy - 12, 16, 4);
      } else if (hz.kind === 'puddle') {
        ctx.fillStyle = 'rgba(30, 64, 175, 0.52)';
        ctx.beginPath();
        ctx.ellipse(hx, hy, hz.radius, hz.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(147, 197, 253, 0.45)';
        ctx.fillRect(hx - 12, hy - 8, 18, 3);
      } else if (hz.kind === 'plasma') {
        const pulse = 0.75 + Math.sin(hz.phase) * 0.25;
        ctx.fillStyle = `rgba(34, 211, 238, ${0.42 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(hx, hy, hz.radius, hz.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(232, 121, 249, ${0.65 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(hx, hy, hz.radius * 0.52, hz.radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Tire marks beneath smoke
    ctx.lineCap = 'square';
    for (const m of this.tireMarks) {
      ctx.strokeStyle = `rgba(18, 22, 32, ${m.alpha.toFixed(2)})`;
      ctx.lineWidth = m.width;
      ctx.beginPath();
      ctx.moveTo(Math.round(centerX + m.x1), Math.round(m.y1));
      ctx.lineTo(Math.round(centerX + m.x2), Math.round(m.y2));
      ctx.stroke();
    }

    // 6. White dithered drift smoke
    for (const s of this.smokePuffs) {
      this.drawDitheredSmokePuff(ctx, centerX + s.x, s.y, s);
    }

    // 7. Mines
    for (const m of this.mines) {
      const blink = Math.floor(m.blinkPhase) % 2 === 0;
      const ms = blink ? this.sprites.mineOn : this.sprites.mineOff;
      ctx.drawImage(ms, Math.round(centerX + m.x - ms.width / 2), Math.round(m.y - ms.height / 2));
    }

    // 8. Traffic vehicles + HP bars
    for (const tv of this.traffic) {
      const tx = Math.round(centerX + tv.relX);
      const ty = Math.round(tv.y);
      const spr = tv.variant.sprite;
      ctx.drawImage(tv.variant.shadow, Math.round(tx - spr.width / 2 + 8), Math.round(ty - spr.height / 2 + 9));
      ctx.drawImage(spr, Math.round(tx - spr.width / 2), Math.round(ty - spr.height / 2));
      if (tv.hitFlash > 0) {
        ctx.fillStyle = tv.hitFlash > 0.08 ? 'rgba(255,255,255,0.78)' : 'rgba(254,240,138,0.62)';
        ctx.fillRect(Math.round(tx - spr.width / 2 + 6), Math.round(ty - spr.height / 2 + 6), spr.width - 12, spr.height - 12);
      }
      if (tv.hp < tv.maxHp) {
        const barW = tv.variant.kind === 'truck' ? 68 : 48;
        const ratio = clamp(tv.hp / Math.max(1, tv.maxHp), 0, 1);
        const bx = tx - Math.round(barW / 2);
        const by = ty - Math.round(spr.height / 2) - 12;
        ctx.fillStyle = '#0a1020';
        ctx.fillRect(bx - 2, by - 2, barW + 4, 9);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx, by, barW, 5);
        ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#facc15' : '#ef4444';
        ctx.fillRect(bx, by, Math.round(barW * ratio), 5);
      }
    }

    // 9. Armed Enemies + cryo tint if frozen
    for (const e of this.enemies) {
      const sprData = this.sprites.enemies[e.kind];
      const ex = Math.round(centerX + e.relX);
      const ey = Math.round(e.y);
      const bankAngle = clamp(e.vx / 480, -0.28, 0.28);

      if (e.role === 'chaser' && e.chaserState === 'telegraph') {
        ctx.save();
        ctx.fillStyle = Math.floor(performance.now() / 85) % 2 === 0 ? 'rgba(250,204,21,0.16)' : 'rgba(239,68,68,0.22)';
        ctx.fillRect(Math.round(centerX + this.getLaneCenterRelX(e.attackLane) - this.laneW * 0.44), ey + 28, Math.round(this.laneW * 0.88), H - ey);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(ex + 8, ey + 9);
      ctx.rotate(bankAngle);
      ctx.drawImage(sprData.shadow, Math.round(-sprData.sprite.width / 2), Math.round(-sprData.sprite.height / 2));
      ctx.restore();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(bankAngle);
      ctx.drawImage(sprData.sprite, Math.round(-sprData.sprite.width / 2), Math.round(-sprData.sprite.height / 2));
      if (this.freezeEnemiesTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.46)';
        ctx.fillRect(Math.round(-e.hitboxW / 2), Math.round(-e.hitboxH / 2), e.hitboxW, e.hitboxH);
      } else if (e.hitFlash > 0) {
        ctx.fillStyle = e.hitFlash > 0.08 ? 'rgba(255,255,255,0.88)' : 'rgba(254,240,138,0.68)';
        ctx.fillRect(Math.round(-e.hitboxW / 2), Math.round(-e.hitboxH / 2), e.hitboxW, e.hitboxH);
      }
      ctx.restore();

      const barW = 54;
      const ratio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      const bx = ex - Math.round(barW / 2);
      const by = ey - Math.round(sprData.sprite.height / 2) - 14;
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(bx - 2, by - 2, barW + 4, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx, by, barW, 6);
      ctx.fillStyle = e.role === 'chaser' ? '#fb923c' : e.role === 'blocker' ? '#a855f7' : ratio > 0.5 ? '#ef4444' : '#facc15';
      ctx.fillRect(bx, by, Math.round(barW * ratio), 6);

      if (e.role === 'chaser' && (e.chaserState === 'telegraph' || e.chaserState === 'lunge')) {
        const pulse = Math.floor(performance.now() / 80) % 2 === 0;
        ctx.save();
        ctx.font = '700 40px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#0a1020';
        ctx.strokeText('!', ex, by - 24);
        ctx.fillStyle = pulse ? '#facc15' : '#ef4444';
        ctx.fillText('!', ex, by - 24);
        ctx.restore();
      }
    }

    // 10. 2-Phase Unique Biome Boss
    if (this.boss.active) {
      const b = this.boss;
      const bs = this.sprites.bosses[lvl.bossKind];
      if (b.state === 'CHARGE_TELEGRAPH') {
        ctx.save();
        ctx.fillStyle = Math.floor(performance.now() / 80) % 2 === 0 ? 'rgba(239,68,68,0.22)' : 'rgba(250,204,21,0.16)';
        ctx.fillRect(Math.round(centerX + b.chargeTargetX - bs.hitboxW * 0.55), b.y + 80, Math.round(bs.hitboxW * 1.1), H - b.y);
        ctx.restore();
      }
      const bx = Math.round(centerX + b.relX);
      const by = Math.round(b.y);
      ctx.drawImage(bs.shadow, Math.round(bx - bs.sprite.width / 2 + 12), Math.round(by - bs.sprite.height / 2 + 14));
      ctx.drawImage(bs.sprite, Math.round(bx - bs.sprite.width / 2), Math.round(by - bs.sprite.height / 2));

      // Animated spinning rotor for Attack Helicopter boss!
      if (lvl.bossKind === 'attack_heli') {
        ctx.save();
        ctx.translate(bx, by + 10);
        ctx.rotate(b.rotorAngle);
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.fillRect(-108, -7, 216, 14);
        ctx.fillRect(-7, -108, 14, 216);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-98, -3, 196, 6);
        ctx.restore();
      }
      // Animated glowing beam pulse for Alien UFO boss!
      if (lvl.bossKind === 'alien_ufo') {
        const pulse = 0.2 + (Math.sin(this.animTime * 8) * 0.5 + 0.5) * 0.22;
        ctx.save();
        ctx.fillStyle = b.attackPhase === 2 ? `rgba(232, 121, 249, ${pulse})` : `rgba(34, 211, 238, ${pulse})`;
        ctx.beginPath();
        ctx.arc(bx, by, 78 + (b.attackPhase === 2 ? 12 : 0), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (b.attackPhase === 2 && Math.floor(performance.now() / 130) % 2 === 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239,68,68,0.65)';
        ctx.lineWidth = 4;
        ctx.strokeRect(Math.round(bx - bs.hitboxW / 2 - 4), Math.round(by - bs.hitboxH / 2 - 4), bs.hitboxW + 8, bs.hitboxH + 8);
        ctx.restore();
      }

      if (this.freezeEnemiesTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.fillRect(Math.round(bx - bs.hitboxW / 2), Math.round(by - bs.hitboxH / 2), bs.hitboxW, bs.hitboxH);
      } else if (b.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.48)';
        ctx.fillRect(Math.round(bx - bs.hitboxW / 2), Math.round(by - bs.hitboxH / 2), bs.hitboxW, bs.hitboxH);
      }
    }

    // 11. Turbo flames & Player car (selectedCar from 6 unlockable cars!)
    const carDrawX = Math.round(centerX + this.carRelX);
    if (this.turboTimer > 0) {
      const flicker = Math.floor(performance.now() / 42) % 2 === 0;
      ctx.save();
      ctx.translate(carDrawX, this.carY);
      ctx.rotate(this.carHeading);
      const flameLen = flicker ? 52 : 34;
      ctx.fillStyle = this.driftTier >= 3 ? '#06b6d4' : '#ef4444';
      ctx.fillRect(-15, 48, 10, flameLen);
      ctx.fillRect(5, 48, 10, flameLen);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-12, 48, 4, flameLen - 10);
      ctx.fillRect(8, 48, 4, flameLen - 10);
      ctx.restore();
    }

    const carAssets = this.sprites.cars[this.selectedCar];
    const braking = (this.input.down || this.touchInput.down) && this.screen === 'PLAYING';
    const halfCar = CAR_RENDER_SIZE / 2;

    ctx.save();
    ctx.translate(carDrawX + 12, this.carY + 14);
    ctx.rotate(this.carHeading);
    ctx.drawImage(carAssets.shadow, -halfCar, -halfCar, CAR_RENDER_SIZE, CAR_RENDER_SIZE);
    ctx.restore();

    ctx.save();
    ctx.translate(carDrawX, this.carY);
    ctx.rotate(this.carHeading);
    const wheelSteerAngle = this.steerInputVisual * 0.48;
    if (this.selectedCar !== 'tank') {
      ctx.fillStyle = '#0a0e17';
      for (const wx of [-31, 31]) {
        ctx.save();
        ctx.translate(wx, -28);
        ctx.rotate(wheelSteerAngle);
        ctx.fillRect(-5, -9, 10, 18);
        ctx.restore();
      }
    }
    ctx.drawImage(carAssets.sprite, -halfCar, -halfCar, CAR_RENDER_SIZE, CAR_RENDER_SIZE);
    if (braking) ctx.drawImage(carAssets.brake, -halfCar, -halfCar, CAR_RENDER_SIZE, CAR_RENDER_SIZE);

    // Visual Upgrades (apply to ALL cars!)
    if (this.upgrades.bumper >= 1) {
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(-26, -56, 52, this.upgrades.bumper >= 4 ? 12 : 8);
      ctx.fillStyle = this.upgrades.bumper >= 4 ? '#facc15' : '#94a3b8';
      ctx.fillRect(-24, -54, 48, 4);
      if (this.upgrades.bumper >= 3) {
        for (const sx of [-20, -6, 8, 20]) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(sx - 2, -62, 4, 8);
        }
      }
    }
    if (this.upgrades.engine >= 2) {
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(-11, -34, 22, 12);
      ctx.fillStyle = this.upgrades.engine >= 5 ? '#7dd3fc' : '#cbd5e1';
      ctx.fillRect(-8, -32, 16, 8);
    }
    if (this.upgrades.armor >= 2) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-34, -18, 5, 42);
      ctx.fillRect(29, -18, 5, 42);
    }

    // Active ability aura overlays!
    if (this.isShieldActive()) {
      ctx.strokeStyle = '#22d3ee';
      ctx.fillStyle = 'rgba(34,211,238,0.18)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.isRamDashActive()) {
      ctx.strokeStyle = '#f97316';
      ctx.fillStyle = 'rgba(249,115,22,0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(48, 40);
      ctx.lineTo(-48, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (this.playerHitFlash > 0) {
      ctx.fillStyle = 'rgba(239,68,68,0.45)';
      ctx.fillRect(-32, -46, 64, 92);
    }
    ctx.restore();

    // Roof-mounted Metralhadora turret
    ctx.save();
    ctx.translate(carDrawX, this.carY);
    ctx.rotate(this.carHeading - Math.PI / 2);
    const rxOff = -Math.round(this.turretRecoil);
    ctx.fillStyle = '#0a1020';
    ctx.fillRect(rxOff - 12, -12, 24, 24);
    ctx.fillStyle = this.upgrades.machineGun >= 5 ? '#facc15' : '#64748b';
    ctx.fillRect(rxOff - 9, -9, 18, 18);
    if (this.upgrades.machineGun >= 4) {
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(rxOff + 6, -10, 28, 7);
      ctx.fillRect(rxOff + 6, 3, 28, 7);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rxOff + 6, -8, 25, 3);
      ctx.fillRect(rxOff + 6, 5, 25, 3);
    } else {
      ctx.fillStyle = '#0a1020';
      ctx.fillRect(rxOff + 6, -5, 28, 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rxOff + 6, -3, 25, 5);
    }
    if (this.muzzleFlashTimer > 0) {
      ctx.fillStyle = 'rgba(249,115,22,0.52)';
      ctx.fillRect(rxOff + 28, -16, 26, 32);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(rxOff + 32, -9, 22, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rxOff + 33, -5, 14, 10);
    }
    ctx.restore();

    // 12. Bullets & NEW slim metallic missiles!
    for (const p of this.projectiles) {
      const pxPos = Math.round(centerX + p.x);
      const pyPos = Math.round(p.y);
      const ang = Math.atan2(p.vy, p.vx);

      if (p.isRocket) {
        drawSlimMissile(ctx, pxPos, pyPos, ang, this.animTime);
      } else if (p.fromPlayer) {
        ctx.save();
        ctx.translate(pxPos, pyPos);
        ctx.rotate(ang);
        const col = p.tint ?? '#facc15';
        ctx.fillStyle = 'rgba(249,115,22,0.3)';
        ctx.fillRect(-26, -10, 40, 20);
        ctx.fillStyle = '#0a1020';
        ctx.fillRect(-12, -8, 28, 16);
        ctx.fillStyle = p.tint ? col : '#f97316';
        ctx.fillRect(-9, -5, 22, 10);
        ctx.fillStyle = col;
        ctx.fillRect(-4, -4, 15, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(5, -2, 8, 4);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(pxPos, pyPos);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(239,68,68,0.32)';
        ctx.fillRect(-14, -12, 28, 24);
        ctx.fillStyle = '#0a1020';
        ctx.fillRect(-11, -9, 22, 18);
        ctx.fillStyle = p.tint ?? '#ef4444';
        ctx.fillRect(-8, -6, 16, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-3, -3, 8, 6);
        ctx.restore();
      }
    }

    // 13. Expanding Ring Explosions & Pixel Bursts
    for (const rw of this.ringWaves) {
      const t = rw.age / rw.life;
      const rad = Math.round(12 + (rw.maxRadius - 12) * Math.pow(t, 0.7));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = rw.color;
      ctx.lineWidth = Math.max(3, Math.round(14 * (1 - t)));
      ctx.beginPath();
      ctx.arc(Math.round(centerX + rw.x), Math.round(rw.y), rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const ex of this.explosions) {
      const t = ex.age / ex.life;
      const r = Math.round(ex.maxRadius * (0.28 + t * 0.72));
      const exX = Math.round(centerX + ex.x);
      const exY = Math.round(ex.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
      ctx.fillStyle = ex.ringColor ?? '#dc2626';
      ctx.fillRect(exX - r, exY - r, r * 2, r * 2);
      const r2 = Math.round(r * 0.72);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(exX - r2, exY - r2, r2 * 2, r2 * 2);
      const r3 = Math.round(r * 0.42);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(exX - r3, exY - r3, r3 * 2, r3 * 2);
      ctx.restore();
    }

    // 14. Sparks
    for (const sp of this.sparks) {
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(centerX + sp.x), Math.round(sp.y), sp.size, sp.size);
    }

    // 15. Biome side props (trees, cacti, snow pines, containers, alien crystals)
    for (const pr of this.props) {
      const list = pr.small ? tileset.smallProps : tileset.props;
      const spr = list[pr.variant % list.length];
      const fx =
        pr.side === 'left'
          ? roadLeft - CURB_W - pr.offsetFromEdge - Math.round(spr.width * 0.5)
          : roadRight + CURB_W + pr.offsetFromEdge - Math.round(spr.width * 0.5);
      if (fx + spr.width < -20 || fx > W + 20) continue;
      ctx.drawImage(spr, Math.round(fx), Math.round(pr.y));
    }

    // 16. Speed lines
    if (this.carSpeed > 590 || this.turboTimer > 0) {
      ctx.fillStyle = this.turboTimer > 0 ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.2)';
      for (const sl of this.speedLines) {
        ctx.fillRect(Math.round(centerX + sl.x), Math.round(sl.y), 3, Math.round(sl.len));
      }
    }

    // 17. Biome ambient tint & weather overlay (sandstorm, snow, rain, slow-mo tint)
    ctx.fillStyle = lvl.ambientTint;
    ctx.fillRect(0, 0, W, H);
    if (this.slowMoTimer > 0) {
      ctx.fillStyle = 'rgba(124, 58, 237, 0.16)';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.freezeEnemiesTimer > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(0, 0, W, H);
    }
    for (const wp of this.weather) {
      ctx.save();
      ctx.globalAlpha = wp.alpha;
      ctx.fillStyle = lvl.index === 1 ? '#fde68a' : lvl.index === 2 ? '#ffffff' : lvl.index === 3 ? '#bae6fd' : '#c084fc';
      ctx.fillRect(Math.round(wp.x), Math.round(wp.y), lvl.index === 1 ? wp.size : Math.max(2, wp.size - 1), lvl.index === 1 ? 3 : wp.size);
      ctx.restore();
    }

    // 18. Floating bold pixel callouts
    for (const ft of this.floatingTexts) {
      const t = ft.age / ft.life;
      const alpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `700 ${Math.round(30 * ft.scale)}px "Pixelify Sans", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#0a1020';
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, Math.round(centerX + ft.x), Math.round(ft.y));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(centerX + ft.x), Math.round(ft.y));
      ctx.restore();
    }

    ctx.restore();

    this.displayCtx.imageSmoothingEnabled = false;
    this.displayCtx.clearRect(0, 0, this.displayCanvas.width, this.displayCanvas.height);
    this.displayCtx.drawImage(this.bufferCanvas, 0, 0);
  }

  private drawDitheredSmokePuff(ctx: CanvasRenderingContext2D, worldX: number, worldY: number, s: SmokePuff) {
    const t = s.age / s.life;
    const opacity = t < 0.34 ? 1.0 : Math.max(0, 1 - (t - 0.34) / 0.66);
    if (opacity <= 0.04) return;

    const r = Math.max(6, Math.round(s.radius));
    const cx = Math.round(worldX);
    const cy = Math.round(worldY);
    const r2 = r * r;
    const step = r >= 22 ? 6 : 4;

    for (let dy = -r; dy <= r; dy += step) {
      for (let dx = -r; dx <= r; dx += step) {
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;

        const px = cx + dx;
        const py = cy + dy;
        const bx = ((Math.floor(px / step) % 4) + 4) % 4;
        const by = ((Math.floor(py / step) % 4) + 4) % 4;
        const threshold = (BAYER_4X4[by][bx] + 0.5) / 16;

        const rimFactor = 1 - Math.sqrt(d2) / r;
        const localAlpha = opacity * (0.48 + rimFactor * 0.92);
        if (localAlpha < threshold) continue;

        if (s.tinted) {
          ctx.fillStyle = s.tinted;
        } else {
          const shade = (dx + dy) / (r * 1.5);
          ctx.fillStyle = shade > 0.4 || (t > 0.58 && shade > 0.08) ? '#cbd5e1' : shade > 0.12 ? '#e5ebf2' : '#ffffff';
        }
        ctx.fillRect(px, py, step, step);
      }
    }
  }
}
