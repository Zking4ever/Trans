# Redeemed

Live speech captions, translated for each listener.

- `frontend/` – Next.js app
- `backend/` – Node API: Google sign-in, sessions, realtime captions, translation (Fastify, Socket.IO, SQLite)
- `mobile/` — Android and iPhone app (React Native, Expo). See [its README](mobile/README.md)

## Run it

```bash
cd backend
npm install
cp .env.example .env   # then add your Google client ID and secret
npm run dev            # http://127.0.0.1:4000

cd frontend            # in a second terminal
npm install
npm run dev            # http://localhost:3000
```

Always open the app at the address in `PUBLIC_URL`. The frontend forwards `/api` and its
websocket to the backend, so only the frontend has to be reachable. Set `BACKEND_URL` for the
frontend if the backend is not on `http://127.0.0.1:4000`.

`backend/.env.example` describes every setting. Backend tests: `npm test`.

## Languages

| | Host with the browser | Host with Addis AI | Read translations |
| --- | --- | --- | --- |
| Amharic | some browsers | yes | Addis AI, Google, Claude, MyMemory |
| Afaan Oromo | some browsers | yes | Addis AI, Google, Claude, MyMemory |
| Sidama | no | yes | Addis AI, Claude |

`ADDIS_API_KEY` turns on Addis AI for speech, translation and voices. "Listen" uses the device's own
voice when it has one and an Addis AI voice otherwise. Each caption is voiced once per language,
however many people listen, and only while someone is listening. The "Auto" speech method uses the
browser where it knows the language and Addis AI otherwise. Your own speech server can be added
with `ASR_HTTP_URL`. A pair no translator offers, such as French to Sidama, goes through English.

Other languages are in `backend/src/languages.ts`.

## Extending

- **Language:** add a line to `backend/src/languages.ts`.
- **Speech engine:** implement `AsrAdapter` in `frontend/lib/asr/`, register it in `index.ts`
  there, and list it in `backend/src/asr/engines.ts`.
- **Translator:** implement `TranslationProvider` in `backend/src/translation/` and add it to
  `createProviders()`.

## Going live

- Phones cannot open `localhost`, and browsers only allow the microphone over HTTPS, so share links
  need a public HTTPS address. Set it as `PUBLIC_URL` and add its callback in Google Cloud.
- Run one backend process: who is connected is kept in memory.

### Render

Two web services from this repository:

| | Backend | Frontend |
| --- | --- | --- |
| Root directory | `backend` | `frontend` |
| Build command | `npm ci --include=dev && npm run build` | `npm ci --include=dev && npm run build` |
| Start command | `npm start` | `npm start` |
| Environment | the settings from `backend/.env.example` | `BACKEND_URL`: the backend's address |

- The backend's `PUBLIC_URL` is the **frontend's** address, because people only ever open that one.
- `BACKEND_URL` is read during the build, so rebuild the frontend after changing it.
- Without a persistent disk, Render erases the database (users, sessions, transcripts) on every
  deploy and restart. Add a disk and point `DATABASE_PATH` at it, such as
  `/var/data/voxbridge.db`.
