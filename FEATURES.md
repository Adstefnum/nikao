# Nikao: requests, features and preventions

Last update: 7 November 2026, evening.

This file is the one place for everything:
- what you told me (section 1)
- what is done (sections 2 to 5)
- what I do next (section 6)
- what needs you (section 7)
- what is not decided yet (section 8)
- what is not built yet (section 9)
- the artifacts, videos and files (section 10)

The technical details are in `docs/blocker.md`. Nothing is committed.

Status keys:
- **Done**: built, and the tests pass.
- **Live**: done and deployed (relay, Play internal testing).
- **In progress**: someone is working on it now.
- **Open**: not started, or it needs you.

---

## 1. What you asked for

| # | Request | Status |
|---|---|---|
| 1 | One tool that replaces Tech Lockdown, AppBlock, Cold Turkey and a DNS filter ("my combination of the 4 programs") | Done |
| 2 | Easy to block, hard to unblock | Done |
| 3 | Make it virtually impossible to fall into the trap | Done (see the preventions in section 3) |
| 4 | If a search or URL has a blocked word, do not show the page at all | Done |
| 5 | Do not allow SafeSearch to be turned off | Done |
| 6 | An AI safety agent that tests how safe you are, locks things down and does penetration testing (obscure sites) | Done (admin tool) |
| 7 | The safety agent is an admin tool only | Done |
| 8 | Clean UI from AppBlock-style designs (Mobbin), web UI like Tech Lockdown / Peec.ai | First pass done. Simpler second pass: in progress |
| 9 | Deploy everything | Live |
| 10 | Play Store internal testing with all information filled in | Live (needs your clicks on 3 declarations, see section 6) |
| 11 | App icon: a raised sword, in green | Done |
| 12 | Google login: onboarding is done once and applies on every platform | Done (phone, desktop, web) |
| 13 | No Cloudflare account needed | Done |
| 14 | Uninstall prevention | Done (Android device admin; iOS Screen Time) |
| 15 | Smart app-store blocking | Done |
| 16 | Private logs, used only for stats and the accountability partner | Done |
| 17 | Block Google "unblur" and raw CDN video and image links | Done |
| 18 | Block words like "jizz", "breasts" | Done |
| 19 | Block stock photo and similar sites (Shutterstock, Pexels, Pixabay) | Done |
| 20 | Search far and wide for keywords | Done (1,394 keywords, 292 whole words, about 15 languages) |
| 21 | Block "close enough" searches: mature scenes, steamy scenes, adult comics, clips, movies | Done |
| 22 | Block these searches inside apps too, not only in browsers | Done (Android reads search boxes in all apps) |
| 23 | Track the ways a person can bypass Nikao | Done (bypass table in `docs/blocker.md`) |
| 24 | iOS and iPad app | Code done; build needs Apple steps (section 6) |
| 25 | Users never choose what to block; everything is blocked | Done |
| 26 | Whitelist sites and keywords only with approval | Done. Changed by request 45: the partner decides; the admin step is optional |
| 27 | Any setting change that loosens protection needs the partner's approval | Done |
| 28 | Complex settings and block lists only in an admin panel for you | Done |
| 29 | Videos for the Play permission forms, hosted by us | Live |
| 30 | Remove background location | Done |
| 31 | Do not use the other agent's emulator (emulator-5554) | Done (only emulator-5560 is used) |
| 32 | Internal testing only, for bauerstevenson@gmail.com | Live |
| 33 | A web app at nikao-relay.vercel.app | Live: https://nikao-relay.vercel.app |
| 34 | Onboarding on every platform | Live (web, Android release 8 and later) |
| 35 | On the 2nd blocked try in a day, tell the person to call their partner; on the 3rd, alert the partner at once | Live (relay, Android release 8) |
| 36 | This list in a Markdown file in the repo | Done (this file) |
| 37 | A local AI model that blurs or blocks adult and suggestive pictures and videos (stock photos, thumbnails, Telegram, videos that turn explicit) | Done in the browser extension; Android prototype (`ImageGuard.kt`, not wired in); iOS notes. See "On-device image AI" in `docs/blocker.md` |
| 38 | Block adult posts inside apps (X, Reddit, Telegram, Discord…) | Android: done by labels and text (release 10). A picture with no label and no words still shows. iOS: not possible (Apple) |
| 39 | A local AI model ("Jev") that finds adult pictures and videos and blurs them | Desktop extension: done (NSFWJS on the device). Android: prototype. "Jev" does not match a known model; NSFWJS is the nearest |
| 40 | Block Shorts | Android and browsers: done (not in a release yet). YouTube app Shorts not tested on a device |
| 41 | Daily social-media hour ("an hour a day") and schedules | Done: one-tap "1 hour of social media a day" template (not in a release yet) |
| 42 | Close other browsers; stop new browsers from any store or APK | Done. Sideloading tested on the emulator |
| 43 | Time spent in incognito per day, week, month and year | Android: done (not in a release yet) |
| 44 | Partner view in the same app and web app; you decide later on a separate partner app | Done (not deployed) |
| 45 | The partner whitelists for you; without a partner you control it yourself, with controls | Done: partner approves; no partner = typed promise + 24-hour wait, one at a time, logged |
| 46 | On-call alarm for the partner: the phone beeps until they answer | Done: push alarm repeats every 60 s up to 10 times until "I'm calling now". Needs push setup (section 7) |
| 47 | Onboarding asks what you want to overcome (porn, social media, shopping, films, gaming…) | Done (not in a release yet) |
| 48 | Block OnlyFans and comic or manga apps | Done. Manga readers that load any source (Mihon, Tachiyomi…) added; Webtoon, Tapas, Wattpad, Patreon are checked by label and text |
| 49 | An artifact with every way around Nikao and the obstacles, visual | Done: https://claude.ai/artifact/DsuEykmo8CpFkdx9Wpnq3b |
| 50 | An artifact with a screenshot of every page | Done: https://claude.ai/artifact/SWZJ42Yt9gA2wGZ9wZDvaK |
| 51 | Ad video: Christian man, dark room, blocks, rising music, prayer, "Sin shall not have dominion" | Storyboard and code done; 2/3 rendered. See section 10 |
| 52 | Short videos of the "offending paths" | VPN short: code done, not rendered. Uninstall and other-browser: scripts |
| 53 | Later: detect adult scenes inside normal videos and films with local AI | Desktop: video frames sampled. Phones: planned. Audio idea: section 9 |
| 54 | Listen to browser audio to detect adult content in films | Idea, section 9 |
| 55 | Maybe change the app name and icon | Undecided, section 8 |
| 56 | Not only porn: other problems (shopping, films, social media) may need other screens or apps | Undecided, section 8 |
| 57 | Give me your Tech Lockdown block list | Needs you, section 7 |
| 58 | Install the Nikao extension in Chrome; Chrome keeps closing | Cause found: Cold Turkey closes all browsers when a profile or a headless Chromium runs without its extension. Profile 9 moved to the Trash at your request. Install steps in section 7 |
| 59 | Block adult content in WhatsApp groups and channels | Android: groups and channels that show an adult label ("NSFW", "18+", "sensitive content") close. Label check only, no keyword check, so a confession to your partner never closes the chat. Also WhatsApp Business, Signal, Messenger, Viber. Links to adult sites fail by DNS. Not in a release yet |
| 60 | The WhatsApp code does not send, so onboarding is stuck | Cause: the relay has no WhatsApp gateway settings (`OPENWA_BASE_URL`, `OPENWA_SESSION`, `OPENWA_API_KEY`). Fixed: clear message, and "Skip for now" on the partner step. You still need to set the gateway (section 7) |
| 61 | Let people add their own blocks; they apply to them at once; we review them to protect everyone | Done (not deployed): a new site, word or app you block applies to you at once, and goes without your name to Admin → Block suggestions, counted by how many people block it. The admin taps Promote (everyone) or Dismiss |
| 62 | A public board of paths that trapped people (other categories too) | On hold, as you asked. Design notes in section 9 |
| 63 | Do not collect people's names in onboarding | Done: the name step is removed; the partner's name is optional. Messages say "your friend" / "your partner" |
| 64 | Block adult content, but if a person needs a specific thing with that word, they add it and the partner checks and approves | Done (request 45): "Request an exception" → the partner approves; no partner = 24-hour self-approval. The adult category stays on |
| — | Strix paid pentest | Not done. You chose "No, skip it". |

