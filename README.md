# Raj Hospitality — Booking Manager (Fixed v2)

## What's included
- Dashboard, All Booking, Event, FIT / Group and Cancelled Booking sections
- Add/edit bookings, cancellation with reason/date, restore without erasing cancellation history
- Payment history, ID PDF metadata, voucher PDF upload when Firebase Storage is configured
- Search, CSV export, JSON backup/restore
- Local browser mode when Firebase is not configured
- Firebase Google sign-in and cloud sync integration points
- PWA manifest and updated service worker

## Important: Firebase is not pre-connected
The Firebase Web App configuration was not present in the files provided, so this ZIP cannot contain your private project configuration. Until it is added, the app works in local browser mode; Google Login, cross-device Cloud Sync and persistent PDF storage remain off.

### Add Firebase config
1. Open `firebase-config.js`.
2. Replace `null` with the config object copied from Firebase Console → Project settings → Your apps → Web app → SDK setup → Config. Example shape:

```js
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

3. In Firebase Authentication, enable Google sign-in and add your deployed domain to Authorized domains.
4. Create Firestore and Storage.
5. Deploy `firestore.rules` and `storage.rules` from this ZIP.
6. Sign in once with each approved Gmail. In Firebase Console → Authentication, copy that user's UID. In Firestore create `authorizedUsers/{UID}` (document ID exactly the UID; any small field such as `active: true` is fine). Only users with this document can read/write the shared workspace or files. Do not loosen the rules to all signed-in users.
7. Deploy the folder contents from this ZIP as the Vercel project root (the `index.html` file must be at the root, not inside another nested folder).

## Data and privacy
- No permanent delete feature is provided. Cancel and Restore are used.
- Restoring a booking does not erase its cancellation history.
- Local mode saves booking data in that browser only. JSON backup regularly; browser storage clearing/device change can remove local-only data.
- ID/Voucher PDFs are stored in Firebase Storage only after Firebase is configured and user is authorized. In local mode only their names/metadata remain; the actual PDF bytes are not retained.
- Guest ID documents are sensitive. Keep Firebase rules deployed as supplied and do not share the app with unauthorized users.

## Deployment
This is a static web app. Upload the files and folders at the ZIP's top level to the GitHub repository, or set Vercel Root Directory to the folder containing `index.html`. Use HTTPS deployment; do not open `index.html` directly as a local file.
