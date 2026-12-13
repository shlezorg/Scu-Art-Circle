import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const [command, projectId, email, name] = process.argv.slice(2);
if (!projectId || !['super-admin', 'seed-showcase', 'scrub-legacy-passwords'].includes(command)) {
  process.exitCode = 1;
  console.error('Usage: npm --prefix functions run bootstrap -- <super-admin|seed-showcase|scrub-legacy-passwords> <project-id> [email] [name]');
} else {
  initializeApp({ projectId });
  const db = getFirestore();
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
    await db.runTransaction(async transaction => {
      const gallery = db.collection('gallery');
      const team = db.collection('team');
      const [gallerySample, teamSample] = await Promise.all([
        transaction.get(gallery.limit(1)), transaction.get(team.limit(1))
      ]);
      if (gallerySample.empty) {
        transaction.create(gallery.doc('g1'), {
          category: 'music', title: 'Lead Vocalist', src: '/ASSETS/images/Gallary/Swara Lead.JPG',
          desc: 'A performance from the Art Circle gallery.', type: 'image', featured: true
        });
      }
      if (teamSample.empty) {
        transaction.create(team.doc('t1'), {
          name: 'Kavishka Shenal', role: 'President', image: '/ASSETS/images/p.jpeg', displayOrder: 1, active: true
        });
        transaction.create(team.doc('t2'), {
          name: 'Methupa Heras', role: 'Vice President', image: '/ASSETS/images/VP.jpeg', displayOrder: 2, active: true
        });
      }
    });
    console.log('Showcase check completed. Empty collections were seeded.');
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
}
