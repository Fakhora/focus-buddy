import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Localized } from '../types';

const mocks = vi.hoisted(() => ({
  app: {
    state: { sessions: [], intervals: [], teaEvents: [], profiles: [], settings: [], currentUserId: 'me' },
    dispatch: vi.fn(),
    t: (value: Localized | string | undefined) => typeof value === 'string' ? value : (value?.en ?? ''),
    lang: 'en' as 'en' | 'ar',
    profile: null as any,
    settings: null as any,
    account: null,
    activeSession: null,
    chase: null,
    showChase: vi.fn(),
    role: 'user' as 'user' | 'admin',
    authReady: true,
    adoptAccount: vi.fn(),
    preferencesRevision: 0,
    savePreferencePatch: vi.fn(),
  },
  api: {
    account: vi.fn(),
    publicProfile: vi.fn(),
    follow: vi.fn(),
    unfollow: vi.fn(),
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
    sendStudyInvite: vi.fn(),
    changePassword: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

vi.mock('../state/AppContext', () => ({ useApp: () => mocks.app }));
vi.mock('../lib/api', () => ({ api: mocks.api }));

import { ProfilePage } from '../pages/ProfilePage';
import { PublicProfilePage } from '../pages/PublicProfilePage';

function profileFixture(overrides: Record<string, unknown> = {}): any {
  return {
    userId: 'me', displayName: 'Old Name', username: 'old.handle', bio: 'Old bio',
    fullName: '', optionalRealName: '', university: 'Cairo University', department: 'Physics',
    academicYear: '3', profilePicture: '', preferredTitle: '', college: 'science',
    customCollege: '', address: 'neutral', addressStyle: 'auto', language: 'en',
    personality: 'quiet', nicknamesEnabled: true, onboarded: true, avatarColor: '#0E5B5A',
    createdAt: 1, ...overrides,
  };
}

function accountFixture(overrides: Record<string, unknown> = {}): any {
  return {
    ...profileFixture(overrides),
    stats: { sessions: 2, minutes: 90, activeDays: 2, streak: 1, weekSessions: 1, weekMinutes: 45 },
    achievements: ['أول جلسة'],
  };
}

function publicFixture(overrides: Record<string, unknown> = {}): any {
  return {
    id: 'other', username: 'other.student', displayName: 'Other Student', animal: 'cat',
    picture: '', character: null, world: null, bio: '', college: '', department: '', university: '',
    subject: '', stats: null, achievements: [], badges: [], highlights: [],
    followers: 0, following: 0, online: false, isFollowing: false, followsYou: false,
    followRequested: false, isFriend: false, isBlockedByMe: false, blockedMe: false,
    isPrivate: false, detailsUnlocked: true,
    ...overrides,
  };
}

function renderPublicProfile() {
  render(
    <MemoryRouter initialEntries={['/users/other']}>
      <Routes><Route path="/users/:userId" element={<PublicProfilePage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.app.profile = profileFixture();
  mocks.app.settings = {};
  mocks.app.activeSession = null;
  mocks.app.savePreferencePatch.mockResolvedValue({ ok: true });
});
afterEach(() => { cleanup(); });

describe('My account page', () => {
  it('shows owner-only server stats, then saves a patch and keeps the new values after reload', async () => {
    const initial = accountFixture();
    const updated = accountFixture({ displayName: 'New Name', university: 'Ain Shams University' });
    mocks.api.account.mockResolvedValueOnce({ ok: true, data: { account: initial } })
      .mockResolvedValueOnce({ ok: true, data: { account: updated } });

    render(<MemoryRouter><ProfilePage /></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'My account' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Old Name' })).toBeInTheDocument();
    // The owner also starts from the small preview; details need a deliberate open.
    expect(screen.queryByText('90')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More Information' }));
    expect(screen.getByText('Cairo University')).toBeInTheDocument();
    expect(screen.getByText('90')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));
    fireEvent.change(screen.getByLabelText(/Preferred display name/), { target: { value: 'New Name' } });
    fireEvent.change(screen.getByLabelText(/University \/ college name/), { target: { value: 'Ain Shams University' } });
    expect(screen.getByText('New Name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'New Name' })).toBeInTheDocument());
    const patch = mocks.app.savePreferencePatch.mock.calls[0]?.[0];
    expect(patch).toMatchObject({ displayName: 'New Name', university: 'Ain Shams University' });
    expect(patch).not.toHaveProperty('settings');
    expect(patch).not.toHaveProperty('sessions');
    expect(mocks.api.account).toHaveBeenCalledTimes(2);
  });

  it('rejects an invalid handle before any save request is sent', async () => {
    mocks.api.account.mockResolvedValue({ ok: true, data: { account: accountFixture() } });
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Profile' }));
    // "admin" passes the native pattern but is reserved by client and server.
    fireEvent.change(screen.getByLabelText(/Public @handle/), { target: { value: 'admin' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Choose a handle/);
    expect(mocks.app.savePreferencePatch).not.toHaveBeenCalled();
  });
});

describe('Another person’s public profile', () => {
  it('changes Follow to Unfollow and back using the server response', async () => {
    mocks.api.publicProfile
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture() } })
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture({ isFollowing: true }) } })
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture() } });
    mocks.api.follow.mockResolvedValue({ ok: true, data: { requested: false } });
    mocks.api.unfollow.mockResolvedValue({ ok: true });
    renderPublicProfile();

    const followButton = await screen.findByRole('button', { name: 'Follow' });
    expect(screen.getByRole('button', { name: 'Unfollow' })).toBeDisabled();
    fireEvent.click(followButton);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unfollow' })).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Follow' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Unfollow' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Follow' })).toBeEnabled());
    expect(mocks.api.follow).toHaveBeenCalledWith('other');
    expect(mocks.api.unfollow).toHaveBeenCalledWith('other');
  });

  it('shows only the small preview until More Information is opened', async () => {
    mocks.api.publicProfile.mockResolvedValue({
      ok: true,
      data: {
        profile: publicFixture({
          university: 'Cairo University', username: 'other.student', bio: 'Study bio',
          department: 'Physics', achievements: ['First session'],
          stats: { sessions: 4, minutes: 120, activeDays: 3, streak: 2, weekSessions: 1, weekMinutes: 30 },
        }),
      },
    });
    renderPublicProfile();
    expect(await screen.findByRole('heading', { name: 'Other Student', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Study bio')).not.toBeInTheDocument();
    expect(screen.queryByText('@other.student')).not.toBeInTheDocument();
    expect(screen.queryByText('Physics')).not.toBeInTheDocument();
    expect(screen.queryByText('At a glance')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More Information' }));
    expect(await screen.findByText('Study bio')).toBeInTheDocument();
    expect(screen.getByText('@other.student')).toBeInTheDocument();
    expect(screen.getByText('Physics')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'At a glance' })).toBeInTheDocument();
  });

  it('never renders private fields on a locked private preview', async () => {
    mocks.api.publicProfile.mockResolvedValue({
      ok: true,
      data: {
        profile: publicFixture({
          isPrivate: true, detailsUnlocked: false, university: 'Cairo University',
          // These values stand in for a hostile API response: the UI must not
          // reveal them even if a caller tries to inject them.
          username: 'hidden.handle', bio: 'Hidden bio', department: 'Secret department',
          stats: { sessions: 99, minutes: 999, activeDays: 9, streak: 9 },
          achievements: ['Secret badge'],
        }),
      },
    });
    renderPublicProfile();
    expect(await screen.findByRole('heading', { name: 'Other Student', level: 1 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More Information' }));
    expect(await screen.findByText('Details are private')).toBeInTheDocument();
    expect(screen.queryByText('Hidden bio')).not.toBeInTheDocument();
    expect(screen.queryByText('@hidden.handle')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret department')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret badge')).not.toBeInTheDocument();
    expect(screen.queryByText('At a glance')).not.toBeInTheDocument();
  });

  it('asks before blocking and only unblocks after confirmation', async () => {
    mocks.api.publicProfile
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture() } })
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture() } });
    mocks.api.blockUser.mockResolvedValue({ ok: true });
    mocks.api.unblockUser.mockResolvedValue({ ok: true });
    renderPublicProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Block' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Blocking hides profiles/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, block' }));

    expect(await screen.findByRole('button', { name: 'Unblock' })).toBeInTheDocument();
    expect(screen.queryByText('At a glance')).toBeNull();
    expect(mocks.api.blockUser).toHaveBeenCalledWith('other');

    fireEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Block' })).toBeInTheDocument());
    expect(mocks.api.unblockUser).toHaveBeenCalledWith('other');
    expect(mocks.api.follow).not.toHaveBeenCalled();
  });

  it('keeps an Unblock action after reload using only the server block state', async () => {
    mocks.api.publicProfile
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture({ displayName: '', username: '', isBlockedByMe: true }) } })
      .mockResolvedValueOnce({ ok: true, data: { profile: publicFixture() } });
    mocks.api.unblockUser.mockResolvedValue({ ok: true });
    renderPublicProfile();

    expect(await screen.findByRole('heading', { name: 'You blocked this person' })).toBeInTheDocument();
    expect(screen.queryByText('At a glance')).toBeNull();
    expect(screen.queryByText('Other Student')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Block' })).toBeInTheDocument());
    expect(mocks.api.unblockUser).toHaveBeenCalledWith('other');
    expect(mocks.api.follow).not.toHaveBeenCalled();
  });

  it('does not offer Unblock when the other person placed the block', async () => {
    mocks.api.publicProfile.mockResolvedValueOnce({
      ok: true, data: { profile: publicFixture({ displayName: '', username: '', blockedMe: true }) },
    });
    renderPublicProfile();

    expect(await screen.findByRole('heading', { name: 'This profile is unavailable' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unblock' })).toBeNull();
    expect(screen.queryByText('At a glance')).toBeNull();
    expect(mocks.api.unblockUser).not.toHaveBeenCalled();
  });
});
