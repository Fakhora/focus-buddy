import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => {
  const music = {
    resume: vi.fn(async () => undefined),
    setMuted: vi.fn(),
    setVolume: vi.fn(),
    isSuspended: vi.fn(() => false),
    stop: vi.fn(),
  };
  return {
    app: {
      current: {
        dispatch: vi.fn(),
        t: (value: Localized | string) => typeof value === 'string' ? value : value.en,
        lang: 'en' as 'en' | 'ar',
        profile: {
          userId: 'me', displayName: 'Tester', college: 'engineering', address: 'neutral',
          addressStyle: 'off', nicknamesEnabled: false, preferredTitle: '',
        } as any,
        settings: {} as any,
      },
    },
    sound: { start: vi.fn((_volume: number, _muted: boolean) => music), music },
  };
});

vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app.current }));
vi.mock('../lib/sound', () => ({
  startPartyMusic: (volume: number, muted: boolean) => mocks.sound.start(volume, muted),
}));

import { Celebration } from '../components/celebration/Celebration';

function renderCelebration() {
  const onClose = vi.fn();
  const onNewSession = vi.fn();
  const view = render(<Celebration minutes={5} onClose={onClose} onNewSession={onNewSession} />);
  return { ...view, onClose, onNewSession };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.app.current.settings = {
    celebrationSound: true, celebrationVolume: 55, reducedMotion: false, companionAnimal: 'cat',
  };
});
afterEach(() => { cleanup(); });

describe('Phase 4 celebration music', () => {
  it('starts once from a saved opt-in, applies volume changes and stops on close', () => {
    const { rerender, onClose } = renderCelebration();
    expect(mocks.sound.start).toHaveBeenCalledTimes(1);
    expect(mocks.sound.start).toHaveBeenCalledWith(0.55, false);

    mocks.app.current.settings = { ...mocks.app.current.settings, celebrationVolume: 80 };
    rerender(<Celebration minutes={5} onClose={onClose} onNewSession={vi.fn()} />);
    expect(mocks.sound.start).toHaveBeenCalledTimes(1);
    expect(mocks.sound.music.setVolume).toHaveBeenCalledWith(0.8);

    fireEvent.click(screen.getByRole('button', { name: 'Mute celebration music' }));
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({
      type: 'UPDATE_SETTINGS', patch: { celebrationSound: false },
    });
    expect(mocks.sound.music.setMuted).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Close celebration' })[0]);
    expect(mocks.sound.music.stop).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not start when sound is off, and starts only after an unmute click', () => {
    mocks.app.current.settings = { ...mocks.app.current.settings, celebrationSound: false };
    renderCelebration();
    expect(mocks.sound.start).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Unmute celebration music' }));
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({
      type: 'UPDATE_SETTINGS', patch: { celebrationSound: true },
    });
    expect(mocks.sound.start).toHaveBeenCalledWith(0.55, false);
  });
});
