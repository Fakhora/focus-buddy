import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { api } from '../lib/api';
import { createInitialState, defaultProfile, defaultSettings, reducer } from '../state/AppContext';
import { PixelCharacterArt, PixelWorldArt } from '../components/pixel/PixelArt';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Saved public identity defaults', () => {
  it('starts private and empty until the account server restores it', () => {
    const profile = defaultProfile('u1', 'Buddy', 'en');
    const settings = defaultSettings('u1');
    expect(profile.username).toBe('');
    expect(profile.bio).toBe('');
    expect(settings.bioVisible).toBe(false);
    expect(settings.highlightsVisible).toBe(false);
    expect(settings.cosmeticsVisible).toBe(false);
    expect(settings.pixelOutfit).toBe('hoodie');
  });

  it('hydrates the server-owned handle into the account profile', () => {
    const initial = createInitialState();
    const next = reducer(initial, {
      type: 'HYDRATE_ACCOUNT', userId: 'u1', email: 'u1@example.com',
      username: 'study.buddy', displayName: 'Buddy', onboarded: true, role: 'user',
    });
    expect(next.profiles.find((p) => p.userId === 'u1')?.username).toBe('study.buddy');
  });
});

describe('Locally drawn Pixel Art', () => {
  it('renders a full-body character from saved cosmetic IDs', () => {
    const { container } = render(<PixelCharacterArt character={{ skin: 'olive', hair: 'curly', outfit: 'labcoat', accessory: 'glasses' }} size={96} />);
    expect(screen.getByRole('img', { name: /pixel-art study character/i })).toBeInTheDocument();
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 96 128');
    expect(container.querySelector('[fill="#C98D58"]')).not.toBeNull();
    expect(container.querySelector('[fill="#E9F1F0"]')).not.toBeNull();
  });

  it('renders the saved world with the same companion animal', () => {
    render(<PixelWorldArt world={{ furniture: 'bookshelf', decor: 'moon' }} animal="fox" size={200} />);
    expect(screen.getByRole('img', { name: /My Little World with fox companion/i })).toBeInTheDocument();
  });
});

describe('New room and chat request contracts', () => {
  it('sends room visibility to the server', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ room: { id: 'r1' } }) });
    vi.stubGlobal('fetch', fetchMock);
    await api.createRoom('Biology', 10, 'private');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body))).toMatchObject({ subject: 'Biology', capacity: 10, visibility: 'private' });
  });

  it('sends a client message id so chat retries cannot duplicate a message', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ message: { id: 7 } }) });
    vi.stubGlobal('fetch', fetchMock);
    await api.sendMessage('r1', 'hello', 'msg-abc');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(JSON.parse(String(init?.body))).toEqual({ body: 'hello', clientMessageId: 'msg-abc' });
  });
});
