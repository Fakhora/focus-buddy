import type { Lang, Localized } from '../types';

export const uid = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const tx = (lang: Lang, value: Localized | string | undefined): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[lang] || value.en;
};

export const L = (en: string, ar: string): Localized => ({ en, ar });

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatMinutes(ms: number, lang: Lang = 'en'): string {
  const minutes = Math.round(ms / 60000);
  if (lang === 'ar') return `${minutes} دقيقة`;
  return `${minutes} min`;
}

export function formatClock(timestamp: number, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(timestamp));
}

export function formatDate(timestamp: number, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric', month: 'short',
  }).format(new Date(timestamp));
}

export function dayKey(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Local-time datetime string suitable for <input type="datetime-local">. */
export function toLocalInput(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): number {
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Avoid immediate repetition by excluding the last `avoid` values. */
export function pickFresh<T>(items: readonly T[], recent: readonly T[] = [], avoid = 4): T {
  const excluded = recent.slice(-avoid);
  const pool = items.filter((item) => !excluded.includes(item));
  return pick(pool.length ? pool : items);
}

export function minutesFromNow(minutes: number): number {
  return Date.now() + minutes * 60_000;
}
