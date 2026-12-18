import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  DoorOpen,
  FastForward,
  Flag,
  Focus,
  Gamepad2,
  Heart,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RadarMinimap } from './components/RadarMinimap';
import { TouchPad } from './components/TouchPad';
import { AbnubGameEngine } from './game/engine';
import type { HudSnapshot, TimeOfDay, WeaponId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'intro',
  introProgress: 0,
  introSlideIndex: 0,
  wastedProgress: 0,
  money: 600,
  highScore: 0,
  wanted: 0,
  health: 100,
  armor: 50,
  speedKmh: 0,
  inCar: false,
  canEnterCar: false,
  activeVehicleName: '',
  nearestVehicleName: '',
  coinsCollected: 0,
  coinsInWorld: 24,
  districtName: 'ميدان أوشن أبنوب',
  timeOfDay: 'sunset',
  cameraMode: 'chase',
  graphicsPreset: 'ultra',
  soundEnabled: true,
  playerX: 0,
  playerZ: 14,
  playerHeading: Math.PI,
  wantedCooldownProgress: 0,
  boneCount: 200,
  weapon: 'pistol',
  ammo: { fists: 999, bat: 999, pistol: 42, smg: 0 },
  unlockedWeapons: ['fists', 'bat', 'pistol'],
  aiming: false,
  headlightsOn: true,
  activeInteriorName: null,
  radioStation: 'flash_fm',
  radioLabel: 'Flash FM 88.3',
  nearShopPrompt: null,
  propertiesOwnedCount: 0,
  propertiesTotal: 5,
  passiveIncomePerMin: 0,
  gangsDefeated: 0,
  policeDisabled: 0,
  stuntJumpsCompleted: 0,
  interactionToast: null,
  mission: {
    active: false,
    missionIndex: 0,
    title: 'توصيلة كورنيش النيل',
    objective: 'ادخل الدائرة الوردية في الميدان أو اضغط M لبدء المهمة',
    progressText: '0 مهام مكتملة',
    timeLeft: null,
    reward: 800,
    targetX: -12,
    targetZ: 12,
    completedFlashTitle: null,
    completedReward: 0,
    missionsCompletedCount: 0,
  },
  lastRunStats: null,
  pointerLocked: false,
  blips: [],
  mapBuildings: [],
};

const WEAPON_LABELS: Record<WeaponId, string> = {
  fists: 'قبضة',
  bat: 'مضرب',
  pistol: 'مسدس 9mm',
  smg: 'رشاش SMG',
};

const CUTSCENE_SCENES: Record<
  number,
  { kicker: string; title: string; subtitle: string }
> = {
  3: {
    kicker: "MARCO'S BISTRO · LIBERTY CITY 1986",
    title: 'ماركو بيسترو — ليبرتي سيتي (1986)',
    subtitle:
      'خرج تومي فيرسيتي من السجن بعد 15 عاماً... فأرسله الدون سوني فوريلي جنوباً للاستيلاء على فايس أبنوب.',
  },
  4: {
    kicker: 'ESCOBAR AIRPORT · VICE ABNUB',
    title: 'مطار إسكوبار الدولي — فايس أبنوب',
    subtitle:
      'المحامي كين روزنبرغ يستقبل تومي وفريقه عند الوصول لإتمام صفقة الملايين على رصيف الميناء.',
  },
  5: {
    kicker: 'VICEPORT DOCKS · THE AMBUSH',
    title: 'ميناء فايس — كمين الصفقة الكبرى',
    subtitle:
      'كمين مسلح مفاجئ وسط الظلام! سقط الرجال وضاعت الأموال والبضاعة، ولم ينجُ إلا تومي.',
  },
  6: {
    kicker: 'OCEAN VIEW HOTEL · OCEAN BEACH',
    title: 'فندق أوشن فيو — بداية الإمبراطورية',
    subtitle:
      'تومي يتوعد سوني فوريلي: «سأستعيد كل دولار... وهذه المدينة ستصبح ملكي وحدي!»',
  },
};

const C64_RASTER_COLORS = [
  '#6C5EB5',
  '#EC4899',
  '#22D3EE',
  '#FACC15',
  '#F43F5E',
  '#A855F7',
];

