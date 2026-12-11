import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './api';
import type { Donor } from './types';

interface Session {
  token: string;
  donor: Donor;
  expiresAt: number;
}

interface AuthContextValue {
  session: Session | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): void;
  updateDonor(donor: Donor): void;
  request<T>(action: (token: string) => Promise<T>): Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function tokenExpiry(token: string): number {
  try {
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) return 0;
    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binaryPayload = atob(paddedBase64);
    const bytes = Uint8Array.from(binaryPayload, (character) => character.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

  const signOut = useCallback(() => setSession(null), []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password);
    const expiresAt = tokenExpiry(result.token);
    if (!expiresAt || expiresAt <= Date.now()) {
      throw new Error('The server returned an invalid or expired session.');
    }
    setSession({ token: result.token, donor: result.user, expiresAt });
  }, []);

  const updateDonor = useCallback((donor: Donor) => {
    setSession((current) => current ? { ...current, donor } : current);
  }, []);

  const request = useCallback(async <T,>(action: (token: string) => Promise<T>) => {
    if (!session || session.expiresAt <= Date.now()) {
      signOut();
      throw new Error('Your session has expired. Please sign in again.');
    }
    try {
      return await action(session.token);
    } catch (error) {
      if (error instanceof Error && 'status' in error && error.status === 401) signOut();
      throw error;
    }
  }, [session, signOut]);

  useEffect(() => {
    if (!session) return undefined;
    const delay = Math.max(0, session.expiresAt - Date.now());
    const timeout = window.setTimeout(signOut, delay);
    return () => window.clearTimeout(timeout);
  }, [session, signOut]);

  const value = useMemo(() => ({ session, signIn, signOut, updateDonor, request }), [
    session,
    signIn,
    signOut,
    updateDonor,
    request,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
