import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Localized, RewardProgress, RewardUnlock } from '../types';
import { defaultSettings } from '../state/AppContext';
import { focusLockMessage, focusRemainingMs, isFocusModeActive } from '../lib/focusMode';
import { RewardReveal } from '../components/rewards/RewardReveal';

const mocks = vi.hoisted(() => ({
  app: {
    current: {
      dispatch: vi.fn(),
      t: (value: Localized | string) => typeof value === 'string' ? value : value.en,
      lang: 'en' as 'en' | 'ar',
      settings: {} as any,
    },
  },
}));

vi.mock('../state/AppContext', async () => {
  const actual = await vi.importActual<typeof import('../state/AppContext')>('../state/AppContext');
  return { ...actual, useApp: () => mocks.app.current };
});

const hairReward: RewardUnlock = {
  key: 'hair:bun', category: 'hair', id: 'bun', hours: 3, pet: false, source: 'hours',
};
const progress: RewardProgress = {
  lifetimeMs: 3 * 60 * 60_000,
  lifetimeHours: 3,
  earned: 1,
  total: 10,
  stepMs: 3 * 60 * 60_000,
  toNextMs: 3 * 60 * 60_000,
  next: {
    hours: 6, category: 'petOutfit', displayCategory: 'petOutfit', id: 'scarf', pet: true,
    remainingMs: 3 * 60 * 60_000,
  },
};

beforeEach(() => {
  mocks.app.current.settings = {
    ...defaultSettings('me'),
    characterType: 'female',
    companionAnimal: 'cat',
  };
  mocks.app.current.t = (value: Localized | string) => typeof value === 'string' ? value : value.en;
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Focus Mode helpers', () => {
  it('stays on through an intentional break and reports the saved end time', () => {
    const now = 1_000_000;
    const session = { status: 'active' as const, plannedEnd: now + 12 * 60_000 };
    expect(isFocusModeActive(session)).toBe(true);
    expect(isFocusModeActive({ ...session, status: 'paused' })).toBe(true);
    expect(isFocusModeActive({ ...session, status: 'completed' })).toBe(false);
    expect(isFocusModeActive(null)).toBe(false);
    expect(focusRemainingMs(session, now)).toBe(12 * 60_000);
    expect(focusRemainingMs({ status: 'paused', planned_end: now }, now)).toBe(0);
  });

  it('keeps the friendly Arabic lock message with the real remaining time', () => {
    const message = focusLockMessage(7 * 60_000 + 30_000);
    expect(message.ar).toContain('أوبس! 🐾 فاضلك 07:30');
    expect(message.ar).toContain('خلّص اللي وراك وبعدين ظبّط إعداداتك!');
    expect(message.en).toContain('07:30');
  });
});

describe('Lifetime reward reveal', () => {
  it('opens the gift, previews the item and equips it only on request', () => {
    const onClose = vi.fn();
    render(<RewardReveal rewards={[hairReward]} progress={progress} onClose={onClose} />);

    expect(screen.getByText(/Lifetime reward unlocked/i)).toBeInTheDocument();
    expect(screen.getByText(/completed session is saved/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open the gift/i }));

    expect(screen.getByRole('heading', { name: 'Bun' })).toBeInTheDocument();
    expect(screen.getByText(/3h to the next reward at 6h/i)).toBeInTheDocument();
    expect(document.querySelector('svg[aria-label*="pixel-art study character"]')).not.toBeNull();
    expect(mocks.app.current.dispatch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Equip now/i }));
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({
      type: 'UPDATE_SETTINGS', patch: { pixelHair: 'bun' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the reward when the person chooses to equip it later', () => {
    const onClose = vi.fn();
    render(<RewardReveal rewards={[hairReward]} progress={progress} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /Open the gift/i }));
    fireEvent.click(screen.getByRole('button', { name: /Keep for later/i }));

    expect(onClose).toHaveBeenCalled();
    expect(mocks.app.current.dispatch).not.toHaveBeenCalled();
    expect(screen.getByText(/never removes it/i)).toBeInTheDocument();
  });

  it('shows pet rewards separately and previews them on the companion', () => {
    const petReward: RewardUnlock = {
      key: 'petAccessory:bell', category: 'petAccessory', id: 'bell', hours: 12, pet: true, source: 'hours',
    };
    render(<RewardReveal rewards={[petReward]} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Open the gift/i }));

    expect(screen.getByText(/Pet wardrobe/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bell' })).toBeInTheDocument();
    expect(document.querySelector('svg[aria-label*="pixel-art cat companion"]')).not.toBeNull();
  });

  it('does not let an incompatible outfit be equipped, but never deletes it', () => {
    const vest: RewardUnlock = {
      key: 'outfit:vest', category: 'outfit', id: 'vest', hours: 12, pet: false, source: 'hours',
    };
    render(<RewardReveal rewards={[vest]} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Open the gift/i }));

    expect(screen.getByRole('button', { name: /Equip now/i })).toBeDisabled();
    expect(screen.getByText(/belongs to the other character type/i)).toBeInTheDocument();
    expect(screen.getByText(/still yours and stays safely saved/i)).toBeInTheDocument();
  });
});
