# Aux One Portal · Expo Cloud quick start

Release 1.1.1 contains one React Native app for the Aux One standalone portal and independent WordPress installations. Your customers use **Aux One Portal**, enter their company code or scan their portal QR, then sign in with their own portal credentials. The steps below are for the person publishing the app.

## 1. Link your Expo account

Install Node.js 24 LTS and unzip the source. Open a terminal in the folder containing `package.json`. In your Expo dashboard, select or create the project with the slug `auxone-portal`. Copy its **Project ID** from the project's settings. Replace the two placeholders below with that UUID and the Expo account or organization that owns the project.

```sh
npm ci
npx eas-cli@latest login
npm run setup:expo -- --project-id YOUR_PROJECT_UUID --owner YOUR_EXPO_ACCOUNT
```

If the app already has an Expo project, use its existing project ID and owner. [Expo dashboard](https://expo.dev/accounts) · [Expo Build setup](https://docs.expo.dev/build/setup/)

## 2. Connect Firebase once for each build environment

Use the same Firebase project as the working Aux One notification sender. In **Firebase → Project settings → General → Your apps**, select or register the app with the identifier in the table. Download its **client configuration**. In your **Expo project → Environment variables**, add a variable of type **File** with the indicated name, environment and file. [Firebase console](https://console.firebase.google.com/) · [Expo environment variables](https://docs.expo.dev/eas/environment-variables/)

| Build | Expo environment | Native identifier | Expo file variable and upload |
| --- | --- | --- | --- |
| Android test APK | `preview` | `ae.auxone.portal.workspace.test` | `GOOGLE_SERVICES_JSON` → Android `google-services.json` |
| Android Play Store | `production` | `ae.auxone.portal` | `GOOGLE_SERVICES_JSON` → Android `google-services.json` |
| iPhone App Store | `production` | `ae.auxone.portal` | `GOOGLE_SERVICE_INFO_PLIST` → iOS `GoogleService-Info.plist` |

Your existing Android test configuration works for the preview if it contains the exact test package. For the store build, check that the JSON also includes the production Android package. For release push, refresh the Android client configuration on the standalone sender and the shared WordPress Notification Hub as appropriate so their configurations recognize the production package. Existing customers connected to that Hub use its sender. The Firebase service-account private key belongs on the sender.

For iPhone notifications, enable push for the iOS App ID and configure the matching Apple Push Notification service (APNs) key in **Firebase → Project settings → Cloud Messaging → Apple app configuration**. Use the signing team that owns the bundle identifier. [Firebase Apple push setup](https://firebase.google.com/docs/cloud-messaging/ios/client)

## 3. Install an Android preview

```sh
npm run build:preview
```

Follow the Expo build link. When it finishes, open its **Install** link on your Android phone. To install over an existing Aux One test APK, use its original Android signing keystore in EAS. After replacing the Flutter app, enter your company code and sign in again. Your projects and tickets are stored in the portal.

Test delivery with the app in the background using an event from the signed-in company. Then use **Settings → Change company**, sign in to a WordPress installation and test a second event. The phone can allow or deny alerts when prompted. [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/)

## 4. Build and submit the store releases

Use your existing Google Play Console and App Store Connect listings if you have them. Confirm the production identifiers above match the listings. For an existing Android listing, select its registered **upload key**. For iOS, sign in to the Apple Developer team that owns the app when Expo asks for signing credentials.

```sh
npm run build:stores
```

This starts the Android App Bundle and iOS App Store builds on Expo's servers. To build just one platform, use `npm run build:android` or `npm run build:ios`. Once the builds finish, run the command for the store you want and pick the corresponding **production** build.

| Command | Destination | How to release to customers |
| --- | --- | --- |
| `npm run submit:android` | Google Play internal track, initially a draft | Complete the testing release in Play Console. Promote the approved build to production when ready. |
| `npm run submit:ios` | App Store Connect, then TestFlight after processing | Test on an iPhone, finish the listing and submit the selected build for App Review. |

For automated Google Play submission, authorize a **Play submission** service account in Play Console and connect it under **Expo → Credentials → Android → Google service account key for Expo Submit**. This account has a different job from your Firebase notification sender. You can also upload the production AAB yourself in Play Console. Apple submission accepts the App Store Connect credentials Expo requests. If the app has an existing numeric Apple ID, append `--asc-app-id YOUR_NUMERIC_APPLE_ID` to the setup command in step 1. [Google Play submission](https://docs.expo.dev/submit/android/) · [Apple submission](https://docs.expo.dev/submit/ios/)

## Try the invoice feature

Open **Projects → New project → Fill from invoice PDF**. Select a PDF with selectable text. Review the subject as the project name, invoice number as the project code, customer company, and item descriptions and planned quantities. Edit whatever you need and tap **Save**. The PDF is read on the device. Only the reviewed project fields and items go to the selected portal. For scanned image-only invoices, enter the fields manually. The invoice save action is included in standalone portal **2.7.26** and WordPress plugin **1.4.4**.

For source layout, development builds and release checks, see `README.md` inside the ZIP.