---

## 2. Features

### Blocking
- **One policy for all devices.** The phone, the desktop, the browser extension and the relay DNS filter use the same rules (`shared/engine.js`, `shared/lists.js`).
- **Always-on core protection.** No lock, wait or partner code can turn these off:
  - adult content
  - suggestive media
  - VPNs, proxies and private DNS
  - SafeSearch
  - YouTube Restricted Mode (strict)
  - the install guard
  - the browser guards
- **Adult category:**
  - porn, cam and OnlyFans-type sites
  - hentai and drawn porn
  - adult comics, manhwa and webtoons
  - AI nude tools
  - erotic stories
  - video and image CDNs
  - 1,394 keywords and 292 whole words in about 15 languages, with slang, misspellings and leetspeak
- **Suggestive media category:**
  - stock photo sites (Shutterstock, Pexels, Pixabay, Unsplash, Getty, iStock, Adobe Stock)
  - wallpaper sites
  - Pinterest, Tumblr, Imgur, DeviantArt and ArtStation
  - Giphy and Tenor
  - image hosts and celebrity galleries
  - Instagram viewers
  - lingerie and swimwear shops
  - AI image makers and AI girlfriend apps
- **Image and video searches.** Words such as "women", "model" or "beach" are blocked on the image and video tabs of Google, Bing, DuckDuckGo, Yandex, Brave and Yahoo. A web search with the same words stays open.
- **"Close enough" searches.** Patterns block phrases such as "steamy … scenes", "mature scenes", "spicy manhwa", "kissing scene compilation" and "try-on haul", in browsers and in app search boxes.
- **False-positive guard.** These stay open: "chicken breasts", "breast cancer", "cum laude", "Essex", "Dick's Sporting Goods", "hot dog recipe", "top 18 movies" (the `except` list).
- **Blocked page never shows.** The browser extension stops the request before the page loads. Android closes the page and clears the search. DNS refuses the domain.
- **Blocks you make.** Sites, keywords, page titles, apps, schedules, timers, daily allowances, places, "block the whole internet" and "freeze the device".
- **"Block this" tile.** It blocks the current app or site at once.
- **Block suggestions.** New items in your own blocks (sites, words, apps) are sent without your name to the admin list "Block suggestions" with a count of distinct people. Built-in and global items are skipped. The admin promotes an item to everyone's global list (now also for apps) or dismisses it. The relay stores no account id with an item.
- **Server-updatable catalog.** A relay deploy updates the lists on every device without an app release.

