# Redeemed for Android and iPhone

The phone app for Redeemed, made with React Native (Expo). It uses the same backend, accounts and
sessions as the website, so people on phones and on the website can be in the same session.

## Before you start

The app needs the backend version that has app sign-in (`backend/src/auth/appSignIn.ts`), so deploy
the backend first. Google Cloud needs no new settings.

Then copy the settings file and put your **website's** address in it, not the backend's:

```powershell
Copy-Item .env.example .env
```

Google sign-in goes through the website, which forwards `/api` to the backend.

**Expo Go does not work**, because it lacks the phone's speech recognition. Use one of these instead.

## Export an APK

```powershell
npm install
npm run apk
```

This makes `Redeemed.apk` in this folder. Send it to an Android phone and open it there to install it.
The phone asks to allow apps from this source the first time.

Most emulators need a bigger file. `npm run apk:emulator` makes it, as `Redeemed-emulator.apk`; drag
it onto the emulator's window.

The first build downloads a lot. Later ones are much quicker. The server address is built into the
file, so export it again after changing `.env`.

Windows limits how long a file path can be, so there the build keeps temporary files in
`.gradle/redeemed` in your user folder. You can delete that folder to free space.

## Run it on a connected phone or emulator

| Command | What it does |
|---|---|
| `npm run android` | Builds the finished app and opens it |
| `npm run android:dev` | Builds a version that updates as you edit the code. Next time, `npm start` is enough |

An iPhone build needs a Mac (`npm run ios`) or Expo's build service (`npx eas-cli build`).

## Change the app

| What | Where |
|---|---|
| Name, version and ID | `app.json` |
| Icon and start screen | `assets/icon.png`, `assets/android-icon-foreground.png`, `assets/splash-icon.png` |
| Colours and fonts | `src/lib/theme.ts` |
| Texts | `src/lib/messages/` |
| Server address | `.env` |

Raise `android.versionCode` in `app.json` each time you publish an update.

## Test against the servers on your computer

This needs `PUBLIC_URL=http://localhost:3000` in `backend/.env`, and `backendUrl` in
`frontend/next.config.ts` set to `http://127.0.0.1:4000`. Then let the phone reach your computer:

```powershell
adb reverse tcp:3000 tcp:3000
```

Remove `EXPO_PUBLIC_SERVER_URL` from `.env` and use `npm run android:dev`. The app then uses
`http://localhost:3000`. The finished app only accepts `https` addresses.

## How it is put together

| Folder | What is in it |
|---|---|
| `src/app` | The screens. Each file is one address, for example `session/[code].tsx` |
| `src/components` | Parts of screens, such as the host and listener views |
| `src/lib` | Sign-in, server access, live sessions, languages and settings |
| `src/lib/asr` | Speech recognition: `phone.ts` uses the phone's own, `server.ts` sends clips to Addis AI |
| `src/lib/messages` | The app's texts in English, Amharic, Afaan Oromo and Sidaamu Afoo |

- **Staying signed in:** the login is kept in the phone's encrypted storage and renewed each time the
  app opens. It ends when the person signs out, or after `LOGIN_DAYS` without opening the app.
- **Guests:** joining and listening need no account. Raising a hand and starting a session do.
- **QR codes:** the in-app scanner reads the same QR code as the website. Scanning it with the phone's
  own camera app opens the website instead.
- **Before publishing:** `com.redeemed.app` in `app.json` is the app's permanent ID in the stores.
  Change it before the first release if you own a domain, for example `com.yourdomain.redeemed`.
- **Signing:** `npm run apk` signs the file with Android's shared test key. That is fine for sharing it
  yourself, but Google Play needs your own key. `npx eas-cli build -p android` creates and keeps one.
