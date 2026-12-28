// Base HD Pixel Art virtual resolution (height fixed at 960px, width expands to full window)
export const VIRTUAL_W = 720;
export const VIRTUAL_H = 960;

// Dynamic 5-lane highway occupies ~60% of the screen width; biome scenery stays on flanks
export const LANE_COUNT = 5;
export const ROAD_WIDTH_RATIO = 0.6;
export const CURB_W = 24;

// Player car enlarged by 50% (72px native HD sprite -> 108px rendered size)
export const CAR_SPRITE_SIZE = 72;
export const CAR_RENDER_SIZE = 108;
export const CAR_BODY_W = 62;
export const CAR_BODY_H = 100;
export const CAR_ANCHOR_Y = 682;
export const CAR_MIN_Y = 270;
export const CAR_MAX_Y = 744;

// Mandatory non-skippable loading screen duration (7 to 8 seconds total)
export const LOADING_CHARGE_DURATION = 6.4;
export const LOADING_LAUNCH_DURATION = 1.4;
export const LOADING_DURATION = LOADING_CHARGE_DURATION + LOADING_LAUNCH_DURATION; // 7.8s

export const BOSS_WARNING_DURATION = 2.8;

// Steering & Drift Physics constants
// Normal steering: smooth curve up to 35° with slight inertia & auto-center (no robotic sideways sliding!)
// Drift (Espaço): dramatically looser rear slip up to 70°, 3 spark tiers, turbo burst on release!
export const PHYSICS = {
  baseCruiseSpeed: 360,
  minSpeed: 150,
  maxSpeed: 690,
  turboBonusSpeed: 235,
  accelRate: 480,
  brakeRate: 700,
  coastDecel: 145,
  turboDrag: 260,
  // Normal steering (max 35° = 0.611 rad) with smooth rotational inertia
  steerRateGrip: 4.8,
  steerAccelGrip: 13.0,
  headingReturnGrip: 5.8,
  maxHeadingGrip: 0.610865, // exact 35 degrees
  // Drift steering (max 70° = 1.222 rad) with wild loose rear slip
  steerRateDrift: 5.6,
  steerAccelDrift: 15.0,
  headingReturnDrift: 2.0,
  maxHeadingDrift: 1.22173, // exact 70 degrees
  // Lateral follow responsiveness (gives authentic curve arc instead of robotic lateral slide)
  lateralGripNormal: 8.8,
  lateralGripDrift: 1.75,
  lateralSlipNormal: 0.92,
  lateralSlipDrift: 0.72,
  driftMinSpeed: 195,
  driftSlipThreshold: 0.06,
  gaugeFillRate: 40,
  gaugeDrainRate: 18,
  turboDurationMin: 0.85,
  turboDurationMax: 2.05,
  turboThreshold: 28,
  // 3 Drift spark charge tiers (seconds held in drift)
  driftTier1Time: 0.55, // Branco / Amarelo
  driftTier2Time: 1.45, // Laranja
  driftTier3Time: 2.5,  // Azul / Ciano
  curbOuterMargin: 14,
  bumpCooldown: 0.45,
} as const;

export const TRAFFIC_STATS: Record<TrafficKind, { hp: number; bounty: number }> = {
  bike: { hp: 35, bounty: 65 },
  car: { hp: 80, bounty: 95 },
  pickup: { hp: 130, bounty: 145 },
  truck: { hp: 260, bounty: 250 },
};

export const LOADING_MESSAGES: string[] = [
  'Aquecendo o motor...',
  'Calibrando pneus de drift...',
  'Carregando arsenal...',
  'Preparando a pista...',
  'Quase pronto!',
];

export const SPEED_TO_KMH = 0.27;

export type GameScreen =
  | 'LOADING'
  | 'SHOWCASE'
  | 'GARAGE'
  | 'MAP'
  | 'SETTINGS'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'DEFEAT';

export type CarId = 'sports' | 'muscle' | 'pickup' | 'rally' | 'tank' | 'proto';

export type BossKind = 'armored_car' | 'convoy_truck' | 'snowplow' | 'attack_heli' | 'alien_ufo';

