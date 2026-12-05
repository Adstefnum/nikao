# Nikao

One blocker for phone and computer (Tech Lockdown + AppBlock + Cold Turkey in one), with accountability on top: tap an NFC tag → locked cooldown, WhatsApp to your partner, your own voice, scripture. Design: `docs/superpowers/specs/2026-10-22-nikao-design.md`, blocker: `docs/blocker.md`.

## Layout

Private repos, cloned next to each other with `git clone --recursive`: nikao (this app), nikao-shared, nikao-desktop, nikao-extension, nikao-relay. Desktop, extension and relay commands now live in their own repos.

| Part | Where | What |
|---|---|---|
| Engine | `shared/` (submodule: nikao-shared) | Policy model, built-in lists, compiler, matchers (domain, URL path, keyword, title, app), bulk import, locks. Plain ESM, used by everything below. |
| Phone | `app/`, `modules/nikao-lock` | React Native UI. Kotlin only for system parts: accessibility blocker, DNS-filter VPN, app list/usage. |
| Relay | repo nikao-relay | Sync accounts, server-checked locks, partner unlock codes, per-account DoH (`/dns/<id>`), Apple DNS profile. |
| Desktop | repo nikao-desktop | Daemon: DNS filter, app killer, extension enforcement, Frozen mode, router mode, Cold Turkey import; serves the app as a web dashboard. |
| Browsers | repo nikao-extension | MV3 extension: full-URL, keyword, search, title blocking, SafeSearch. |

## Run

```sh
npm install
npx expo run:android          # dev build on a plugged-in phone
npm run build:android         # EAS APK for testers
npm test                      # engine, DNS, daemon, session logic
npm run build:dashboard       # the app for web → ../nikao-desktop/desktop/dashboard
npm run build:web             # hosted app → ../nikao-relay/relay/app
```

## Relay (`relay/`)

### Local (current setup)

| Piece | Where | Start it |
|---|---|---|
| Redis + Upstash-style REST | Docker `nikao-redis`, `nikao-redis-rest` → `localhost:8089` | `docker start nikao-redis nikao-redis-rest` |
| OpenWA (WhatsApp gateway) | `../OpenWA` → `localhost:2785`, session `nikao` | see below |
| Relay | `relay/dev.js` → `localhost:3000` | `cd relay && npm run dev` |
| Phone → relay | USB | `adb reverse tcp:3000 tcp:3000` |

Start OpenWA (uses your installed Chrome):

```sh
cd ../OpenWA && set -a && . ./.env.minimal && set +a && \
PUPPETEER_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node dist/main
```

Link the Nikao WhatsApp number once: `cd relay && npm run qr`, then in WhatsApp → Linked devices → Link a device. If the session shows disconnected after a restart, start it again: `curl -X POST localhost:2785/api/sessions/$OPENWA_SESSION/start -H "X-API-Key: dev-admin-key"`.

Secrets live in `relay/.env.local` and `.env.local` (both gitignored). The app reads `EXPO_PUBLIC_RELAY_URL` at Metro start, so restart Metro after changing it. The STOP webhook is registered in OpenWA as `http://127.0.0.1:3000/api/whatsapp` (OpenWA rejects `localhost`).

### Production (later)

1. Host OpenWA somewhere always-on (Docker) and link the number.
2. Add Upstash Redis (Vercel KV) to the Vercel project.
3. Set env from `relay/.env.example`, deploy `relay/`, and point the OpenWA webhook at `https://<relay>/api/whatsapp`.
4. Build the app with `EXPO_PUBLIC_RELAY_URL=https://<relay>`.

## Testers (Android 13+)

Sideloaded apps need App info → ⋮ → "Allow restricted settings" before the lock can be enabled. Onboarding walks them through it.

## License

Copyright (C) 2026 Stephen Adesina. Licensed under the [GNU Affero General Public License v3.0](LICENSE).
