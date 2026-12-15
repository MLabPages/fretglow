import { UserProgress } from '../types';

const AUTH_STORAGE_KEY = 'fretglow_cloud_auth_v1';

export interface CloudAuthSession {
  token: string;
  username: string;
  lastSyncedAt?: string;
}

export function loadAuthSession(): CloudAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudAuthSession;
    if (parsed.token && parsed.username) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function saveAuthSession(session: CloudAuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export async function registerCloudAccount(
  username: string,
  password: string,
  localProgress: UserProgress
): Promise<{ session: CloudAuthSession; progress: UserProgress }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, localProgress }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'アカウント作成に失敗しました。');
  }
  const session: CloudAuthSession = {
    token: data.token,
    username: data.username,
    lastSyncedAt: data.updatedAt,
  };
  saveAuthSession(session);
  return { session, progress: data.progress ?? localProgress };
}

export async function loginCloudAccount(
  username: string,
  password: string,
  localProgress: UserProgress
): Promise<{ session: CloudAuthSession; progress: UserProgress }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, localProgress }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'ログインに失敗しました。');
  }
  const session: CloudAuthSession = {
    token: data.token,
    username: data.username,
    lastSyncedAt: data.updatedAt,
  };
  saveAuthSession(session);
  return { session, progress: data.progress ?? localProgress };
}

export async function syncProgressToCloud(
  session: CloudAuthSession,
  progress: UserProgress
): Promise<{ progress: UserProgress; updatedAt: string } | null> {
  try {
    const res = await fetch('/api/progress', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ progress }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    saveAuthSession({ ...session, lastSyncedAt: data.updatedAt });
    return { progress: data.progress, updatedAt: data.updatedAt };
  } catch {
    return null;
  }
}