export type HazardKind = 'oil' | 'sandstorm' | 'ice' | 'puddle' | 'plasma';

export type TrafficKind = 'car' | 'pickup' | 'truck' | 'bike';

export type EnemyKind = 'buggy' | 'interceptor' | 'gunvan';

export type EnemyRole = 'runner' | 'shooter' | 'blocker' | 'chaser';

export type UpgradeKey = 'machineGun' | 'rocket' | 'bumper' | 'engine' | 'armor';

export type UpgradesState = Record<UpgradeKey, number>; // 0..5 stars (applies to ALL cars!)

export interface CarDef {
  id: CarId;
  name: string;
  unlockLevel: number; // 0 = starter, 1..5 = unlocked by beating that level's boss
  unlockLabel: string;
  bodyColor: string;
  shadeColor: string;
  accentColor: string;
  stripeColor: string;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
  abilityDuration: number;
  speedBonus: number;
  armorBonus: number;
  driftBonus: number;
  stats: {
    speed: number;   // 1..5 bars
    drift: number;   // 1..5 bars
    armor: number;   // 1..5 bars
    firepower: number; // 1..5 bars
  };
}

export const CAR_DEFS: CarDef[] = [
  {
    id: 'sports',
    name: 'Esportivo',
    unlockLevel: 0,
    unlockLabel: 'Inicial',
    bodyColor: '#dc2626',
    shadeColor: '#991b1b',
    accentColor: '#f87171',
    stripeColor: '#0f172a',
    abilityName: 'Turbo Extra',
    abilityDesc: 'Impulso imediato de velocidade máxima e fumaça extra',
    abilityCooldown: 8.5,
    abilityDuration: 2.6,
    speedBonus: 18,
    armorBonus: 0,
    driftBonus: 1.16,
    stats: { speed: 4, drift: 5, armor: 2, firepower: 3 },
  },
  {
    id: 'muscle',
    name: 'Muscle',
    unlockLevel: 1,
    unlockLabel: 'Fase 1: Cidade',
    bodyColor: '#ea580c',
    shadeColor: '#9a3412',
    accentColor: '#fdba74',
    stripeColor: '#111827',
    abilityName: 'Investida',
    abilityDesc: 'Arrancada blindada que destrói tudo em que encostar',
    abilityCooldown: 10.0,
    abilityDuration: 2.8,
    speedBonus: 10,
    armorBonus: 25,
    driftBonus: 1.04,
    stats: { speed: 4, drift: 3, armor: 4, firepower: 3 },
  },
  {
    id: 'pickup',
    name: 'Picape',
    unlockLevel: 2,
    unlockLabel: 'Fase 2: Deserto',
    bodyColor: '#0d9488',
    shadeColor: '#115e59',
    accentColor: '#5eead4',
    stripeColor: '#facc15',
    abilityName: 'Escudo',
    abilityDesc: 'Cúpula de energia temporária que bloqueia todo dano',
    abilityCooldown: 12.0,
    abilityDuration: 3.8,
    speedBonus: -10,
    armorBonus: 45,
    driftBonus: 0.94,
    stats: { speed: 3, drift: 2, armor: 5, firepower: 3 },
  },
  {
    id: 'rally',
    name: 'Rally',
    unlockLevel: 3,
    unlockLabel: 'Fase 3: Neve',
    bodyColor: '#2563eb',
    shadeColor: '#1e3a8a',
    accentColor: '#93c5fd',
    stripeColor: '#facc15',
    abilityName: 'Crio',
    abilityDesc: 'Onda glacial que congela inimigos e chefão por 4 s',
    abilityCooldown: 12.5,
    abilityDuration: 4.0,
    speedBonus: 22,
    armorBonus: 15,
    driftBonus: 1.24,
    stats: { speed: 4, drift: 5, armor: 3, firepower: 4 },
  },
  {
    id: 'tank',
    name: 'Tanque',
    unlockLevel: 4,
    unlockLabel: 'Fase 4: Porto',
    bodyColor: '#4d7c0f',
    shadeColor: '#365314',
    accentColor: '#a3e635',
    stripeColor: '#f59e0b',
    abilityName: 'Rajada Leque',
    abilityDesc: 'Dispara um leque explosivo de 5 projéteis pesados',
    abilityCooldown: 7.5,
    abilityDuration: 0.6,
    speedBonus: -22,
    armorBonus: 80,
    driftBonus: 0.85,
    stats: { speed: 2, drift: 2, armor: 5, firepower: 5 },
  },
  {
    id: 'proto',
    name: 'Protótipo',
    unlockLevel: 5,
    unlockLabel: 'Fase 5: Zona Alien',
    bodyColor: '#7c3aed',
    shadeColor: '#4c1d95',
    accentColor: '#c4b5fd',
    stripeColor: '#22d3ee',
    abilityName: 'Câmera Lenta',
    abilityDesc: 'Desacelera inimigos e tiros em 70% por 4,5 segundos',
    abilityCooldown: 13.0,
    abilityDuration: 4.5,
    speedBonus: 42,
    armorBonus: 45,
    driftBonus: 1.28,
    stats: { speed: 5, drift: 5, armor: 4, firepower: 5 },
  },
];

