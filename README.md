# SCU Art Circle

The React and Vite website uses Cloud Firestore for content and submissions, Firebase Authentication for admin sign-in, Firebase Storage for uploaded media, and Cloud Functions for the public showcase, RSVPs, account management and submission notifications.

## Admin portal

Open `/admin` and sign in with the email of a provisioned Firebase account.

- In **Gallery & Media**, upload an image and choose **Add to gallery**. The public gallery shows every published photo and opens each one in a lightbox.
- In **Team & Top Board**, manage members’ photos, names, roles and biographies. All active members appear on the homepage in display order. Public social profile links are supported.
- Review applications, contact messages and event RSVPs from their respective tabs. Contact replies open as a draft in your email application.
- Super Admins can create accounts and revoke CMS access. Account passwords are managed by Firebase Authentication.

## Local development

Use Node.js 22. For a quick homepage preview, run `npm ci` and `npm run dev`. The local homepage uses the bundled gallery photos and board profiles by default. With `VITE_FIREBASE_EMULATORS=true`, it uses the Firebase emulator’s gallery and board when available.

To test admin sign-in, edits and submissions locally, use Java 21 and start the Firebase emulators in one terminal.

```sh
npm ci
npm install --prefix functions
npx firebase-tools emulators:start --project demo-art-circle --only auth,firestore,functions,storage
```

In a second terminal, create an email/password account in the Emulator UI at [localhost:4000](http://localhost:4000). Replace the email in the commands below with the emulator account address.

```sh
# Bash
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
npm --prefix functions run bootstrap -- super-admin demo-art-circle demo@example.test
npm --prefix functions run bootstrap -- seed-showcase demo-art-circle
VITE_FIREBASE_EMULATORS=true npm run dev
```

On PowerShell, set those environment variables with `$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'`, `$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'` and `$env:VITE_FIREBASE_EMULATORS = 'true'` before running the corresponding npm commands.

## Test and deploy

```sh
npm run build
npm --prefix functions test
```

The GitHub workflow also starts the Firebase emulators and checks public content, administrator permissions, membership submission, RSVPs, media rules and account management.

Use the existing Firebase project `art-circle-7e9ed`. Enable the Email/Password provider, use the existing Cloud Firestore database and Storage bucket, and ensure the project supports Cloud Functions deployments. The project may prompt to enable cross-service Firestore access when applying the Storage rules.

1. Confirm the first administrator's email account exists in Firebase Authentication. In production, use Application Default Credentials with permissions to manage Authentication users and Firestore documents. Ensure emulator environment variables are unset before running production commands.
2. Assign the first Super Admin to the Authentication UID. Run `seed-showcase` to import the 25 gallery photos and 11 Top Board profiles from the original site. The command adds missing records and preserves existing records, including inactive profiles.
3. If the old admin form wrote any passwords to Firestore, run `scrub-legacy-passwords` against the project and reset affected credentials in Firebase Authentication. Old profile IDs unrelated to Authentication UIDs do not grant access.
4. Deploy the Firestore rules, Storage rules, Cloud Functions and built frontend together. If frontend hosting is elsewhere, deploy the frontend bundle there after deploying the Firebase backend, and use a rewrite to serve `index.html` at `/admin`.

```sh
npm --prefix functions run bootstrap -- super-admin art-circle-7e9ed ADMIN_EMAIL
npm --prefix functions run bootstrap -- seed-showcase art-circle-7e9ed
npm run build
npx firebase-tools deploy --project art-circle-7e9ed --only firestore:rules,storage,functions,hosting
```

The content backup in the admin portal includes the public content documents, gallery entries and board profiles. Keep separate Firebase backups for submissions, account records, and stored file contents.