### Accounts, sync and the partner
- **Google sign-in.** One account on every device. Onboarding answers are saved on the account, so a new device skips onboarding.
- **Accountability partner on WhatsApp:**
  - a code for every loosening
  - a message when blocks are loosened
  - SOS
  - a weekly summary
  - an alert for many tries close together
  - tamper alerts
  - an alert when a phone goes silent
- **Exceptions flow (the partner whitelists):**
  1. The user asks for a site or word and gives a reason.
  2. The partner gets a WhatsApp code and sees the request in the partner view.
  3. The partner approves in the app (the entry is added at once), or gives the code to the user.
  4. The admin panel shows every request. The admin can still deny one before it applies, but the admin is not a step.
- **No partner: self-approval with controls.** The user can loosen a block or allow a site or word alone. The user types a fixed sentence, the change waits 24 hours (it shows on the Lock screen and can be cancelled), only one change can wait at a time, and each one is kept in a history on the Lock screen and in the admin panel. Adding any block cancels a waiting change.
- **Partner view (same app, web and phone):**
  - The user taps "Send the invite" (Home → Partner app). The relay WhatsApps a one-time link (7 days) to the partner's verified number.
  - The partner opens the link, signs in with Google and is linked. Partners are stored as a list; one partner for now.
  - The partner sees: tries today and this week, recent alerts (rule names only, never sites), requests with Approve and Decline, "Call <name>", and "Allow a site or word" (gives access without a request).
