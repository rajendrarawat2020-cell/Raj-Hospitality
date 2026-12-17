# Raj Hospitality — Booking Manager

## Included
- Dashboard, All Booking, Event, FIT / Group and Cancelled Booking sections
- Add/edit bookings, cancellation with reason/date, restore without erasing cancellation history
- Payment history, ID PDF metadata, voucher PDF upload
- Search, CSV export, JSON backup/restore
- Firebase Google sign-in and cloud sync
- PWA manifest and cache-versioned service worker

## Firebase setup
The app is configured for the existing Firebase project `hotel-booking-manager-88888`.

1. In Firebase Authentication, enable Google sign-in.
2. Add the deployed Vercel domains under Authentication → Settings → Authorized domains.
3. Confirm the Firebase Web App config in `firebase-config.js` belongs to project `hotel-booking-manager-88888`.
4. In Firestore Rules, publish the contents of `firestore.rules`.
5. In Storage Rules, publish the contents of `storage.rules`.

## Admin access
Only this verified Google account is allowed:
`rajendra.rawat2020@gmail.com`

The app checks both the exact email and Firebase's verified-email flag. Firestore and Storage rules enforce the same restriction on the server. No manual `authorizedUsers/{UID}` document is required. Do not replace these rules with an allow-all rule.

## Data safety
- The existing Firestore document `workspaces/main` is retained; this update does not delete, rename, or migrate booking records.
- Before loading cloud data, the app preserves an existing browser-local copy under a dated recovery key.
- Booking edits continue to save to the same `workspaces/main` document.
- Cancel and Restore are used; there is no permanent-delete feature.
- Download a JSON backup regularly from Access & Backup. Keep ID PDFs backed up separately if required.
- Local-only data remains in that browser/device; clearing browser storage can remove it.

## Deployment
Deploy the repository root containing `index.html` as the Vercel project root. After publishing the Firebase rules, open the current production deployment over HTTPS and sign in with the Admin Gmail. If the app was installed as a PWA, close it fully and reopen it so the updated service worker can replace the old cached version.
