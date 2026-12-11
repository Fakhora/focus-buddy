import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PixelWorldArt } from '../components/pixel/PixelArt';
import { ChaseAnimation } from '../components/pixel/ChaseAnimation';
import { createInitialState, defaultSettings, reducer } from '../state/AppContext';
import { CHASE_MESSAGE, chasePairFor, shouldShowChase } from '../lib/chase';
import type { ChaseEvent, UserSettings } from '../types';

afterEach(() => { cleanup(); });

const chase: ChaseEvent = {
  sessionId: 's1', milestone: 1, message: CHASE_MESSAGE, variant: 'dart', durationMs: 3800,
};

describe('Phase 1 saved appearance', () => {
  it('hydrates human hair colour and pet cosmetics from the account server', () => {
    const next = reducer(createInitialState(), {
      type: 'HYDRATE_PREFERENCES', userId: 'u1',
      settings: {
        pixelHairColor: 'auburn', ambientAnimationsEnabled: false,
        petOutfit: 'bandana', petAccessory: 'bow',
      } as Partial<UserSettings>,
    });
    expect(next.settings[0]).toMatchObject({
      pixelHairColor: 'auburn', ambientAnimationsEnabled: false,
      petOutfit: 'bandana', petAccessory: 'bow',
    });
  });

  it('keeps the two elements distinct while drawing them together in the world', () => {
    render(<PixelWorldArt
      world={{ furniture: 'desk', decor: 'none', pet: { animal: 'rabbit', outfit: 'bandana', accessory: 'bow' } }}
      animal="rabbit"
      character={{ skin: 'olive', hair: 'curly', hairColor: 'auburn', outfit: 'labcoat', accessory: 'glasses' }}
      chase={{ variant: 'dart' }}
      size={220}
    />);
    const svg = screen.getByRole('img', { name: /rabbit companion and your pixel character/i });
    expect(svg.querySelector('.fb-chase-human')).not.toBeNull();
    expect(svg.querySelector('.fb-chase-dart')).not.toBeNull();
    expect(svg.querySelector('[fill="#A65232"]')).not.toBeNull();
  });
});

describe('Ten-active-minute chase display rules', () => {
  it('uses the exact Arabic encouragement line and never replays a milestone', () => {
    expect(CHASE_MESSAGE).toBe('يلا ركّز في مذاكرتك! 🐾');
    const settings = defaultSettings('u1');
    expect(shouldShowChase(chase, 0, settings, false)).toBe(true);
    expect(shouldShowChase(chase, 1, settings, false)).toBe(false);
    const later = { ...chase, milestone: 2, variant: 'hop' as const };
    expect(shouldShowChase(later, 1, settings, false)).toBe(true);
    expect(shouldShowChase(later, 2, settings, false)).toBe(false);
  });

  it('maps every milestone variant to a harmless, distinct pixel-art pair', () => {
    expect(chasePairFor('dart')).toMatchObject({ chaser: 'cat', friend: 'dog' });
    expect(chasePairFor('hop')).toMatchObject({ chaser: 'rabbit', friend: 'mouse' });
    expect(chasePairFor('orbit')).toMatchObject({ chaser: 'dog', friend: 'fox' });
    expect(chasePairFor('tag')).toMatchObject({ chaser: 'fox', friend: 'cat' });
    expect(chasePairFor('unknown').chaser).toBe('cat');
  });

  it('stays quiet for reduced motion, animation-off settings and hidden tabs', () => {
    const settings = defaultSettings('u1');
    expect(shouldShowChase(chase, 0, settings, true)).toBe(false);
    expect(shouldShowChase(chase, 0, { ...settings, reducedMotion: true }, false)).toBe(false);
    expect(shouldShowChase(chase, 0, { ...settings, ambientAnimationsEnabled: false }, false)).toBe(false);
    expect(shouldShowChase(chase, 0, { ...settings, companionIdleAnimationsEnabled: false }, false)).toBe(false);
  });

  it('shows a short status line that does not cover the timer or controls, and hides on a break', () => {
    const { rerender } = render(<ChaseAnimation chase={chase} />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(CHASE_MESSAGE);
    expect(status).toHaveClass('fb-chase-banner', 'pointer-events-none');
    expect(status).toHaveAttribute('data-chase-variant', 'dart');
    rerender(<ChaseAnimation chase={chase} paused />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
