import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { apiFetch, setInMemoryToken } from '../lib/api.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { Student } from '../types/domain.ts';

interface AuthContextValue {
  student: Student | null;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: {
    fullName: string;
    email: string;
    phoneNumber: string;
    campusProgram: string;
    boardingHouse: string;
    password: string;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setStudentState: (student: Student) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const res = await apiFetch<{ student: Student }>('/api/auth/me');
    setStudent(res.student);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          setInMemoryToken(idToken);
          const res = await apiFetch<{ student: Student }>('/api/auth/me');
          setStudent(res.student);
        } catch (err) {
          console.error('Failed to sync Firebase student session:', err);
          setStudent(null);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ student: Student; token: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuth: true,
      }
    );
    setInMemoryToken(res.token);
    setStudent(res.student);
  }, []);

  const registerWithEmail = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phoneNumber: string;
      campusProgram: string;
      boardingHouse: string;
      password: string;
    }) => {
      const res = await apiFetch<{ student: Student; token: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
          skipAuth: true,
        }
      );
      setInMemoryToken(res.token);
      setStudent(res.student);
    },
    []
  );

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    setInMemoryToken(idToken);
    const res = await apiFetch<{ student: Student }>('/api/auth/me');
    setStudent(res.student);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout API errors
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
    setInMemoryToken(null);
    setStudent(null);
  }, []);

  const setStudentState = useCallback((updated: Student) => {
    setStudent(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        student,
        loading,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        refreshProfile,
        setStudentState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