export function getCarDef(id: CarId): CarDef {
  return CAR_DEFS.find((c) => c.id === id) ?? CAR_DEFS[0];
}

export interface LevelDef {
  index: number; // 0..4
  number: number; // 1..5
  name: string;
  subtitle: string;
  distance: number;
  bossTriggerTime: number;
  bossKind: BossKind;
  bossName: string;
  bossHp: number;
  rewardCar: CarId;
  rewardMoney: number;
  hazard: HazardKind;
  gripMultiplier: number; // 1.0 normal, <1 slippery snow/ice
  enemyHpScale: number;
  enemyFireScale: number;
  ambientTint: string;
  mapX: number; // normalized 0..1 on winding campaign map
  mapY: number;
  palette: {
    roadBase: string;
    roadDark: string;
    roadLight: string;
    laneLine: string;
    curbA: string;
    curbB: string;
    sideBase: string;
    sideDark: string;
    sideLight: string;
    fogColor: string;
  };
}

export const LEVEL_DEFS: LevelDef[] = [
  {
    index: 0,
    number: 1,
    name: 'Cidade ao Entardecer',
    subtitle: 'Trânsito urbano, curvas largas e poças de óleo',
    distance: 2100,
    bossTriggerTime: 72,
    bossKind: 'armored_car',
    bossName: 'Carrão Blindado',
    bossHp: 1150,
    rewardCar: 'muscle',
    rewardMoney: 1600,
    hazard: 'oil',
    gripMultiplier: 1.0,
    enemyHpScale: 1.0,
    enemyFireScale: 1.0,
    ambientTint: 'rgba(251, 146, 60, 0.08)',
    mapX: 0.14,
    mapY: 0.72,
    palette: {
      roadBase: '#454c5c',
      roadDark: '#383e4c',
      roadLight: '#565f72',
      laneLine: '#f8f6e8',
      curbA: '#dc2626',
      curbB: '#f8fafc',
      sideBase: '#4d9b37',
      sideDark: '#357424',
      sideLight: '#6cc04a',
      fogColor: 'rgba(251, 146, 60, 0.08)',
    },
  },
  {
    index: 1,
    number: 2,
    name: 'Deserto com Tempestade',
    subtitle: 'Rajadas de vento lateral e tempestade de areia',
    distance: 2450,
    bossTriggerTime: 80,
    bossKind: 'convoy_truck',
    bossName: 'Caminhão-Comboio',
    bossHp: 1600,
    rewardCar: 'pickup',
    rewardMoney: 2200,
    hazard: 'sandstorm',
    gripMultiplier: 0.9,
    enemyHpScale: 1.25,
    enemyFireScale: 1.12,
    ambientTint: 'rgba(217, 119, 6, 0.16)',
    mapX: 0.34,
    mapY: 0.44,
    palette: {
      roadBase: '#575049',
      roadDark: '#443e38',
      roadLight: '#6b6258',
      laneLine: '#fde68a',
      curbA: '#b45309',
      curbB: '#fef3c7',
      sideBase: '#d49a4c',
      sideDark: '#b27a34',
      sideLight: '#e8b96d',
      fogColor: 'rgba(245, 158, 11, 0.22)',
    },
  },
  {
    index: 2,
    number: 3,
    name: 'Neve e Pista Escorregadia',
    subtitle: 'Aderência reduzida, placas de gelo e nevasca',
    distance: 2650,
    bossTriggerTime: 84,
    bossKind: 'snowplow',
    bossName: 'Limpa-Neve Gigante',
    bossHp: 2100,
    rewardCar: 'rally',
    rewardMoney: 2800,
    hazard: 'ice',
    gripMultiplier: 0.56,
    enemyHpScale: 1.45,
    enemyFireScale: 1.22,
    ambientTint: 'rgba(186, 230, 253, 0.12)',
    mapX: 0.53,
    mapY: 0.68,
    palette: {
      roadBase: '#4c5e74',
      roadDark: '#3c4c61',
      roadLight: '#647992',
      laneLine: '#e0f2fe',
      curbA: '#0284c7',
      curbB: '#f8fafc',
      sideBase: '#d8e8f5',
      sideDark: '#adc6dc',
      sideLight: '#f1f7fc',
      fogColor: 'rgba(224, 242, 254, 0.20)',
    },
  },
  {
    index: 3,
    number: 4,
    name: 'Porto Industrial à Noite',
    subtitle: 'Pista escura, poças molhadas e ataque aéreo',
    distance: 2850,
    bossTriggerTime: 88,
    bossKind: 'attack_heli',
    bossName: 'Helicóptero de Ataque',
    bossHp: 2650,
    rewardCar: 'tank',
    rewardMoney: 3500,
    hazard: 'puddle',
    gripMultiplier: 0.84,
    enemyHpScale: 1.65,
    enemyFireScale: 1.32,
    ambientTint: 'rgba(15, 23, 42, 0.28)',
    mapX: 0.72,
    mapY: 0.36,
    palette: {
      roadBase: '#272f3d',
      roadDark: '#1b222e',
      roadLight: '#364154',
      laneLine: '#facc15',
      curbA: '#f59e0b',
      curbB: '#1e293b',
      sideBase: '#334155',
      sideDark: '#1e293b',
      sideLight: '#475569',
      fogColor: 'rgba(56, 189, 248, 0.12)',
    },
  },
  {
    index: 4,
    number: 5,
    name: 'Zona Alienígena',
    subtitle: 'Crateras luminosas, plasma e invasão espacial',
    distance: 3100,
    bossTriggerTime: 94,
    bossKind: 'alien_ufo',
    bossName: 'Nave Extraterrestre',
    bossHp: 3350,
    rewardCar: 'proto',
    rewardMoney: 5000,
    hazard: 'plasma',
    gripMultiplier: 0.92,
    enemyHpScale: 1.9,
    enemyFireScale: 1.44,
    ambientTint: 'rgba(168, 85, 247, 0.16)',
    mapX: 0.88,
    mapY: 0.62,
    palette: {
      roadBase: '#2f2445',
      roadDark: '#231936',
      roadLight: '#423360',
      laneLine: '#22d3ee',
      curbA: '#a855f7',
      curbB: '#22d3ee',
      sideBase: '#3b1e54',
      sideDark: '#241038',
      sideLight: '#582e7d',
      fogColor: 'rgba(34, 211, 238, 0.15)',
    },
  },
];