- **Call alarm for the partner.** On the 3rd try of a day, besides WhatsApp, the partner's phone gets a loud push on an alarm channel (own sound, vibration, bypasses Do Not Disturb). It repeats every 60 seconds, up to 10 times, until the partner taps "I'm calling now". The open web partner view beeps and shows a browser notification.
- **Admin panel** (only `ADMIN_EMAILS` = stephen.adesinajobs@gmail.com):
  - pending requests
  - global allow and block lists for all users
  - all category lists
  - content filters
  - the safety agent
- **Private logs.** Only the time and the rule name of a blocked try are kept, never the site, search or app.

### Safety agent (admin)
- An MCP server (`desktop/mcp.js`) for Claude. Its tools are `safety_check`, `probe_sites` and `tighten`. `tighten` can only add blocks.
- It found and closed these gaps: Reddit NSFW subreddits, DNS-over-HTTPS by IP and obscure adult and proxy sites.

### Platforms

| Platform | What it does |
|---|---|
| Android | Accessibility blocker, VPN DNS filter, notification filter, device admin, strict mode, tamper reports, heartbeat |
| iOS and iPad | Screen Time adult filter + top 50 sites, app shields, uninstall prevention (`denyAppRemoval`), DNS-over-HTTPS profile to the relay, Safari content blocker |
| Desktop (macOS, Windows, Linux) | Daemon with DNS filter, process blocking, browser policies, Frozen mode, local web dashboard, MCP safety agent |
| Chrome extension | Network rules, page-title check, SafeSearch, YouTube Restricted header |
| Relay (Vercel) | Accounts, partner, DNS-over-HTTPS per account, catalog, admin API, privacy page, Play videos |

---

## 3. Preventions (ways around Nikao)

| Way around | What Nikao does |
|---|---|
| Uninstall Nikao (Android) | Blocked: device admin. Strict mode closes the uninstall, app info and admin screens. The partner is told if the admin is turned off. |
| Uninstall Nikao (iOS) | Blocked in strict mode (`denyAppRemoval`). |
| Force stop or clear data | Greyed out by device admin; app info is closed. ADB force stop is reported. |
| Turn off the accessibility service | Blocked by strict mode, and reported at once. |
| Turn off the VPN or use another VPN | VPN apps and sites are blocked. The VPN settings screen is closed. Reported. |
| Private DNS / DNS-over-HTTPS | Settings screen closed; DoH resolvers blocked, also by IP. Reported. |
| Safe mode | Reported (missed boot), and the 24-hour silence alert. |
| Developer options / ADB | Blocked by strict mode, and reported. |
| Change the date or time to escape a timed lock | Screen closed; time jumps reported. |
| Install a new browser or VPN app | Install guard; store pages for these apps are closed. |
| Use a browser Nikao cannot read | That browser is blocked; DNS still filters. |
| Guest user, other users, work profile, app clones | Screens closed by strict mode; reported. |
| Split screen or picture-in-picture | All windows are checked. |
| Turn off SafeSearch or "unblur" on Google | SafeSearch is forced by DNS, URL and browser policy. The SafeSearch settings pages and `safe=off`-type URLs are blocked. |
| Copy a raw video or image CDN link | CDN hosts are blocked; the extension drops media from blocked hosts. |
| Search "close enough" words | Keyword patterns block them in browsers and app search boxes. |
| Stock photo or wallpaper sites | `media` category. |
| Web proxies, Tor, translate proxies, web archives | `bypass` category. |
| Reddit NSFW subreddits | Blocked by name. |
| Loosen my own settings | Needs the partner's yes (code or Approve in the partner view). With no partner: a typed sentence, a 24-hour wait, one change at a time, and a record the admin sees. |
| Add my own exception | Needs the partner's yes. With no partner: the same 24-hour self-approval. |
| Link a second account of my own as the app partner | The invite link goes only to the WhatsApp number the partner verified, and a person cannot accept their own invite. |
| Turn off adult, media or VPN filters, SafeSearch | Nobody can, the partner included. `enforce()` puts them back. |
| Change partner to a friendlier one | Needs the current partner's code. |
| Phone off, factory reset, or Nikao killed | The partner is told after 24 hours of silence. |
| New desktop browser profile or incognito | Blocked by browser policies. |

