import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Localized } from '../types';
import { defaultSettings } from '../state/AppContext';
import {
  demoCharacter, isCharacterTypeCompatible, normalizeCharacterType, outfitForType,
} from '../data/character';
import { CharacterChoices } from '../components/personalization/PersonalizationChoices';

const mocks = vi.hoisted(() => ({
  app: {
    current: {
      dispatch: vi.fn(),
      t: (value: Localized | string) => typeof value === 'string' ? value : value.en,
      lang: 'en' as 'en' | 'ar',
      profile: { userId: 'me', displayName: 'Tester' } as any,
      settings: {} as any,
    },
  },
}));

vi.mock('../state/AppContext', async () => {
  const actual = await vi.importActual<typeof import('../state/AppContext')>('../state/AppContext');
  return { ...actual, useApp: () => mocks.app.current };
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Explicit character personalization', () => {
  it('starts with no guessed type and keeps incompatible outfits safely out of view', () => {
    const settings = defaultSettings('new-user');
    expect(settings.characterType).toBe('');
    expect(settings.pixelHandheld).toBe('none');
    expect(normalizeCharacterType('somebody@example.com')).toBe('');
    expect(normalizeCharacterType('female')).toBe('female');

    expect(outfitForType('dress', 'female')).toBe('dress');
    expect(outfitForType('dress', 'male')).toBe('hoodie');
    expect(outfitForType('vest', 'male')).toBe('vest');
    expect(outfitForType('vest', '')).toBe('hoodie');
    expect(isCharacterTypeCompatible('all', '')).toBe(true);
    expect(isCharacterTypeCompatible('female', '')).toBe(false);
  });

  it('shows both full-body choices and requires one explicit selection', () => {
    const onChange = vi.fn();
    render(<CharacterChoices value="" onChange={onChange} />);

    const female = screen.getByRole('button', { name: /Female character/ });
    const male = screen.getByRole('button', { name: /Male character/ });
    expect(female).toHaveAttribute('aria-pressed', 'false');
    expect(male).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status').textContent).toMatch(/never guess/i);
    expect(document.querySelectorAll('svg[aria-label*="pixel-art study character"]')).toHaveLength(2);

    fireEvent.click(female);
    expect(onChange).toHaveBeenCalledWith('female');
    expect(demoCharacter('female').outfit).toBe('dress');
    expect(demoCharacter('male').outfit).toBe('vest');
  });

  it('marks the selected character and hides the required-choice prompt', () => {
    render(<CharacterChoices value="male" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: /Male character/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
