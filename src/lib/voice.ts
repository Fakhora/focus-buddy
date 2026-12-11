import type { Lang, UserSettings } from '../types';

let activeUtterance: SpeechSynthesisUtterance | null = null;

/** One voice line at a time, always mirrored as text by the caller. */
export function speak(text: string, settings: Pick<UserSettings, 'voiceEnabled' | 'voiceLanguage' | 'voiceVolume' | 'voiceRate' | 'quietMode'>, forcedLang?: Lang): boolean {
  if (!settings.voiceEnabled || settings.quietMode) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    activeUtterance = new SpeechSynthesisUtterance(text);
    const lang = forcedLang ?? settings.voiceLanguage;
    activeUtterance.lang = lang === 'ar' ? 'ar-EG' : 'en-US';
    activeUtterance.volume = settings.voiceVolume;
    activeUtterance.rate = settings.voiceRate;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang === 'ar' ? 'ar' : 'en'));
    if (match) activeUtterance.voice = match;
    window.speechSynthesis.speak(activeUtterance);
    return true;
  } catch {
    return false;
  }
}

export function stopVoice(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  activeUtterance = null;
}

export function voiceAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function arabicVoiceName(): string | null {
  if (!voiceAvailable()) return null;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ar'));
  return voices.length ? `${voices[0].name} (${voices[0].lang})` : null;
}
