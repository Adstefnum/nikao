# Nikao — design

*Nikao* (νικάω, "to overcome"), 1 John 5:4: "whatsoever is born of God overcometh the world."

## Intent

In the moment of a sexual urge, people know what helps (call your sponsor, remember who you are) but lack the memory or strength to do it. Nikao makes the help a reflex: **tap an NFC tag, and everything happens with zero decisions.** All consent and setup happen once, in onboarding, while calm.

Success: a user taps a tag mid-urge and, without any further choice, is locked into a cooldown, hears their own voice, reads who they are in Christ, and their accountability partner already knows.

Anti-goals:
- Any confirmation step between tap and action (no "Send?" dialogs, no "Are you sure?").
- Shame-flavoured partner messages. Message invites connection, never reports failure.
- Locking someone out all day, or blocking emergency calls.

## The one preset (everyone has it)

Triggered by tapping a paired NFC tag (wallet card or stickers around the house). Runs immediately, in this order:

1. **Lockout starts.** Full-screen cooldown, default 15 min. User cannot leave it (see Lockout).
2. **Partner alerted.** App calls backend → OpenWA sends a WhatsApp message to the partner: "{name} is having a rough moment. Please call them if you can." Fire-and-forget; failure retries in the background and never blocks the screen.
3. **Voice recording plays.** The user's own recording from onboarding ("former self who made the commitment"). Plays once automatically; replay button on screen.
4. **Scripture confessions rotate** on screen (every ~20s), each as verse + first-person confession, e.g. 1 John 3:9 KJV → "I am born of God, so I do not sin."

Cooldown screen also shows: countdown, a slow breathing animation, a big **Call {partner}** button (opens dialer pre-filled — the OS requires one tap, accepted), and an emergency-call button.

Default confession set (KJV, public domain; user picks which to show in onboarding):
- 1 John 3:9 — Whosoever is born of God doth not commit sin… → I am born of God; I do not sin.
- 1 John 5:4 — Whatsoever is born of God overcometh the world → I am born of God; I overcome.
- 1 John 5:18 — He that is begotten of God keepeth himself, and that wicked one toucheth him not → I keep myself; the wicked one does not touch me.
- Romans 6:14 — Sin shall not have dominion over you → Sin has no dominion over me.
- 1 Corinthians 10:13 — God… will with the temptation also make a way to escape → God has made my way of escape, and I take it.
- Galatians 5:16 — Walk in the Spirit, and ye shall not fulfil the lust of the flesh → I walk in the Spirit; I do not fulfil the lust of the flesh.
- James 4:7 — Resist the devil, and he will flee from you → I submit to God, I resist the devil, and he flees.
- 2 Timothy 2:22 — Flee also youthful lusts → I flee lusts and follow righteousness.

## Onboarding (collects everything, once)

