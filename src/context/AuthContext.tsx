import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { signInAdmin, signOutAdmin, subscribeAuthState } from '../firebase/auth';
import { subscribeToDocument } from '../firebase/firestore';

export type Role = 'Super Admin' | 'Admin' | 'Editor' | 'Event Manager' | 'Gallery Manager';
export interface AdminProfile {
  uid: string;
  username: string;
  name: string;
  role: Role;
  email: string;
  avatar: string;
}

const permissions: Record<Role, string[]> = {
  'Super Admin': ['*'],
  Admin: ['dashboard', 'hero', 'about', 'categories', 'events', 'gallery', 'team', 'announcements', 'memberships', 'contact', 'rsvps', 'logs', 'notifications'],
  Editor: ['dashboard', 'hero', 'about', 'categories', 'gallery', 'announcements'],
  'Event Manager': ['dashboard', 'events', 'categories', 'rsvps'],
  'Gallery Manager': ['dashboard', 'gallery']
};

interface AdminContext {
  profile: AdminProfile | null;
  loading: boolean;
  error: string;
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (tab: string) => boolean;
}

const AuthContext = createContext<AdminContext | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stopAuth = subscribeAuthState(user => {
      stopProfile?.();
      setProfile(null);
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      stopProfile = subscribeToDocument('users', user.uid, record => {
        if (record && Object.hasOwn(permissions, record.role)) {
          setProfile({
            uid: user.uid,
            username: record.username || user.email || '',
            name: record.name || 'Administrator',
            role: record.role,
            email: user.email || '',
            avatar: record.avatar || '/ASSETS/logos/logo.jpg'
          });
          setError('');
        } else {
          setProfile(null);
          setError('This account has no admin access. Contact a Super Admin.');
          void signOutAdmin().catch(() => {});
        }
        setLoading(false);
      }, () => {
        setProfile(null);
        setError('Unable to verify admin access. Try signing in again.');
        setLoading(false);
        void signOutAdmin().catch(() => {});
      });
    });
    return () => {
      stopProfile?.();
      stopAuth();
    };
  }, []);

  async function login(email: string, password: string, remember: boolean) {
    setError('');
    try {
      await signInAdmin(email, password, remember);
    } catch (error) {
      setError('Sign-in failed. Check your email and password and try again.');
      throw error;
    }
  }

  function hasPermission(tab: string) {
    const allowed = profile ? permissions[profile.role] : [];
    return allowed.includes('*') || allowed.includes(tab);
  }

  return <AuthContext.Provider value={{ profile, loading, error, login, logout: signOutAdmin, hasPermission }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
