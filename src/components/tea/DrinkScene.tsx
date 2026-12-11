import { useId, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { BuddyMascot } from '../BuddyMascot';
import { TeaTray } from './TeaTray';
import { TeaCup } from './TeaCup';
import { teaLayout, type TeaController } from './useTeaController';
import { cn } from '../../lib/cn';
import { drinkOptions, snackOptions } from '../../data/personalization';
import type { AnimalId, DrinkId, Localized, SnackId } from '../../types';

function optionLabel<T extends string>(
  options: readonly { id: T; label: Localized }[],
  id: T | undefined,
  fallbackId: T,
): string {
  return options.find((option) => option.id === (id ?? fallbackId))?.label.en ?? String(id ?? fallbackId);
}

export function DrinkCup({ drink, ripple, animate, label }: {
  drink: DrinkId; ripple: boolean; animate: boolean; label?: string;
}) {
  const ariaLabel = label ? `${label} cup` : undefined;

  if (drink === 'tea') return <TeaCup ripple={ripple} animate={animate} />;

  if (drink === 'coffee') {
    return (
      <div className={cn('relative h-full w-full', ripple ? 'tea-sway' : animate ? 'animate-float' : '')}>
        <svg viewBox="0 0 140 130" className="h-full w-full drop-shadow-[0_10px_14px_rgba(80,40,10,.25)]" role="img" aria-label={ariaLabel ?? 'Hot coffee with steam'}>
          <ellipse cx="70" cy="119" rx="41" ry="6" fill="#000" opacity=".13" />
          <path className={animate ? 'steam-wisp' : ''} d="M52 24 q-8 -9 0 -17 M72 22 q-8 -9 0 -17 M92 24 q-8 -9 0 -17" stroke="#A4714A" strokeWidth="3" fill="none" opacity=".55" strokeLinecap="round" />
          <path d="M22 32 h86 v54 a26 26 0 0 1 -26 26 H48 a26 26 0 0 1 -26 -26 Z" fill="#FFF8EE" stroke="#B98A62" strokeWidth="3" />
          <ellipse cx="65" cy="34" rx="42" ry="9" fill="#C6A07A" />
          <ellipse cx="65" cy="34" rx="33" ry="6" fill="#6B3F27" />
          {ripple && <ellipse className="tea-ripple" cx="65" cy="34" rx="10" ry="3" fill="none" stroke="#F5D9B0" strokeWidth="2.5" />}
          <path d="M110 46 q18 2 15 14 q-3 11 -16 9" fill="none" stroke="#B98A62" strokeWidth="6" />
          <path d="M32 50 v34" stroke="#fff" strokeWidth="4" opacity=".45" strokeLinecap="round" />
          <path d="M28 33 h74" stroke="#E4CFA8" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (drink === 'other') {
    return (
      <div className={cn('relative h-full w-full', ripple ? 'tea-sway' : animate ? 'animate-float' : '')}>
        <svg viewBox="0 0 140 130" className="h-full w-full" role="img" aria-label={ariaLabel ?? 'A cosy surprise drink'}>
          <ellipse cx="70" cy="119" rx="41" ry="6" fill="#000" opacity=".13" />
          <path className={animate ? 'steam-wisp' : ''} d="M52 26 q-8 -9 0 -17 M72 24 q-8 -9 0 -17 M92 26 q-8 -9 0 -17" stroke="#A4714A" strokeWidth="3" fill="none" opacity=".5" strokeLinecap="round" />
          <path d="M24 32 h84 v54 a26 26 0 0 1 -26 26 H50 a26 26 0 0 1 -26 -26 Z" fill="#FFF8EE" stroke="#B98A62" strokeWidth="3" />
          <ellipse cx="66" cy="34" rx="42" ry="9" fill="#C58A63" />
          <ellipse cx="66" cy="34" rx="33" ry="6" fill="#8B5A3C" />
          <path d="M18 52 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" fill="#D97A2B" className={animate ? 'fb-party-hop' : ''} />
          {ripple && <ellipse className="tea-ripple" cx="66" cy="34" rx="10" ry="3" fill="none" stroke="#FFF0D0" strokeWidth="2.5" />}
          <path d="M110 46 q18 2 15 14 q-3 11 -16 9" fill="none" stroke="#B98A62" strokeWidth="6" />
          <path d="M34 50 v34" stroke="#fff" strokeWidth="4" opacity=".45" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div className={cn('relative h-full w-full', ripple ? 'tea-sway' : animate ? 'animate-float' : '')}>
      {drink === 'hot_chocolate' && (
        <svg viewBox="0 0 140 130" className="h-full w-full" role="img" aria-label={ariaLabel ?? 'Hot chocolate with marshmallows'}>
          <ellipse cx="70" cy="119" rx="42" ry="6" fill="#000" opacity=".13" />
          <path className={animate ? 'steam-wisp' : ''} d="M52 28 q-8 -10 0 -18 M72 26 q-8 -10 0 -18 M92 28 q-8 -10 0 -18" stroke="#A4714A" strokeWidth="3" fill="none" opacity=".55" strokeLinecap="round" />
          <path d="M22 32 h88 v52 a26 26 0 0 1 -26 26 H48 a26 26 0 0 1 -26 -26 Z" fill="#FFF8EE" stroke="#B98A62" strokeWidth="3" />
          <ellipse cx="66" cy="34" rx="42" ry="9" fill="#A96A42" />
          <ellipse cx="66" cy="34" rx="33" ry="6" fill="#6E4026" />
          <g className={animate ? 'fb-ice-float' : ''}>
            <circle cx="52" cy="30" r="7" fill="#FFF" stroke="#E8D6C0" strokeWidth="1.5" />
            <circle cx="69" cy="28" r="7" fill="#FFF" stroke="#E8D6C0" strokeWidth="1.5" />
            <circle cx="84" cy="32" r="6" fill="#FFF" stroke="#E8D6C0" strokeWidth="1.5" />
          </g>
          {ripple && <ellipse className="tea-ripple" cx="66" cy="34" rx="10" ry="3" fill="none" stroke="#FFF0D0" strokeWidth="2.5" />}
          <path d="M110 46 q18 2 15 14 q-3 11 -16 9" fill="none" stroke="#B98A62" strokeWidth="6" />
          <path d="M32 50 v34" stroke="#fff" strokeWidth="4" opacity=".45" strokeLinecap="round" />
        </svg>
      )}
      {drink === 'bubble_tea' && (
        <svg viewBox="0 0 140 130" className="h-full w-full" role="img" aria-label={ariaLabel ?? 'Bubble tea with straw and boba pearls'}>
          <ellipse cx="70" cy="119" rx="40" ry="6" fill="#000" opacity=".13" />
          <g className={animate ? 'fb-straw-wobble' : ''}>
            <path d="M88 12 L68 47" stroke="#D97A2B" strokeWidth="9" strokeLinecap="round" />
            <path d="M88 12 L68 47" stroke="#FFF3DE" strokeWidth="3" strokeLinecap="round" opacity=".7" />
          </g>
          <path d="M24 34 h82 v56 a24 24 0 0 1 -24 24 H48 a24 24 0 0 1 -24 -24 Z" fill="#FFFDF6" opacity=".78" stroke="#E4CFA8" strokeWidth="3" />
          <path d="M28 48 q40 9 74 0 v40 a20 20 0 0 1 -20 20 H48 a20 20 0 0 1 -20 -20 Z" fill="#D9B98C" />
          <ellipse cx="65" cy="48" rx="37" ry="7" fill="#EAD2A9" />
          <g className={animate ? 'fb-ice-float' : ''}>
            {[[46, 92], [62, 98], [78, 91], [54, 105], [71, 107], [88, 103]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="5.5" fill="#4A3025" />
            ))}
          </g>
          {ripple && <ellipse className="tea-ripple" cx="65" cy="48" rx="10" ry="3" fill="none" stroke="#FFF3D7" strokeWidth="2.5" />}
          <path d="M34 58 v28" stroke="#fff" strokeWidth="4" opacity=".5" strokeLinecap="round" />
        </svg>
      )}
      {drink === 'iced_coffee' && (
        <svg viewBox="0 0 140 130" className="h-full w-full" role="img" aria-label={ariaLabel ?? 'Iced coffee with ice cubes'}>
          <ellipse cx="70" cy="119" rx="40" ry="6" fill="#000" opacity=".13" />
          <path d="M25 28 h82 v62 a22 22 0 0 1 -22 22 H47 a22 22 0 0 1 -22 -22 Z" fill="#FFFDF6" opacity=".65" stroke="#E4CFA8" strokeWidth="3" />
          <path d="M29 44 q40 8 74 0 v44 a18 18 0 0 1 -18 18 H47 a18 18 0 0 1 -18 -18 Z" fill="#8B5A3C" />
          <ellipse cx="66" cy="44" rx="37" ry="6" fill="#B98B63" />
          <g className={animate ? 'fb-ice-float' : ''}>
            <rect x="42" y="48" width="18" height="15" rx="4" fill="#DFF1F6" opacity=".8" transform="rotate(-12 51 55)" />
            <rect x="67" y="52" width="17" height="15" rx="4" fill="#E9F8FA" opacity=".82" transform="rotate(9 75 59)" />
            <rect x="54" y="73" width="16" height="13" rx="4" fill="#DFF1F6" opacity=".7" transform="rotate(16 62 79)" />
          </g>
          {ripple && <ellipse className="tea-ripple" cx="66" cy="44" rx="10" ry="3" fill="none" stroke="#FFF0D0" strokeWidth="2.5" />}
          <path d="M104 32 L124 118" stroke="#D97A2B" strokeWidth="7" strokeLinecap="round" />
          <path d="M34 56 v30" stroke="#fff" strokeWidth="4" opacity=".45" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

/** Exported so Settings and onboarding can preview the saved snack. */
export function SnackPlate({ snack, label }: { snack: SnackId; label?: string }) {
  const pieces: Record<SnackId, ReactNode> = {
    biscuits: (
      <>
        <circle cx="74" cy="58" r="12" fill="#ECC888" stroke="#A8703F" strokeWidth="2.5" />
        <circle cx="70" cy="54" r="2" fill="#9C663A" /><circle cx="79" cy="61" r="2" fill="#9C663A" />
        <circle cx="118" cy="72" r="12" fill="#ECC888" stroke="#A8703F" strokeWidth="2.5" />
        <circle cx="114" cy="68" r="2" fill="#9C663A" /><circle cx="123" cy="75" r="2" fill="#9C663A" />
      </>
    ),
    cookies: (
      <>
        <circle cx="74" cy="57" r="13" fill="#C98A45" stroke="#8A5B2C" strokeWidth="2" />
        <circle cx="74" cy="57" r="4" fill="#5B3A22" /><circle cx="122" cy="72" r="13" fill="#C98A45" stroke="#8A5B2C" strokeWidth="2" />
        <circle cx="122" cy="72" r="4" fill="#5B3A22" />
      </>
    ),
    cake: (
      <>
        <path d="M62 76 L73 42 Q85 37 97 42 L108 76 Z" fill="#F3D7A4" stroke="#B9824B" strokeWidth="2.5" />
        <path d="M72 45 Q85 39 97 45 L100 54 Q85 49 69 54 Z" fill="#F6A8B8" />
        <circle cx="85" cy="41" r="4" fill="#C7484F" />
        <path d="M85 38 q4 -6 9 -5" stroke="#4E8F5D" strokeWidth="2.5" fill="none" />
        <path d="M63 75 h44" stroke="#C79A62" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
    nuts: (
      <>
        <ellipse cx="74" cy="60" rx="10" ry="7" fill="#D8A85B" stroke="#A5793A" strokeWidth="2" />
        <ellipse cx="114" cy="74" rx="10" ry="7" fill="#D8A85B" stroke="#A5793A" strokeWidth="2" transform="rotate(28 114 74)" />
        <ellipse cx="94" cy="43" rx="9" ry="6" fill="#C9954C" stroke="#A5793A" strokeWidth="2" />
      </>
    ),
    fruit: (
      <>
        <circle cx="74" cy="58" r="12" fill="#D9534F" />
        <path d="M74 46 q5 -9 11 -8" stroke="#4E8F5D" strokeWidth="3" fill="none" />
        <circle cx="116" cy="70" r="11" fill="#E7B13C" />
        <path d="M116 59 q5 -8 10 -7" stroke="#4E8F5D" strokeWidth="3" fill="none" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 200 130"
      className="h-full w-full drop-shadow-[0_8px_12px_rgba(80,40,10,.2)]"
      role="img"
      aria-label={`${label ?? optionLabel(snackOptions, snack, 'biscuits')} plate`}
    >
      <ellipse cx="100" cy="65" rx="88" ry="52" fill="#FFFDF7" stroke="#DFD2BE" strokeWidth="5" />
      <ellipse cx="100" cy="65" rx="68" ry="38" fill="#F6EFE3" stroke="#EADCC6" strokeWidth="2" />
      {pieces[snack]}
    </svg>
  );
}

function SnackPiece({ snack, dipped, selected, dimmed, bites = 0, nibble = false }: {
  snack: SnackId; dipped: boolean; selected: boolean; dimmed: boolean; bites?: number; nibble?: boolean;
}) {
  const shared = cn('h-full w-full transition', selected && 'drop-shadow-[0_8px_10px_rgba(80,40,10,.35)]', dimmed && 'opacity-35');
  const rawId = useId();
  const maskId = `bite-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const mark = bites > 0 && (
    <defs>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="60" height="60">
        <rect x="0" y="0" width="60" height="60" fill="#fff" />
        <circle cx="51" cy="19" r="7" fill="#000" />
        {bites > 1 && <circle cx="51" cy="41" r="6" fill="#000" />}
      </mask>
    </defs>
  );
  const wrap = (art: ReactNode) => (
    <svg viewBox="0 0 60 60" className={shared} aria-hidden="true">
      {mark}
      <g mask={bites > 0 ? `url(#${maskId})` : undefined}>{art}</g>
      {nibble && <circle cx="52" cy="20" r="4" fill="#FFF3D6" stroke="#C58A45" strokeWidth="1.5" />}
    </svg>
  );

  if (snack === 'biscuits') {
    return wrap(<>
      <circle cx="30" cy="30" r="25" fill={dipped ? '#C79358' : '#ECC888'} stroke="#A8703F" strokeWidth="2.5" />
      <circle cx="22" cy="24" r="2.4" fill="#9C663A" /><circle cx="37" cy="22" r="2.4" fill="#9C663A" />
      <circle cx="30" cy="36" r="2.4" fill="#9C663A" />
      <path d="M20 31 q10 6 20 -1" stroke="#B37C46" strokeWidth="1.8" fill="none" />
    </>);
  }

  if (snack === 'cookies') {
    return wrap(<>
      <circle cx="30" cy="30" r="24" fill={dipped ? '#B97A3C' : '#C98A45'} stroke="#8A5B2C" strokeWidth="2.5" />
      <circle cx="22" cy="23" r="3.5" fill="#5B3A22" /><circle cx="38" cy="27" r="4" fill="#5B3A22" />
      <circle cx="29" cy="39" r="3" fill="#5B3A22" />
    </>);
  }

  if (snack === 'cake') {
    return wrap(<>
      <path d="M10 46 L21 19 Q30 15 39 19 L50 46 Z" fill={dipped ? '#DBAE79' : '#F3D7A4'} stroke="#B9824B" strokeWidth="2.5" />
      <path d="M20 23 Q30 18 40 23 L43 31 Q30 27 17 31 Z" fill="#F6A8B8" />
      <circle cx="30" cy="18" r="4" fill="#C7484F" />
      <path d="M30 15 q4 -5 8 -4" stroke="#4E8F5D" strokeWidth="2.5" fill="none" />
      <path d="M11 45 h38" stroke="#C79A62" strokeWidth="3" strokeLinecap="round" />
    </>);
  }

  if (snack === 'nuts') {
    return wrap(<>
      <ellipse cx="24" cy="35" rx="11" ry="8" fill={dipped ? '#BD8B46' : '#D8A85B'} stroke="#A5793A" strokeWidth="2.5" transform="rotate(-20 24 35)" />
      <ellipse cx="39" cy="25" rx="10" ry="7" fill={dipped ? '#B48242' : '#C9954C'} stroke="#A5793A" strokeWidth="2.5" transform="rotate(24 39 25)" />
      <path d="M18 34 q6 3 12 0" stroke="#EBCC9A" strokeWidth="2" fill="none" />
    </>);
  }

  return wrap(<>
    <circle cx="30" cy="32" r="22" fill={dipped ? '#C94A47' : '#D9534F'} stroke="#A93B38" strokeWidth="2.5" />
    <path d="M30 12 q7 -8 14 -5" stroke="#4E8F5D" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    <circle cx="23" cy="25" r="3" fill="#fff" opacity=".4" />
  </>);
}

export function DrinkScene({ controller, animate, handActive, drink, snack, animal, drinkLabel, snackLabel }: {
  controller: TeaController; animate: boolean; handActive: boolean;
  drink: DrinkId; snack: SnackId; animal: AnimalId;
  drinkLabel?: string; snackLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const drinkName = drinkLabel ?? optionLabel(drinkOptions, drink, 'tea');
  const snackName = snackLabel ?? optionLabel(snackOptions, snack, 'biscuits');

  const toPercent = (event: ReactPointerEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const { x, y } = toPercent(event);
    controller.move(x, y);
  };
  const onUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    controller.release();
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      className="relative aspect-[16/10] w-full touch-none overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-accent-soft/60 to-surface-2"
    >
      <div className="absolute inset-[3%_2%_6%_2%]"><TeaTray animate={animate} /></div>

      {/* A generous cup: easy to hit with a mouse, finger or hand pointer. */}
      <div className="absolute left-[9%] top-[8%] z-20 h-[72%] w-[34%]">
        <DrinkCup drink={drink} ripple={controller.ripple} animate={animate || controller.ripple} label={drinkName} />
      </div>
      <div className="absolute right-[2%] top-[34%] z-10 h-[44%] w-[40%]">
        <SnackPlate snack={snack} label={snackName} />
      </div>

      {controller.phase === 'ready' && (
        <>
          <span className="pointer-events-none absolute left-[11%] top-[80%] z-30 rounded-full border border-primary/30 bg-surface/85 px-2 py-0.5 text-[9px] font-black text-primary">Dip / اغمس</span>
          <span className="pointer-events-none absolute bottom-[3%] left-[30%] z-30 rounded-full border border-primary/30 bg-surface/85 px-2 py-0.5 text-[9px] font-black text-primary">Feed / أطعم</span>
        </>
      )}

      {teaLayout.snackHome.map((home, index) => {
        const isSelected = controller.selected === index;
        const pos = isSelected ? controller.position : home;
        const isDipped = controller.dipped.includes(index);
        const isFed = controller.fed.includes(index);
        const bites = controller.bites[index] ?? 0;
        const scale = isSelected ? (bites ? 0.98 : 1.15) : bites ? 0.8 : 1;
        const stateLabel = `${isDipped ? ', dipped' : ''}${isFed ? ', fed' : ''}${bites ? `, ${bites} bite${bites > 1 ? 's' : ''}` : ''}`;
        const animationClass = isSelected && controller.phase === 'dipping' ? 'treat-dip'
          : isSelected && controller.phase === 'feeding' ? 'treat-nibble' : '';
        return (
          <button
            key={index} type="button"
            aria-label={`${snackName} ${index + 1}${stateLabel}`}
            aria-pressed={isSelected}
            onPointerDown={(event) => {
              event.stopPropagation();
              if (controller.phase !== 'ready') return;
              controller.select(index, 'pointer');
              dragging.current = true;
              (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                controller.select(index, 'keyboard');
              }
            }}
            className={cn(
              'absolute h-[16%] w-[12%] rounded-full transition-[left,top] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
              isSelected ? 'z-40' : 'z-30', animationClass,
            )}
            style={{ left: `${pos.x}%`, top: `${pos.y}%`, transform: `translate(-50%, -50%) scale(${scale})` }}
          >
            <SnackPiece
              snack={snack} dipped={isDipped} selected={isSelected} dimmed={false}
              bites={bites} nibble={isSelected && controller.phase === 'feeding'}
            />
          </button>
        );
      })}

      <div className={cn(
        'absolute bottom-[1%] left-[1%] z-20 w-[30%]',
        (controller.phase === 'feeding' || (controller.phase === 'enjoying' && controller.action === 'feed')) && 'fb-animal-chew',
      )}>
        <BuddyMascot
          animal={animal}
          mood={controller.phase === 'enjoying' || controller.phase === 'feeding' ? 'celebration' : controller.phase === 'dipping' ? 'curious' : 'tea_break'}
          size={112} className="h-auto w-full" label=""
        />
      </div>
      {controller.reaction && controller.phase === 'enjoying' && (
        <div className="absolute right-[2%] top-[2%] z-50 max-w-[52%] rounded-2xl border border-line bg-surface/95 px-3 py-2 text-xs font-bold text-ink shadow-lift animate-pop-in">
          {controller.reaction}
        </div>
      )}
      {handActive && <div className="absolute left-2 top-2 z-50 rounded-full bg-primary px-3 py-1 text-[10px] font-black text-primary-ink">Hand control</div>}
    </div>
  );
}