export default function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AbnubGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new AbnubGameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        setMapOpen((prev) => {
          if (!prev) engineRef.current?.exitPointerLock();
          return !prev;
        });
      } else if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMapOpen(false);
      }
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const target = rootRef.current ?? document.documentElement;
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Safe fallback inside iframe
    }
  };

  const formatMoney = (val: number) => `$ ${val.toLocaleString('en-US')}`;

  const timeOptions: { id: TimeOfDay; label: string; icon: typeof Sun }[] = [
    { id: 'sunset', label: 'غروب فايس', icon: Sunset },
    { id: 'night', label: 'ليل النيون', icon: Moon },
    { id: 'day', label: 'نهار', icon: Sun },
  ];

  const cameraLabel =
    hud.cameraMode === 'chase' ? 'تتبع' : hud.cameraMode === 'cinematic' ? 'سينمائي' : 'علوي';

  const currentCutscene = CUTSCENE_SCENES[hud.introSlideIndex] ?? CUTSCENE_SCENES[3];
  const c64Progress = Math.min(1, hud.introProgress / 0.32);
  const loadCmd = 'LOAD "*",8,1';
  const typedLoadLen =
    c64Progress < 0.24
      ? 0
      : Math.min(loadCmd.length, Math.floor(((c64Progress - 0.24) / 0.32) * loadCmd.length));
  const c64Flashing = c64Progress >= 0.72;
  const rasterIndex = Math.floor(hud.introProgress * 160) % C64_RASTER_COLORS.length;
  const cursorVisible = Math.floor(hud.introProgress * 45) % 2 === 0;

  const toMapXPct = (val: number) => `${((val + 118) / 468) * 100}%`;
  const toMapZPct = (val: number) => `${((val + 118) / 236) * 100}%`;
  const wastedFilter =
    hud.phase === 'wasted'
      ? `grayscale(${Math.min(0.95, 0.45 + hud.wastedProgress * 0.65).toFixed(2)}) contrast(${(
          1.12 +
          hud.wastedProgress * 0.18
        ).toFixed(2)}) brightness(${(0.88 - hud.wastedProgress * 0.16).toFixed(2)})`
      : undefined;

  return (
    <div
      ref={rootRef}
      className="relative w-full h-[100dvh] overflow-hidden bg-[#120922] select-none"
    >
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full transition-[filter] duration-300"
        style={wastedFilter ? { filter: wastedFilter } : undefined}
      />

      {/* Realistic Over-The-Shoulder ADS Tactical Crosshair */}
      {hud.phase === 'playing' && hud.aiming && !hud.inCar && !mapOpen && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow" />
            <div className="absolute top-0 w-0.5 h-3 bg-pink-400" />
            <div className="absolute bottom-0 w-0.5 h-3 bg-pink-400" />
            <div className="absolute left-0 h-0.5 w-3 bg-pink-400" />
            <div className="absolute right-0 h-0.5 w-3 bg-pink-400" />
          </div>
        </div>
      )}

      {/* Subtle PC Free-Look Center Dot when Pointer Locked */}
      {hud.phase === 'playing' && !hud.aiming && hud.pointerLocked && !hud.inCar && !mapOpen && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-white/85 ring-1 ring-black/70" />
        </div>
      )}

      {/* =================================================================== */}
      {/* AUTHENTIC GTA VICE CITY INTRO SEQUENCE (C64 -> NEON -> CUTSCENE)    */}
      {/* =================================================================== */}
      {hud.phase === 'intro' && (
        <div
          onClick={() => engineRef.current?.unlockAudio()}
          className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden"
        >
          {/* STAGE 0: AUTHENTIC COMMODORE 64 BASIC V2 BOOT & DISK LOAD */}
          {hud.introSlideIndex === 0 && (
            <div
              className="absolute inset-0 flex items-center justify-center p-4 sm:p-10 transition-colors duration-75"
              style={{
                backgroundColor: c64Flashing ? C64_RASTER_COLORS[rasterIndex] : '#6C5EB5',
              }}
            >
              {/* Multicolor C64 Hardware Raster Bars when Loading */}
              {c64Flashing && (
                <div className="absolute inset-0 pointer-events-none opacity-85 flex flex-col">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex-1 w-full"
                      style={{
                        backgroundColor:
                          C64_RASTER_COLORS[(rasterIndex + i) % C64_RASTER_COLORS.length],
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Classic C64 Deep Blue VIC-II Screen */}
              <div
                className="relative z-10 w-full max-w-4xl h-[76vh] bg-[#352879] text-[#A79DFB] p-5 sm:p-10 shadow-2xl flex flex-col justify-between border-2 border-[#7C70DA]/40"
                dir="ltr"
              >
                <div className="crt-scanlines absolute inset-0 pointer-events-none opacity-35" />

                <div className="relative z-10 font-c64 text-[10px] sm:text-sm md:text-base leading-loose tracking-wider uppercase">
                  {c64Progress >= 0.03 && (
                    <div className="text-center mb-4">
                      **** COMMODORE 64 BASIC V2 ****
                    </div>
                  )}
                  {c64Progress >= 0.11 && (
                    <div className="text-center mb-6">
                      64K RAM SYSTEM &nbsp;38911 BASIC BYTES FREE
                    </div>
                  )}
                  {c64Progress >= 0.19 && <div className="mb-2">READY.</div>}
                  {c64Progress >= 0.24 && (
                    <div className="mb-3">
                      {loadCmd.slice(0, typedLoadLen)}
                      {c64Progress < 0.6 && cursorVisible && (
                        <span className="inline-block w-3 h-4 bg-[#A79DFB] align-middle ml-1" />
                      )}
                    </div>
                  )}
                  {c64Progress >= 0.6 && <div className="mt-4">SEARCHING FOR *</div>}
                  {c64Progress >= 0.69 && <div>LOADING</div>}
                  {c64Progress >= 0.77 && (
                    <div className="text-cyan-300 mt-1">LOADING VICE ABNUB (1986)</div>
                  )}
                  {c64Progress >= 0.89 && (
                    <div className="mt-3 text-white">
                      RUN
                      {cursorVisible && (
                        <span className="inline-block w-3 h-4 bg-white align-middle ml-1" />
                      )}
                    </div>
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between text-[10px] sm:text-xs font-c64 text-[#A79DFB]/80">
                  <span>1986 EDITION · 1541 DISK DRIVE #8</span>
                  <span dir="rtl" className="font-sans font-bold text-cyan-200">
                    انقر لتفعيل صوت 1986 · Space للتخطي
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 1: 8-BIT PIXELATED STUDIO STAR SPLASH (C64 TO 16-BIT TRANSITION) */}
          {hud.introSlideIndex === 1 && (
            <div className="absolute inset-0 bg-[#080314] flex flex-col items-center justify-center p-6 text-center">
              <div className="crt-scanlines absolute inset-0 pointer-events-none opacity-45" />
              <div
                className="relative z-10 px-9 py-7 border-4 border-amber-400 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-[8px_8px_0px_#ec4899]"
                dir="ltr"
              >
                <div className="font-c64 text-4xl sm:text-6xl tracking-tight">V★</div>
                <div className="font-c64 text-[10px] sm:text-xs mt-3 tracking-widest">
                  AB-NORTH STUDIOS 1986
                </div>
              </div>
              <p className="relative z-10 mt-6 font-c64 text-[10px] sm:text-xs text-cyan-300 tracking-widest">
                PRESENTS A TOMMY VERCETTI PRODUCTION
              </p>
            </div>
          )}

          {/* STAGE 2: ICONIC 1986 VICE CITY NEON CURSIVE LOGO SPLASH */}
          {hud.introSlideIndex === 2 && (
            <div className="absolute inset-0 bg-gradient-to-b from-[#1a0836]/85 via-[#2a0b47]/70 to-[#0e061d]/92 flex flex-col items-center justify-center p-6 text-center">
              <div className="relative flex flex-col items-center">
                {/* 80s Sunset Circle Silhouette */}
                <div className="w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-gradient-to-b from-amber-300 via-pink-500 to-purple-700 opacity-90 shadow-2xl flex items-end justify-center overflow-hidden border-2 border-pink-300/40">
                  <div className="w-full h-1/3 bg-gradient-to-t from-[#120922] via-[#120922]/80 to-transparent" />
                </div>

                <div className="-mt-28 sm:-mt-32 relative z-10 flex flex-col items-center" dir="ltr">
                  <span className="font-hud text-sm sm:text-lg font-extrabold tracking-[0.35em] text-white drop-shadow-[0_3px_0_#120922]">
                    GRAND THEFT AUTO
                  </span>
                  <h1 className="font-vice text-6xl sm:text-8xl text-pink-400 drop-shadow-[0_0_24px_rgba(236,72,153,0.9)] -rotate-3 mt-1">
                    Vice Abnub
                  </h1>
                  <span className="mt-2 font-hud text-xs sm:text-sm font-bold tracking-[0.3em] text-cyan-300 bg-[#120922]/90 px-4 py-1 border border-cyan-400/50">
                    1986 · PC EDITION
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STAGES 3-6: CINEMATIC 3D CUTSCENE LETTERBOX + LOCATION + SUBTITLES */}
          {hud.introSlideIndex >= 3 && (
            <>
              <div className="h-14 sm:h-16 bg-black/95 border-b border-pink-500/25 w-full shrink-0" />
              <div className="flex-1" />
              <div className="bg-black/95 border-t border-pink-500/25 w-full px-6 sm:px-12 py-4 sm:py-5 shrink-0">
                <div className="max-w-4xl mx-auto flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="font-hud text-[11px] sm:text-xs font-bold tracking-widest text-cyan-300"
                      dir="ltr"
                    >
                      {currentCutscene.kicker}
                    </span>
                    <span className="font-vice text-xl sm:text-2xl text-pink-400" dir="ltr">
                      Vice Abnub
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-2xl font-extrabold text-white">
                    {currentCutscene.title}
                  </h2>
                  <p className="text-xs sm:text-base text-pink-100 leading-relaxed">
                    {currentCutscene.subtitle}
                  </p>
                </div>
              </div>
            </>
          )}

          {/* PERSISTENT TOP RIGHT CONTROLS + BOTTOM LOADING PROGRESS & SKIP */}
          <div className="fixed top-3 inset-x-4 z-40 flex items-center justify-between gap-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-2 bg-[#120922]/90 border border-pink-500/40 rounded-xl px-3 py-1.5">
              <span className="font-hud text-xs font-bold text-pink-400" dir="ltr">
                GTA VICE ABNUB · 1986
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.toggleSound();
                }}
                aria-label={hud.soundEnabled ? 'كتم الموسيقى' : 'تشغيل الموسيقى'}
                className="p-2 rounded-xl bg-[#120922]/92 border border-pink-500/40 text-cyan-300 hover:text-white cursor-pointer"
              >
                {hud.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.skipIntroToMenu();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs shadow-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>تخطي (Space)</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.startGame();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs whitespace-nowrap cursor-pointer shadow-lg"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>ابدأ اللعب فوراً</span>
              </button>
            </div>
          </div>

          <div className="fixed bottom-2 inset-x-6 z-40 pointer-events-none flex items-center gap-3 max-w-4xl mx-auto">
            <div className="flex-1 h-1.5 bg-slate-900/95 border border-pink-500/45 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-pink-500 via-fuchsia-400 to-cyan-400 transition-all duration-100"
                style={{ width: `${Math.round(hud.introProgress * 100)}%` }}
              />
            </div>
            <span className="font-hud text-[11px] text-cyan-300 tabular-nums" dir="ltr">
              {Math.round(hud.introProgress * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TOP PLAYING HUD BAR                                                 */}
      {/* =================================================================== */}
      {hud.phase !== 'menu' && hud.phase !== 'intro' && (
        <header
          className="fixed top-2 sm:top-4 inset-x-2 sm:inset-x-4 z-10 flex items-start justify-between gap-2 sm:gap-4 pointer-events-none"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          {/* Right Zone (RTL Start): Money, Health, Armor, Weapon, Mission */}
          <div className="flex flex-col gap-1.5 sm:gap-2 pointer-events-auto max-w-[225px] sm:max-w-[285px]">
            <div className="bg-[#120922]/90 border border-pink-500/35 rounded-xl px-3 sm:px-4 py-2 shadow-lg">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-hud text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums" dir="ltr">
                  {formatMoney(hud.money)}
                </span>
                <span className="hidden sm:inline text-xs text-pink-200/80 whitespace-nowrap">
                  أعلى: <span className="font-hud text-cyan-300">{formatMoney(hud.highScore)}</span>
                </span>
              </div>

              {/* Health & Armor Bars */}
              <div className="mt-1.5 flex items-center gap-2">
                <Heart className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.health > 50
                        ? 'bg-pink-500'
                        : hud.health > 25
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${hud.health}%` }}
                  />
                </div>
                <span className="font-hud text-[11px] font-bold text-slate-100 w-6 text-left tabular-nums">
                  {hud.health}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-150"
                    style={{ width: `${hud.armor}%` }}
                  />
                </div>
                <span className="font-hud text-[11px] font-bold text-cyan-300 w-6 text-left tabular-nums">
                  {hud.armor}
                </span>
              </div>

              {/* Weapon Bar */}
              <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleWeapon()}
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                  title="اضغط Q أو 1-4 لتبديل السلاح"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>{WEAPON_LABELS[hud.weapon]}</span>
                  <span className="font-hud text-[11px] text-slate-300" dir="ltr">
                    {hud.weapon === 'fists' || hud.weapon === 'bat'
                      ? '∞'
                      : `${hud.ammo[hud.weapon]}`}
                  </span>
                </button>

                <span className="flex items-center gap-1 text-[11px] text-emerald-300 whitespace-nowrap">
                  <Building2 className="w-3 h-3" />
                  <span>
                    {hud.propertiesOwnedCount}/{hud.propertiesTotal}
                  </span>
                </span>
              </div>

              {/* PC Weapon Hotbar (1-4) */}
              <div className="hidden sm:grid grid-cols-4 gap-1 mt-1.5" dir="ltr">
                {(['fists', 'bat', 'pistol', 'smg'] as WeaponId[]).map((wId, idx) => {
                  const unlocked = hud.unlockedWeapons.includes(wId);
                  const active = hud.weapon === wId;
                  return (
                    <button
                      key={wId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => engineRef.current?.selectWeapon(wId)}
                      className={`py-0.5 px-1 rounded text-[10px] font-hud font-bold border transition-colors ${
                        active
                          ? 'bg-pink-500 border-pink-400 text-white cursor-pointer'
                          : unlocked
                            ? 'bg-slate-900/90 border-white/10 text-slate-300 hover:text-white cursor-pointer'
                            : 'bg-slate-950/60 border-white/5 text-slate-600 cursor-not-allowed'
                      }`}
                      title={WEAPON_LABELS[wId]}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active / Next Mission Panel */}
            <div className="bg-[#120922]/90 border border-cyan-400/35 rounded-xl px-3 py-2 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-cyan-300 whitespace-nowrap">
                  <Flag className="w-3.5 h-3.5 text-pink-400" />
                  <span>{hud.mission.active ? 'مهمة جارية' : 'المهمة التالية'}</span>
                </span>
                {hud.mission.timeLeft !== null ? (
                  <span className="font-hud text-xs font-bold text-amber-300 tabular-nums" dir="ltr">
                    {hud.mission.timeLeft}s
                  </span>
                ) : (
                  <span className="font-hud text-xs font-bold text-emerald-400 tabular-nums" dir="ltr">
                    +{formatMoney(hud.mission.reward)}
                  </span>
                )}
              </div>

              <div className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                {hud.mission.title}
              </div>
              <div className="hidden sm:block text-xs text-slate-300 mt-0.5 leading-snug">
                {hud.mission.objective}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[10px] sm:text-[11px] text-pink-300 truncate">
                  {hud.mission.progressText}
                </span>
                {!hud.mission.active ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startMission()}
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-pink-500 hover:bg-pink-400 text-white text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    ابدأ (M)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cancelMission()}
                    className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </div>

            {/* Shop / Property Purchase Prompt */}
            {hud.nearShopPrompt && hud.phase === 'playing' && (
              <div className="bg-[#120922]/95 border border-amber-400/60 rounded-xl px-3 py-2 shadow-xl">
                <div className="text-xs font-bold text-amber-300">{hud.nearShopPrompt.title}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{hud.nearShopPrompt.subtitle}</div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerShopAction()}
                  disabled={!hud.nearShopPrompt.canAfford}
                  className={`mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                    hud.nearShopPrompt.canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{hud.nearShopPrompt.actionLabel} (B)</span>
                </button>
              </div>
            )}

            {/* Desktop Enter Car Prompt */}
            {!hud.inCar && hud.canEnterCar && hud.phase === 'playing' && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleVehicle()}
                className="hidden sm:flex items-center justify-between gap-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-lg shadow-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Car className="w-4 h-4" />
                  <span>اضغط E لركوب {hud.nearestVehicleName}</span>
                </span>
              </button>
            )}
          </div>

          {/* Center Banners (PC Mouse Hint / Radio / Mission Passed / Interactive Toast / Police Alert) */}
          <div className="flex flex-col items-center gap-2">
            {hud.phase === 'playing' && !hud.pointerLocked && !showTouchPad && !mapOpen && (
              <div className="hidden sm:flex items-center gap-2 bg-[#120922]/88 border border-cyan-400/35 text-cyan-200 px-3.5 py-1 rounded-lg shadow-lg text-[11px] font-semibold whitespace-nowrap">
                <span>انقر في الشاشة لتحريك الكاميرا بالماوس · كليك يسار: إطلاق · كليك يمين: تصويب · Tab: الخريطة</span>
              </div>
            )}

            {hud.inCar && hud.phase === 'playing' && (
              <button
                type="button"
                onClick={() => engineRef.current?.cycleRadio()}
                className="pointer-events-auto flex items-center gap-2 bg-[#120922]/92 border border-amber-400/45 text-amber-300 px-3.5 py-1.5 rounded-xl shadow-lg text-xs font-bold hover:border-amber-300 cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{hud.radioLabel} (R)</span>
              </button>
            )}

            {hud.mission.completedFlashTitle && (
              <div className="bg-[#120922]/95 border border-cyan-400/60 px-5 py-2.5 rounded-xl shadow-2xl text-center">
                <div className="flex items-center justify-center gap-2 text-cyan-300 font-hud text-xs font-bold tracking-widest">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>MISSION PASSED</span>
                </div>
                <div className="text-sm sm:text-base font-extrabold text-white mt-0.5">
                  تمت مهمة: {hud.mission.completedFlashTitle}
                </div>
                <div className="font-hud text-sm font-bold text-emerald-400 mt-0.5" dir="ltr">
                  +{formatMoney(hud.mission.completedReward)}
                </div>
              </div>
            )}

            {hud.activeInteriorName && hud.phase === 'playing' && (
              <div className="flex items-center gap-2 bg-[#120922]/92 border border-amber-400/55 text-amber-200 px-3.5 py-1.5 rounded-xl shadow-lg text-xs font-bold">
                <DoorOpen className="w-4 h-4 text-amber-300 shrink-0" />
                <span>داخل: {hud.activeInteriorName}</span>
              </div>
            )}

            {hud.interactionToast && hud.phase === 'playing' && (
              <div className="flex items-center gap-2 bg-[#120922]/95 border border-emerald-400/55 text-emerald-200 px-4 py-2 rounded-xl shadow-xl text-xs sm:text-sm font-bold">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{hud.interactionToast}</span>
              </div>
            )}

            {hud.wanted > 0 && hud.phase === 'playing' && (
              <div className="hidden sm:flex flex-col items-center gap-1 bg-rose-950/92 border border-pink-500/50 text-rose-100 px-4 py-2 rounded-xl shadow-lg">
                <div className="flex items-center gap-2 text-sm font-bold whitespace-nowrap">
                  <ShieldAlert className="w-4 h-4 text-pink-400" />
                  <span>
                    {hud.wanted >= 4
                      ? 'مروحية الشرطة تلاحقك! ادخل Pay \'n\' Spray فوراً'
                      : 'الشرطة تطاردك — قاتل أو ادخل ورشة Pay \'n\' Spray'}
                  </span>
                </div>
                {hud.wantedCooldownProgress > 0.05 && (
                  <div className="w-44 h-1 bg-rose-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-100"
                      style={{ width: `${Math.round(hud.wantedCooldownProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Left Zone (RTL End): Wanted Stars & Vice City Radar */}
          <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
            <div
              className="bg-[#120922]/90 border border-pink-500/35 rounded-xl px-3 py-1 flex items-center gap-1.5 shadow-lg"
              aria-label={`مستوى المطاردة ${hud.wanted} من 5`}
            >
              <span className="hidden sm:inline text-xs text-pink-200 ml-1">المطلوب</span>
              <span className="font-hud text-sm sm:text-lg tracking-widest text-cyan-300" dir="ltr">
                {'★'.repeat(hud.wanted)}
                <span className="text-slate-700">{'★'.repeat(5 - hud.wanted)}</span>
              </span>
            </div>

            <RadarMinimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerHeading={hud.playerHeading}
              blips={hud.blips}
              buildings={hud.mapBuildings}
              districtName={hud.districtName}
              missionActive={hud.mission.active}
              onOpenMap={() => {
                engineRef.current?.exitPointerLock();
                setMapOpen(true);
              }}
            />
          </div>
        </header>
      )}

      {/* GTA SA Mobile Touch Controls Overlay */}
      {hud.phase === 'playing' && showTouchPad && !mapOpen && (
        <TouchPad
          onAnalogChange={(x, y) => engineRef.current?.setAnalogInput(x, y)}
          onVirtualInput={(patch) => engineRef.current?.setVirtualInput(patch)}
          onAttackHold={(held) => engineRef.current?.setAttackHeld(held)}
          onAimToggle={() => engineRef.current?.setAiming(!hud.aiming)}
          onCycleWeapon={() => engineRef.current?.cycleWeapon()}
          onToggleVehicle={() => engineRef.current?.toggleVehicle()}
          onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
          onJump={() => engineRef.current?.triggerJump()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onCycleRadio={() => engineRef.current?.cycleRadio()}
          onShopAction={() => engineRef.current?.triggerShopAction()}
          weapon={hud.weapon}
          aiming={hud.aiming}
          headlightsOn={hud.headlightsOn}
          inCar={hud.inCar}
          canEnterCar={hud.canEnterCar}
          hasShopPrompt={Boolean(hud.nearShopPrompt)}
        />
      )}

      {/* Collapsible Bottom Control Dock */}
      {hud.phase !== 'menu' && hud.phase !== 'intro' && (
        <div
          className={`fixed bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 max-w-[96vw] ${
            dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
          }`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#120922]/92 border border-b-0 border-pink-500/35 text-[11px] font-semibold text-pink-200 hover:text-white transition-colors whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>إظهار الشريط (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>إخفاء الشريط (H)</span>
              </>
            )}
          </button>

          <div className="bg-[#120922]/92 border border-pink-500/35 rounded-xl px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-xl flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <div className="flex items-baseline gap-1.5 pl-2 sm:pl-3 border-l border-white/10">
              <span className="font-hud text-lg sm:text-xl font-bold text-cyan-300 tabular-nums" dir="ltr">
                {hud.speedKmh}
              </span>
              <span className="text-[10px] sm:text-[11px] text-pink-300 font-hud">KM/H</span>
            </div>

            <div className="hidden lg:flex items-center gap-1 bg-slate-950/80 p-1 rounded-lg border border-white/10">
              {timeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = hud.timeOfDay === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => engineRef.current?.setTimeOfDay(opt.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-pink-500 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.setAiming(!hud.aiming)}
              disabled={hud.inCar || (hud.weapon !== 'pistol' && hud.weapon !== 'smg')}
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                hud.aiming
                  ? 'bg-cyan-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-900 hover:bg-slate-800 text-cyan-200 cursor-pointer disabled:opacity-40'
              }`}
              title="تنشين (كليك يمين / Z)"
            >
              <Focus className="w-3.5 h-3.5" />
              <span>تصويب (Z)</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.triggerAttack()}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="هجوم / إطلاق نار (F)"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>هجوم (F)</span>
            </button>

            {hud.inCar && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleHeadlights()}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.headlightsOn
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300'
                }`}
                title="كشافات السيارة (L)"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span className="hidden md:inline">كشافات (L)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                engineRef.current?.setGraphicsPreset(
                  hud.graphicsPreset === 'ultra' ? 'high' : 'ultra'
                )
              }
              className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hud.graphicsPreset === 'ultra'
                  ? 'bg-fuchsia-600 text-white'
                  : 'bg-slate-900 text-slate-300'
              }`}
              title="جودة الجرافيك"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{hud.graphicsPreset === 'ultra' ? 'Ultra' : 'High'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                engineRef.current?.exitPointerLock();
                setMapOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="فتح خريطة المدينة (Tab)"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">الخريطة (Tab)</span>
            </button>

            <button
              type="button"
              disabled={!hud.inCar && !hud.canEnterCar}
              onClick={() => engineRef.current?.toggleVehicle()}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                hud.inCar
                  ? 'bg-pink-500 text-white hover:bg-pink-400 cursor-pointer'
                  : hud.canEnterCar
                    ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer'
                    : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>{hud.inCar ? 'نزول (E)' : 'ركوب (E)'}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.cycleCameraMode()}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">{cameraLabel} (C)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTouchPad((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showTouchPad
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300'
              }`}
              title="إظهار أو إخفاء أزرار اللمس"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">أزرار اللمس</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="ملء الشاشة"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors shrink-0 cursor-pointer"
              title="ملء الشاشة"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-cyan-300" />
              ) : (
                <Maximize2 className="w-4 h-4 text-pink-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleSound()}
              aria-label={hud.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              {hud.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.setPaused(hud.phase === 'playing')}
              aria-label="إيقاف مؤقت"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              {hud.phase === 'paused' ? (
                <Play className="w-4 h-4 text-emerald-400" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Full Twin-City Map Modal */}
      {mapOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090414]/88 p-4">
          <div className="w-full max-w-3xl bg-[#140a26] border border-pink-500/50 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  خريطة المدينتين — فايس أبنوب ومدينة النخيل الشرقية
                </h2>
                <p className="text-xs text-cyan-300">
                  عقاراتك: {hud.propertiesOwnedCount}/{hud.propertiesTotal} · دخل سلبي: +$
                  {hud.passiveIncomePerMin}/دقيقة
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                className="p-2 rounded-lg bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-full aspect-[468/236] bg-[#180d2c] border border-cyan-400/35 rounded-xl overflow-hidden">
              {/* Nile Water Channel separating West & East Cities (x: 106..154) */}
              <div
                className="absolute inset-y-0 bg-cyan-500/35 border-x border-cyan-300/40"
                style={{ left: toMapXPct(106), width: `${((154 - 106) / 468) * 100}%` }}
              />

              {/* Eastern Golden Sandy Beach (x: 274..318) & Open Vice Ocean (x: 318..350) */}
              <div
                className="absolute inset-y-0 bg-amber-300/35 border-l border-amber-200/40"
                style={{ left: toMapXPct(274), width: `${((318 - 274) / 468) * 100}%` }}
              />
              <div
                className="absolute inset-y-0 bg-sky-500/40 border-l border-cyan-200/45"
                style={{ left: toMapXPct(318), width: `${((350 - 318) / 468) * 100}%` }}
              />

              {/* Harbor Piers & Lighthouse Causeway */}
              <div
                className="absolute h-2 -translate-y-1/2 bg-amber-700/90 border border-amber-300/50 rounded-r-sm"
                style={{ left: toMapXPct(282), width: `${((344 - 282) / 468) * 100}%`, top: toMapZPct(56) }}
              />
              <div
                className="absolute h-2 -translate-y-1/2 bg-amber-700/90 border border-amber-300/50 rounded-r-sm"
                style={{ left: toMapXPct(282), width: `${((344 - 282) / 468) * 100}%`, top: toMapZPct(92) }}
              />
              <div
                className="absolute h-2 -translate-y-1/2 bg-slate-400/80 border border-white/40 rounded-r-sm"
                style={{ left: toMapXPct(274), width: `${((336 - 274) / 468) * 100}%`, top: toMapZPct(-82) }}
              />
              <div
                title="منارة فايس أبنوب"
                className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 border-2 border-red-500 shadow"
                style={{ left: toMapXPct(336), top: toMapZPct(-82) }}
              />

              {/* West City N-S Roads */}
              {[-90, -60, -30, 0, 30, 60, 90].map((c) => (
                <div
                  key={`wns-${c}`}
                  className="absolute inset-y-0 w-2 -translate-x-1/2 bg-slate-900/90 border-x border-white/5"
                  style={{ left: toMapXPct(c) }}
                />
              ))}
              {/* East City N-S Roads */}
              {[170, 200, 230, 260].map((c) => (
                <div
                  key={`ens-${c}`}
                  className="absolute inset-y-0 w-2 -translate-x-1/2 bg-slate-900/90 border-x border-white/5"
                  style={{ left: toMapXPct(c) }}
                />
              ))}
              {/* E-W Roads across West & East Cities */}
              {[-90, -60, -30, 0, 30, 60, 90].map((c) => (
                <div key={`ew-${c}`}>
                  <div
                    className="absolute h-2 -translate-y-1/2 bg-slate-900/90 border-y border-white/5"
                    style={{ left: '0%', width: toMapXPct(106), top: toMapZPct(c) }}
                  />
                  <div
                    className="absolute h-2 -translate-y-1/2 bg-slate-900/90 border-y border-white/5"
                    style={{
                      left: toMapXPct(154),
                      width: `${((274 - 154) / 468) * 100}%`,
                      top: toMapZPct(c),
                    }}
                  />
                </div>
              ))}

              {/* 3 Waterfront Bridges + Elevated East Overpass */}
              {[-60, 0, 60].map((bz) => (
                <div
                  key={`mbr-${bz}`}
                  className="absolute h-2 -translate-y-1/2 bg-pink-500/80 border border-white/40 rounded-sm"
                  style={{
                    left: toMapXPct(92),
                    width: `${((168 - 92) / 468) * 100}%`,
                    top: toMapZPct(bz),
                  }}
                />
              ))}
              <div
                className="absolute w-2 -translate-x-1/2 bg-cyan-400/75 border border-white/40 rounded-sm"
                style={{
                  left: toMapXPct(200),
                  top: toMapZPct(-76),
                  height: `${(152 / 236) * 100}%`,
                }}
              />

              {/* Actual City & Enterable Building Footprints */}
              {hud.mapBuildings.map((b, idx) => {
                const leftPct = ((b.minX + 118) / 468) * 100;
                const topPct = ((b.minZ + 118) / 236) * 100;
                const wPct = ((b.maxX - b.minX) / 468) * 100;
                const hPct = ((b.maxZ - b.minZ) / 236) * 100;
                const isSpecial = b.kind && b.kind !== 'building';
                const bgClass =
                  b.kind === 'house'
                    ? 'bg-pink-500/85 border-white'
                    : b.kind === 'diner'
                      ? 'bg-cyan-400/85 border-white'
                      : b.kind === 'barber'
                        ? 'bg-amber-400/85 border-white'
                        : b.kind === 'bank'
                          ? 'bg-purple-500/85 border-white'
                          : b.kind === 'club'
                            ? 'bg-fuchsia-500/85 border-white'
                            : b.kind === 'hospital'
                              ? 'bg-rose-500/85 border-white'
                              : b.kind === 'mall'
                                ? 'bg-emerald-400/85 border-white'
                                : b.kind === 'lounge'
                                  ? 'bg-sky-400/85 border-white'
                                  : b.kind === 'port'
                                    ? 'bg-blue-500/85 border-white'
                                    : b.kind === 'lighthouse'
                                      ? 'bg-orange-500/90 border-white'
                                      : 'bg-slate-400/35 border-pink-400/25';
                const shortLabel =
                  b.kind === 'house'
                    ? 'منزل'
                    : b.kind === 'diner'
                      ? 'مطعم'
                      : b.kind === 'barber'
                        ? 'حلاق'
                        : b.kind === 'bank'
                          ? 'بنك'
                          : b.kind === 'club'
                            ? 'نادي'
                            : b.kind === 'hospital'
                              ? 'مستشفى'
                              : b.kind === 'mall'
                                ? 'مول'
                                : b.kind === 'port'
                                  ? 'ميناء'
                                  : b.kind === 'lighthouse'
                                    ? 'منارة'
                                    : 'لاونج';
                return (
                  <div
                    key={`mb-${idx}`}
                    title={b.label}
                    className={`absolute rounded-[2px] border ${bgClass} flex items-center justify-center`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${wPct}%`,
                      height: `${hPct}%`,
                    }}
                  >
                    {isSpecial && (
                      <span className="text-[7px] font-extrabold text-slate-950 leading-none truncate px-0.5">
                        {shortLabel}
                      </span>
                    )}
                  </div>
                );
              })}

              {hud.blips.map((b, i) => {
                if (b.kind === 'npc' || b.kind === 'coin' || b.kind === 'interior') return null;
                const colorClass =
                  b.kind === 'mission'
                    ? 'bg-pink-500 w-3.5 h-3.5 ring-2 ring-white'
                    : b.kind === 'shop'
                      ? 'bg-amber-400 w-3 h-3'
                      : b.kind === 'property'
                        ? 'bg-fuchsia-400 w-3 h-3'
                        : b.kind === 'landmark'
                          ? 'bg-emerald-400 w-3 h-3'
                          : b.kind === 'port'
                            ? 'bg-sky-400 w-3 h-3 ring-1 ring-white'
                            : b.kind === 'lighthouse'
                              ? 'bg-amber-300 w-3 h-3 ring-1 ring-red-500'
                              : b.kind === 'gang'
                                ? 'bg-purple-500 w-2.5 h-2.5'
                                : b.kind === 'police'
                                  ? 'bg-red-500 w-3 h-3'
                                  : 'bg-cyan-300 w-2.5 h-2.5';
                return (
                  <div
                    key={`fm-${i}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${colorClass}`}
                    style={{ left: toMapXPct(b.x), top: toMapZPct(b.z) }}
                  />
                );
              })}

              {/* Tommy Marker */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-cyan-300 border-2 border-white shadow-lg"
                style={{ left: toMapXPct(hud.playerX), top: toMapZPct(hud.playerZ) }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-pink-500 inline-block" />
                <span>منزل تومي</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" />
                <span>مطعم / لاونج</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                <span>حلاق / أسلحة</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-500 inline-block" />
                <span>بنك / نادي ماليبو</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
                <span>مستشفى + مول</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />
                <span>الشاطئ والميناء والمنارة</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Start Menu Overlay (Vice City Edition) */}
      {hud.phase === 'menu' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0e071c]/75 p-4 sm:p-6">
          <div className="w-full max-w-lg bg-[#140a26] border border-pink-500/45 rounded-2xl p-6 sm:p-8 shadow-2xl text-center">
            <p className="text-xs font-semibold text-cyan-300 tracking-wide mb-2">
              نسخة الكمبيوتر (PC) · تومي فيرسيتي ({hud.boneCount} عظمة) · أسلحة + راديو + عقارات
            </p>
            <h1 className="font-hud text-4xl sm:text-5xl font-bold text-pink-400 tracking-tight">
              GTA VICE ABNUB
            </h1>
            <p className="text-base sm:text-lg font-bold text-cyan-300 mt-1">
              نسخة الكمبيوتر الاحترافية ثلاثية الأبعاد
            </p>
            <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
              العب بالماوس والكيبورد بالكامل: وجّه الكاميرا بحرية 360°، صوّب وأطلق النار بالماوس، ادخل المباني، واشترِ العقارات وواجه الشرطة.
            </p>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-slate-950/80 border border-pink-500/25 rounded-lg p-2.5">
                <div className="font-hud text-pink-400 font-bold">WASD + Shift</div>
                <div className="text-slate-300 mt-1">حركة وجري / قيادة</div>
              </div>
              <div className="bg-slate-950/80 border border-pink-500/25 rounded-lg p-2.5">
                <div className="font-hud text-cyan-300 font-bold">ماوس + عجلة</div>
                <div className="text-slate-300 mt-1">كاميرا 360° وزوم</div>
              </div>
              <div className="bg-slate-950/80 border border-pink-500/25 rounded-lg p-2.5">
                <div className="font-hud text-pink-400 font-bold">كليك يمين / يسار</div>
                <div className="text-slate-300 mt-1">تصويب وإطلاق نار</div>
              </div>
              <div className="bg-slate-950/80 border border-pink-500/25 rounded-lg p-2.5">
                <div className="font-hud text-cyan-300 font-bold">1-4 / E / Tab</div>
                <div className="text-slate-300 mt-1">أسلحة / سيارة / خريطة</div>
              </div>
            </div>

            {hud.highScore > 0 && (
              <div className="mt-4 text-xs text-slate-300">
                أفضل رصيد مسجل:{' '}
                <span className="font-hud text-emerald-400 font-bold">{formatMoney(hud.highScore)}</span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-extrabold text-base transition-colors cursor-pointer whitespace-nowrap shadow-lg"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>ابدأ اللعب الآن</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.replayIntro()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/35 text-cyan-300 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>المقدمة</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-4 h-4" />
                <span>ملء الشاشة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0e071c]/72 p-6">
          <div className="w-full max-w-sm bg-[#140a26] border border-pink-500/40 rounded-2xl p-7 text-center shadow-2xl">
            <h2 className="text-2xl font-bold text-white">اللعبة متوقفة مؤقتاً</h2>
            <p className="text-sm text-slate-300 mt-2">
              الرصيد الحالي: <span className="font-hud text-emerald-400">{formatMoney(hud.money)}</span>
            </p>
            <p className="text-xs text-cyan-300/90 mt-2">
              اختصارات PC: ESC / P للاستكمال · Tab للخريطة · L للكشافات · R للراديو
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                استكمال اللعب
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
              >
                إعادة البدء من جديد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GTA V WASTED Slow-Motion Sequence Overlay */}
      {hud.phase === 'wasted' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center pointer-events-auto">
          {/* Brief initial crimson flash followed by dark vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                hud.wastedProgress < 0.22
                  ? `radial-gradient(circle, rgba(220,38,38,${(0.32 * (1 - hud.wastedProgress / 0.22)).toFixed(2)}) 0%, rgba(0,0,0,0.68) 100%)`
                  : 'radial-gradient(circle, rgba(0,0,0,0.18) 28%, rgba(0,0,0,0.82) 100%)',
            }}
          />

          {/* Slammed GTA V WASTED Center Banner */}
          <div
            className="relative w-full py-5 sm:py-7 flex flex-col items-center justify-center border-y border-white/15 bg-black/72 transition-all duration-300"
            style={{
              opacity: Math.min(1, hud.wastedProgress * 4),
              transform: `scale(${Math.max(1, 1.38 - Math.min(1, hud.wastedProgress * 4.5) * 0.38).toFixed(3)})`,
            }}
          >
            <h2
              dir="ltr"
              className="font-hud text-6xl sm:text-8xl font-black tracking-[0.14em] text-[#ef4444] uppercase select-none"
              style={{
                textShadow:
                  '0 6px 26px rgba(0,0,0,0.95), 0 2px 0 rgba(0,0,0,0.9), 0 0 24px rgba(239,68,68,0.45)',
              }}
            >
              WASTED
            </h2>
            <p className="text-sm sm:text-base font-bold text-slate-200 mt-1.5 tracking-wide">
              سقطت في شوارع فايس أبنوب
            </p>

            {hud.wastedProgress >= 0.72 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 px-4">
                <button
                  type="button"
                  onClick={() => engineRef.current?.respawnFromHospital()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm sm:text-base shadow-xl transition-colors cursor-pointer"
                >
                  <span>الخروج من المستشفى (-$100)</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/20 text-slate-200 font-bold text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة من البداية</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Busted Overlay */}
      {hud.phase === 'busted' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-rose-950/78 p-6">
          <div className="w-full max-w-md bg-[#140a26] border border-pink-500/50 rounded-2xl p-8 text-center shadow-2xl">
            <p className="font-hud text-xs font-bold text-pink-400 tracking-widest">BUSTED / WASTED</p>
            <h2 className="text-3xl font-extrabold text-white mt-1">انتهت الجولة!</h2>
            <p className="text-sm text-slate-300 mt-2">
              تم إيقافك في شوارع فايس أبنوب، لكن عقاراتك المملوكة ستبقى معك.
            </p>

            {hud.lastRunStats && (
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="bg-slate-950 border border-white/10 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">الأموال</div>
                  <div className="font-hud text-sm font-bold text-pink-400 mt-1" dir="ltr">
                    {formatMoney(hud.lastRunStats.moneyLost)}
                  </div>
                </div>
                <div className="bg-slate-950 border border-white/10 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">المهمات</div>
                  <div className="font-hud text-sm font-bold text-emerald-400 mt-1">
                    {hud.lastRunStats.missionsDone}
                  </div>
                </div>
                <div className="bg-slate-950 border border-white/10 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">العصابات</div>
                  <div className="font-hud text-sm font-bold text-purple-300 mt-1">
                    {hud.lastRunStats.gangsDefeated}
                  </div>
                </div>
                <div className="bg-slate-950 border border-white/10 rounded-xl p-2.5">
                  <div className="text-[11px] text-slate-400">البقاء</div>
                  <div className="font-hud text-sm font-bold text-cyan-300 mt-1">
                    {hud.lastRunStats.survivedSeconds} ث
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-extrabold text-base transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>العب جولة جديدة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