**Cannot be stopped on Android** without a "device owner" setup (that needs a factory-reset phone): factory reset from recovery, ADB commands from a computer, and safe mode with the hardware keys. Each one ends in an instant report or the 24-hour alert.

**Cannot be stopped on iOS:** removing Screen Time access, the DNS profile or the Safari extension in Settings. Apple gives no way to lock these for a person who manages their own phone.

**Adult posts inside social apps** (X, Reddit, Telegram, Discord, Tumblr, Bluesky, Instagram, TikTok and others): on Android, the blocker reads the app's own labels on screen ("NSFW", "18+", "sensitive content", "age-restricted") and backs out of the post. It also checks every line of text in these apps against the adult keyword list, so a post with no label but a blocked phrase in its title or caption also closes. A picture with no label and no words still shows. On iOS, Apple does not let any app read the screen of another app, so block the app or give it a time allowance.

---

## 4. Done in this session (log)

- Relay deployed with all new code. `ADMIN_EMAILS` set.
- Privacy page with "Delete your Nikao account": https://nikao-relay.vercel.app/privacy.html#delete
- Play Console: all 11 setup tasks, Data safety, store listing (icon, feature graphic, 4 screenshots), content rating, contact and category.
- Play internal testing:
  - Release 4 published, then release 6 (versionCode 6), which is now "Available to internal testers".
  - The tester list "Nikao testers" has only bauerstevenson@gmail.com.
  - Join link: https://play.google.com/apps/internaltest/4700346625863226721
- Play permission videos (captioned):
  - https://nikao-relay.vercel.app/media/a11y.mp4
  - https://nikao-relay.vercel.app/media/vpn.mp4
  - https://nikao-relay.vercel.app/media/packages.mp4

  Local copies are in `relay/media/`.
- Accessibility consent screen before Settings opens (`components/a11yconsent.tsx`).
- Background location and background audio playback removed.
- SafeSearch lock rule, DoH-by-IP, Reddit NSFW subreddits.
- Keyword and media lists, `patterns` and `except` in the engine, Android `Policy.kt` and the extension.
- Android device admin, tamper reports, heartbeat and 24-hour silence alert.
- Partner-only lock, exceptions flow, admin panel, simpler user screens.
- iOS and iPad app code (Swift module, Screen Time, DNS profile, Safari content blocker, shield extension, config plugin).
- Apple Developer: app group `group.com.nikao.app`; app IDs `com.nikao.app`, `com.nikao.app.ContentBlocker`, `com.nikao.app.Shield`.
- Google Cloud: iOS OAuth client "Nikao iOS"; `https://nikao-relay.vercel.app` added as a web origin.
- Tests: 43 root tests, 14 relay tests, tsc clean, Android Kotlin compiles.
- Nothing is committed.

---

## 5. Done after the first version of this file

- **Hosted web app** at https://nikao-relay.vercel.app (`npm run build:web`, then deploy). Google sign-in, onboarding, blocks, lock and partner, exceptions, admin panel. Screens that need a device say "Install Nikao on your phone or computer to enforce this".
- **Onboarding once, on every platform.** A device that signs in to an account with finished onboarding gets the answers back and skips onboarding. A phone still asks for its own permissions.
- **Daily tries** (`shared/tries.js`). A try is any block hit; hits within 60 seconds are one try; the count starts again at midnight.
  - 2nd try in a day: every block screen shows "This is your 2nd try today. Call <name> now" with a call button (Android), the number and a WhatsApp link (browser extension), or the name and number (iOS shield).
  - 3rd try in a day: the relay sends the partner "<user> has hit their Nikao blocks 3 times today. Please call them now." After that, at most one more message every 3 hours that day. This replaces the old "6 tries in 30 minutes" alert.
  - iOS: the shield queues each try; the app sends the queue to the relay when it opens, so an iPhone also triggers the 3rd-try message.
  - Desktop: a browser that Nikao closes because it has no extension counts as a try (the stricter choice).
