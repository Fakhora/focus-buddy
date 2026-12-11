import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => ({
  leaderboard: vi.fn(),
  app: {
    current: {
      t: (value: Localized | string) => (typeof value === 'string' ? value : value.en),
    },
  },
}));

vi.mock('../lib/api', () => ({ api: { leaderboard: mocks.leaderboard } }));
vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app.current }));

import { LeaderboardPage } from '../pages/LeaderboardPage';

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => { cleanup(); });

describe('simplified leaderboard page', () => {
  it('shows only the person, completed study time and longest session', async () => {
    mocks.leaderboard.mockResolvedValue({
      ok: true,
      data: {
        entries: [
          {
            rank: 1, userId: 'u1', displayName: 'Mona',
            totalMinutes: 125, longestMinutes: 45,
            animal: 'cat', picture: '', character: null,
          },
          {
            rank: 2, userId: 'u2', displayName: 'Ali',
            totalMinutes: 60, longestMinutes: 30,
            animal: 'fox', picture: '', character: null,
          },
        ],
      },
    });

    render(<LeaderboardPage />);

    expect(await screen.findByText('Mona')).toBeInTheDocument();
    expect(screen.getByText('Ali')).toBeInTheDocument();
    expect(screen.getByText('2h 05m')).toBeInTheDocument();
    expect(screen.getByText('45 min')).toBeInTheDocument();
    expect(screen.getByText('1h 00m')).toBeInTheDocument();
    expect(screen.getByText('30 min')).toBeInTheDocument();
    expect(screen.getAllByText('Completed study time')).toHaveLength(2);
    expect(screen.getAllByText('longest session')).toHaveLength(2);

    // Removed categories and decorated metrics must not come back.
    expect(screen.queryByText(/weekly|monthly|quarter/i)).toBeNull();
    expect(screen.queryByText(/score|points|badges|active days|goals hit/i)).toBeNull();
  });
});
