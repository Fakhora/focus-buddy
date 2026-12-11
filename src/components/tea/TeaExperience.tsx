import { useEffect, type MutableRefObject } from 'react';
import { Coffee, Hand, Keyboard, Volume2, VolumeX } from 'lucide-react';
import { Dialog, Badge, Button, Toggle } from '../ui';
import { DrinkScene } from './DrinkScene';
import { useTeaController } from './useTeaController';
import { useApp } from '../../state/AppContext';
import type { HandPointer } from '../camera/useCameraTracking';
import { formatDuration } from '../../lib/utils';
import { arabicVoiceName, voiceAvailable } from '../../lib/voice';
import { drinkOptions, snackOptions } from '../../data/personalization';
import type { Localized, SnackId } from '../../types';
import type { TeaController } from './useTeaController';

/** Labels come from the shared personalization catalogs, never a local copy. */
function optionLabel<T extends string>(
  options: readonly { id: T; label: Localized }[],
  id: T | undefined,
  fallbackId: T,
): Localized {
  return options.find((option) => option.id === (id ?? fallbackId))?.label ?? { en: String(id ?? fallbackId), ar: String(id ?? fallbackId) };
}

const treatBeginLabels: Record<SnackId, Localized> = {
  biscuits: { en: 'Let’s dip', ar: 'يلا نغمس' },
  cookies: { en: 'Let’s have a crunch', ar: 'يلا نقرمش' },
  cake: { en: 'Let’s have a bite', ar: 'يلا ناخد قضمة' },
  nuts: { en: 'Let’s have a crunch', ar: 'يلا نقرمش' },
  fruit: { en: 'Let’s have a bite', ar: 'يلا ناخد قضمة' },
};