- **Adult posts in social apps (Android).** When X, Reddit, Telegram, Discord, Tumblr, Bluesky, Instagram, TikTok, Pinterest, Snapchat or a similar app shows an adult label on screen ("NSFW", "18+", "sensitive content", "age-restricted", "this channel is NSFW"), the blocker presses Back and shows the block screen. It also blocks a post whose text has a blocked keyword, with or without a label. It counts as a try. Tested on the emulator: a file named "NSFW clip" and a file named "steamy bed scenes" were both blocked (the Files app stood in for a social app in a local test build only). The app list and the labels are in the server catalog (`ANDROID_GUARD.feedApps`, `nsfwLabels` in `shared/lists.js`). In Android release 9 (versionCode 9). Release 10 adds the keyword check and fixes a bug: the blocker skipped the last screen change when changes came less than 350 ms apart, so a page that settled fast was not checked. This affected browsers and Settings too.
- **Android release 8** (versionCode 8) is "Available to internal testers". It fixes two block-screen bugs found on the emulator: a late Back press closed the block screen, and an open block screen did not refresh the try count.

- **Partner role, call alarm, onboarding goals, self-approval** (7 November 2026, not deployed):
  - Partner view in the same app (`app/partner.tsx`), invite by WhatsApp link, Google sign-in, in-app Approve and Decline, "Allow a site or word".
  - Call alarm on the 3rd try: Expo push (`expo-notifications`, alarm channel, `assets/sounds/alarm.wav`), repeats through Upstash QStash until "I'm calling now". The web view beeps.
  - Onboarding asks first "What do you want to overcome?" (multi-select). Social media, shopping, movies and series, gaming and gambling turn on their filters. Adult is always on. "Something else" is saved only.
  - Whitelists: the partner decides; the admin step is now optional. No partner: self-approval with a 24-hour wait.
  - New relay actions: `account/partner` (ops `invite`, `accept`, `home`, `decide`, `allow`, `ack`, `push`) and `account/alarm` (QStash callback). Still 11 functions.
  - Tests: 51 root tests, 20 relay tests, tsc clean, `npm run build:web` passes.

