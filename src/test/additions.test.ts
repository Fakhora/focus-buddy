import { describe, expect, it } from 'vitest';
import {
  DURATION_PRESETS, MAX_DURATION_MINUTES, MIN_DURATION_MINUTES, isValidDurationMinutes,
} from '../lib/duration';
import {
  animalOptions, defaultAnimal, defaultDrink, defaultSnack, drinkOptions, normalizeAnimal, normalizeDrink,
  normalizeSnack, snackOptions,
} from '../data/personalization';
import { defaultThemePalette, normalizeThemePalette, themePaletteOptions } from '../data/themes';
import { moodOptions, moodSupport, normalizeMood } from '../lib/mood';

describe('Timer duration rules', () => {
  it('offers exactly the required presets', () => {
    expect([...DURATION_PRESETS]).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 105, 120]);
  });

  it('accepts only whole minutes from 5 to 120', () => {
    expect(isValidDurationMinutes(MIN_DURATION_MINUTES)).toBe(true);
    expect(isValidDurationMinutes(MAX_DURATION_MINUTES)).toBe(true);
    expect(isValidDurationMinutes(25)).toBe(true);
    expect(isValidDurationMinutes(4)).toBe(false);
    expect(isValidDurationMinutes(121)).toBe(false);
    expect(isValidDurationMinutes(25.5)).toBe(false);
    expect(isValidDurationMinutes('25')).toBe(false);
  });
});

describe('Signup personalization options', () => {
  it('includes every companion animal and every Egyptian drink', () => {
    expect(animalOptions.map((o) => o.id)).toEqual(['cat', 'dog', 'fox', 'rabbit', 'mouse', 'snake', 'other']);
    expect(drinkOptions.map((o) => o.id)).toEqual(['tea', 'coffee', 'bubble_tea', 'iced_coffee', 'hot_chocolate', 'other']);
    expect(snackOptions.map((o) => o.id)).toEqual(['biscuits', 'cookies', 'cake', 'nuts', 'fruit']);
  });

  it('falls back safely when an unknown choice is loaded', () => {
    expect(normalizeAnimal('dragon')).toBe(defaultAnimal);
    expect(normalizeDrink('soda')).toBe(defaultDrink);
    expect(normalizeSnack('chips')).toBe(defaultSnack);
    expect(normalizeAnimal('fox')).toBe('fox');
    expect(normalizeDrink('bubble_tea')).toBe('bubble_tea');
    expect(normalizeAnimal('other')).toBe('other');
    expect(normalizeDrink('other')).toBe('other');
  });
});

describe('Appearance and private mood choices', () => {
  it('keeps every saved palette valid and rejects unknown values', () => {
    expect(themePaletteOptions.map((option) => option.id)).toEqual([
      'freshTeal', 'warmPeach', 'lavenderLilac', 'cozyCream', 'balancedColorful',
      'babyBlue', 'rosePink', 'neutral',
    ]);
    expect(normalizeThemePalette('babyBlue')).toBe('babyBlue');
    expect(normalizeThemePalette('rosePink')).toBe('rosePink');
    expect(normalizeThemePalette('neutral')).toBe('neutral');
    expect(normalizeThemePalette('lavenderLilac')).toBe('lavenderLilac');
    expect(normalizeThemePalette('neon')).toBe(defaultThemePalette);
  });

  it('accepts only manually selected moods and never infers one', () => {
    expect(moodOptions.map((option) => option.emoji)).toEqual(['😊', '😐', '😔', '😫', '😰', '😴', '💪']);
    expect(normalizeMood('tired')).toBe('tired');
    expect(normalizeMood('inferred')).toBe('none');
    expect(moodSupport('anxious').ar).toMatch(/[\u0600-\u06FF]/);
  });
});
