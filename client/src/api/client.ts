const API_BASE = import.meta.env.VITE_API_URL ?? '';

export type User = {
  id: string;
  username: string;
  email: string;
  emailVerified: boolean;
  createdAt?: string;
};

export type AuthResponse = {
  user: User;
  accessToken: string;
  refreshToken: string;
};

export type Snapshot = {
  profile: User & { id: string };
  totals: { todayCount: number; lifetimeCount: number };
  sessions: import('@ramakoti/shared').SessionInput[];
  goals: import('@ramakoti/shared').GoalInput[];
  customChants: import('@ramakoti/shared').CustomChantInput[];
  preferences: import('@ramakoti/shared').PreferencesInput;
  serverTime: string;
};

type ApiError = { error?: string; code?: string };

async function request<T>(
  path: string,
  init?: RequestInit & { accessToken?: string | null }
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (init?.accessToken) {
    headers.set('Authorization', `Bearer ${init.accessToken}`);
  }

  const { accessToken: _a, ...rest } = init ?? {};
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data;
}

export const api = {
  signup: (body: { username: string; email: string; password: string }) =>
    request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  signin: (body: { username: string; password: string }) =>
    request<AuthResponse>('/auth/signin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  logout: (refreshToken?: string | null) =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: refreshToken ?? undefined }),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string; maskedEmail?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  verifyOtp: (email: string, otp: string) =>
    request<{ message: string; maskedEmail?: string }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),

  resetPassword: (body: { email: string; otp: string; newPassword: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  refresh: (refreshToken?: string | null) =>
    request<AuthResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: refreshToken ?? undefined }),
    }),

  me: (accessToken: string) =>
    request<{ user: User }>('/me', { accessToken }),

  snapshot: (accessToken: string) =>
    request<Snapshot>('/sync/snapshot', { accessToken }),

  push: (
    accessToken: string,
    body: {
      sessions: unknown[];
      goals: unknown[];
      customChants: unknown[];
      preferences?: unknown;
    }
  ) =>
    request<{ results: unknown; snapshot: Snapshot }>('/sync/push', {
      method: 'POST',
      accessToken,
      body: JSON.stringify(body),
    }),

  deleteAccount: (accessToken: string) =>
    request<{ message: string }>('/account', {
      method: 'DELETE',
      accessToken,
    }),
};