- **Shorts and Reels (Android).** New category, on by default. YouTube Shorts, Instagram and Facebook Reels and Snapchat Spotlight close (Back + block screen); the apps stay open. Shorts URLs are blocked in browsers. The screen markers are in the server catalog. Turning it off needs the partner.
- **Time in private browsing.** Insights shows time on incognito and private tabs per day, week and month, and "At this rate: N hours a year".
- **1 hour of social media a day.** A one-tap template in Blocks (Instagram, TikTok, X, Facebook, Snapchat, Reddit, YouTube). Raising it needs the partner.
- **On-device image filter (desktop extension).** Every picture and video stays blurred until NSFWJS (on the computer) finds it safe; the 3rd unsafe picture closes the page and counts as a try.
- **Fixes:** the block screen now shows even before onboarding is finished (Home's redirect replaced it). The relay refused nothing when the partner link was empty, so a user could remove their partner with no code: fixed and tested.

- **Pentest of the block rules (54 hard-to-find targets).** Before: 5 open. Fixed accented searches ("núde"), hyphenated words ("adult-videos") and two tube sites. After: only `1.1.1.1` is open, and that is Cloudflare's info page (its DNS-over-HTTPS paths are blocked). Test: "accents and separators do not slip past keywords".

## 6. What I do next

1. **Simpler UI** (in progress): AppBlock / Opal style on the phone, Peec AI style on the web, fewer tabs, one big "Block" action.
2. **Screenshot artifact** of every screen, from the emulator after the UI pass.
3. **Android release 11** with everything since release 10: Shorts, private-browsing time, social hour, onboarding goals, partner view, the block-screen fix during onboarding, the new comic and manga apps.
4. **Deploy the relay and web app** with the partner view and alarm (after you set `QSTASH_TOKEN`, or with one push and no repeats).
5. **Wire the Android image AI** (`ImageGuard.kt`): screenshot permission, the model file, three calls in the blocker, then a device test.

## 7. Open: needs you

1. **Play Console, App content.** On each form, tick the box "I acknowledge that my video meets…" and click Save:
   - **Accessibility services.** Answers: App functionality; collects data: Yes, App activity → App interactions. Video: `https://nikao-relay.vercel.app/media/a11y.mp4`.
   - **VPN service.** Video: `https://nikao-relay.vercel.app/media/vpn.mp4`. Collects data: No. Monetized traffic: No.
   - **Query all packages.** Purpose: App functionality. Video: `https://nikao-relay.vercel.app/media/packages.mp4`. The text is in the session log and in `docs/blocker.md`.
   - **Location** and **Foreground service.** These should go away now that release 6 replaced release 4. If they stay, tell me.
2. **Apple Family Controls.** Click **Get Entitlement** at https://developer.apple.com/contact/request/family-controls-distribution.
3. **iOS build.** Run `! npx eas build -p ios --profile preview` in Claude Code. EAS asks for your Apple login. Install Xcode 26 if you want local iOS builds.
4. **Play tester invite.** On the phone, open the join link with bauerstevenson@gmail.com and accept the invite.
5. **Desktop.** Run `sudo node desktop/install.js`, and load the Chrome extension unpacked from `extension/`.
6. **WhatsApp gateway (OpenWA).** Set its environment variables so partner messages are sent.
7. **Google OAuth app.** It is in "Testing" mode. Publish it before other people sign in.
8. **Push for the partner alarm (Android).** Create a Firebase project for `com.nikao.app`, put `google-services.json` in the repo root (app.config.ts picks it up), and upload the FCM V1 service-account key with `! npx eas credentials` (Android → Push notifications). iOS: let EAS make the APNs key on the next iOS build. Then make a new build (expo-notifications is a native module).
9. **Relay env for the alarm repeats.** Set `QSTASH_TOKEN` (Upstash console → QStash). Optional: `QSTASH_URL` (non-default region), `RELAY_URL` (default: the request host), `EXPO_ACCESS_TOKEN` (only if you turn on Expo push security). Without `QSTASH_TOKEN` the partner gets one push, not repeats.

---

10. **Your Tech Lockdown block list.** Export or paste the sites, words and apps you block there, so I can add any that Nikao misses.
11. **Chrome extension.** In each Chrome profile: `chrome://extensions` → Developer mode → Load unpacked → `/Users/adstefnum/Documents/nikao/extension` → Details → Allow in Incognito → Options → link your account. Cold Turkey closes Chrome while a profile has no Cold Turkey extension, so also turn on "Allow in Incognito" for Cold Turkey.
12. **Finish the ad video.** Pause Cold Turkey (or close Chrome), free some disk space (the disk is 98% full), then run `! cd /Users/adstefnum/Documents/nikao/video && sh scripts/render-chunks.sh NikaoAd main out/nikao-ad.mp4`. VPN short: same command with `VpnShort vpnShort out/nikao-vpn.mp4`.
13. **Music for the ad.** The music now is made by code (a placeholder). Choose licensed music if you want.
14. **Set the WhatsApp gateway on the relay** (needed for partner codes, alerts and SOS): add `OPENWA_BASE_URL`, `OPENWA_SESSION`, `OPENWA_API_KEY` in Vercel → nikao-relay → Settings → Environment Variables, then redeploy. I do not copy them from the churcho project.
15. **Play parental controls (extra layer).** On each Android phone: Play Store → profile → Settings → Family → Parental controls → on, Apps and games "Rated for 12+" (or lower), and let your partner set the PIN. This already stopped Telegram on your Huawei. Nikao is rated 3+, so it still installs.
16. **Profile 9** (stephen.adesinajobs@gmail.com) is in the macOS Trash. Empty the Trash only when you are sure you do not need it.

## 8. Undecided (decisions that can change)

- **Partner app.** For now the partner uses the same app and web app, with a partner view. A separate partner app is possible later.
- **Goals.** Whether different goals (social media, gaming, shopping…) get their own screens or apps. Now each goal only turns on a filter.
- **Goal filters.** Goals turn on whole filters (for example "Movies and series" blocks YouTube and Netflix). A time allowance instead of a full block is an option.
- **Strict mode.** "Turn off strict mode" is a loosening the partner (or a 24-hour self-approval) can allow. Android uninstall protection (device admin) is not a policy setting. Decide if strict mode should be core.
- **Suggestions without Google sign-in.** Accounts made without Google can also send suggestions. Require Google sign-in?
- **Allowing apps.** The partner can allow sites and words. There is no "allow this app" list yet.
- **Partner invite link.** It goes only to the partner's verified WhatsApp number, so the user can't link a second account of their own. The user does not get the link to forward.
- **More than one partner.** Partners are stored as a list, but the app uses one. More partners (and who gets the alarm first) can come later.
- **App name and icon.** You may change "Nikao" and the sword icon.
- **Different apps or screens per problem.** Porn, social media, shopping, films and gaming may each need their own screens, or even their own apps.
- **Ad video style.** It is animated now (a silhouette). A live-action film needs an actor and a camera. The end card should not say "iOS" until the iOS app is out. Do not show the Telegram logo without permission; its name in plain text is safer.
- **Social-media hour.** On Android only app time counts. Should time in a browser count too?
- **TikTok** is not in the Shorts category (it is all short videos). Add it, or leave it to the social-media hour?
- **Typing in chat apps.** Today a blocked word typed in any app box is cleared, also in WhatsApp. So a confession like "I watched porn" to your partner is cleared too. Option: skip the typed-text check inside a chat with the partner, or in chat apps.
- **Image filter strictness.** A picture with "sexy" at 50% or more stays blurred, so beach and sport photos often stay blurred. The 3rd unsafe picture on a page closes it. A picture whose check fails stays blurred (no reveal button). Should the filter have a switch, or stay core protection?

- **Freeze on Home.** Freeze is now inside the Block something sheet. Should Home also get its own Freeze button?
- **Chip time buttons.** Quick block uses chips (15 min, 1 h, 4 h…). Keep chips, or use a time picker?
- **Optional onboarding steps.** Should the voice, scripture and cooldown-length steps be optional (with defaults)?
- **Web third tab.** The web sidebar shows Home, Blocks, then Partner. Should the third item be Partner or Lock?

## 9. Not built yet

- AppBlock launch-count limits and Wi-Fi conditions.
- Pomodoro and breaks.
- Desktop app-time tracking.
- Scheduled, place-based and time-limit blocks on iOS.
- HTTPS block pages for DNS-blocked sites (the site fails to load instead).
- **Audio check for films and videos (idea).** The image AI looks at frames. Adult scenes in films often also have clear sounds. The extension (and the desktop daemon) can also listen to the tab's audio, with a small speech and sound model on the device, and blur or pause the video when it hears adult content. Nothing leaves the device. Chrome lets an extension capture a tab's audio (`tabCapture` / `offscreen`); Android can capture app audio only from apps that allow it (`AudioPlaybackCapture`, Android 10+). Not started.
- **Android image AI wired in.** The prototype compiles; it is not connected yet (section 6).
- **Adult content inside normal videos on phones.** Desktop samples frames now; phones do not.
- **Firefox and Safari versions of the image filter.** Not tested.

## 10. Artifacts, videos and files

| What | Where |
|---|---|
| Bypass map (visual) | https://claude.ai/artifact/DsuEykmo8CpFkdx9Wpnq3b |
| Screen of every page | https://claude.ai/artifact/SWZJ42Yt9gA2wGZ9wZDvaK |
| Ad storyboard and short-video scripts | `video/STORYBOARD.md` |
| Ad video (first 20.7 s, with music) | `video/out/nikao-ad-partial.mp4` |
| Ad video (full) | `video/out/nikao-ad.mp4` after the render command in section 7 |
| Play permission videos | `relay/media/*.mp4`, live at https://nikao-relay.vercel.app/media/ |
| Technical notes and bypass audit | `docs/blocker.md` |
| Play internal test join link | https://play.google.com/apps/internaltest/4700346625863226721 |
| Android releases | 9 and 10 are live for internal testers (10 = keyword check in social apps + fast-screen fix) |
- **Public board (on hold).** People share the paths that pulled them back in (for example "Instagram Explore → model accounts", "shopping ads → ..."), for every category: porn, social media, shopping, gaming, gambling, films. Design: signed-in posts without names, a category, a short path (10–280 characters, no links), an optional app or site; every post waits for admin approval (posts with adult words are flagged); "This trapped me too" votes; the admin can turn a post's app or site into a block for everyone.
