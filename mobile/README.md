# Redeemed for Android and iPhone

The phone app for Redeemed, made with React Native (Expo). It uses the same backend, accounts and
sessions as the website, so people on phones and on the website can be in the same session.

## Before you start

The app needs the backend version that has app sign-in (`backend/src/auth/appSignIn.ts`), so deploy
the backend first. Google Cloud needs no new settings.

Copy the settings file and put your **website's** address in it, not the backend's:

```powershell
Copy-Item .env.example .env
```

Google sign-in goes through the website, which forwards `/api` to the backend.

## Run it on an Android phone

Turn on USB debugging on the phone, connect it, then:

```powershell
npm install
npm run android
```

The first build takes a while. After that, `npm start` is enough unless you change `app.json` or add
a package with native code. **Expo Go does not work**, because it lacks the phone's speech
recognition.

An iPhone build needs a Mac (`npm run ios`) or Expo's build service (`npx eas-cli build`).

## Test against the servers on your computer

This needs `PUBLIC_URL=http://localhost:3000` in `backend/.env`, and `backendUrl` in
`frontend/next.config.ts` set to `http://127.0.0.1:4000`. Then let the phone reach your computer:

```powershell
adb reverse tcp:3000 tcp:3000
```

Leave `EXPO_PUBLIC_SERVER_URL` empty. The app then uses `http://localhost:3000`.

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
- **QR codes:** the in-app scanner reads the same QR code as the website. Scanning it with the phone's
  own camera app opens the website instead.
- **Before publishing:** `com.redeemed.app` in `app.json` is the app's permanent ID in the stores.
  Change it before the first release if you own a domain, for example `com.yourdomain.redeemed`.