export function TeaExperience({ sessionId, hand, cameraActive, controllerRef }: {
  sessionId: string | null;
  hand: HandPointer | null;
  cameraActive: boolean;
  controllerRef?: MutableRefObject<TeaController | null>;
}) {
  const { t, settings, dispatch } = useApp();
  const controller = useTeaController(sessionId, hand);
  const animate = settings?.teaAnimationsEnabled ?? true;
  const drink = settings?.drink ?? 'tea';
  const snack = settings?.snack ?? 'biscuits';
  const animal = settings?.companionAnimal ?? 'cat';
  const drinkName = t(optionLabel(drinkOptions, settings?.drink, 'tea'));
  const snackName = t(optionLabel(snackOptions, settings?.snack, 'biscuits'));
  useEffect(() => { if (controllerRef) controllerRef.current = controller; }, [controllerRef, controller]);
  const canInteract = controller.selected !== null && controller.phase === 'ready';
  const dipLabel = t({ en: `Dip ${snackName} in ${drinkName}`, ar: `اغمس ${snackName} في ${drinkName}` });
  const feedLabel = t({ en: `Feed ${snackName} to buddy`, ar: `أطعم صاحبك ${snackName}` });

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-accent/30 bg-accent-soft p-4">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface text-accent"><Coffee size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-ink">{t({ en: `${drinkName} break`, ar: `استراحة ${drinkName}` })}</p>
          <p className="text-xs leading-relaxed text-muted">
            {controller.cooldownMs > 0
              ? t({ en: `Your break is resting for ${formatDuration(controller.cooldownMs)}. You can still open it manually.`, ar: `الاستراحة هترتاح ${formatDuration(controller.cooldownMs)}. تقدر تفتحها بنفسك على أي حال.` })
              : t({ en: `A friendly break with ${drinkName} and ${snackName}. Never forced.`, ar: `استراحة لطيفة مع ${drinkName} و${snackName}. مفيش إجبار.` })}
          </p>
        </div>
        <Button variant="accent" icon={<Coffee size={16} />} onClick={controller.offer}>{t({ en: `Offer me ${drinkName}`, ar: `${drinkName} جاهز` })}</Button>
      </div>

      <Dialog
        open={controller.phase !== 'closed'}
        onClose={controller.close}
        ariaLabel={t({ en: `${drinkName} break`, ar: `استراحة ${drinkName}` })}
        title={t({ en: `A tiny ${drinkName} break`, ar: `استراحة صغيرة مع ${drinkName}` })}
        subtitle={controller.invitation || t({
          en: `Pick a ${snackName}. Drag it to the cup to dip it, or to your buddy to feed them.`,
          ar: `اختار ${snackName}. اسحبه للكوب عشان تغمسه، أو لصاحبك عشان تطعمه.`,
        })}
      >
        <DrinkScene
          controller={controller} animate={animate} handActive={controller.handMode && cameraActive}
          drink={drink} snack={snack} animal={animal}
          drinkLabel={drinkName} snackLabel={snackName}
        />
        {settings?.voiceEnabled && !settings.quietMode && !settings.teaQuietMode && !voiceAvailable() && (
          <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-[11px] text-muted">{t({ en: 'This browser has no speech synthesis. Every line is still shown as text.', ar: 'المتصفح ده مش بيدعم النطق. كل الكلام هيظهر مكتوب على أي حال.' })}</p>
        )}
        {settings?.voiceEnabled && !settings.quietMode && !settings.teaQuietMode && voiceAvailable() && !arabicVoiceName() && (
          <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-[11px] text-muted">{t({ en: 'No Arabic voice is installed yet. The Egyptian Arabic line will still appear as text; speech falls back to the browser default.', ar: 'لا يوجد صوت عربي مثبت بعد. الكلام المصري هيظهر مكتوب، والنطق هيستخدم صوت المتصفح الافتراضي.' })}</p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="info" icon={controller.interactionMethod === 'hand' ? <Hand size={13} /> : <Keyboard size={13} />}>
              {controller.interactionMethod === 'hand' ? t('Hand control') : controller.interactionMethod === 'keyboard' ? t('Keyboard') : t('Mouse / touch')}
            </Badge>
            <label className="flex items-center gap-2 text-xs font-bold text-muted">
              <Toggle
                checked={controller.handMode}
                onChange={(value) => {
                  controller.setHandMode(value);
                  dispatch({ type: 'TOAST', message: value && !cameraActive
                    ? t('Start the camera first to use hand control. Mouse still works.')
                    : value
                      ? t({ en: `Hand control on. Pinch to pick up ${snackName}.`, ar: `التحكم باليد شغال. ${snackName} جاهز.` })
                      : t('Hand control off.'), tone: 'info' });
                }}
                label={t('Hand control')}
                disabled={!cameraActive || !(settings?.handTrackingEnabled ?? false)}
              />
              {t('Hand control')}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="soft" icon={settings?.quietMode ? <VolumeX size={15} /> : <Volume2 size={15} />} onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { quietMode: !settings?.quietMode } })}>
              {settings?.quietMode ? t('Quiet') : t('Voice')}
            </Button>
            {controller.phase === 'offering' && <Button size="sm" variant="accent" onClick={controller.begin}>{t(treatBeginLabels[snack])}</Button>}
            {canInteract && (
              <>
                <Button size="sm" variant="accent" onClick={controller.dip}>{dipLabel}</Button>
                <Button size="sm" variant="soft" onClick={controller.feed}>{feedLabel}</Button>
              </>
            )}
            <Button size="sm" variant="secondary" onClick={controller.skip}>{t('Skip')}</Button>
          </div>
        </div>

        <p className="mt-4 rounded-2xl bg-surface-2 p-3 text-[11px] leading-relaxed text-muted">
          {t({
            en: `This ${drinkName} break is a game, not a medical or nutrition assessment. Take it or skip it — your study time is never penalised.`,
            ar: `استراحة ${drinkName} دي لعبة، مش تقييم طبي أو غذائي. مفيش إجبار، ووقت مذاكرتك مش بيتخصم أبدًا.`,
          })}
        </p>
      </Dialog>
    </>
  );
}
