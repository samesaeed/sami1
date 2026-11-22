import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';

interface AuthContextType {
  user: User | null;
  idToken: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  idToken: null,
  loading: true,
  signInWithGoogle: async () => {},
  logout: async () => {},
  getFreshToken: async () => null,
});

function extractCachedAccessToken(firebaseUser: User | null): string | null {
  if (!firebaseUser) return null;
  const sts = (firebaseUser as any)?.stsTokenManager;
  if (sts && typeof sts.accessToken === 'string' && sts.accessToken.length > 10) {
    return sts.accessToken;
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        let token = extractCachedAccessToken(firebaseUser);
        if (!token) {
          try {
            token = await firebaseUser.getIdToken(false);
          } catch {
            // Token service API (securetoken.googleapis.com) may be disabled in the GCP project.
            // Silently clear stale auth state instead of throwing or logging console.error.
            token = null;
          }
        }
        setIdToken(token);
        if (token) {
          fetch('/api/auth/me', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          }).catch(() => {});
        }
      } else {
        setIdToken(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const immediateToken =
      extractCachedAccessToken(cred.user) ||
      (cred as any)?._tokenResponse?.idToken ||
      null;
    if (immediateToken) {
      setIdToken(immediateToken);
      return;
    }
    try {
      const token = await cred.user.getIdToken(false);
      setIdToken(token);
    } catch {
      // Ignore if securetoken API is disabled and rely on immediateToken
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {}
    setUser(null);
    setIdToken(null);
  };

  const getFreshToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return idToken;
    const cached = extractCachedAccessToken(auth.currentUser);
    if (cached) {
      setIdToken(cached);
      return cached;
    }
    try {
      const token = await auth.currentUser.getIdToken(false);
      setIdToken(token);
      return token;
    } catch {
      return idToken;
    }
  };

  return (
    <AuthContext.Provider value={{ user, idToken, loading, signInWithGoogle, logout, getFreshToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
