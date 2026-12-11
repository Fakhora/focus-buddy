import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { BuddyMascot } from '../BuddyMascot';
import { Biscuit, BiscuitPlate } from './BiscuitPlate';
import { TeaCup } from './TeaCup';
import { TeaTray } from './TeaTray';
import { teaLayout, type TeaController } from './useTeaController';
import { cn } from '../../lib/cn';
import { useApp } from '../../state/AppContext';

export function TeaScene({ controller, animate, handActive }: { controller: TeaController; animate: boolean; handActive: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const { settings } = useApp();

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
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="relative aspect-[16/10] w-full touch-none overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-accent-soft/60 to-surface-2"
    >
      <div className="absolute inset-[3%_2%_6%_2%]"><TeaTray animate={animate} /></div>

      <div className="absolute left-[18%] top-[10%] z-20 h-[64%] w-[26%]">
        <TeaCup ripple={controller.ripple} animate={animate} />
      </div>

      <div className="absolute left-[54%] top-[38%] z-10 h-[42%] w-[38%]">
        <BiscuitPlate />
      </div>

      {teaLayout.biscuitHome.map((home, index) => {
        const isSelected = controller.selected === index;
        const pos = isSelected ? controller.position : home;
        const isDipped = controller.dipped.includes(index);
        return (
          <button
            key={index}
            type="button"
            aria-label={`Biscuit ${index + 1}${isDipped ? ', dipped' : ''}`}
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
              'absolute z-30 h-[13%] w-[9%] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top,transform] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
              isSelected && 'scale-125',
              controller.phase === 'dipping' && isSelected && 'biscuit-dip',
            )}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          >
            <Biscuit dipped={isDipped} selected={isSelected} dimmed={false} />
          </button>
        );
      })}

      <div className="absolute bottom-[3%] left-[2%] z-20 w-[24%]">
        <BuddyMascot animal={settings?.companionAnimal} mood={controller.phase === 'enjoying' ? 'celebration' : controller.phase === 'dipping' ? 'curious' : 'tea_break'} size={100} className="h-auto w-full" label="" />
      </div>

      {controller.reaction && controller.phase === 'enjoying' && (
        <div className="absolute left-[2%] top-[2%] z-40 max-w-[46%] rounded-2xl border border-line bg-surface/95 px-3 py-2 text-xs font-bold text-ink shadow-lift animate-pop-in">
          {controller.reaction}
        </div>
      )}

      {handActive && (
        <div className="absolute right-2 top-2 z-40 rounded-full bg-primary px-3 py-1 text-[10px] font-black text-primary-ink">Hand control</div>
      )}
    </div>
  );
}
