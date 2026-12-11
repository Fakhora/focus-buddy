import { Link } from 'react-router-dom';
import { Coffee, Image, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { BuddyMascot, type BuddyMood } from '../BuddyMascot';
import { Badge, Button } from '../ui';
import { companionLabels } from '../../i18n';
import { drinkOptions } from '../../data/personalization';
import type { CompanionState, Localized } from '../../types';
import { useApp } from '../../state/AppContext';

export function CompanionPanel({ line, mood, state, onTea, onMeme, onMotivate, onToggleVoice, onToggleQuiet }: {
  line: string;
  mood: BuddyMood;
  state: CompanionState;
  onTea: () => void;
  onMeme: () => void;
  onMotivate: () => void;
  onToggleVoice: () => void;
  onToggleQuiet: () => void;
}) {
  const { t, settings } = useApp();
  const voiceOn = settings?.voiceEnabled ?? false;
  const quiet = settings?.quietMode ?? false;
  const drinkLabel: Localized = settings?.drink
    ? drinkOptions.find((option) => option.id === settings.drink)?.label ?? { en: settings.drink, ar: settings.drink }
    : { en: 'Tea', ar: 'شاي' };
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <Badge tone={state === 'silent' ? 'neutral' : 'primary'} icon={<Sparkles size={13} />}>{t(companionLabels[state])}</Badge>
        <div className="flex gap-1">
          <button
            onClick={onToggleVoice}
            aria-label={t('Toggle voice')}
            className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-primary/10 hover:text-primary"
          >
            {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button onClick={onToggleQuiet} className="rounded-full px-2.5 py-1 text-[10px] font-black text-muted hover:bg-primary/10 hover:text-primary">
            {quiet ? t('Quiet on') : t('Quiet')}
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-end gap-3">
        <BuddyMascot animal={settings?.companionAnimal} mood={mood} size={96} className="shrink-0" label="" />
        <div className="relative flex-1 rounded-2xl rounded-bl-sm border border-line bg-surface-2 px-4 py-3">
          <p className="text-sm font-bold leading-relaxed text-ink" aria-live="polite">{line || t('I’m here when you need me.')}</p>
          <span className="absolute -left-2 bottom-2 h-3 w-3 rotate-45 border-b border-l border-line bg-surface-2" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm" variant="accent" icon={<Coffee size={15} />} onClick={onTea}
          aria-label={t({ en: `Offer ${drinkLabel.en}`, ar: `${drinkLabel.ar} جاهز` })}
        >
          {t(drinkLabel)}
        </Button>
        <Button size="sm" variant="soft" icon={<Sparkles size={15} />} onClick={onMotivate}>{t('Motivate me')}</Button>
        <Button size="sm" variant="ghost" icon={<Image size={15} />} onClick={onMeme}>{t('A quick meme')}</Button>
      </div>
      {!voiceOn && <p className="mt-3 text-[10px] leading-relaxed text-muted">{t('Voice is off — dialogue is always shown as text.')}</p>}
      <Link to="/companion" className="mt-2 inline-block text-[10px] font-bold text-primary hover:underline">
        {t('Customise my buddy')}
      </Link>
    </section>
  );
}