export interface UpgradeDef {
  key: UpgradeKey;
  label: string;
  prices: number[]; // cost to reach levels 1, 2, 3, 4, 5
  desc: string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'machineGun',
    label: 'Metralhadora',
    prices: [300, 450, 850, 1450, 2400],
    desc: 'Mais dano e cadência no tiro reto automático (vale para todos os carros)',
  },
  {
    key: 'rocket',
    label: 'Foguete',
    prices: [350, 550, 950, 1600, 2600],
    desc: 'Míssil em linha reta mais forte e recarga rápida (tecla F)',
  },
  {
    key: 'bumper',
    label: 'Para-choque',
    prices: [300, 550, 950, 1550, 2400],
    desc: 'Dano de batida maior e menor perda de velocidade ao colidir',
  },
  {
    key: 'engine',
    label: 'Motor',
    prices: [350, 500, 900, 1450, 2300],
    desc: 'Velocidade máxima e aceleração maiores em qualquer veículo',
  },
  {
    key: 'armor',
    label: 'Blindagem',
    prices: [350, 550, 950, 1600, 2500],
    desc: 'Mais vida máxima e redução de dano em todos os carros',
  },
];

export const DEFAULT_UPGRADES: UpgradesState = {
  machineGun: 1,
  rocket: 1,
  bumper: 0,
  engine: 1,
  armor: 1,
};

