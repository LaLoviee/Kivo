import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, type ConsentStatus, type QuotaInfo } from '../api/client';

interface AuthState {
  loading: boolean;
  authenticated: boolean;
  quota: QuotaInfo | null;
  consent: ConsentStatus;
  refreshAuth: () => Promise<void>;
  setAuthData: (quota: QuotaInfo, consent: ConsentStatus) => void;
}

const defaultConsent: ConsentStatus = {
  dataProcessing: false,
  audioRecording: false,
};

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [consent, setConsent] = useState<ConsentStatus>(defaultConsent);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api.getMe();
      setAuthenticated(data.authenticated);
      setQuota(data.quota);
      setConsent(data.consent);
    } catch {
      setAuthenticated(false);
      setQuota(null);
      setConsent(defaultConsent);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setAuthData = useCallback((nextQuota: QuotaInfo, nextConsent: ConsentStatus) => {
    setAuthenticated(true);
    setQuota(nextQuota);
    setConsent(nextConsent);
    setLoading(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{ loading, authenticated, quota, consent, refreshAuth, setAuthData }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  }
  return ctx;
}
