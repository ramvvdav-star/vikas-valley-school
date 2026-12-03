import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ErpRole = 'admin' | 'teacher' | 'student' | 'parent';
export type AdminSetupState = 'loading' | 'needs_setup' | 'claimed' | 'env_configured';

export interface ErpUser {
  userId: number;
  username: string;
  fullName: string;
  role: ErpRole;
}

export interface ErpCatalog {
  academicYears: { id: number; name: string; isCurrent: number }[];
  currentYear: { id: number; name: string };
  classes: { id: number; name: string; section: string; academicYearId: number; classTeacherUserId: number | null; classTeacherName: string | null }[];
  subjects: { id: number; name: string; code: string }[];
}

export interface UploadResult {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface ErpAuthContextValue {
  token: string | null;
  user: ErpUser | null;
  profile: Record<string, unknown> | null;
  adminSetupState: AdminSetupState;
  catalog: ErpCatalog | null;
  unreadNotifications: number;
  refreshUnreadCount: () => Promise<void>;
  refreshSetupState: () => Promise<void>;
  login: (username: string, password: string) => Promise<{ ok: boolean; user?: ErpUser; error?: string }>;
  bootstrapAdmin: (fullName: string, password: string) => Promise<{ ok: boolean; user?: ErpUser; error?: string }>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  erpFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  uploadErpFile: (
    file: File,
    meta?: { visibility?: 'school' | 'class' | 'private'; targetClassId?: number | null; targetStudentUserId?: number | null }
  ) => Promise<UploadResult>;
  downloadErpFile: (fileId: string, fallbackName?: string) => Promise<void>;
}

const ErpAuthContext = createContext<ErpAuthContextValue | null>(null);

export function ErpAuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<ErpUser | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [adminSetupState, setAdminSetupState] = useState<AdminSetupState>('loading');
  const [catalog, setCatalog] = useState<ErpCatalog | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshSetupState = useCallback(async () => {
    try {
      const res = await fetch('/api/erp/auth/status');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { adminSetupState?: AdminSetupState };
        setAdminSetupState(data.adminSetupState || 'claimed');
      } else {
        setAdminSetupState('claimed');
      }
    } catch {
      setAdminSetupState('claimed');
    }
  }, []);

  useEffect(() => {
    refreshSetupState();
  }, [refreshSetupState]);

  const erpFetch = useCallback(
    async <T = unknown,>(url: string, init: RequestInit = {}): Promise<T> => {
      const headers = new Headers(init.headers);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          setToken(null);
          setUser(null);
          setProfile(null);
        }
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [token]
  );

  const refreshUnreadCount = useCallback(async () => {
    if (!token) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const data = await erpFetch<{ unreadCount: number }>('/api/erp/shared/notifications');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [token, erpFetch]);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      setCatalog(null);
      setUnreadNotifications(0);
      return;
    }
    erpFetch<{ user: ErpUser; profile: Record<string, unknown> | null }>('/api/erp/auth/me')
      .then((d) => {
        setUser(d.user);
        setProfile(d.profile || null);
      })
      .catch(() => {});
    erpFetch<ErpCatalog>('/api/erp/shared/catalog')
      .then((d) => setCatalog(d))
      .catch(() => {});
    refreshUnreadCount();
  }, [token, erpFetch, refreshUnreadCount]);

  const login = useCallback(async (username: string, password: string) => {
    try {
      const res = await fetch('/api/erp/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { token?: string; user?: ErpUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Invalid credentials.' };
      }
      setToken(data.token);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch {
      return { ok: false, error: 'Unable to reach school portal server.' };
    }
  }, []);

  const bootstrapAdmin = useCallback(async (fullName: string, password: string) => {
    try {
      const res = await fetch('/api/erp/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: ErpUser;
        adminSetupState?: AdminSetupState;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Could not configure admin account.' };
      }
      setToken(data.token);
      setUser(data.user);
      setAdminSetupState(data.adminSetupState || 'claimed');
      return { ok: true, user: data.user };
    } catch {
      return { ok: false, error: 'Unable to reach school portal server.' };
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setProfile(null);
    setCatalog(null);
    setUnreadNotifications(0);
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      try {
        await erpFetch('/api/erp/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    },
    [erpFetch]
  );

  const uploadErpFile = useCallback(
    async (
      file: File,
      meta: { visibility?: 'school' | 'class' | 'private'; targetClassId?: number | null; targetStudentUserId?: number | null } = {}
    ): Promise<UploadResult> => {
      if (!token) throw new Error('Authentication required before uploading files.');
      const form = new FormData();
      form.append('file', file);
      if (meta.visibility) form.append('visibility', meta.visibility);
      if (meta.targetClassId) form.append('targetClassId', String(meta.targetClassId));
      if (meta.targetStudentUserId) form.append('targetStudentUserId', String(meta.targetStudentUserId));
      const res = await fetch('/api/erp/files/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await res.json()) as UploadResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'File upload failed.');
      }
      return data;
    },
    [token]
  );

  const downloadErpFile = useCallback(
    async (fileId: string, fallbackName = 'document') => {
      if (!token) throw new Error('Authentication required.');
      const res = await fetch(`/api/erp/files/${encodeURIComponent(fileId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Unable to download file.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
    [token]
  );

  return (
    <ErpAuthContext.Provider
      value={{
        token,
        user,
        profile,
        adminSetupState,
        catalog,
        unreadNotifications,
        refreshUnreadCount,
        refreshSetupState,
        login,
        bootstrapAdmin,
        logout,
        changePassword,
        erpFetch,
        uploadErpFile,
        downloadErpFile,
      }}
    >
      {children}
    </ErpAuthContext.Provider>
  );
}

export function useErpAuth(): ErpAuthContextValue {
  const ctx = useContext(ErpAuthContext);
  if (!ctx) throw new Error('useErpAuth must be used inside ErpAuthProvider');
  return ctx;
}
