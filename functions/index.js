import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { galleryPhoto, selectBoard, selectPhoto } from './showcase.js';

initializeApp();
const db = getFirestore();
const auth = getAuth();
const roles = ['Super Admin', 'Admin', 'Editor', 'Event Manager', 'Gallery Manager'];

function row(snapshot) {
  return snapshot.exists ? { ...snapshot.data(), id: snapshot.id } : null;
}

export const homepageShowcase = onCall({ maxInstances: 5 }, async () => {
  const [selection, team] = await Promise.all([
    db.doc('showcase/singleton').get(),
    db.collection('team').where('active', '==', true).get()
  ]);
  const featuredId = selection.get('featuredGalleryId');
  let photo = null;
  if (typeof featuredId === 'string' && featuredId && !featuredId.includes('/')) {
    photo = galleryPhoto(row(await db.collection('gallery').doc(featuredId).get()));
  }
  if (!photo) {
    const gallery = await db.collection('gallery').get();
    photo = selectPhoto(gallery.docs.map(row));
  }
  return { photo, board: selectBoard(team.docs.map(row)) };
});

function required(value, name, max, min = 1) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length < min || clean.length > max) {
    throw new HttpsError('invalid-argument', name + ' must be ' + min + ' to ' + max + ' characters.');
  }
  return clean;
}

function emailAddress(value) {
  const email = required(value, 'Email address', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  }
  return email;
}

export const manageAdmin = onCall({ maxInstances: 3 }, async ({ auth: identity, data }) => {
  if (!identity) throw new HttpsError('unauthenticated', 'Sign in first.');
  const actor = await db.collection('users').doc(identity.uid).get();
  if (actor.get('role') !== 'Super Admin') {
    throw new HttpsError('permission-denied', 'Only a Super Admin can manage accounts.');
  }
  if (data?.action === 'create') {
    const email = emailAddress(data.email);
    const name = required(data.name, 'Name', 100);
    const username = required(data.username, 'Username', 60);
    const password = data.password;
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      throw new HttpsError('invalid-argument', 'Use a password of 12 to 128 characters.');
    }
    if (!roles.includes(data.role)) throw new HttpsError('invalid-argument', 'Choose an admin role.');
    let user;
    try {
      user = await auth.createUser({ email, displayName: name, password });
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        throw new HttpsError('already-exists', 'An account already uses this email.');
      }
      throw error;
    }
    try {
      const batch = db.batch();
      batch.create(db.collection('users').doc(user.uid), {
        uid: user.uid, email, name, username, role: data.role, avatar: '/ASSETS/logos/logo.jpg'
      });
      batch.create(db.collection('activityLogs').doc(), audit(actor, 'Created administrator ' + username));
      await batch.commit();
    } catch (error) {
      await auth.deleteUser(user.uid);
      throw error;
    }
    return { uid: user.uid };
  }

  if (data?.action === 'remove') {
    const uid = required(data.uid, 'User ID', 128);
    if (uid.includes('/')) throw new HttpsError('invalid-argument', 'Invalid user ID.');
    const target = db.collection('users').doc(uid);
    await db.runTransaction(async transaction => {
      const current = await transaction.get(target);
      if (!current.exists) throw new HttpsError('not-found', 'The admin account no longer exists.');
      if (current.get('role') === 'Super Admin' || uid === identity.uid) {
        throw new HttpsError('failed-precondition', 'This administrator is protected.');
      }
      transaction.delete(target);
      transaction.create(db.collection('activityLogs').doc(), audit(actor, 'Revoked administrator access for ' + (current.get('username') || uid)));
    });
    // Keep the Firebase Auth identity so a revoked user can retain access to other integrations.
    return { removed: true };
  }
  throw new HttpsError('invalid-argument', 'Choose an account action.');
});

function audit(actor, action) {
  return {
    actorUid: actor.id, user: actor.get('name') || 'Administrator', role: actor.get('role'),
    action, time: FieldValue.serverTimestamp()
  };
}

export const submitRsvp = onCall({ maxInstances: 5 }, async ({ data }) => {
  const name = required(data?.name, 'Name', 120);
  const email = emailAddress(data?.email);
  const eventId = required(data?.eventId, 'Event ID', 500);
  if (eventId.includes('/')) throw new HttpsError('invalid-argument', 'Invalid event.');
  const id = createHash('sha256').update(eventId + '\n' + email).digest('hex');
  const event = db.collection('events').doc(eventId);
  const registrations = db.collection('rsvpRegistrations');
  const registration = registrations.doc(id);
  const counter = db.collection('rsvpCounts').doc(eventId);

  await db.runTransaction(async transaction => {
    const [eventRecord, existing, count] = await Promise.all([
      transaction.get(event), transaction.get(registration), transaction.get(counter)
    ]);
    if (!eventRecord.exists || eventRecord.get('status') !== 'published') {
      throw new HttpsError('failed-precondition', 'This event is not accepting RSVPs.');
    }
    if (existing.exists) throw new HttpsError('already-exists', 'This email already has an RSVP for the event.');

    let total = count.get('total') || 0;
    if (!count.exists) {
      const previous = await transaction.get(registrations.where('eventId', '==', eventId));
      if (previous.docs.some(item => item.get('email')?.toLowerCase() === email)) {
        throw new HttpsError('already-exists', 'This email already has an RSVP for the event.');
      }
      total = previous.size;
    }
    const capacity = eventRecord.get('maxParticipants');
    if (Number.isSafeInteger(capacity) && capacity > 0 && total >= capacity) {
      throw new HttpsError('resource-exhausted', 'This event has reached capacity.');
    }
    transaction.create(registration, { eventId, eventTitle: eventRecord.get('title') || '', name, email, submittedAt: FieldValue.serverTimestamp() });
    transaction.set(counter, { total: total + 1 });
  });
  return { registered: true };
});

function submissionNotice(collection, type, label) {
  return onDocumentCreated(collection + '/{entryId}', async event => {
    if (!event.data) return;
    const notification = db.collection('notifications').doc(collection + '-' + event.params.entryId);
    await db.runTransaction(async transaction => {
      const current = await transaction.get(notification);
      if (!current.exists) {
        transaction.create(notification, {
          type, title: label + event.data.get('name'), time: FieldValue.serverTimestamp(), read: false
        });
      }
    });
  });
}

export const notifyNewMembership = submissionNotice('memberships', 'success', 'New membership application from ');
export const notifyNewContact = submissionNotice('contactMessages', 'info', 'New contact message from ');
