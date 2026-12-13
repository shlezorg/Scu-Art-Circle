import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { boardSeed, gallerySeed } from './showcaseSeed.js';

function assetKey(value) {
  return String(value ?? '').trim().replace(/^\/+/, '').replaceAll('%20', ' ');
}

function nameKey(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function insertMissing(transaction, collection, snapshot, seed, keys) {
  const existingIds = new Set(snapshot.docs.map(doc => doc.id));
  const existingKeys = new Set(snapshot.docs.flatMap(doc => keys(doc.data())).filter(Boolean));
  let inserted = 0;
  for (const { id, ...data } of seed) {
    const itemKeys = keys(data).filter(Boolean);
    if (existingIds.has(id) || itemKeys.some(key => existingKeys.has(key))) continue;
    transaction.create(collection.doc(id), data);
    existingIds.add(id);
    itemKeys.forEach(key => existingKeys.add(key));
    inserted++;
  }
  return inserted;
}

const [command, projectId, email, name] = process.argv.slice(2);
if (!projectId || !['super-admin', 'seed-showcase', 'scrub-legacy-passwords'].includes(command)) {
  process.exitCode = 1;
  console.error('Usage: npm --prefix functions run bootstrap -- <super-admin|seed-showcase|scrub-legacy-passwords> <project-id> [email] [name]');
} else {
  const app = initializeApp({ projectId });
  const db = getFirestore(app);
  try {
    if (command === 'super-admin') {
      if (!email) throw new Error('Supply the email of an existing Firebase Authentication account.');
      const account = await getAuth().getUserByEmail(email);
      const existing = await db.collection('users').doc(account.uid).get();
      await existing.ref.set({
        uid: account.uid, email: account.email, role: 'Super Admin',
        name: name || existing.get('name') || account.displayName || 'Art Circle Administrator',
        username: existing.get('username') || email.split('@')[0],
        avatar: existing.get('avatar') || '/ASSETS/logos/logo.jpg',
        password: FieldValue.delete()
      }, { merge: true });
      console.log('Super Admin access configured.');
    }

    if (command === 'seed-showcase') {
      const [photos, members] = await db.runTransaction(async transaction => {
        const gallery = db.collection('gallery');
        const team = db.collection('team');
        const [existingGallery, existingTeam] = await Promise.all([transaction.get(gallery), transaction.get(team)]);
        return [
          insertMissing(transaction, gallery, existingGallery, gallerySeed, photo => [assetKey(photo.src)]),
          insertMissing(transaction, team, existingTeam, boardSeed, member => [nameKey(member.name), assetKey(member.image)])
        ];
      });
      console.log('Imported ' + photos + ' gallery photos and ' + members + ' Top Board members.');
    }

    if (command === 'scrub-legacy-passwords') {
      let affected = 0;
      const writer = db.bulkWriter();
      for (const collection of ['users', 'admins']) {
        const profiles = await db.collection(collection).get();
        for (const profile of profiles.docs) {
          if (Object.hasOwn(profile.data(), 'password')) {
            affected++;
            writer.update(profile.ref, { password: FieldValue.delete() }).catch(error => {
              process.exitCode = 1;
              console.error('Failed to clean a legacy profile:', error.code);
            });
          }
        }
      }
      await writer.close();
      console.log('Legacy profiles with password fields:', affected);
    }
  } finally {
    await db.terminate();
    await deleteApp(app);
  }
}
