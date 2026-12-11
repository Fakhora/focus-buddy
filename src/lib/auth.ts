import type { Dispatch } from 'react';
import type { Account } from '../types';
import type { Action } from '../state/AppContext';
import { hashSecret, makeRecoveryCode, normalizeCode, randomHex, verifySecret } from './crypto';
import { uid } from './utils';

export interface AuthResult { ok: boolean; message: string; recoveryCode?: string }

export async function createLocalAccount(
  accounts: Account[],
  email: string,
  password: string,
  displayName: string,
  dispatch: Dispatch<Action>,
): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { ok: false, message: 'Enter a valid email address.' };
  if (password.length < 8) return { ok: false, message: 'Use at least 8 characters for your password.' };
  if (!displayName.trim()) return { ok: false, message: 'Choose a display name — real name is optional.' };
  if (accounts.some((a) => a.email === normalized)) return { ok: false, message: 'An account with that email already exists in this browser.' };

  const salt = randomHex(16);
  const code = makeRecoveryCode();
  const [passwordHash, recoveryCodeHash] = await Promise.all([
    hashSecret(password, salt),
    hashSecret(normalizeCode(code), salt),
  ]);
  const account: Account = { id: uid('user'), email: normalized, passwordSalt: salt, passwordHash, recoveryCodeHash, createdAt: Date.now() };
  dispatch({ type: 'CREATE_ACCOUNT', account, displayName: displayName.trim().slice(0, 40) });
  return { ok: true, message: 'Account created in this browser.', recoveryCode: code };
}

export async function signInLocal(
  accounts: Account[],
  email: string,
  password: string,
  dispatch: Dispatch<Action>,
): Promise<AuthResult> {
  const account = accounts.find((a) => a.email === email.trim().toLowerCase());
  if (!account) return { ok: false, message: 'No local account found with that email.' };
  const valid = await verifySecret(password, account.passwordSalt, account.passwordHash);
  if (!valid) return { ok: false, message: 'Incorrect password.' };
  dispatch({ type: 'SIGN_IN', userId: account.id });
  return { ok: true, message: 'Welcome back!' };
}

export async function resetLocalPassword(
  accounts: Account[],
  email: string,
  recoveryCode: string,
  newPassword: string,
  dispatch: Dispatch<Action>,
): Promise<AuthResult> {
  const account = accounts.find((a) => a.email === email.trim().toLowerCase());
  if (!account) return { ok: false, message: 'No local account found with that email.' };
  if (newPassword.length < 8) return { ok: false, message: 'Use at least 8 characters for your new password.' };
  const valid = await verifySecret(normalizeCode(recoveryCode), account.passwordSalt, account.recoveryCodeHash);
  if (!valid) return { ok: false, message: 'That recovery code does not match this browser account.' };
  // Keep the existing salt so the recovery code remains valid.
  const passwordHash = await hashSecret(newPassword, account.passwordSalt);
  dispatch({ type: 'RESET_PASSWORD', userId: account.id, salt: account.passwordSalt, hash: passwordHash });
  return { ok: true, message: 'Password reset. Log in with your new password.' };
}
