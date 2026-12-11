import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => ({
  app: {
    current: {
      state: { sessions: [], intervals: [], teaEvents: [], profiles: [], settings: [] },
      dispatch: vi.fn(),
      t: (value: Localized | string) => typeof value === 'string' ? value : value.en,
      lang: 'en' as 'en' | 'ar',
      profile: { userId: 'me', displayName: 'Tester', addressStyle: 'auto', address: 'neutral' } as any,
      settings: {} as any,
    },
  },
}));

vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app.current }));

import { SettingsPage } from '../pages/SettingsPage';

function renderSettings() {
  render(<MemoryRouter><SettingsPage /></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.app.current.settings = {
    discoverable: false,
    celebrationSound: true,
    celebrationVolume: 55,
    theme: 'light',
    themePalette: 'neutral',
    companionAnimal: 'cat',
    drink: 'tea',
    snack: 'biscuits',
    voiceEnabled: false,
    voiceLanguage: 'ar',
    voiceVolume: 0.8,
    voiceRate: 1,
    batteryMode: 'balanced',
    jokeLevel: 'normal',
    memeLevel: 'normal',
  };
});
afterEach(() => { cleanup(); });

describe('Phase 4 settings', () => {
  it('offers Public and Private account choices and dispatches only that patch', () => {
    renderSettings();
    const select = screen.getByLabelText(/Account visibility/);
    expect(select).toHaveValue('private');
    fireEvent.change(select, { target: { value: 'public' } });
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({ type: 'UPDATE_SETTINGS', patch: { discoverable: true } });
  });

  it('saves a separate celebration volume without touching other settings', () => {
    renderSettings();
    const slider = screen.getByRole('slider', { name: 'Celebration volume' });
    expect(slider).toHaveValue('55');
    fireEvent.change(slider, { target: { value: '80' } });
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({ type: 'UPDATE_SETTINGS', patch: { celebrationVolume: 80 } });
  });

  it('offers an optional neutral form of address and saves only the profile patch', () => {
    renderSettings();
    const style = screen.getByLabelText(/Preferred address/);
    const form = screen.getByLabelText(/Grammar form/);
    expect(style).toHaveValue('auto');
    expect(form).toHaveValue('neutral');
    fireEvent.change(style, { target: { value: 'off' } });
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({ type: 'UPDATE_PROFILE', patch: { addressStyle: 'off' } });
    fireEvent.change(form, { target: { value: 'feminine' } });
    expect(mocks.app.current.dispatch).toHaveBeenCalledWith({ type: 'UPDATE_PROFILE', patch: { address: 'feminine' } });
  });
});
