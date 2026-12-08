import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface AuthContextType {
  user: User | null;
  userRole: string | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      setUser(currentUser);

      if (currentUser) {
        try {
          const tokenResult = await currentUser.getIdTokenResult();
          if (!active) return;

          const hasAdminClaim =
            tokenResult.claims.admin === true ||
            tokenResult.claims.role === 'admin';

          if (hasAdminClaim) {
            setUserRole('admin');
          } else {
            const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
            if (!active) return;

            if (userDoc.exists() && userDoc.data().role === 'admin' && currentUser.emailVerified) {
              setUserRole('admin');
            } else {
              setUserRole('user');
            }
          }
        } catch (error) {
          console.error('Error verifying user role:', error);
          if (active) setUserRole('user');
        }
      } else {
        setUserRole(null);
      }

      if (active) setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, userRole, loading, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
