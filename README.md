# Aux One Portal for React Native and Expo

Version **1.1.1** targets Expo SDK 58 with Expo Router. Use [the quick start](./START_HERE.md) to make an Android test APK or a production Android/iOS build under your own Expo account.

## Portal and mobile features

- Company-code, HTTPS portal address and QR sign-in work with the original standalone portal and independently installed Aux One WordPress portals. Each saved session is scoped to its portal address and installation identity. Employees and customers use the features their server account permits.
- Native screens cover the dashboard, tickets and conversations, projects and items, tasks, calendar, renewals and payment tracker, attendance, work updates, notifications and administration. The standalone and WordPress backends supply the data. Customers view their authorized tickets and tracker payment details.
- In a new project, the built-in invoice reader parses a digital PDF locally, proposes editable project fields and planned quantities, and sends the reviewed entries to the existing portal save action. A changed manual field survives a second import. The picker accepts PDFs up to 12 MB. Scanned documents need manual entry.
- The phone asks for notification permission and uses direct Firebase Cloud Messaging with the selected portal's sender. Switching companies retires the old push binding. Firebase Analytics can be selected on sign-in. Its portal-session events use a pseudonymous company reference and account type. The original Aux One artwork is included alongside the customer's portal branding.

## Develop

Use Node.js 24 LTS and install the locked dependencies.

```sh
npm ci
npm run typecheck
npm test
npm run lint
npm run doctor
```

For a local **web UI demonstration** with built-in synthetic accounts, run `npm run preview:web`. Use the portal's website for live web access. For real phone work, link the Expo project as described in the quick start, configure the client files in the `development` environment and build a development client. Start Metro after installing that client.

```sh
npx eas-cli@latest build --profile development --platform android
npm start
```

For iOS, use `--platform ios`. The `ios-simulator` profile builds for the simulator. Use a physical device to check push delivery, GPS, camera and notification permission behavior. Native Firebase modules require a development or release build. [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/)

## Code and configuration

| Location | Purpose |
| --- | --- |
| `src/app`, `src/screens`, `src/components` | Expo Router routes, React Native screens and controls |
| `src/core` | Portal discovery, session, permissions and APIs |
| `src/services`, `plugins` | Direct FCM, analytics, platform storage, native integration and notification icon |
| `src/invoice`, `assets/invoice` | Local file selection, native/web reader transport, extraction and project draft review |
| `tools/invoice-reader` | Offline PDF.js bundling tools. The compiled reader and its upstream license ship in the source. |
| `project.settings.json`, `app.config.js`, `eas.json` | Expo ownership, native identifiers, build numbers, runtime channels and store profiles |

`npm run setup:expo` stores the Expo project ID and owner locally. Use **Expo file environment variables** for cloud builds. For local native project generation you may place the per-platform client files at `credentials/google-services.json` and `credentials/GoogleService-Info.plist`, or set the corresponding environment variables to absolute file paths. The build inputs belong to the publisher. Signing material and Firebase server credentials are managed separately from source control.

The source includes project creation with items for standalone **2.7.26** and WordPress **1.4.4**. Choose the company on the phone. To add a store client to the existing push configuration, follow the quick start.

## Future releases

The production Android version code is **2019** and the iOS build number is **19**. Verify they exceed any version already submitted for your existing store listing. For later uploads, increase them in `project.settings.json`. When changing the marketing version, update `app.json`, `package.json`, the lockfile and `src/core/types.ts`. Native interface changes require a new binary and runtime version.

Preview and production have separate Expo Update channels and runtime versions. After building and installing a compatible binary, `npm run update:preview -- --message "Description"` or `npm run update:production -- --message "Description"` can deliver a compatible JavaScript and asset change to that channel. The store commands and signing steps are in the quick start. [Expo Update](https://docs.expo.dev/eas-update/introduction/)