export const INITIAL_MONEY = 2500;

export function getUpgradePrice(key: UpgradeKey, currentLevel: number): number | null {
  if (currentLevel >= 5) return null;
  const def = UPGRADE_DEFS.find((d) => d.key === key);
  if (!def) return null;
  return def.prices[Math.max(0, Math.min(4, currentLevel))];
}

export function getDerivedStats(upgrades: UpgradesState, carId: CarId = 'sports') {
  const car = getCarDef(carId);
  const maxHp = 100 + Math.max(0, upgrades.armor - 1) * 35 + car.armorBonus;
  const damageReduction = Math.min(0.55, Math.max(0, upgrades.armor - 1) * 0.1 + (car.armorBonus >= 45 ? 0.08 : 0));
  const maxSpeed = PHYSICS.maxSpeed + Math.max(0, upgrades.engine - 1) * 58 + car.speedBonus;
  const accelRate = PHYSICS.accelRate + Math.max(0, upgrades.engine - 1) * 75 + (car.speedBonus > 0 ? 35 : 0);
  const mgDamage = 13 + upgrades.machineGun * 6;
  const mgInterval = Math.max(0.082, 0.22 - upgrades.machineGun * 0.026);
  const mgBarrels = upgrades.machineGun >= 4 ? 2 : 1;
  const rocketDamage = 110 + upgrades.rocket * 48;
  const rocketCooldown = Math.max(1.75, 5.0 - upgrades.rocket * 0.62);
  const rocketRadius = 74 + upgrades.rocket * 15;
  const ramDamage = 22 + upgrades.bumper * 24;
  const ramSlowFactor = Math.min(0.92, 0.64 + upgrades.bumper * 0.06);
  const ramSelfDamageScale = Math.max(0.32, 1 - upgrades.bumper * 0.13);

  return {
    maxHp,
    damageReduction,
    maxSpeed,
    accelRate,
    mgDamage,
    mgInterval,
    mgBarrels,
    rocketDamage,
    rocketCooldown,
    rocketRadius,
    ramDamage,
    ramSlowFactor,
    ramSelfDamageScale,
    driftBonus: car.driftBonus,
    abilityCooldown: car.abilityCooldown,
    abilityDuration: car.abilityDuration,
  };
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 60,
  sfxVolume: 80,
};

export interface HudSnapshot {
  screen: GameScreen;
  loadingProgress: number; // 0..1
  loadingLaunchProgress: number; // 0..1 after reaching 100%
  levelIndex: number; // 0..4
  levelName: string;
  unlockedLevels: number; // 1..5
  unlockedCars: CarId[];
  selectedCar: CarId;
  speedKmh: number;
  hp: number;
  maxHp: number;
  score: number;
  bestScore: number;
  money: number;
  runMoneyEarned: number;
  enemiesDestroyed: number;
  activeDriftPoints: number;
  comboMultiplier: number;
  driftGauge: number;
  driftTier: 0 | 1 | 2 | 3;
  isDrifting: boolean;
  turboActive: boolean;
  turboRatio: number;
  rocketReady: boolean;
  rocketCooldownRatio: number;
  abilityReady: boolean;
  abilityActive: boolean;
  abilityCooldownRatio: number;
  abilityName: string;
  progress: number;
  bestDriftCombo: number;
  turbosUsed: number;
  bumpsCount: number;
  elapsedTime: number;
  bossWarning: boolean;
  bossActive: boolean;
  bossName: string;
  bossPhase: 1 | 2;
  bossHp: number;
  bossMaxHp: number;
  bossDefeated: boolean;
  rewardCarUnlocked: CarId | null;
  upgrades: UpgradesState;
}
