import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, terminate } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { connectStorageEmulator, getStorage, ref, uploadBytes } from 'firebase/storage';

const projectId = 'demo-art-circle';
assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const adminApp = require('firebase-admin/app');
const adminAuth = require('firebase-admin/auth');
const adminFirestore = require('firebase-admin/firestore');
const admin = adminApp.initializeApp({ projectId });
const database = adminFirestore.getFirestore(admin);

function client(name) {
  const app = initializeApp({ apiKey: 'demo-api-key', projectId, storageBucket: projectId + '.appspot.com' }, name);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app);
  const storage = getStorage(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  return { app, auth, db, functions, storage };
}

const publicClient = client('visitor');
const editor = client('editor');
const superAdmin = client('super-admin');
const password = 'emulator-only-test-password-25';
const call = (client, name, data) => httpsCallable(client.functions, name)(data);
const denied = promise => assert.rejects(promise, error => String(error.code).endsWith('permission-denied'));

try {
  const [editorUser, superUser] = await Promise.all([
    adminAuth.getAuth(admin).createUser({ email: 'editor@example.test', password }),
    adminAuth.getAuth(admin).createUser({ email: 'super@example.test', password })
  ]);
  await Promise.all([
    database.doc('users/' + editorUser.uid).set({ name: 'Editor', role: 'Editor' }),
    database.doc('users/' + superUser.uid).set({ name: 'Super Admin', role: 'Super Admin' }),
    database.doc('gallery/legacy').set({ title: 'Legacy Photo', src: '/ASSETS/Legacy.jpg', featured: true }),
    database.doc('gallery/selected').set({ title: 'Selected Photo', src: '/ASSETS/Selected.jpg' }),
    database.doc('team/president').set({ name: 'President', role: 'President', active: true, displayOrder: 1, email: 'private@example.test' }),
    database.doc('team/vice').set({ name: 'Vice', role: 'Vice President', active: true, displayOrder: 2 }),
    database.doc('team/secretary').set({ name: 'Secretary', role: 'Secretary', active: true, displayOrder: 3, image: '/ASSETS/secretary.jpg', bio: 'Coordinates meetings.' }),
    database.doc('team/retired').set({ name: 'Retired', role: 'Treasurer', active: false }),
    database.doc('events/live').set({ title: 'Live Event', status: 'published', maxParticipants: 1 }),
    database.doc('events/draft').set({ title: 'Draft Event', status: 'draft' })
  ]);
  await Promise.all([
    signInWithEmailAndPassword(editor.auth, 'editor@example.test', password),
    signInWithEmailAndPassword(superAdmin.auth, 'super@example.test', password)
  ]);

  await denied(getDoc(doc(publicClient.db, 'team', 'president')));
  await denied(getDoc(doc(publicClient.db, 'gallery', 'selected')));
  await denied(getDoc(doc(publicClient.db, 'events', 'draft')));
  assert.equal((await getDoc(doc(publicClient.db, 'events', 'live'))).exists(), true);
  await denied(setDoc(doc(editor.db, 'users', editorUser.uid), { role: 'Super Admin' }, { merge: true }));
  await denied(call(editor, 'manageAdmin', { action: 'create' }));

  const initial = (await call(publicClient, 'homepageShowcase')).data;
  assert.deepEqual(initial.photos.map(photo => photo.id), ['legacy', 'selected']);
  assert.deepEqual(initial.board.map(member => member.role), ['President', 'Vice President', 'Secretary']);
  assert.equal(Object.hasOwn(initial.board[0], 'email'), false);
  assert.equal(initial.board[2].bio, 'Coordinates meetings.');
  assert.equal(initial.board[2].image, '/ASSETS/secretary.jpg');
  await setDoc(doc(editor.db, 'gallery', 'added'), { title: 'New Photo', src: '/ASSETS/Added.jpg' });
  assert.deepEqual((await call(publicClient, 'homepageShowcase')).data.photos.map(photo => photo.id), ['added', 'legacy', 'selected']);

  await database.doc('team/existing-kavishka').set({ name: 'Kavishka Shenal', role: 'President', active: false });
  await database.doc('gallery/existing-swara').set({ title: 'Updated existing title', src: 'ASSETS/images/Gallary/Swara Lead.JPG' });
  const bootstrap = () => execFileSync(process.execPath, ['functions/bootstrap.mjs', 'seed-showcase', projectId], { encoding: 'utf8' });
  assert.match(bootstrap(), /Imported 24 gallery photos and 10 Top Board members/);
  assert.match(bootstrap(), /Imported 0 gallery photos and 0 Top Board members/);
  const restored = (await call(publicClient, 'homepageShowcase')).data;
  assert.equal(restored.photos.length, 28);
  assert.equal(restored.board.length, 13);
  assert.equal(restored.photos.find(photo => photo.id === 'existing-swara')?.title, 'Updated existing title');
  assert.equal(restored.board.some(member => member.name === 'Kavishka Shenal'), false);

  const application = {
    name: 'Applicant', email: 'applicant@example.test', phone: '', artCategory: 'music',
    experience: '', bio: '', year: '2026', submittedAt: serverTimestamp(), status: 'pending'
  };
  await setDoc(doc(publicClient.db, 'memberships', 'sample'), application);
  await denied(setDoc(doc(publicClient.db, 'memberships', 'forged'), { ...application, status: 'approved' }));
  await denied(getDoc(doc(editor.db, 'memberships', 'sample')));
  assert.equal((await getDoc(doc(superAdmin.db, 'memberships', 'sample'))).get('status'), 'pending');

  const registration = { eventId: 'live', name: 'First Guest', email: 'first@example.test' };
  await call(publicClient, 'submitRsvp', registration);
  await assert.rejects(call(publicClient, 'submitRsvp', registration), { code: 'functions/already-exists' });
  await assert.rejects(call(publicClient, 'submitRsvp', { ...registration, email: 'second@example.test' }), { code: 'functions/resource-exhausted' });
  await assert.rejects(call(publicClient, 'submitRsvp', { ...registration, eventId: 'draft' }), { code: 'functions/failed-precondition' });

  const created = (await call(superAdmin, 'manageAdmin', {
    action: 'create', name: 'Media Curator', username: 'curator', email: 'curator@example.test',
    role: 'Gallery Manager', password
  })).data;
  const profile = (await database.doc('users/' + created.uid).get()).data();
  assert.equal(profile.role, 'Gallery Manager');
  assert.equal(Object.hasOwn(profile, 'password'), false);
  await call(superAdmin, 'manageAdmin', { action: 'remove', uid: created.uid });
  assert.equal((await database.doc('users/' + created.uid).get()).exists, false);

  const tinyImage = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
  const destination = 'media/gallery/test.jpg';
  await assert.rejects(uploadBytes(ref(publicClient.storage, destination), tinyImage, { contentType: 'image/jpeg' }), { code: 'storage/unauthorized' });
  await uploadBytes(ref(editor.storage, destination), tinyImage, { contentType: 'image/jpeg' });
  await assert.rejects(uploadBytes(ref(editor.storage, 'media/gallery/unsafe.svg'), tinyImage, { contentType: 'image/svg+xml' }), { code: 'storage/unauthorized' });
  console.log('Firebase emulator checks passed for showcase, permissions, memberships, RSVPs, admin accounts and media.');
} finally {
  await Promise.all([publicClient, editor, superAdmin].map(async client => {
    await terminate(client.db);
    await deleteApp(client.app);
  }));
  await database.terminate();
  await adminApp.deleteApp(admin);
}