1. Your first name.
2. Partner: name + WhatsApp number (E.164). Backend WhatsApps the partner a 6-digit code (with a line explaining what they're agreeing to); user enters it → partner opted in. Partner is told to save the Nikao number as a contact so messages aren't buried.
3. Record your voice message (expo-audio, max 2 min, playback to check, re-record).
4. Pick confessions (all on by default).
5. Cooldown length (10 / 15 / 20 min, default 15).
6. Grant permissions, one plain-language screen each: accessibility service, NFC, notifications, overlay if needed.
7. Program tags: "Hold a tag to your phone" → app writes the deep link and write-locks it (optional toggle). Repeat for as many tags as wanted.
8. Test run: a 30-second preset with the partner message suppressed (or clearly marked TEST).

Settings later can change all of the above, **but never during a cooldown.**

## Lockout (Android)

- An Android **AccessibilityService** watches the foreground window. During an active cooldown, any foreground package other than Nikao, the phone/dialer app, and system emergency UI → immediately relaunch the cooldown activity. Covers home, recents, notification shade, other apps.
- Back button disabled on cooldown screen. No exit button until the timer ends.
- Cooldown end time persisted (survives app kill/reboot: service re-checks on start; boot receiver).
- **Daily cap:** total lockout minutes per calendar day capped at 60 by default. Taps beyond the cap still alert the partner and show the screen, but without enforcement.
- Known escape hatches (accepted for now): disabling the accessibility service via settings is itself blocked during cooldown since Settings is bounced; force-stop/uninstall via adb or safe-mode reboot remain possible.

## Tags: writing and tapping

**Which tags:** NTAG213/215/216 (NFC Forum Type 2) — wallet cards and stickers (on-metal stickers for metal surfaces). Not Mifare Classic.

**Payload (two NDEF records):**
1. URI record `nikao://sos`.
2. Android Application Record (AAR) `com.nikao.app` — guarantees Android opens Nikao (not a chooser or another app), and if Nikao isn't installed, Android points to it rather than doing nothing.
NTAG213's 144 bytes fits both easily. Tags carry no personal data; all tags are identical.

**Writing (in the app, onboarding step 7 and Settings → Tags):**
- Uses `react-native-nfc-manager`. While the "Hold a tag to your phone" screen is open, the app holds NFC in foreground/reader mode, so tapping a tag *writes* it instead of firing SOS.
- Flow: hold tag → app reads chip type, rejects non-NTAG with a plain message → writes both records → reads back to verify → "Tag ready. Tap it to test" → user taps again → mini test cooldown.
- **Lock (write-protect)** is a toggle, off by default during testing (permanent; can't rewrite after). Turn it on for tags given out to testers.
- Fallback: any tag can also be written manually in the free **NFC Tools** app (Write → add record → Custom URL `nikao://sos`), useful if a tester's phone misbehaves.
- I (the builder) can pre-write a batch of tags from my own phone before handing them to testers, so testers only need to stick them up.

**Tapping (everyday use):**
- Android `NDEF_DISCOVERED` intent filter on scheme `nikao`, host `sos` → launches straight into the preset.
- Works when the phone is **awake and unlocked** (most Android phones don't read NFC on the lock screen; accepted for v1, said plainly in onboarding).
- Tapping again during an active cooldown just brings the cooldown screen forward; it doesn't restart the timer or re-alert the partner.

## Who installs it (v1)

The builder plus a small group of testers, via sideloaded APK (EAS build). On Android 13+, onboarding must walk testers through App info → ⋮ → "Allow restricted settings" before the accessibility service can be enabled — a dedicated screen with screenshots. Primary test device: builder's own phone; Samsung given extra attention (aggressive background killing) as the likely tester majority.

## Backend (WhatsApp via OpenWA)

Sending goes through **OpenWA** (`../OpenWA`, self-hosted WhatsApp gateway) with one dedicated "Nikao" WhatsApp number linked by QR. OpenWA runs headless Chrome, so it needs an always-on host (small VPS with Docker), not Vercel. Currently only runs locally — deploying it is part of v1.

The OpenWA API key can't live in the app (it could message anyone as the Nikao number). A tiny relay in front of it — one small Vercel project (same pattern as jetaime ↔ jetaime-landing) — with three endpoints:
- `POST /partner/start` {userName, partnerPhone} → WhatsApps opt-in code to partner.
- `POST /partner/verify` {partnerPhone, code} → returns a device token bound to that partner.
- `POST /sos` {token} → WhatsApps the bound partner.

Relay calls `POST {OPENWA_BASE_URL}/api/sessions/{session}/messages/send-text` with `chatId: "<digits>@c.us"`. Abuse guard: `/sos` only sends to the verified partner bound to the token; rate-limit (e.g. 10/hour per token). Storage: Vercel KV or similar, holding only partner phone, user first name, token. Nothing else leaves the device.

Risk accepted: OpenWA uses WhatsApp Web unofficially; WhatsApp can ban the number. Low volume to opted-in contacts keeps the risk small; the fix is switching the relay to the official WhatsApp Cloud API later (relay endpoints unchanged).

## Tech

- Expo SDK 54, expo-router, TypeScript — copied from `../jetaime` base (fonts, theming, layout conventions), stripped of jetaime features.
- Dev client / EAS build (native code required).
- `react-native-nfc-manager` for writing tags; intent filter via app config.
- Local Expo module (Kotlin) for: AccessibilityService, cooldown state, boot receiver. Exposed via config plugin.
- `expo-audio` for record/playback. AsyncStorage for settings. Voice file in app document dir.

## Not built yet (deferred)

- iPhone (Screen Time / Family Controls entitlement, universal-link tag taps)
- Play Store release (accessibility-service policy review, justification)
- SMS alerts (Twilio) — WhatsApp only for now
- Official WhatsApp Cloud API / Meta-approved template (OpenWA until then)
- NFC tap on the lock screen
- Scheduled "brick" at risky hours; data-driven schedule suggestions
- Risk detection (sensors, phone behaviour, smartwatch HRV)
- Unlock tag kept in another room
- Multiple partners / rotation, partner quiet hours
- Partner-held PIN, device admin / uninstall protection
- Anti-clone tags (NTAG 424 DNA), factory-programmed tag packs
- Tap logging, history, analytics
- Partner guide ("what to say, what not to say")
- Clinician review of messaging wording
- Links to recovery groups

## Left to the builder

Visual design (follow jetaime's feel), exact copy of partner opt-in SMS, breathing animation style, KV choice, retry strategy for `/sos`.
