# Nikao

Tap an NFC tag → locked cooldown, WhatsApp to your partner, your own voice, scripture. Android only (sideloaded). Design: `docs/superpowers/specs/2026-10-22-nikao-design.md`.

## Run

```sh
npm install
npx expo run:android          # dev build on a plugged-in phone
npm run build:android         # EAS APK for testers
npm test                      # session/cap logic
cd relay && node --test       # relay opt-in/sos flow
```

## Relay (`relay/`, Vercel)

1. Host OpenWA (`../OpenWA`, Docker) somewhere always-on and link the Nikao WhatsApp number by QR.
2. Add Upstash Redis (Vercel KV) to the Vercel project.
3. Set env from `relay/.env.example`, deploy `relay/`.
4. Point the app at it: `EXPO_PUBLIC_RELAY_URL=https://<your-relay>.vercel.app` (default `https://nikao-relay.vercel.app`).

## Testers (Android 13+)

Sideloaded apps need App info → ⋮ → "Allow restricted settings" before the lock can be enabled. Onboarding walks them through it.
