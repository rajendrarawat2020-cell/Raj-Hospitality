# Raj Hospitality — Booking Manager

## Current app scope
- Android app package: `com.aistudio.rajhospitality.rjmhkb`
- Default hotel: **Hotel Aries Pushkar** only.
- Separate Hotel Management screen: add, edit, switch, and delete hotels.
- A hotel with bookings or document records cannot be deleted; records are never silently removed.
- Booking sections: Dashboard, All Booking, Event, FIT / Group, Cancelled.
- Booking details, cancellation reason/history, restore, search, CSV export.
- Full JSON backup / import. Import is previewed and adds only new IDs; it does not replace existing bookings.
- JSON backups are downloaded to the device's Downloads folder (or the browser's selected save location). CSV opens in Excel.
- Booking/voucher metadata syncs through Firestore. PDF uploads and Firebase Storage are not used.
- No payment collection, payment history, or payment module.
- Google login is restricted in app code to the verified admin email: `rajendra.rawat2020@gmail.com`.

## Firebase data safety
- Existing Firestore workspace path `workspaces/main` is retained.
- The app does not delete or migrate the existing Firestore document automatically.
- Firestore Rules must restrict access to the verified admin account. Keep the published rules in `firestore.rules`.
- Firebase Storage is intentionally not initialized or called by the app. No PDF is uploaded to Firebase.
- Before any future bulk cleanup, export a JSON backup and confirm the date range.

## Android build
The `stable-android-apk` branch contains the Capacitor Android wrapper and GitHub Actions workflow.

- Capacitor app ID: `com.aistudio.rajhospitality.rjmhkb`
- Firebase Android configuration: `google-services.json`
- Native Google authentication uses the Capacitor Firebase Authentication plugin and then signs into the Firebase JS SDK for Firestore.
- A debug APK is built automatically on pushes to this branch and can be downloaded from the successful GitHub Actions run's Artifacts section.
- Debug APK signing is for testing. A release APK requires the production signing keystore and matching Firebase SHA-1/SHA-256 fingerprints.

## Web deployment
Deploy the repository root to Vercel. Add the production hostname to Firebase Authentication's authorized domains.
