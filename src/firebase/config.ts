import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyA4STS3Z29JKrZorkv_sGw_nvNnNYm4ars",
  authDomain: "art-circle-7e9ed.firebaseapp.com",
  projectId: "art-circle-7e9ed",
  storageBucket: "art-circle-7e9ed.firebasestorage.app",
  messagingSenderId: "956044048757",
  appId: "1:956044048757:web:8b403400ba43950e657b3c",
  measurementId: "G-D0PMQVBSMZ"
};

// Initialize Firebase
export const useEmulators = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true';
const app = getApps().length ? getApp() : initializeApp(useEmulators ? {
  apiKey: 'demo-art-circle',
  authDomain: 'demo-art-circle.firebaseapp.com',
  projectId: 'demo-art-circle',
  storageBucket: 'demo-art-circle.appspot.com',
  appId: 'demo-art-circle'
} : firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export const functions = getFunctions(app);

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}
