import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Car,
  Crosshair,
  Focus,
  Footprints,
  Gauge,
  Lightbulb,
  Octagon,
  Radio,
  ShoppingBag,
  Swords,
} from 'lucide-react';
import type { WeaponId } from '../game/types';

interface TouchPadProps {
  onAnalogChange: (x: number, y: number) => void;
  onVirtualInput: (patch: {
    up?: boolean;
    down?: boolean;
    left?: boolean;
    right?: boolean;
    brake?: boolean;
    sprint?: boolean;
  }) => void;
  onAttackHold: (held: boolean) => void;
  onAimToggle: () => void;
  onCycleWeapon: () => void;
  onToggleVehicle: () => void;
  onToggleHeadlights: () => void;
  onJump: () => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onShopAction: () => void;
  weapon: WeaponId;
  aiming: boolean;
  headlightsOn: boolean;
  inCar: boolean;
  canEnterCar: boolean;
  hasShopPrompt: boolean;
}

export const TouchPad: React.FC<TouchPadProps> = ({
  onAnalogChange,
  onVirtualInput,
  onAttackHold,
  onAimToggle,
  onCycleWeapon,
  onToggleVehicle,
  onToggleHeadlights,
  onJump,
  onCycleCamera,
  onCycleRadio,
  onShopAction,
  weapon,
  aiming,
  headlightsOn,
  inCar,
  canEnterCar,
  hasShopPrompt,
}) => {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const activeStickPointer = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  const MAX_RADIUS = 44;

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    onAnalogChange(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const resetStick = () => {
    activeStickPointer.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onAnalogChange(0, 0);
  };

  const bindHold = (key: 'up' | 'down' | 'left' | 'right' | 'brake' | 'sprint') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      onVirtualInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
  });

  const isGun = weapon === 'pistol' || weapon === 'smg';

  return (
    <div
      className="fixed inset-x-3 sm:inset-x-5 bottom-20 sm:bottom-24 z-20 flex items-end justify-between pointer-events-none select-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      dir="ltr"
    >
      {/* LEFT ZONE (GTA SA Mobile): 360° Analog Stick on foot OR Left/Right Steering in car */}
      <div className="pointer-events-auto flex items-end gap-2">
        {!inCar ? (
          <div
            ref={stickBaseRef}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              activeStickPointer.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activeStickPointer.current !== e.pointerId) return;
              e.stopPropagation();
              updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (activeStickPointer.current !== e.pointerId) return;
              e.stopPropagation();
              resetStick();
            }}
            onPointerCancel={(e) => {
              if (activeStickPointer.current !== e.pointerId) return;
              e.stopPropagation();
              resetStick();
            }}
            className="relative w-32 h-32 rounded-full bg-[#120922]/75 border-2 border-cyan-400/50 shadow-xl flex items-center justify-center touch-none"
            aria-label="عصا التحكم بالحركة"
          >
            <div className="w-20 h-20 rounded-full border border-pink-500/30 pointer-events-none" />
            <div
              className="absolute w-14 h-14 rounded-full bg-gradient-to-br from-pink-500 to-cyan-400 border-2 border-white/80 shadow-lg pointer-events-none"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="انعطاف لليسار"
              className="w-16 h-16 rounded-full bg-[#120922]/85 border-2 border-cyan-400/55 text-white flex items-center justify-center active:bg-cyan-500 active:text-slate-950 shadow-lg"
              {...bindHold('left')}
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              aria-label="انعطاف لليمين"
              className="w-16 h-16 rounded-full bg-[#120922]/85 border-2 border-cyan-400/55 text-white flex items-center justify-center active:bg-cyan-500 active:text-slate-950 shadow-lg"
              {...bindHold('right')}
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>

      {/* RIGHT ZONE (GTA SA Mobile): Combat Attack, ADS Aim, Weapon Switch, Headlights, Pedals */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2">
          {hasShopPrompt && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onShopAction();
              }}
              className="px-3.5 h-12 rounded-full bg-amber-400 text-slate-950 border-2 border-white font-extrabold text-xs flex items-center gap-1.5 shadow-lg active:scale-95"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>شراء</span>
            </button>
          )}

          {inCar && (
            <>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleHeadlights();
                }}
                aria-label="كشافات السيارة"
                className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-lg ${
                  headlightsOn
                    ? 'bg-amber-300 border-white text-slate-950'
                    : 'bg-[#120922]/88 border-slate-500 text-slate-300'
                }`}
              >
                <Lightbulb className="w-5 h-5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleRadio();
                }}
                aria-label="تغيير محطة الراديو"
                className="w-12 h-12 rounded-full bg-[#120922]/88 border-2 border-amber-400/55 text-amber-300 flex items-center justify-center active:bg-amber-400 active:text-slate-950 shadow-lg"
              >
                <Radio className="w-5 h-5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleCamera();
                }}
                aria-label="تبديل الكاميرا"
                className="w-12 h-12 rounded-full bg-[#120922]/88 border-2 border-pink-400/50 text-cyan-300 flex items-center justify-center active:bg-pink-500 active:text-white shadow-lg"
              >
                <Camera className="w-5 h-5" />
              </button>
            </>
          )}

          {(inCar || canEnterCar) && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onToggleVehicle();
              }}
              className="w-14 h-14 rounded-full bg-cyan-400 text-slate-950 border-2 border-white/80 font-extrabold text-[11px] flex flex-col items-center justify-center shadow-lg active:scale-95"
            >
              <Car className="w-5 h-5" />
              <span>{inCar ? 'نزول' : 'ركوب'}</span>
            </button>
          )}
        </div>

        {!inCar ? (
          <div className="flex items-end gap-2">
            {isGun && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onAimToggle();
                }}
                className={`w-12 h-12 rounded-full border-2 font-bold text-[10px] flex flex-col items-center justify-center shadow-lg active:scale-95 ${
                  aiming
                    ? 'bg-cyan-400 border-white text-slate-950'
                    : 'bg-[#120922]/90 border-cyan-400/60 text-cyan-300'
                }`}
                title="وضع التنشين (Z / كليك يمين)"
              >
                <Focus className="w-4 h-4" />
                <span>تصويب</span>
              </button>
            )}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onCycleWeapon();
              }}
              className="w-12 h-12 rounded-full bg-[#120922]/90 border-2 border-amber-400/60 text-amber-300 font-bold text-[10px] flex flex-col items-center justify-center shadow-lg active:scale-95"
              title="تبديل السلاح"
            >
              <Swords className="w-4 h-4" />
              <span>سلاح</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                onAttackHold(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onAttackHold(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                onAttackHold(false);
              }}
              className="w-16 h-16 rounded-full bg-rose-600/92 border-2 border-white/80 text-white font-extrabold text-xs flex flex-col items-center justify-center gap-0.5 shadow-lg active:bg-rose-500"
            >
              <Crosshair className="w-5 h-5" />
              <span>{isGun ? 'إطلاق' : 'ضرب'}</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="w-13 h-13 rounded-full bg-pink-500/92 border-2 border-white/60 text-white font-extrabold text-xs flex items-center justify-center shadow-lg active:bg-pink-400"
            >
              قفز
            </button>
            <button
              type="button"
              className="w-14 h-14 rounded-full bg-[#120922]/88 border-2 border-cyan-400/65 text-cyan-200 font-extrabold text-xs flex flex-col items-center justify-center gap-0.5 shadow-lg active:bg-cyan-400 active:text-slate-950"
              {...bindHold('sprint')}
            >
              <Footprints className="w-4 h-4" />
              <span>جري</span>
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-2.5">
            {isGun && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onAttackHold(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onAttackHold(false);
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  onAttackHold(false);
                }}
                className="w-14 h-14 rounded-full bg-rose-600/92 border-2 border-white/75 text-white font-extrabold text-[11px] flex flex-col items-center justify-center shadow-lg active:bg-rose-500"
              >
                <Crosshair className="w-5 h-5" />
                <span>نار</span>
              </button>
            )}
            <button
              type="button"
              aria-label="فرامل ورجوع"
              className="w-16 h-14 rounded-2xl bg-rose-600/90 border-2 border-rose-300/65 text-white font-extrabold text-xs flex flex-col items-center justify-center gap-0.5 shadow-lg active:bg-rose-500"
              {...bindHold('down')}
            >
              <Octagon className="w-4 h-4" />
              <span>فرامل</span>
            </button>
            <button
              type="button"
              aria-label="دواسة البنزين"
              className="w-16 h-20 rounded-2xl bg-emerald-500/92 border-2 border-white/75 text-slate-950 font-extrabold text-xs flex flex-col items-center justify-center gap-1 shadow-lg active:bg-emerald-400"
              {...bindHold('up')}
            >
              <Gauge className="w-5 h-5" />
              <span>بنزين</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
