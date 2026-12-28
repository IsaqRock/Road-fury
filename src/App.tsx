import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CAR_DEFS,
  CarId,
  DEFAULT_SETTINGS,
  DEFAULT_UPGRADES,
  GameScreen,
  GameSettings,
  getCarDef,
  getUpgradePrice,
  HudSnapshot,
  INITIAL_MONEY,
  LEVEL_DEFS,
  LOADING_MESSAGES,
  UPGRADE_DEFS,
  UpgradeKey,
} from './game/constants';
import { loadSavedSettings, RoadFuryEngine, saveSettings } from './game/engine';
import { getSpriteSheet } from './game/sprites';
import { renderLoadingTireScene, renderSunsetCityScene } from './game/scenes';
import { renderWorkshopScene, WorkshopFx } from './game/workshop';

const LOGO_URL = '/assets/aistudio/MINHA_LOGO_DE_JOGOS_FUNDO_TRASPARENTE_ac0e36c7.png';

const INITIAL_HUD: HudSnapshot = {
  screen: 'LOADING',
  loadingProgress: 0,
  loadingLaunchProgress: 0,
  levelIndex: 0,
  levelName: LEVEL_DEFS[0].name,
  unlockedLevels: 1,
  unlockedCars: ['sports'],
  selectedCar: 'sports',
  speedKmh: 0,
  hp: 100,
  maxHp: 100,
  score: 0,
  bestScore: 0,
  money: INITIAL_MONEY,
  runMoneyEarned: 0,
  enemiesDestroyed: 0,
  activeDriftPoints: 0,
  comboMultiplier: 1,
  driftGauge: 0,
  driftTier: 0,
  isDrifting: false,
  turboActive: false,
  turboRatio: 0,
  rocketReady: true,
  rocketCooldownRatio: 1,
  abilityReady: true,
  abilityActive: false,
  abilityCooldownRatio: 1,
  abilityName: CAR_DEFS[0].abilityName,
  progress: 0,
  bestDriftCombo: 0,
  turbosUsed: 0,
  bumpsCount: 0,
  elapsedTime: 0,
  bossWarning: false,
  bossActive: false,
  bossName: LEVEL_DEFS[0].bossName,
  bossPhase: 1,
  bossHp: LEVEL_DEFS[0].bossHp,
  bossMaxHp: LEVEL_DEFS[0].bossHp,
  bossDefeated: false,
  rewardCarUnlocked: null,
  upgrades: { ...DEFAULT_UPGRADES },
};

const SEGMENT_COUNT = 20;

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const RACE_LIGHT_COLORS: Array<{ on: string; glow: string }> = [
  { on: '#ef4444', glow: '0 0 18px #ef4444, inset 0 4px 0 #fecaca, inset 0 -4px 0 #991b1b, 0 4px 0 #050811' },
  { on: '#ef4444', glow: '0 0 18px #ef4444, inset 0 4px 0 #fecaca, inset 0 -4px 0 #991b1b, 0 4px 0 #050811' },
  { on: '#facc15', glow: '0 0 18px #facc15, inset 0 4px 0 #fef9c3, inset 0 -4px 0 #a16207, 0 4px 0 #050811' },
  { on: '#facc15', glow: '0 0 18px #facc15, inset 0 4px 0 #fef9c3, inset 0 -4px 0 #a16207, 0 4px 0 #050811' },
  { on: '#22c55e', glow: '0 0 20px #22c55e, inset 0 4px 0 #bbf7d0, inset 0 -4px 0 #14532d, 0 4px 0 #050811' },
  { on: '#22c55e', glow: '0 0 20px #22c55e, inset 0 4px 0 #bbf7d0, inset 0 -4px 0 #14532d, 0 4px 0 #050811' },
  { on: '#22c55e', glow: '0 0 20px #22c55e, inset 0 4px 0 #bbf7d0, inset 0 -4px 0 #14532d, 0 4px 0 #050811' },
];
const ALL_GREEN_GLOW = '0 0 24px #4ade80, inset 0 4px 0 #dcfce7, inset 0 -4px 0 #14532d, 0 4px 0 #050811';

const DRIFT_TIER_META: Record<0 | 1 | 2 | 3, { label: string; color: string; bg: string }> = {
  0: { label: 'Drift', color: '#f8fafc', bg: '#f8fafc' },
  1: { label: 'Faísca Nv.1', color: '#fef08a', bg: '#facc15' },
  2: { label: 'Faísca Nv.2', color: '#fdba74', bg: '#f97316' },
  3: { label: 'Faísca Nv.3', color: '#67e8f9', bg: '#06b6d4' },
};

function BrandLogo({ className }: { className: string }) {
  return (
    <img
      src={LOGO_URL}
      alt="IsaqRock"
      className={['pixel-art object-contain select-none pointer-events-none shrink-0', className].join(' ')}
    />
  );
}

function KeyCap({ children, wide = false }: { children: string; wide?: boolean }) {
  return <span className={['px-keycap', wide ? 'px-keycap-wide' : ''].join(' ')}>{children}</span>;
}

