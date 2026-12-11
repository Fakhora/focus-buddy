import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => ({
  signup: vi.fn(),
  app: {
    current: {
      adoptAccount: vi.fn(async () => {}),
      t: (value: Localized | string) => typeof value === 'string' ? value : value.en,
      lang: 'en' as 'en' | 'ar',
      settings: {} as any,
    },
  },
}));

vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app.current }));
vi.mock('../lib/api', () => ({ api: { signup: mocks.signup } }));

import { SignUpPage } from '../pages/SignUpPage';

function fillAccount() {
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'new@example.com' } });
  fireEvent.change(screen.getByLabelText(/^Display name/), { target: { value: 'New Buddy' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'Passw0rd!23' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue to buddy choices' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.signup.mockResolvedValue({
    ok: true,
    data: {
      user: { id: 'new-user', email: 'new@example.com', displayName: 'New Buddy', onboarded: false },
      recoveryCode: 'FB-TEST',
      expiresAt: 0,
    },
  });
});

afterEach(cleanup);

describe('Signup character choice', () => {
  it('shows the character choice only after the credentials and cannot submit without one', () => {
    render(<MemoryRouter><SignUpPage /></MemoryRouter>);

    // Stage 1 is credentials only: no character buttons yet.
    expect(screen.queryByRole('button', { name: /Female character/ })).toBeNull();

    fillAccount();

    // Both explicit full-body choices appear, neither preselected.
    expect(screen.getByRole('button', { name: /Female character/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Male character/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    expect(mocks.signup).not.toHaveBeenCalled();
  });

  it('sends the explicit choice that was picked, never a guessed one', async () => {
    render(<MemoryRouter><SignUpPage /></MemoryRouter>);
    fillAccount();

    fireEvent.click(screen.getByRole('button', { name: /Male character/ }));
    const create = screen.getByRole('button', { name: 'Create account' });
    expect(create).toBeEnabled();
    fireEvent.click(create);

    expect(mocks.signup).toHaveBeenCalledTimes(1);
    const [email, displayName, , preferences] = mocks.signup.mock.calls[0];
    expect(email).toBe('new@example.com');
    expect(displayName).toBe('New Buddy');
    expect(preferences).toMatchObject({ characterType: 'male', companionAnimal: 'cat' });
    expect(await screen.findByText(/Save this recovery code/)).toBeTruthy();
  });
});
