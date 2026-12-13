import {
  browserLocalPersistence, browserSessionPersistence, setPersistence,
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './config';

export function subscribeAuthState(receive: (user: User | null) => void) {
  return onAuthStateChanged(auth, receive);
}

export async function signInAdmin(email: string, password: string, remember: boolean) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export function signOutAdmin() {
  return signOut(auth);
}

export async function changePassword(current: string, next: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Sign in again to change your password.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  await updatePassword(user, next);
}
