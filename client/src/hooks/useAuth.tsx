import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, type User } from '../api/client';

const ACCESS_KEY = 'ramakoti_access';
const REFRESH_KEY = 'ramakoti_refresh';

type AuthState = {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (input: {
    username: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  setSession: (user: User, accessToken: string, refreshToken: string) => void;
};

const AuthContext = createContext<AuthState | null>(null);

function storeTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setSession = useCallback((nextUser: User, nextAccess: string, refreshToken: string) => {
    storeTokens(nextAccess, refreshToken);
    setUser(nextUser);
    setAccessToken(nextAccess);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const storedAccess = localStorage.getItem(ACCESS_KEY);
      const storedRefresh = localStorage.getItem(REFRESH_KEY);

      if (!storedAccess && !storedRefresh) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        if (storedAccess) {
          const { user: me } = await api.me(storedAccess);
          if (!cancelled) {
            setUser(me);
            setAccessToken(storedAccess);
          }
          return;
        }
      } catch {
        // fall through to refresh
      }

      try {
        if (storedRefresh) {
          const refreshed = await api.refresh(storedRefresh);
          if (!cancelled) {
            setSession(refreshed.user, refreshed.accessToken, refreshed.refreshToken);
          }
        }
      } catch {
        clearTokens();
        if (!cancelled) {
          setUser(null);
          setAccessToken(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void bootstrap().finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [setSession]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const result = await api.signin({ username, password });
      setSession(result.user, result.accessToken, result.refreshToken);
    },
    [setSession]
  );

  const signUp = useCallback(
    async (input: { username: string; email: string; password: string }) => {
      const result = await api.signup(input);
      setSession(result.user, result.accessToken, result.refreshToken);
    },
    [setSession]
  );

  const signOut = useCallback(async () => {
    const refresh = localStorage.getItem(REFRESH_KEY);
    try {
      await api.logout(refresh);
    } catch {
      // still clear local session
    }
    clearTokens();
    setUser(null);
    setAccessToken(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      loading,
      signIn,
      signUp,
      signOut,
      setSession,
    }),
    [user, accessToken, loading, signIn, signUp, signOut, setSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