// Thin, sleek, integrated footer with crisp untouched PNG logo and exact credit text
function BrandFooter() {
  return (
    <footer className="shrink-0 relative z-20 w-full h-8 flex items-center justify-center gap-2 border-t border-white/15 bg-[#060a14]/72 px-4">
      <BrandLogo className="h-5 w-5" />
      <span className="text-[11px] sm:text-xs font-bold tracking-wider text-slate-200 leading-none">
        Desenvolvido por IsaqRock
      </span>
    </footer>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5 leading-none">
      <span className="text-[10px] font-bold uppercase text-slate-300 w-12 shrink-0">{label}</span>
      <div className="flex gap-0.5 flex-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-2 flex-1 border border-[#050811]"
            style={{ backgroundColor: i < value ? color : '#1e293b' }}
          />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sunsetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workshopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const engineRef = useRef<RoadFuryEngine | null>(null);
  const workshopFxRef = useRef<WorkshopFx>({ upgradeFlash: 0, mechanicCheer: 0 });
  const sprites = useMemo(() => getSpriteSheet(), []);

  useEffect(() => {
    const img = new Image();
    img.src = LOGO_URL;
    logoImgRef.current = img;
  }, []);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      return loadSavedSettings();
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  });
  const [settingsReturnScreen, setSettingsReturnScreen] = useState<'SHOWCASE' | 'PAUSED'>('SHOWCASE');
  const [focusIdx, setFocusIdx] = useState(0);
  const [selectedUpgradeIdx, setSelectedUpgradeIdx] = useState(0);
  const [previewCarIdx, setPreviewCarIdx] = useState(0);
  const [selectedMapIdx, setSelectedMapIdx] = useState(0);
  const [garageFeedback, setGarageFeedback] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);

  const hudRef = useRef(hud);
  const settingsRef = useRef(settings);
  const focusIdxRef = useRef(focusIdx);
  const selectedUpgradeIdxRef = useRef(selectedUpgradeIdx);
  const settingsReturnRef = useRef(settingsReturnScreen);
  const previewCarIdxRef = useRef(previewCarIdx);
  const selectedMapIdxRef = useRef(selectedMapIdx);

  hudRef.current = hud;
  settingsRef.current = settings;
  focusIdxRef.current = focusIdx;
  selectedUpgradeIdxRef.current = selectedUpgradeIdx;
  settingsReturnRef.current = settingsReturnScreen;
  previewCarIdxRef.current = previewCarIdx;
  selectedMapIdxRef.current = selectedMapIdx;

  // Keep previewCarIdx synced with selectedCar when entering Garage
  useEffect(() => {
    if (hud.screen === 'GARAGE') {
      const idx = CAR_DEFS.findIndex((c) => c.id === hud.selectedCar);
      if (idx >= 0) setPreviewCarIdx(idx);
    } else if (hud.screen === 'MAP') {
      setSelectedMapIdx(Math.min(hud.unlockedLevels - 1, Math.max(0, hud.levelIndex)));
    }
  }, [hud.screen, hud.selectedCar, hud.unlockedLevels, hud.levelIndex]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      engineRef.current?.setSettings(next);
      return next;
    });
  }, []);

  const toggleAudioMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const navigateTo = useCallback((next: GameScreen, resetFocus = 0) => {
    engineRef.current?.playUiConfirm();
    engineRef.current?.setScreen(next);
    setGarageFeedback(null);
    setFocusIdx(resetFocus);
  }, []);

  const handleOpenSettings = useCallback(
    (from: 'SHOWCASE' | 'PAUSED') => {
      setSettingsReturnScreen(from);
      navigateTo('SETTINGS', 0);
    },
    [navigateTo]
  );

  const handleStartLevel = useCallback((levelIdx?: number) => {
    setGarageFeedback(null);
    setFocusIdx(0);
    engineRef.current?.startGame(levelIdx);
  }, []);

  const handleReturnToShowcase = useCallback(() => {
    setGarageFeedback(null);
    setFocusIdx(0);
    engineRef.current?.playUiConfirm();
    engineRef.current?.returnToShowcase();
  }, []);

  const handleSwitchPreviewCar = useCallback((dir: -1 | 1) => {
    engineRef.current?.playUiSelect();
    setGarageFeedback(null);
    setPreviewCarIdx((prev) => (prev + dir + CAR_DEFS.length) % CAR_DEFS.length);
  }, []);

  const handleEquipCar = useCallback((carId: CarId) => {
    const ok = engineRef.current?.selectCar(carId);
    if (ok) {
      const def = getCarDef(carId);
      setGarageFeedback(`${def.name} equipado!`);
    } else {
      const def = getCarDef(carId);
      setGarageFeedback(`Bloqueado — vença ${def.unlockLabel}`);
    }
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey, label: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const currentLevel = hudRef.current.upgrades[key];
    const price = getUpgradePrice(key, currentLevel);
    if (price === null) {
      setGarageFeedback(`${label} já está no nível máximo!`);
      return;
    }
    const ok = engine.buyUpgrade(key);
    if (ok) {
      workshopFxRef.current.upgradeFlash = 1.0;
      workshopFxRef.current.mechanicCheer = 1.1;
      setGarageFeedback(`${label} melhorada para ${currentLevel + 1}/5 (todos os carros)!`);
    } else {
      setGarageFeedback(`Dinheiro insuficiente ($${price.toLocaleString('pt-BR')})`);
    }
  }, []);

  // Main game canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RoadFuryEngine(canvas, settingsRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    const handleResize = () => engine.resizeViewport();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  // Loading Screen loop (night highway + fast tire + stationary logo hubcap)
  useEffect(() => {
    if (hud.screen !== 'LOADING') return;
    const lCanvas = loadingCanvasRef.current;
    if (!lCanvas) return;
    const ctx = lCanvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const rect = lCanvas.parentElement?.getBoundingClientRect();
      const vw = rect ? rect.width : window.innerWidth;
      const vh = rect ? rect.height : window.innerHeight;
      const aspect = Math.max(0.55, vw / Math.max(1, vh));
      const h = 540;
      const w = Math.max(480, Math.round((h * aspect) / 2) * 2);
      if (lCanvas.width !== w || lCanvas.height !== h) {
        lCanvas.width = w;
        lCanvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      elapsed += dt;
      syncSize();
      const carSprite = sprites.cars[hudRef.current.selectedCar]?.sprite ?? sprites.cars.sports.sprite;
      renderLoadingTireScene(
        ctx,
        lCanvas.width,
        lCanvas.height,
        elapsed,
        hudRef.current.loadingProgress,
        hudRef.current.loadingLaunchProgress,
        carSprite,
        logoImgRef.current
      );
      rafId = window.requestAnimationFrame(tick);
    };

    syncSize();
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hud.screen, sprites]);

  // Initial (Showcase) Sunset City loop featuring selected car + spark shower
  useEffect(() => {
    if (hud.screen !== 'SHOWCASE' && hud.screen !== 'SETTINGS') return;
    if (hud.screen === 'SETTINGS' && settingsReturnScreen !== 'SHOWCASE') return;
    const sCanvas = sunsetCanvasRef.current;
    if (!sCanvas) return;
    const ctx = sCanvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const aspect = Math.max(0.55, window.innerWidth / Math.max(1, window.innerHeight));
      const h = 540;
      const w = Math.max(480, Math.round((h * aspect) / 2) * 2);
      if (sCanvas.width !== w || sCanvas.height !== h) {
        sCanvas.width = w;
        sCanvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      elapsed += dt;
      syncSize();
      const curCar = hudRef.current.selectedCar;
      const def = getCarDef(curCar);
      const carSprite = sprites.cars[curCar]?.sprite ?? sprites.cars.sports.sprite;
      renderSunsetCityScene(ctx, sCanvas.width, sCanvas.height, elapsed, carSprite, def.accentColor);
      rafId = window.requestAnimationFrame(tick);
    };

    syncSize();
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hud.screen, settingsReturnScreen, sprites]);

  // Workshop Garage loop (3/4 car view, car switcher, locked silhouette)
  useEffect(() => {
    if (hud.screen !== 'GARAGE') return;
    const wsCanvas = workshopCanvasRef.current;
    if (!wsCanvas) return;
    const ctx = wsCanvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const rect = wsCanvas.parentElement?.getBoundingClientRect();
      const vw = Math.max(320, rect ? rect.width : window.innerWidth);
      const vh = Math.max(180, rect ? rect.height : window.innerHeight * 0.65);
      const aspect = Math.max(0.6, vw / vh);
      const h = 420;
      const w = Math.max(560, Math.round((h * aspect) / 2) * 2);
      if (wsCanvas.width !== w || wsCanvas.height !== h) {
        wsCanvas.width = w;
        wsCanvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      elapsed += dt;
      syncSize();

      const fx = workshopFxRef.current;
      if (fx.upgradeFlash > 0) fx.upgradeFlash = Math.max(0, fx.upgradeFlash - dt * 2.4);
      if (fx.mechanicCheer > 0) fx.mechanicCheer = Math.max(0, fx.mechanicCheer - dt);

      const pDef = CAR_DEFS[previewCarIdxRef.current] ?? CAR_DEFS[0];
      const locked = !hudRef.current.unlockedCars.includes(pDef.id);
      renderWorkshopScene(ctx, wsCanvas.width, wsCanvas.height, elapsed, hudRef.current.upgrades, fx, pDef.id, locked);
      rafId = window.requestAnimationFrame(tick);
    };

    syncSize();
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hud.screen]);

  // Keyboard navigation across all screens
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const scr = hudRef.current.screen;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (scr === 'LOADING') return;

      if (scr === 'PLAYING') {
        if (e.code === 'Escape' && !e.repeat) {
          engine.playUiSelect();
          engine.setScreen('PAUSED');
          setFocusIdx(0);
          return;
        }
        engine.setGameplayKey(e.code, true);
        return;
      }

      if (e.repeat && ['Enter', 'Space', 'Escape', 'KeyJ', 'KeyM'].includes(e.code)) return;

      const isUp = e.code === 'ArrowUp' || e.code === 'KeyW';
      const isDown = e.code === 'ArrowDown' || e.code === 'KeyS';
      const isLeft = e.code === 'ArrowLeft' || e.code === 'KeyA';
      const isRight = e.code === 'ArrowRight' || e.code === 'KeyD';
      const isConfirm = e.code === 'Enter' || e.code === 'Space';
      const isBack = e.code === 'Escape';

      if (scr === 'SHOWCASE') {
        if (isUp) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 2) % 3);
        } else if (isDown) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 1) % 3);
        } else if (isConfirm) {
          const i = focusIdxRef.current;
          if (i === 0) navigateTo('GARAGE', 0);
          else if (i === 1) handleOpenSettings('SHOWCASE');
          else toggleAudioMute();
        }
        return;
      }

      if (scr === 'GARAGE') {
        if (isLeft) {
          engine.playUiSelect();
          setGarageFeedback(null);
          setSelectedUpgradeIdx((i) => (i + UPGRADE_DEFS.length - 1) % UPGRADE_DEFS.length);
        } else if (isRight) {
          engine.playUiSelect();
          setGarageFeedback(null);
          setSelectedUpgradeIdx((i) => (i + 1) % UPGRADE_DEFS.length);
        } else if (e.code === 'KeyQ') {
          handleSwitchPreviewCar(-1);
        } else if (e.code === 'KeyE') {
          handleSwitchPreviewCar(1);
        } else if (isConfirm) {
          const def = UPGRADE_DEFS[selectedUpgradeIdxRef.current];
          handleBuyUpgrade(def.key, def.label);
        } else if (e.code === 'KeyM' || e.code === 'KeyJ') {
          navigateTo('MAP', 0);
        } else if (isBack) {
          handleReturnToShowcase();
        }
        return;
      }

      if (scr === 'MAP') {
        if (isLeft || isUp) {
          engine.playUiSelect();
          setSelectedMapIdx((i) => (i + LEVEL_DEFS.length - 1) % LEVEL_DEFS.length);
        } else if (isRight || isDown) {
          engine.playUiSelect();
          setSelectedMapIdx((i) => (i + 1) % LEVEL_DEFS.length);
        } else if (isConfirm || e.code === 'KeyJ') {
          const lvl = selectedMapIdxRef.current;
          if (lvl + 1 <= hudRef.current.unlockedLevels) {
            handleStartLevel(lvl);
          }
        } else if (isBack) {
          navigateTo('GARAGE', 0);
        }
        return;
      }

      if (scr === 'PAUSED') {
        if (isUp) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 2) % 3);
        } else if (isDown) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 1) % 3);
        } else if (isConfirm) {
          const i = focusIdxRef.current;
          if (i === 0) navigateTo('PLAYING', 0);
          else if (i === 1) handleOpenSettings('PAUSED');
          else handleReturnToShowcase();
        } else if (isBack) {
          navigateTo('PLAYING', 0);
        }
        return;
      }

      if (scr === 'SETTINGS') {
        const ret = settingsReturnRef.current;
        if (isUp) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 2) % 3);
        } else if (isDown) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 1) % 3);
        } else if (isLeft || isRight) {
          const delta = isRight ? 10 : -10;
          const i = focusIdxRef.current;
          if (i === 0) {
            engine.playUiSelect();
            updateSettings({ musicVolume: Math.max(0, Math.min(100, settingsRef.current.musicVolume + delta)) });
          } else if (i === 1) {
            engine.playUiSelect();
            updateSettings({ sfxVolume: Math.max(0, Math.min(100, settingsRef.current.sfxVolume + delta)) });
          }
        } else if (isConfirm && focusIdxRef.current === 2) {
          navigateTo(ret, 1);
        } else if (isBack) {
          navigateTo(ret, 1);
        }
        return;
      }

      if (scr === 'VICTORY' || scr === 'DEFEAT') {
        if (isUp || isDown || isLeft || isRight) {
          engine.playUiSelect();
          setFocusIdx((i) => (i + 1) % 3);
        } else if (isConfirm) {
          const i = focusIdxRef.current;
          if (scr === 'VICTORY' && i === 0) {
            const nextLvl = Math.min(LEVEL_DEFS.length - 1, hudRef.current.levelIndex + 1);
            handleStartLevel(nextLvl);
          } else if (i === 0) {
            handleStartLevel(hudRef.current.levelIndex);
          } else if (i === 1) {
            navigateTo('MAP', 0);
          } else {
            navigateTo('GARAGE', 0);
          }
        } else if (isBack) {
          navigateTo('GARAGE', 0);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setGameplayKey(e.code, false);
    };

    const handleBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    handleBuyUpgrade,
    handleOpenSettings,
    handleReturnToShowcase,
    handleStartLevel,
    handleSwitchPreviewCar,
    navigateTo,
    toggleAudioMute,
    updateSettings,
  ]);

  const filledSegments = Math.min(SEGMENT_COUNT, Math.floor(hud.progress * SEGMENT_COUNT));
  const activeSegment = hud.progress < 1 ? filledSegments : -1;
  const gaugePercent = hud.turboActive ? Math.round(hud.turboRatio * 100) : hud.driftGauge;
  const hpRatio = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const bossHpRatio = Math.max(0, Math.min(1, hud.bossHp / Math.max(1, hud.bossMaxHp)));
  const loadPct = Math.round(hud.loadingProgress * 100);
  const loadingMsgIdx = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor(hud.loadingProgress * LOADING_MESSAGES.length)
  );
  const loadingMessage = LOADING_MESSAGES[loadingMsgIdx];
  const activeUpgradeDef = UPGRADE_DEFS[selectedUpgradeIdx];
  const previewCarDef = CAR_DEFS[previewCarIdx] ?? CAR_DEFS[0];
  const previewCarUnlocked = hud.unlockedCars.includes(previewCarDef.id);
  const previewCarEquipped = hud.selectedCar === previewCarDef.id;
  const activeMapLevel = LEVEL_DEFS[selectedMapIdx] ?? LEVEL_DEFS[0];
  const mapLevelUnlocked = activeMapLevel.number <= hud.unlockedLevels;
  const rewardCarDef = hud.rewardCarUnlocked ? getCarDef(hud.rewardCarUnlocked) : null;
  const driftTierInfo = DRIFT_TIER_META[hud.driftTier];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#10203a]">
      {/* Main road/gameplay pixel canvas */}
      <canvas ref={canvasRef} className="pixel-art block h-full w-full" />

      {/* Sunset City pixel-art backdrop behind Initial screen & its Settings modal */}
      {(hud.screen === 'SHOWCASE' || (hud.screen === 'SETTINGS' && settingsReturnScreen === 'SHOWCASE')) && (
        <canvas ref={sunsetCanvasRef} className="pixel-art absolute inset-0 z-[1] block h-full w-full" />
      )}

      {/* ====================================================================
          TELA 1: CARREGAMENTO (Estrada noturna + pneu rápido + logo parada na calota + 7 faróis)
         ==================================================================== */}
      {hud.screen === 'LOADING' && (
        <div className="absolute inset-0 z-40 flex flex-col justify-between bg-[#060a14] overflow-hidden" aria-live="polite">
          <canvas ref={loadingCanvasRef} className="pixel-art absolute inset-0 block h-full w-full" />

          <div className="relative z-10 flex flex-col items-center pt-5 sm:pt-7 px-4">
            <h1 className="text-5xl sm:text-7xl font-bold leading-[0.88] tracking-tight">
              <span className="px-title-metal">ROAD</span>{' '}
              <span className="px-title-gold">FURY</span>
            </h1>
          </div>

          <div className="relative z-10 w-full flex flex-col items-center gap-2 pb-4 sm:pb-6 px-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="px-text-white text-sm sm:text-base font-bold tracking-wide">
                {hud.loadingLaunchProgress > 0 ? 'LARGADA!' : loadingMessage}
              </span>
              <span className="px-text-yellow text-2xl sm:text-3xl font-bold tabular-nums">{loadPct}%</span>
            </div>

            <div
              className="px-gantry flex items-center justify-center gap-2 sm:gap-3.5 px-5 sm:px-7 py-3 sm:py-3.5"
              role="progressbar"
              aria-label="Carregando o jogo"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loadPct}
            >
              {RACE_LIGHT_COLORS.map((light, i) => {
                const allGreen = hud.loadingProgress >= 0.999 || hud.loadingLaunchProgress > 0;
                const lit = allGreen || hud.loadingProgress >= (i + 1) / RACE_LIGHT_COLORS.length;
                const bg = allGreen ? '#22c55e' : lit ? light.on : '#1e2736';
                const shadow = allGreen ? ALL_GREEN_GLOW : lit ? light.glow : undefined;
                return (
                  <div key={i} className="px-light-socket">
                    <div
                      className="px-race-light h-8 w-8 sm:h-11 sm:w-11"
                      style={{ backgroundColor: bg, boxShadow: shadow }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TELA 2: INICIAL (Cidade ao pôr do sol + carro selecionado + faíscas + botões metálicos)
         ==================================================================== */}
      {hud.screen === 'SHOWCASE' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#120b24]/38 via-transparent to-[#060a14]/50">
          <div className="shrink-0 flex items-start justify-between p-3 sm:p-5">
            <button
              type="button"
              data-selected={focusIdx === 1}
              aria-label="Configurações"
              onMouseEnter={() => {
                if (focusIdx !== 1) {
                  setFocusIdx(1);
                  engineRef.current?.playUiSelect();
                }
              }}
              onClick={() => handleOpenSettings('SHOWCASE')}
              className="px-btn px-btn-blue gap-2 px-3.5 py-2 text-sm sm:text-base font-bold"
            >
              <img src={sprites.icons.settings} alt="" className="pixel-art h-6 w-6 sm:h-7 sm:w-7" />
              <span className="hidden sm:inline">Configurações</span>
            </button>

            <button
              type="button"
              data-selected={focusIdx === 2}
              aria-label={audioMuted ? 'Ativar áudio' : 'Silenciar áudio'}
              onMouseEnter={() => {
                if (focusIdx !== 2) {
                  setFocusIdx(2);
                  engineRef.current?.playUiSelect();
                }
              }}
              onClick={toggleAudioMute}
              className={['px-btn gap-2 px-3.5 py-2 text-sm sm:text-base font-bold', audioMuted ? 'px-btn-red' : 'px-btn-blue'].join(' ')}
            >
              <img
                src={audioMuted ? sprites.icons.audioOff : sprites.icons.audioOn}
                alt=""
                className="pixel-art h-6 w-6 sm:h-7 sm:w-7"
              />
              <span className="hidden sm:inline">{audioMuted ? 'Mudo' : 'Áudio'}</span>
            </button>
          </div>

          <div className="flex flex-1 min-h-0 flex-col items-center justify-between px-4 pb-5 sm:pb-7 pt-1 sm:pt-2">
            <div className="flex flex-col items-center text-center">
              <h1 className="text-6xl sm:text-8xl md:text-9xl font-bold leading-[0.84] tracking-wider select-none">
                <span className="px-title-metal">ROAD</span>
                <span className="block sm:inline sm:ml-4 px-title-gold">FURY</span>
              </h1>
            </div>

            <nav aria-label="Menu inicial" className="flex w-full max-w-[350px] flex-col items-center">
              <button
                type="button"
                data-selected={focusIdx === 0}
                onMouseEnter={() => {
                  if (focusIdx !== 0) {
                    setFocusIdx(0);
                    engineRef.current?.playUiSelect();
                  }
                }}
                onClick={() => navigateTo('GARAGE', 0)}
                className="px-btn px-btn-yellow w-full gap-3 py-3.5 sm:py-4 text-3xl sm:text-4xl font-bold tracking-wider"
              >
                <img src={sprites.icons.garage} alt="" className="pixel-art h-9 w-9 sm:h-10 sm:w-10 shrink-0" />
                <span>Garagem</span>
              </button>
            </nav>
          </div>

          <BrandFooter />
        </div>
      )}

      {/* ====================================================================
          TELA 3: GARAGEM OFICINA (Carro 3/4 + troca entre 6 carros + melhorias globais + botão Mapa!)
         ==================================================================== */}
      {hud.screen === 'GARAGE' && (
        <div className="absolute inset-0 z-30 flex flex-col h-full w-full overflow-hidden bg-[#181e29]">
          <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#1d222d]">
            <canvas ref={workshopCanvasRef} className="pixel-art block h-full w-full" />

            {/* Top Bar */}
            <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 sm:gap-3 px-3 pt-2 sm:px-5 sm:pt-3">
              <button
                type="button"
                onClick={handleReturnToShowcase}
                className="px-btn px-btn-red gap-2 px-4 py-1.5 sm:px-5 sm:py-2 text-sm sm:text-lg font-bold shrink-0"
              >
                <img src={sprites.icons.back} alt="" className="pixel-art h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                <span>Voltar</span>
              </button>

              <div className="px-panel flex-1 max-w-[540px] px-3 py-1 sm:px-4 sm:py-1.5 text-center min-w-0">
                <div className="flex items-center justify-center gap-2 leading-none">
                  <span className="px-text-yellow text-xs sm:text-sm font-bold uppercase tracking-wide">
                    {activeUpgradeDef.label}
                  </span>
                  <span className="text-[11px] font-bold text-slate-300 tabular-nums">
                    {hud.upgrades[activeUpgradeDef.key]}/5
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs font-bold text-white leading-tight truncate mt-0.5">
                  {garageFeedback ?? activeUpgradeDef.desc}
                </p>
              </div>

              <div className="flex items-center gap-2 bg-[#0a1020]/92 px-3 py-1.5 sm:px-4 sm:py-2 border-4 border-[#0a1020] shadow-[inset_0_3px_0_#254680,0_4px_0_#050811] shrink-0">
                <img src={sprites.icons.coin} alt="Dinheiro" className="pixel-art h-6 w-6 sm:h-7 sm:w-7" />
                <span className="px-text-yellow text-lg sm:text-2xl font-bold tabular-nums">
                  ${hud.money.toLocaleString('pt-BR')}
                </span>
              </div>
            </div>

            {/* Car Switcher Left / Right Arrows flanking the 3/4 workshop car */}
            <button
              type="button"
              aria-label="Carro anterior"
              onClick={() => handleSwitchPreviewCar(-1)}
              className="px-btn px-btn-blue absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 sm:h-12 sm:w-12 p-1"
            >
              <img src={sprites.icons.arrowLeft} alt="" className="pixel-art h-7 w-7" />
            </button>

            <button
              type="button"
              aria-label="Próximo carro"
              onClick={() => handleSwitchPreviewCar(1)}
              className="px-btn px-btn-blue absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 h-11 w-11 sm:h-12 sm:w-12 p-1"
            >
              <img src={sprites.icons.arrowRight} alt="" className="pixel-art h-7 w-7" />
            </button>

            {/* Selected Car Info Card */}
            <div className="absolute right-14 sm:right-18 bottom-3 z-10 w-[210px] sm:w-[250px] border-3 border-[#0a1020] bg-[#0a1222]/92 p-2.5 shadow-[inset_0_2px_0_#334155,0_4px_0_#050811]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="px-text-yellow text-sm sm:text-base font-bold uppercase truncate">
                  {previewCarDef.name}
                </span>
                <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                  {previewCarIdx + 1}/{CAR_DEFS.length}
                </span>
              </div>

              <div className="space-y-1 mb-2">
                <StatBar label="Vel." value={previewCarDef.stats.speed} color="#38bdf8" />
                <StatBar label="Drift" value={previewCarDef.stats.drift} color="#facc15" />
                <StatBar label="Blind." value={previewCarDef.stats.armor} color="#4ade80" />
                <StatBar label="Fogo" value={previewCarDef.stats.firepower} color="#f97316" />
              </div>

              <div className="border-t border-white/10 pt-1.5 mb-2 leading-tight">
                <div className="flex items-center gap-1">
                  <img src={sprites.icons.ability} alt="" className="pixel-art h-4 w-4 shrink-0" />
                  <span className="text-[11px] font-bold text-[#67e8f9] uppercase">
                    [E] {previewCarDef.abilityName}
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 mt-0.5 line-clamp-2">{previewCarDef.abilityDesc}</p>
              </div>

              {previewCarUnlocked ? (
                <button
                  type="button"
                  onClick={() => handleEquipCar(previewCarDef.id)}
                  disabled={previewCarEquipped}
                  className={[
                    'px-btn w-full py-1.5 text-xs font-bold uppercase',
                    previewCarEquipped ? 'px-btn-green opacity-95 cursor-default' : 'px-btn-yellow',
                  ].join(' ')}
                >
                  {previewCarEquipped ? 'Equipado' : 'Equipar'}
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 border-2 border-[#050811] bg-[#1e293b] py-1.5 px-2">
                  <img src={sprites.icons.lock} alt="" className="pixel-art h-4 w-4 shrink-0" />
                  <span className="text-[10px] font-bold text-slate-300 uppercase truncate">
                    Vença {previewCarDef.unlockLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Solid Floor Dock: 5 global upgrade cards + Mapa / Jogar button */}
          <div className="shrink-0 relative z-10 border-t-4 border-[#060a14] bg-gradient-to-b from-[#111d34] to-[#0a1222] px-3 py-2 sm:px-5 sm:py-2.5 shadow-[inset_0_2px_0_#475569]">
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3.5 max-w-[1320px] mx-auto">
              <div className="flex flex-1 flex-wrap sm:flex-nowrap items-stretch justify-center lg:justify-start gap-2 sm:gap-2.5">
                {UPGRADE_DEFS.map((def, idx) => {
                  const level = hud.upgrades[def.key];
                  const price = getUpgradePrice(def.key, level);
                  const maxed = price === null;
                  const affordable = !maxed && hud.money >= price;
                  const selected = selectedUpgradeIdx === idx;

                  return (
                    <button
                      key={def.key}
                      type="button"
                      data-selected={selected}
                      data-affordable={affordable}
                      data-maxed={maxed}
                      aria-label={`Melhorar ${def.label}`}
                      onMouseEnter={() => {
                        if (selectedUpgradeIdx !== idx) {
                          setSelectedUpgradeIdx(idx);
                          setGarageFeedback(null);
                          engineRef.current?.playUiSelect();
                        }
                      }}
                      onClick={() => {
                        setSelectedUpgradeIdx(idx);
                        handleBuyUpgrade(def.key, def.label);
                      }}
                      className="px-upgrade-card flex-1 sm:flex-none gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 min-w-[96px] sm:min-w-[126px]"
                    >
                      <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border-2 border-[#060a14] bg-[#0a1222] shadow-[inset_0_2px_0_#1e293b]">
                        <img
                          src={sprites.icons[def.key]}
                          alt={def.label}
                          className="pixel-art h-9 w-9 sm:h-10 sm:w-10"
                        />
                      </div>
                      <span className="px-text-white text-[10px] sm:text-[11px] font-bold uppercase leading-none whitespace-nowrap">
                        {def.label}
                      </span>
                      <div className="flex items-center gap-0.5" aria-label={`${level} de 5 estrelas`}>
                        {Array.from({ length: 5 }).map((_, starIdx) => (
                          <img
                            key={starIdx}
                            src={starIdx < level ? sprites.icons.starFull : sprites.icons.starEmpty}
                            alt=""
                            className="pixel-art h-3.5 w-3.5"
                          />
                        ))}
                      </div>
                      <span
                        className={[
                          'text-[11px] sm:text-xs font-bold tabular-nums leading-none',
                          maxed ? 'px-text-yellow' : affordable ? 'text-[#4ade80]' : 'text-[#ef4444]',
                        ].join(' ')}
                        style={!maxed ? { textShadow: '0 2px 0 #050811' } : undefined}
                      >
                        {maxed ? 'MÁX' : `$${price.toLocaleString('pt-BR')}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => navigateTo('MAP', 0)}
                className="px-btn px-btn-green w-full sm:w-auto gap-2.5 px-6 sm:px-9 py-3.5 sm:py-4 text-xl sm:text-2xl font-bold shrink-0 self-stretch sm:self-center"
              >
                <img src={sprites.icons.map} alt="" className="pixel-art h-7 w-7 shrink-0" />
                <span>Mapa</span>
              </button>
            </div>
          </div>

          <BrandFooter />
        </div>
      )}

      {/* ====================================================================
          TELA 3.5: MAPA DE FASES INTERATIVO (5 fases com rota sinuosa, chefões e recompensas)
         ==================================================================== */}
      {hud.screen === 'MAP' && (
        <div className="absolute inset-0 z-30 flex flex-col h-full w-full overflow-hidden bg-[#0c1424]">
          <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b-4 border-[#060a14] bg-[#0a1222]">
            <button
              type="button"
              onClick={() => navigateTo('GARAGE', 0)}
              className="px-btn px-btn-red gap-2 px-4 py-2 text-sm sm:text-base font-bold"
            >
              <img src={sprites.icons.back} alt="" className="pixel-art h-5 w-5" />
              <span>Garagem</span>
            </button>

            <h2 className="px-text-yellow text-xl sm:text-3xl font-bold uppercase tracking-wider text-center">
              Mapa da Campanha
            </h2>

            <div className="flex items-center gap-2 bg-[#0f1d38] px-3 py-1.5 border-3 border-[#050811]">
              <img src={sprites.icons.coin} alt="" className="pixel-art h-5 w-5" />
              <span className="px-text-yellow text-base sm:text-lg font-bold tabular-nums">
                ${hud.money.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#1e3a5f_0%,#0e192e_55%,#070c17_100%)]">
            <svg
              className="absolute inset-0 h-full w-full pointer-events-none"
              viewBox="0 0 1000 600"
              preserveAspectRatio="none"
            >
              <path
                d={LEVEL_DEFS.map((l, i) => `${i === 0 ? 'M' : 'L'} ${l.mapX * 1000} ${l.mapY * 600}`).join(' ')}
                fill="none"
                stroke="#050811"
                strokeWidth="22"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={LEVEL_DEFS.map((l, i) => `${i === 0 ? 'M' : 'L'} ${l.mapX * 1000} ${l.mapY * 600}`).join(' ')}
                fill="none"
                stroke="#475569"
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={LEVEL_DEFS.slice(0, hud.unlockedLevels)
                  .map((l, i) => `${i === 0 ? 'M' : 'L'} ${l.mapX * 1000} ${l.mapY * 600}`)
                  .join(' ')}
                fill="none"
                stroke="#facc15"
                strokeWidth="6"
                strokeDasharray="16 12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {LEVEL_DEFS.map((lvl, idx) => {
              const unlocked = lvl.number <= hud.unlockedLevels;
              const beaten = lvl.number < hud.unlockedLevels;
              const selected = selectedMapIdx === idx;
              return (
                <button
                  key={lvl.index}
                  type="button"
                  onClick={() => {
                    engineRef.current?.playUiSelect();
                    setSelectedMapIdx(idx);
                  }}
                  style={{
                    left: `${lvl.mapX * 100}%`,
                    top: `${lvl.mapY * 100}%`,
                  }}
                  className={[
                    'absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition-transform cursor-pointer',
                    selected ? 'scale-110 z-20' : 'hover:scale-105 z-10',
                  ].join(' ')}
                >
                  <div
                    className={[
                      'flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center border-4 shadow-[0_6px_0_#050811]',
                      selected ? 'border-[#facc15]' : unlocked ? 'border-white' : 'border-slate-700',
                    ].join(' ')}
                    style={{ backgroundColor: unlocked ? lvl.palette.sideBase : '#1e293b' }}
                  >
                    {unlocked ? (
                      beaten ? (
                        <img src={sprites.icons.trophy} alt="Concluída" className="pixel-art h-9 w-9 sm:h-11 sm:w-11" />
                      ) : (
                        <span className="px-text-white text-2xl sm:text-3xl font-bold">{lvl.number}</span>
                      )
                    ) : (
                      <img src={sprites.icons.lock} alt="Bloqueada" className="pixel-art h-8 w-8" />
                    )}
                  </div>
                  <span
                    className={[
                      'border-2 border-[#050811] px-2 py-0.5 text-[10px] sm:text-xs font-bold uppercase whitespace-nowrap',
                      selected ? 'bg-[#facc15] text-[#050811]' : 'bg-[#0a1222]/92 text-white',
                    ].join(' ')}
                  >
                    Fase {lvl.number}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="shrink-0 flex flex-wrap md:flex-nowrap items-center justify-between gap-4 border-t-4 border-[#060a14] bg-[#0a1222] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-12 w-12 shrink-0 border-3 border-[#facc15] flex items-center justify-center"
                style={{ backgroundColor: activeMapLevel.palette.sideBase }}
              >
                <span className="px-text-white text-xl font-bold">{activeMapLevel.number}</span>
              </div>
              <div className="min-w-0">
                <h3 className="px-text-yellow text-base sm:text-xl font-bold uppercase leading-tight truncate">
                  Fase {activeMapLevel.number}: {activeMapLevel.name}
                </h3>
                <p className="text-xs text-slate-300 truncate">{activeMapLevel.subtitle}</p>
                <p className="text-[11px] font-bold text-[#fca5a5] mt-0.5">
                  Chefão: {activeMapLevel.bossName} · Recompensa: {getCarDef(activeMapLevel.rewardCar).name} + $
                  {activeMapLevel.rewardMoney.toLocaleString('pt-BR')}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!mapLevelUnlocked}
              onClick={() => handleStartLevel(activeMapLevel.index)}
              className={[
                'px-btn gap-2 px-7 py-3 text-lg sm:text-2xl font-bold shrink-0 w-full sm:w-auto',
                mapLevelUnlocked ? 'px-btn-green' : 'px-btn-muted cursor-not-allowed',
              ].join(' ')}
            >
              <img
                src={mapLevelUnlocked ? sprites.icons.play : sprites.icons.lock}
                alt=""
                className="pixel-art h-6 w-6 shrink-0"
              />
              <span>{mapLevelUnlocked ? `Jogar Fase ${activeMapLevel.number}` : 'Bloqueada'}</span>
            </button>
          </div>

          <BrandFooter />
        </div>
      )}

      {/* ====================================================================
          TELA 4: JOGO (HUD com chefão 2 fases, habilidade [E], míssil [F] e faíscas Nv.1/2/3!)
         ==================================================================== */}
      {(hud.screen === 'PLAYING' || hud.screen === 'PAUSED') && (
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-0 z-10 flex flex-col items-center justify-between py-3 px-4 sm:px-6">
          <div className="flex w-full max-w-[960px] flex-col gap-2">
            {hud.bossActive ? (
              <div className="w-full flex flex-col gap-1">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="px-text-red text-sm sm:text-base font-bold uppercase tracking-wider">
                      {hud.bossName}
                    </span>
                    <span className="border-2 border-[#050811] bg-[#dc2626] px-2 py-0.5 text-[10px] sm:text-xs font-bold text-[#fef08a] uppercase">
                      FASE {hud.bossPhase}
                    </span>
                  </div>
                  <span className="px-text-yellow text-sm sm:text-base font-bold tabular-nums">
                    {hud.bossHp}/{hud.bossMaxHp}
                  </span>
                </div>
                <div className="w-full h-5 border-4 border-[#0a1020] bg-[#1f0a0a] shadow-[0_4px_0_#050811]">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(bossHpRatio * 100)}%`,
                      backgroundColor: hud.bossPhase === 2 ? '#f97316' : '#dc2626',
                      boxShadow:
                        hud.bossPhase === 2
                          ? 'inset 0 3px 0 #fed7aa, inset 0 -3px 0 #9a3412'
                          : 'inset 0 3px 0 #fca5a5, inset 0 -3px 0 #7f1d1d',
                    }}
                  />
                </div>
              </div>
            ) : (
              <div
                className="flex items-center gap-1"
                role="progressbar"
                aria-label="Progresso até o chefão"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(hud.progress * 100)}
              >
                {Array.from({ length: SEGMENT_COUNT }).map((_, i) => {
                  const filled = i < filledSegments;
                  const current = i === activeSegment;
                  return (
                    <div
                      key={i}
                      className="h-3.5 flex-1 border-2 border-[#0a1020]"
                      style={{
                        backgroundColor: filled ? '#facc15' : current ? '#ffffff' : '#122342',
                        boxShadow: filled ? 'inset 0 2px 0 #fef08a' : 'none',
                      }}
                    />
                  );
                })}
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline gap-2 leading-none">
                  <span className="px-text-white text-4xl sm:text-5xl font-bold tabular-nums">{hud.speedKmh}</span>
                  <span className="px-text-yellow text-xs sm:text-sm font-bold uppercase tracking-widest">KM/H</span>
                  <span className="hidden sm:inline border border-white/20 bg-[#0a1222]/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 uppercase">
                    F{hud.levelIndex + 1} · {hud.levelName}
                  </span>
                </div>
                <div className="w-[156px] sm:w-[196px]">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase mb-0.5 px-0.5">
                    <span className="px-text-white">Vida</span>
                    <span className="px-text-yellow tabular-nums">
                      {hud.hp}/{hud.maxHp}
                    </span>
                  </div>
                  <div className="h-4 w-full border-3 border-[#0a1020] bg-[#0d1930]">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${Math.round(hpRatio * 100)}%`,
                        backgroundColor: hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#facc15' : '#ef4444',
                        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.45)',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex flex-col items-end gap-1 leading-none">
                  <div className="flex items-baseline gap-2">
                    <span className="px-text-yellow text-3xl sm:text-4xl font-bold tabular-nums">
                      {hud.score.toLocaleString('pt-BR')}
                    </span>
                    <span className="px-text-white text-xs font-bold uppercase">Pts</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <img src={sprites.icons.coin} alt="" className="pixel-art h-5 w-5" />
                    <span className="px-text-yellow text-lg sm:text-xl font-bold tabular-nums">
                      ${hud.money.toLocaleString('pt-BR')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Pausar jogo"
                  onClick={() => {
                    engineRef.current?.playUiSelect();
                    engineRef.current?.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED');
                    setFocusIdx(0);
                  }}
                  className="pointer-events-auto px-btn px-btn-blue h-12 w-12 p-1.5"
                >
                  <img src={sprites.icons.pause} alt="Pausar" className="pixel-art h-8 w-8" />
                </button>
              </div>
            </div>
          </div>

          {hud.bossWarning && hud.screen === 'PLAYING' && (
            <div className="animate-boss-warning border-4 border-[#0a1020] bg-[#dc2626] px-6 py-3 shadow-[0_6px_0_#050811]">
              <p className="px-text-yellow text-2xl sm:text-4xl font-bold uppercase tracking-wider text-center">
                Alerta! {hud.bossName}!
              </p>
            </div>
          )}

          {/* Bottom HUD: Ability [E] + Rocket [F] + Drift 3-Tier Spark Gauge */}
          {hud.screen === 'PLAYING' && (
            <div className="flex w-full max-w-[640px] items-end justify-center gap-3 sm:gap-4">
              <button
                type="button"
                aria-label={`Ativar habilidade ${hud.abilityName}`}
                onClick={() => engineRef.current?.activateAbility()}
                className={[
                  'pointer-events-auto px-btn flex-col gap-0.5 px-2.5 py-2 min-w-[96px]',
                  hud.abilityActive ? 'px-btn-yellow' : hud.abilityReady ? 'px-btn-blue' : 'px-btn-muted',
                ].join(' ')}
              >
                <div className="flex items-center gap-1">
                  <img src={sprites.icons.ability} alt="" className="pixel-art h-5 w-5" />
                  <span className="text-xs font-bold">[E]</span>
                </div>
                <span className="text-[9px] font-bold uppercase leading-none truncate max-w-[84px]">
                  {hud.abilityName}
                </span>
                <div className="w-full h-2 border-2 border-[#0a1020] bg-[#0d1930]">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.round(hud.abilityCooldownRatio * 100)}%`,
                      backgroundColor: hud.abilityActive ? '#fef08a' : hud.abilityReady ? '#22d3ee' : '#64748b',
                    }}
                  />
                </div>
              </button>

              <button
                type="button"
                aria-label="Disparar míssil"
                onClick={() => engineRef.current?.fireRocket()}
                className={[
                  'pointer-events-auto px-btn flex-col gap-0.5 px-2.5 py-2 min-w-[86px]',
                  hud.rocketReady ? 'px-btn-red' : 'px-btn-muted',
                ].join(' ')}
              >
                <div className="flex items-center gap-1">
                  <img src={sprites.icons.rocket} alt="" className="pixel-art h-5 w-5" />
                  <span className="text-xs font-bold">[F]</span>
                </div>
                <span className="text-[9px] font-bold uppercase leading-none">Míssil</span>
                <div className="w-full h-2 border-2 border-[#0a1020] bg-[#0d1930]">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.round(hud.rocketCooldownRatio * 100)}%`,
                      backgroundColor: hud.rocketReady ? '#facc15' : '#64748b',
                    }}
                  />
                </div>
              </button>

              <div className="flex flex-1 max-w-[330px] flex-col items-center gap-1">
                {hud.activeDriftPoints >= 10 && (
                  <div className="flex items-baseline gap-2">
                    <span className="px-text-white text-base sm:text-lg font-bold uppercase">
                      Drift ×{hud.comboMultiplier}
                    </span>
                    <span className="px-text-yellow text-lg sm:text-xl font-bold tabular-nums">
                      +{hud.activeDriftPoints}
                    </span>
                  </div>
                )}

                <div className="w-full">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-0.5 px-0.5">
                    <span style={{ color: hud.turboActive ? '#facc15' : driftTierInfo.color, textShadow: '0 2px 0 #050811' }}>
                      {hud.turboActive ? 'Turbo ativo!' : hud.isDrifting ? driftTierInfo.label : hud.driftGauge >= 28 ? 'Solte para Turbo' : 'Drift'}
                    </span>
                    <span className="px-text-white tabular-nums">{gaugePercent}%</span>
                  </div>
                  <div className="relative h-4 w-full border-4 border-[#0a1020] bg-[#0d1930] shadow-[0_3px_0_#050811]">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${gaugePercent}%`,
                        backgroundColor: hud.turboActive ? '#ef4444' : driftTierInfo.bg,
                        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.45)',
                      }}
                    />
                    {!hud.turboActive && (
                      <div aria-hidden="true" className="absolute inset-y-0 w-[3px] bg-[#dc2626]" style={{ left: '28%' }} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Touch controls for narrow mobile viewports */}
      {hud.screen === 'PLAYING' && (
        <div className="fixed inset-x-0 bottom-20 z-20 flex md:hidden items-center justify-between px-4 pointer-events-none">
          <div className="flex gap-2 pointer-events-auto">
            <button
              type="button"
              aria-label="Virar esquerda"
              onPointerDown={() => engineRef.current?.setTouchControl('left', true)}
              onPointerUp={() => engineRef.current?.setTouchControl('left', false)}
              onPointerLeave={() => engineRef.current?.setTouchControl('left', false)}
              onPointerCancel={() => engineRef.current?.setTouchControl('left', false)}
              className="px-btn px-btn-blue h-14 w-14 text-2xl font-bold"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Virar direita"
              onPointerDown={() => engineRef.current?.setTouchControl('right', true)}
              onPointerUp={() => engineRef.current?.setTouchControl('right', false)}
              onPointerLeave={() => engineRef.current?.setTouchControl('right', false)}
              onPointerCancel={() => engineRef.current?.setTouchControl('right', false)}
              className="px-btn px-btn-blue h-14 w-14 text-2xl font-bold"
            >
              →
            </button>
          </div>
          <button
            type="button"
            aria-label="Drift"
            onPointerDown={() => engineRef.current?.setTouchControl('drift', true)}
            onPointerUp={() => engineRef.current?.setTouchControl('drift', false)}
            onPointerLeave={() => engineRef.current?.setTouchControl('drift', false)}
            onPointerCancel={() => engineRef.current?.setTouchControl('drift', false)}
            className="pointer-events-auto px-btn px-btn-yellow h-14 px-5 text-lg font-bold"
          >
            Drift
          </button>
        </div>
      )}

      {/* Pausa */}
      {hud.screen === 'PAUSED' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#081020]/76 px-4">
          <div className="px-panel flex w-full max-w-[340px] flex-col items-center gap-5 p-6">
            <h2 className="px-text-title text-5xl font-bold text-[#facc15] uppercase">Pausa</h2>
            <div className="flex w-full flex-col gap-3">
              <button
                type="button"
                data-selected={focusIdx === 0}
                onMouseEnter={() => {
                  if (focusIdx !== 0) {
                    setFocusIdx(0);
                    engineRef.current?.playUiSelect();
                  }
                }}
                onClick={() => navigateTo('PLAYING', 0)}
                className="px-btn px-btn-yellow w-full py-3 text-xl font-bold"
              >
                Continuar
              </button>
              <button
                type="button"
                data-selected={focusIdx === 1}
                onMouseEnter={() => {
                  if (focusIdx !== 1) {
                    setFocusIdx(1);
                    engineRef.current?.playUiSelect();
                  }
                }}
                onClick={() => handleOpenSettings('PAUSED')}
                className="px-btn px-btn-blue w-full py-3 text-xl font-bold"
              >
                Configurações
              </button>
              <button
                type="button"
                data-selected={focusIdx === 2}
                onMouseEnter={() => {
                  if (focusIdx !== 2) {
                    setFocusIdx(2);
                    engineRef.current?.playUiSelect();
                  }
                }}
                onClick={handleReturnToShowcase}
                className="px-btn px-btn-red w-full py-3 text-xl font-bold"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configurações (SEM opção Tela cheia! Apenas Áudio + Controles com [E] e [F]!) */}
      {hud.screen === 'SETTINGS' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#081020]/82 p-3 sm:p-5 overflow-hidden">
          <div className="px-panel flex w-full max-w-[920px] max-h-full flex-col gap-3 sm:gap-4 p-4 sm:p-5 overflow-hidden">
            <h2 className="shrink-0 px-text-yellow text-2xl sm:text-4xl font-bold text-center uppercase border-b-4 border-[#0a1020] pb-2 leading-none">
              Configurações
            </h2>

            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {/* Esquerda: Áudio */}
              <div className="border-3 border-[#0a1020] bg-[#0b152a] p-4 flex flex-col justify-center gap-4">
                <p className="text-xs sm:text-sm font-bold text-[#facc15] uppercase tracking-wider leading-none">
                  Áudio
                </p>

                <div
                  onMouseEnter={() => setFocusIdx(0)}
                  className={['p-3 border-2 bg-[#0f1d38]', focusIdx === 0 ? 'border-[#facc15]' : 'border-[#0a1020]'].join(' ')}
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold mb-2">
                    <label htmlFor="music-vol" className="text-white uppercase">
                      Música
                    </label>
                    <span className="text-[#facc15] tabular-nums">{settings.musicVolume}%</span>
                  </div>
                  <input
                    id="music-vol"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.musicVolume}
                    onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                    className="px-slider w-full"
                  />
                </div>

                <div
                  onMouseEnter={() => setFocusIdx(1)}
                  className={['p-3 border-2 bg-[#0f1d38]', focusIdx === 1 ? 'border-[#facc15]' : 'border-[#0a1020]'].join(' ')}
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold mb-2">
                    <label htmlFor="sfx-vol" className="text-white uppercase">
                      Efeitos sonoros
                    </label>
                    <span className="text-[#facc15] tabular-nums">{settings.sfxVolume}%</span>
                  </div>
                  <input
                    id="sfx-vol"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.sfxVolume}
                    onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                    className="px-slider w-full"
                  />
                </div>
              </div>

              {/* Direita: Controles (incluindo [E] Habilidade e [F] Míssil) */}
              <div className="border-3 border-[#0a1020] bg-[#0b152a] p-3 flex flex-col justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#facc15] uppercase tracking-wider leading-none">
                  Controles
                </p>

                <div className="flex flex-col gap-1.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-2">
                    <span className="text-slate-200 font-bold">Mover</span>
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col items-center gap-0.5">
                        <KeyCap>W</KeyCap>
                        <div className="flex gap-0.5">
                          <KeyCap>A</KeyCap>
                          <KeyCap>S</KeyCap>
                          <KeyCap>D</KeyCap>
                        </div>
                      </div>
                      <span className="text-slate-400 font-bold text-xs">ou</span>
                      <div className="flex flex-col items-center gap-0.5">
                        <KeyCap>↑</KeyCap>
                        <div className="flex gap-0.5">
                          <KeyCap>←</KeyCap>
                          <KeyCap>↓</KeyCap>
                          <KeyCap>→</KeyCap>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-1.5">
                    <span className="text-slate-200 font-bold">Drift / Turbo (3 níveis)</span>
                    <KeyCap wide>ESPAÇO</KeyCap>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-1.5">
                    <span className="text-slate-200 font-bold">Habilidade do carro</span>
                    <KeyCap>E</KeyCap>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-1.5">
                    <span className="text-slate-200 font-bold">Míssil em linha reta</span>
                    <KeyCap>F</KeyCap>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-1.5">
                    <span className="text-slate-200 font-bold">Metralhadora</span>
                    <span className="border-2 border-[#0a1020] bg-[#166534] px-2 py-0.5 text-[11px] font-bold text-[#dcfce7] uppercase">
                      Tiro reto auto
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-[#0f1d38] border-2 border-[#0a1020] px-2.5 py-1.5">
                    <span className="text-slate-200 font-bold">Pausar / Voltar</span>
                    <KeyCap>ESC</KeyCap>
                  </div>
                </div>
              </div>
            </div>

            <div className="shrink-0 flex justify-center">
              <button
                type="button"
                data-selected={focusIdx === 2}
                onMouseEnter={() => {
                  if (focusIdx !== 2) {
                    setFocusIdx(2);
                    engineRef.current?.playUiSelect();
                  }
                }}
                onClick={() => navigateTo(settingsReturnScreen, 1)}
                className="px-btn px-btn-red w-full max-w-[320px] py-2.5 sm:py-3 text-lg sm:text-xl font-bold"
              >
                Voltar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Telas de Vitória e Derrota */}
      {(hud.screen === 'VICTORY' || hud.screen === 'DEFEAT') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#081020]/84 px-4">
          <div className="px-panel flex w-full max-w-[440px] flex-col items-center gap-4 p-6 text-center">
            <h2
              className={[
                'px-text-title text-5xl font-bold uppercase',
                hud.screen === 'VICTORY' ? 'text-[#facc15]' : 'text-[#ef4444]',
              ].join(' ')}
            >
              {hud.screen === 'VICTORY' ? 'Vitória!' : 'Derrota!'}
            </h2>
            <p className="text-sm sm:text-base font-bold text-slate-200">
              {hud.screen === 'VICTORY'
                ? `Você destruiu ${hud.bossName}!`
                : `Seu carro foi destruído em ${hud.levelName}.`}
            </p>

            {hud.screen === 'VICTORY' && rewardCarDef && (
              <div className="w-full border-3 border-[#facc15] bg-[#172554] px-3 py-2 flex items-center justify-center gap-2">
                <img src={sprites.icons.trophy} alt="" className="pixel-art h-6 w-6" />
                <span className="px-text-yellow text-xs sm:text-sm font-bold uppercase">
                  Novo carro desbloqueado: {rewardCarDef.name}!
                </span>
              </div>
            )}

            <div className="w-full space-y-2 border-4 border-[#0a1020] bg-[#0d1930] p-4 text-base">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Dinheiro ganho</span>
                <span className="font-bold text-[#4ade80] tabular-nums">
                  +${hud.runMoneyEarned.toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Inimigos destruídos</span>
                <span className="font-bold text-white tabular-nums">{hud.enemiesDestroyed}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Pontos de drift</span>
                <span className="font-bold text-[#facc15] tabular-nums">{hud.score.toLocaleString('pt-BR')}</span>
              </div>
              <div className="flex items-center justify-between border-t-2 border-[#162a4f] pt-2">
                <span className="text-slate-300">Tempo</span>
                <span className="font-bold text-white tabular-nums">{formatTime(hud.elapsedTime)}</span>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2.5">
              <button
                type="button"
                data-selected={focusIdx === 0}
                onMouseEnter={() => setFocusIdx(0)}
                onClick={() =>
                  hud.screen === 'VICTORY' && hud.levelIndex + 1 < LEVEL_DEFS.length
                    ? handleStartLevel(hud.levelIndex + 1)
                    : handleStartLevel(hud.levelIndex)
                }
                className="px-btn px-btn-green w-full py-3 text-xl font-bold"
              >
                {hud.screen === 'VICTORY' && hud.levelIndex + 1 < LEVEL_DEFS.length
                  ? `Próxima Fase (${hud.levelIndex + 2})`
                  : 'Tentar de novo'}
              </button>
              <button
                type="button"
                data-selected={focusIdx === 1}
                onMouseEnter={() => setFocusIdx(1)}
                onClick={() => navigateTo('MAP', 0)}
                className="px-btn px-btn-blue w-full py-2.5 text-lg font-bold"
              >
                Mapa de Fases
              </button>
              <button
                type="button"
                data-selected={focusIdx === 2}
                onMouseEnter={() => setFocusIdx(2)}
                onClick={() => navigateTo('GARAGE', 0)}
                className="px-btn px-btn-yellow w-full py-2.5 text-lg font-bold"
              >
                Garagem
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
