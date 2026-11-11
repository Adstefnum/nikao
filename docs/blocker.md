# Nikao blocker

One tool instead of Tech Lockdown (DNS filtering, categories, routers, profile lock), AppBlock (phone app and site blocking, strict mode, usage limits) and Cold Turkey (desktop URL and app blocking, Frozen Turkey, locks). It adds what those tools do not have: keyword blocking inside full URLs and search queries, app identification and blocking everywhere, bulk import, and partner-approved unlocks.

## Policy → compiled → enforcers

The user edits one **policy** (`shared/engine.js`):
- `categories`: built-in lists in `shared/lists.js`: adult, suggestive media, VPN/proxy/private DNS, app stores and APK sites, social, video, gaming, gambling, dating, news, shopping.
- `blocks[]`: each block has:
  - sites: domains, paths, or Cold Turkey wildcards, for example `*.*/*q=*porn*`.
  - keywords: matched as substrings, or as whole words with `"quotes"`.
  - page titles and apps.
  - exceptions.
  - optional settings: whole internet, freeze device, weekly schedule (overnight windows work), quick timer (`until`), pause, daily allowance (`limitMin`).
- `allow`, `lists` (subscribed domain lists such as HaGeZi NSFW and StevenBlack porn), `safeSearch`, `youtube`, `upstream` (Cloudflare Family by default), `blockUnsupportedBrowsers`, `strict`, `lock`.

`compile()` turns the policy into JSON rules that use only regex syntax valid in both JS and Java. Each enforcer evaluates them as follows:

| Enforcer | Sees | Blocks |
|---|---|---|
| Android accessibility service (`LockService.kt`) | foreground app, browser address bar, typed text, Settings screens | apps, unsupported browsers, URLs (domain + path + keywords), typed searches (cleared), Settings pages in strict mode, Frozen |
| Android notification listener (`NotifFilter.kt`) | every notification | notifications from blocked apps or with blocked words |
| Android VPN (`FilterVpn.kt`) | every DNS query on the phone | domains, keyword hosts, SafeSearch rewrites; forwards to the upstream over DoH |
| Relay DoH `/dns/<id>` | DNS from profiles, Windows, browsers, DoH routers | same as the VPN |
| Desktop daemon (`desktop/nikaod.js`) | DNS on 127.0.0.1 (or the LAN in `--router`), process list | domains, apps; closes browsers without the extension; locks the screen in Frozen |
| Browser extension | full URL, page title, typed text | network rules (`dnrRules`) stop blocked sites, pages and words before the request, so the page never shows; navigation check as backup; SafeSearch parameters; `YouTube-Restrict: Strict` header |

## Locks

`applyEdit(prev, next)` runs on the device, on the daemon, and again on the relay for synced accounts. `loosenings()` lists every change that weakens protection:
- removing items
- adding exceptions
- turning off filters
- changing schedules
- pausing
- shortening timers
- raising allowances
- weakening the lock

Tightening always applies at once. Loosening follows the lock type:
- **delay:** the change waits as `pending` and applies by itself; it can be cancelled.
- **until:** the change is refused before that date.
- **random:** the user types N random characters, with no pasting.
- **partner:** the partner gets a WhatsApp list of the changes and a code, and sees the request in the partner view. The code, or Approve there, applies it.
- **no partner (self-approval):** the user types `SELF_SENTENCE`; the change waits `SELF_DELAY_MS` (24 hours) as `pending`, one at a time (`busy` otherwise), and is logged (`selflog:<id>`, `selflog:all` for the admin). Any later edit cancels it, so it never undoes a newer block.

Every loosening that applies is also reported to the partner.

## Bypass coverage

- VPN apps, proxies, Tor, DoH resolvers (also by IP, such as `1.1.1.1/dns-query`): the `bypass` category blocks the apps and their domains. Android Always-on VPN with "Block connections without VPN" keeps Nikao's VPN in place.
- Other browsers: the phone blocks browsers whose address bar cannot be read. The desktop closes supported browsers that do not run the extension, or do not allow it in incognito, after 60 seconds. It closes unsupported ones (Safari, Tor, …) when the option is on.
- Uninstall or disabling: Nikao is a device admin (`AdminReceiver.kt`, uninstall protection only), so Android refuses to uninstall it and greys out Force stop and Clear storage. Strict mode closes Nikao's app info, uninstall, accessibility, VPN, Private DNS, developer options and safe-mode screens. The desktop uninstaller refuses while a lock is active. The daemon's system DNS points at itself, so stopping the daemon fails closed (no DNS).
- New installs: the `installs` category blocks APK sites, mod sites and app-store apps.

## Zero setup

- Default policy: adult and VPN/proxy categories on, HaGeZi NSFW and HaGeZi DoH/VPN/proxy-bypass lists bundled with them (`CATEGORY_LISTS`), SafeSearch, Cloudflare Family, install guard, unreadable browsers blocked, and a 24-hour delay lock.
- First launch opens Protection setup. "Turn on protection" walks battery → uninstall protection (device admin) → VPN → notification access → accessibility and continues each time the user comes back. Strict mode turns itself on when all five are on. Strict mode lets Android's admin activation screen through only while it shows Nikao's own explanation text, for 2 minutes after the app asks.
- The adult category covers drawn, animated and AI porn (hentai, doujin, boorus, adult comics and manhwa, "undress" tools) and the search words that surface porn on ordinary sites (stepmom, lewd, tits, try-on haul, …).

## Keywords and suggestive media

The user does not choose words. The built-in lists in `shared/lists.js` do the work:
- `keywords` match as substrings in the decoded URL (search queries too), typed text in any app's search box, and titles. A term that sits inside an ordinary word goes in `words` (whole word) or becomes a phrase. Examples: "tits" (in "petits"), "big ass" (in "big assassin"), "hot scene" (in "screenshot scene"), "mature …" (in "premature"). There is no bare "dick" (Dick's Sporting Goods) and no bare "breast" (breast cancer, chicken breast). "breasts" is a whole word.
- The adult list has slang, misspellings and leetspeak (jizz, p0rn, n00ds), body and act terms, fetishes, and common terms in Spanish, Portuguese, French, German, Russian, Japanese, Chinese, Korean, Arabic, Hindi, Tagalog, Indonesian, Swahili and Nigerian pidgin.
- "Close enough" material is blocked too: steamy, kissing, bed and love scenes, mature comics, manhwa and webtoons, spicy books, try-on hauls, ASMR girlfriend. A category can carry raw regex `patterns` (`COMBO_PATTERNS`): a strong word (steamy, intimate, unrated, 18+, r-rated…), up to 3 other words, then a noun (scene, clip, movie, manhwa, webtoon, haul…). Everyday words (hot, mature, spicy, explicit) must be right next to the noun, so "spicy food video" stays open. Patterns compile to the rule's `pattern` field, apart from `text`, so the Safari and network-rule splitters never cut them; each becomes its own network rule. iOS Safari does not use them.
- `media` ("Stock photos and suggestive media", core, always on) has stock photo sites, wallpaper sites, Pinterest, Tumblr, Imgur, DeviantArt, ArtStation, image hosts, celebrity galleries, Instagram viewers, lingerie and swimwear shops, NSFW AI image makers and AI girlfriend apps. It also has people words (girl, woman, model, actress, beach…) on the image and video tabs of Google, Bing, DuckDuckGo, Yandex, Brave and Yahoo. Web search for the same words stays open. Canva stays open except for its photo library.
- `except` (`KEYWORD_EXCEPT`) holds phrases that are removed from the text before the keyword check, for example "chicken breasts", "cum laude", "breast cancer" and "Dick's Sporting Goods". `textHit()` in `engine.js` and `Rule.textHit()` in `Policy.kt` do this. In the extension, the network rules let these phrases through (allow, priority 3), and the navigation check still blocks a URL that has another blocked word. SafeSearch URL rules have priority 4, so an allow rule never removes SafeSearch. User-approved exceptions are `allowKeywords`.

## Core protection (can't be turned off)

`enforce()` runs in `compile()` and `applyEdit()`: the adult, suggestive media and VPN/proxy/private-DNS categories, SafeSearch, YouTube Restricted Mode (strict), the install guard and the browser guards are always on. No lock, wait or partner code turns them off. SafeSearch's own off/blur switch is blocked too: the settings pages (`google.*/safesearch`, Bing, DuckDuckGo, Brave, Yandex) and URLs that carry `safe=off`, `safe=images`, `adlt=off`, `kp=-2` and similar. These are their own rule, "SafeSearch lock" (`SAFE_SEARCH_LOCK`), checked before the categories.

YouTube is held in strict Restricted Mode three ways: the DNS rewrite to `restrict.youtube.com` (phone VPN, desktop daemon, relay DoH; covers the YouTube app), the `ForceYouTubeRestrict` browser policy, and the extension's `YouTube-Restrict: Strict` request header. With any of them YouTube shows the switch as locked.

## Safety agent (MCP)

`desktop/mcp.js` is a zero-dependency MCP server (stdio). Connect Claude to it (`claude mcp add nikao -- node /path/to/nikao/desktop/mcp.js`, or Claude Desktop's config) and ask it to check how safe you are, pentest the filter or lock things down. Tools: `safety_check` (fixed audit of the computer: system DNS, SafeSearch, browser policies, extension heartbeats, VPN/DNS-override apps, lock, sync, autostart), `probe_sites` (Nikao rule + family DNS verdict per URL), `tighten` (adds sites, words, apps and categories to the "Hardened by safety agent" block through `applyEdit`; it has no way to remove anything). The tools call the daemon's local API (`/local/audit`, `/local/probe`, `/local/tighten`). The Safety screen shows the same audit (on the phone: the phone's own checks) and the connect steps.

## Easy to block, hard to unblock

- "Block this" Quick Settings tile: blocks the current app, or the current site in a browser, at once. The app folds it into the "Blocked on the go" block on next open.
- Per-block locks (`block.lock`): a block can need the partner even when the main lock is a delay. The stronger lock wins.
- Place conditions (`block.place`): a block can run only near a place, or only away from it (AppBlock's location condition). Unknown location keeps the block on, and a fix older than 30 minutes counts as unknown. Nikao asks for location only while in use (no background location), and asks for a fix every 5 minutes (fused, else network, else GPS). A place on a new, empty block applies at once; on a block that already blocks, it is a loosening.
- Daily allowances on the desktop: the extension counts time on the focused tab for each allowance rule and reports it to the daemon, which also uses it for DNS. Without the daemon, each browser counts on its own.
- Partner code: 5 wrong tries end the code; the code approves only the changes the partner was shown; changing the partner needs the current partner's code.

## Install guard and loopholes

- Android, smart store: the store stays open. Store pages for VPN, proxy and browser apps, and for apps in blocked categories (each category's `store` words), are closed while an Install/Get button shows. Any other new install needs an install window: Content filters → Ask for an install window sets `installsOpenUntil`, a loosening that waits for the lock (`installWindow()` adds the lock delay), then lasts 15 minutes. Updates always pass.
- Android: the package installer is closed for new installs (updates and uninstalls pass); apps that ship a VpnService are blocked; APK files and other browsers' download pages are blocked in every browser and over DNS.
- Strict mode also closes Add user, guest, Private space, Secure Folder, Second space and app-clone screens.
- Raw media links: the extension drops images, video, fetches and scripts from blocked hosts (`dnrRules`), and the adult list has the tube-site and cam CDNs (`ADULT_CDNS`). A video URL copied out of a page's HTML fails as a page and as an embed. The optional "Block DevTools" (`blockDevTools`) sets Chrome's `DeveloperToolsAvailability: 2`; turning it off is a loosening.
- Google: SafeSearch is forced (DNS `forcesafesearch.google.com`, `safe=active` in the URL, Chrome policy), so explicit results are filtered, not blurred, and `google.*/safesearch` is blocked, so there is no switch to unblur.
- Desktop: the daemon writes browser policies: no new profiles, no guest, no incognito, no browser DoH or proxy, SafeSearch forced (Chrome, Edge, Brave, Chromium; Firefox via policies.json). Profiles made before Nikao must be deleted by hand (Devices screen has the steps).

## Bypass audit (Android)

| Way around | Result | How |
|---|---|---|
| Uninstall | Blocked | Device admin: Android refuses. Strict mode closes the package installer's uninstall dialog, app info and the device admin screens. Turning admin off reports `admin_off`; silence after that alerts after 24h. |
| Force stop | Blocked (Settings), not stoppable (ADB) | Device admin greys out Force stop on most phones; strict mode closes app info. `adb shell am force-stop` still works: reported by `adb` and the 24h heartbeat. |
| Clear data | Blocked | Device admin greys out Clear storage; strict mode closes app info. |
| Accessibility off | Blocked + reported | Strict mode closes the screen. `onUnbind` reports `blocker_off` at once. |
| VPN off, other VPN, Always-on change | Blocked + reported | VPN apps are blocked and can't be installed; strict mode closes VPN settings. `onRevoke` and the state check report `vpn_off`. |
| Private DNS | Blocked + reported | Strict mode closes the screen; a Private DNS hostname on any network reports `private_dns`. |
| Safe mode | Reported | Hardware keys can't be blocked. A jump of 2+ in Android's boot count reports `missed_boot`; a long stay alerts after 24h. |
| Developer options / ADB | Blocked + reported | Strict mode closes the screen; USB debugging on reports `adb`. ADB can't uninstall Nikao while the admin is on. |
| Airplane mode / offline | No effect | The DNS filter and blocker run on the phone. Reports wait for the network; 24h of silence alerts. |
| Date and time change | Blocked + reported | Strict mode closes the automatic-time screen. Auto time off reports `auto_time`; a clock jump over 10 minutes reports `clock` (also checked on `TIME_SET`). |
| New browser or VPN app | Blocked | Install guard, VPN apps blocked, browsers it can't read blocked. |
| Browser the blocker can't read | Blocked | `blockUnsupportedBrowsers`; the DNS filter covers every app. |
| Other users, guest, work profile | Blocked + reported | Strict mode closes Add user, guest, Private space, Secure Folder and clone screens. A switch to another user reports `user_switch`; a work profile reports `work_profile`. |
| Split screen, picture-in-picture | Blocked (mostly) | Every app window is checked (`checkWindows`), not only the focused one. A PiP video can keep playing until closed, but its site is DNS-blocked. |
| Google app, Assistant, Lens, Circle to Search | Partly | SafeSearch is forced over DNS; typed text in the Google app is checked. Spoken queries and image results are filtered only by SafeSearch. |
| In-app browsers (Telegram, X, Reddit, Discord) | Partly | Chrome Custom Tabs are read like Chrome; the DNS filter blocks porn domains in every app. Adult posts inside those apps come from shared CDNs, so the blocker reads the app's own labels instead (`ANDROID_GUARD.feedApps` + `nsfwLabels`): "NSFW", "18+", "sensitive content" on screen → Back + block screen. Each text line is also checked with `Policy.matchText` (adult keywords), so unlabelled posts with a blocked phrase close too. Pictures with no label and no words still show. |
| Play Store "Open" on a blocked app | Blocked | The app's window is blocked when it opens. |
| Quick Settings tiles | Blocked or reported | The shade itself can't be blocked (calls must work). A VPN tile reports `vpn_off`; a Private DNS tile reports `private_dns`; airplane mode has no effect. |

What stays unstoppable without device owner mode (factory-reset setup): a factory reset (from recovery), `adb` commands (force-stop, `pm disable-user`, switching off the accessibility service), booting into safe mode, and a phone kept off or offline. Each of these ends in a report or the 24-hour silence alert, not a block. Device owner mode could block all of them, but it needs a freshly reset phone.

## Accounts, history and the partner

- Sign in with Google (onboarding step 1, Devices and sync): the relay checks the ID token (`googleUser`, Google tokeninfo, audience `GOOGLE_CLIENT_IDS`) and maps the Google user to one account; the account key is kept AES-GCM-sealed with `NIKAO_SECRET`. The first sign-in keeps the device's existing account. Onboarding answers (not the voice note) are saved on the account, so a new device skips to its own permissions. Google Cloud project "Nikao": a Web client (phone ID tokens and the dashboard at http://localhost:47800) and Android clients per signing key (upload key now; add the Play app-signing key from Play Console → App integrity).
- Locks: every loosening needs the accountability partner's yes (`applyEdit`; default lock `partner`). Without a linked partner, `applyEdit` returns `needs-self`, and the typed sentence makes it `pending` for 24 hours; tightening always applies. Core protection is never loosened by anyone (`enforce()`). Old stored locks (none, delay, random, expired date) migrate to `partner` in `settle()`; a running date lock still refuses loosening, even with the code.
- Exceptions: users never choose what to block. They ask for a site or word in Exceptions (`/api/account/exception`, ops `list`, `create`, `ask`, `apply`). With a partner, the request goes straight to them: a WhatsApp code (the code adds the entry to `policy.allow` or `policy.allowKeywords`) and Approve or Decline in the partner view. Without a partner, `create` needs `SELF_SENTENCE` and makes the entry a 24-hour pending change (`self-pending`). The admin panel (`/api/account/admin`, ops `list`, `decide`, `global`) lists open requests and self-approvals; the admin may deny an open request, but is not a step. `policy/put` refuses self-added allow entries for non-admins. Redis: `exreq:<rid>`, `exreqs:pending`, `exreqs:acct:<id>`, `global:lists`.
- Partner view (`app/partner.tsx`, `/api/account/partner`): `invite` WhatsApps a one-time link (`invite:<token>`, 7 days) to the verified WhatsApp partner; `accept` links a Google-signed-in account (`acct.partners` list on the user, max 1 for now; `acct.watching` on the partner; nobody accepts their own invite). `home` returns per person: tries today (`tday`), this week, recent alerts (`alerts:<id>`: rule names and fixed text only), open requests (`unlocks:<id>` and approved exception requests) and the alarm. `decide` approves (`unlock:<nonce>.approved`; put.js then needs no code) or declines (`unlock:no:<nonce>`) a loosening, or applies or denies an exception. `allow` adds a site or word without a request. `push` saves Expo push tokens (`push:<acct>`). `ack` stops the alarm.
- Call alarm: on the 3rd-try alert, `ringAlarm` pushes to every partner device (Expo push API, channel `alarm`, sound `alarm.wav`, category `alarm` with an "I'm calling now" button) and asks QStash (`QSTASH_TOKEN`) to call `/api/account/alarm` in 60 s. Each callback pushes again until `ack`, at most 10 (`ALARM`), checked against a secret nonce in `alarm:<id>`. The web partner view beeps (Web Audio) and shows a browser notification while open. Android push needs FCM credentials in EAS.
- Admin: a Google-signed-in account whose verified email is in the relay env `ADMIN_EMAILS` (comma list; set it to `stephen.adesinajobs@gmail.com`). Unset = no admin. The relay checks it on every admin call. Global allows and blocks (`global:lists`) go out as `GLOBAL` in `/api/catalog` and in the relay DNS filter; devices replace `GLOBAL` as a whole.
- Block history keeps only the time and the rule name, never the site or app (phone and daemon). Insights shows counts by rule and the hardest hours, not a list.
- Blocked tries per local day (`shared/tries.js`; same rules in `Tracker.kt` and the iOS shield): a try is any block hit (search, site, app). Hits within 60 s of the last counted try are one try, so one page load counts once. The "Block this" tile does not count.
- Each try goes to `/api/account/event` at once (`{rule, day, at}`, rule name only; queued while offline on Android, the daemon and the extension). The relay counts per account per day across devices (`tday:<id>:<day>`, and it merges tries from two devices within 60 s), and answers `{today, partner}`.
- From the 2nd try of the day, every block screen says "This is your 2nd try today. Call <partner> now": Android (`app/blocked.tsx`) has a Call button (`tel:`), the extension's `blocked.html` shows the name, number and a `wa.me` link, the iOS shield shows the name and number. No partner: "Add an accountability partner". Without an account, the device's own count is used.
- On the 3rd try of the day the relay WhatsApps the partner at once ("<user> has hit their Nikao blocks 3 times today. Please call them now."), with no site or rule; later tries that day send at most one more message every 3 hours (`DAILY` in `_event.js`). This replaces the old "6 tries in 30 minutes" alert. iOS counts on the phone only (the shield cannot reach the network).
- A Vercel cron (`/api/account/digest`, Sunday 18:00 UTC, `CRON_SECRET`) sends the partner the week's counts.
- Tamper reports: the phone (`Tamper.kt`) posts `{tamper: {type, detail, at}}` to the same route. The relay WhatsApps the partner at once, at most once per type per hour, with fixed text per type (`TAMPER` in `_event.js`; the device's detail is never sent). Each state is reported once when it turns bad, and again only after it was fixed. Unsent reports wait for the network.
- Heartbeat: the phone posts `{beat: true}` every 6 hours (from the blocker, the DNS filter or the notification filter, whichever runs). A daily cron (`/api/account/digest?check=heartbeats`, 09:00 UTC) alerts the partner once when a phone is silent for more than 24 hours, and the phone says when it is back.
- The relay's account routes share one function, `api/account/[action].js` (Vercel Hobby allows 12 functions).
- No Cloudflare account is needed: the DNS filter runs on the relay and on each device, with Cloudflare for Families as the resolver behind it.

## Shorts, Reels and private browsing (Android)

- Category `shorts` ("Shorts and Reels") is off by default: the account turns it on. A policy that already has it on keeps it. Turning it off is a loosening (partner).
- Browsers: `youtube.com/shorts`, `instagram.com/reel(s)`, `facebook.com/reel`, `snapchat.com/spotlight` are blocked as pages. YouTube and Instagram stay open.
- Apps: `ANDROID_GUARD.shorts` holds screen markers per app (`id:` view id prefix, `selected:` selected tab label, `desc:`/`text:` exact label). `LockService.checkShorts()` walks the visible nodes; a hit presses Back and shows the block screen. `markerHit()` in `engine.js` is the tested twin.
- Private tabs: `ANDROID_GUARD.privateMarkers` (same syntax) and `privateAlways` (Focus, DuckDuckGo). `Tracker` adds the browser's time to a per-day `private` map (kept 400 days). Insights shows today, 7 days, 30 days and the yearly pace.
- Daily social-media hour: the "1 hour of social media a day" template is a block with `limitMin: 60`. On Android only app time counts toward it; time on the same sites in a browser does not, but the sites are blocked once the hour is used.

## Server-updatable catalog

`CATALOG` in `shared/engine.js` holds every list a decision depends on (categories, category lists, install guard, Android browser ids, Android screen words, SafeSearch hosts, upstreams). The relay serves it at `GET /api/catalog`; the phone refreshes it every 6 hours and the daemon every hour, and `useCatalog()` swaps it in. Deploying the relay with a new `shared/lists.js` updates every device without an app release. The merge is add-only: a stale or tampered catalog can add entries but never remove a built-in one.

## On-device image AI

Word and site rules cannot see pictures: a "sexy" stock photo on Pexels, a YouTube thumbnail, a picture in a Telegram group or a normal video that turns explicit. An image model on the device closes that gap.

**Model.** NSFWJS 4.4.0, MobileNetV2 (224 × 224 px), on TensorFlow.js 4.22.0. It gives 5 scores per picture: Drawing, Hentai, Neutral, Porn, Sexy.
- Licence: NSFWJS is MIT; TensorFlow.js is Apache-2.0. The licence files are in `extension/model/` and `extension/vendor/`.
- Size: the model is 2.6 MB (uint8-quantised weights); `tf.min.js` (ES2017 build) is 1.1 MB. The extension grows by about 3.7 MB.
- Source: `node scripts/extension-model.mjs` gets both from the official npm packages (`npm pack`) and unwraps the model to `model.json` + `.bin`. Nothing loads from a CDN, so the extension has no remote code.
- Why this model: it is small and fast, it runs in the browser with no server, the licence is permissive, and its "Sexy" class catches suggestive photos that are not porn. NudeNet (ONNX detector) finds body parts but is larger, and the licence of its recent versions (AGPL-3.0) is a problem for a closed app. Falconsai's ViT is more accurate but about 340 MB. Apple's SensitiveContentAnalysis works only on iOS/macOS, and only for pictures the app shows itself. "Jev" matches no known model; the nearest name is NSFWJS.
- Accuracy: the authors give about 90–93 % on their test set. It fails most on partial or small nudity, drawings and AI art (some go to Drawing), dark or low-resolution frames, and skin-heavy safe photos (beach, sport, babies), which go to Sexy. The thresholds lean strict (`NSFW` in `shared/nsfw.js`: Porn ≥ 0.35, Hentai ≥ 0.4, Sexy ≥ 0.5, or the three together ≥ 0.6), so a false positive keeps a safe picture blurred.
- Privacy: classification runs on the device. No picture, score or URL goes to the relay or any other server. Only the block page's rule name ("Image filter") counts as a try, as for other blocks.

**Browser extension (done).**
- `imgguard.css` (document start, all frames) blurs every `<img>` and `<video>` from the first paint.
- `imgguard.js` sends each picture near the viewport (800 px margin) and 64 px or larger to the background. Smaller pictures (icons, avatars) unblur at once. A new `src`/`srcset`/`poster` blurs the element again before the next paint.
- `background.js` caches verdicts by URL (5,000 entries) and asks the offscreen document (`offscreen.html`/`offscreen.js`; in Firefox, an iframe in the background page). The offscreen document fetches the picture (host permissions, so CORS does not matter), runs the model one picture at a time (WebGL, else CPU), with a 20 s limit per picture.
- `blob:` and `data:` pictures and same-origin video frames go as a 224 px JPEG from the page. A cross-origin video is shown, then a screenshot of the tab (`captureVisibleTab`, active tab only, at most about 2 a second) is cropped to the video.
- Safe pictures unblur. Unsafe pictures get a stronger blur, grey and no pointer events: there is no click to reveal. A failed check keeps the picture blurred.
- A playing video is sampled every 2.5 s. An unsafe frame blurs and pauses it, and it cannot play again on that page.
- The 3rd unsafe picture on a page closes the tab to the block page ("Image filter · 3 explicit pictures"), which counts a try like any other block.
- Tests: `shared/nsfw.test.js` (thresholds). The extension was loaded in headless Chrome for Testing with local safe pictures (animals, flowers) and a test video; safe pictures, blob pictures, lazy `src` swaps and both video paths unblurred, and a mocked classifier proved the unsafe path (blur, no click, page closed, video paused).

**Android (prototype, not wired in).** `ImageGuard.kt` has one entry point, `onScreen(pkg)`.
- LockService calls it on events while a browser or a feed app (`Policy.feedApps`: YouTube, Telegram, X, Reddit, …) is in front. The comment in the file shows the 3 lines to add.
- It takes `AccessibilityService.takeScreenshot` (API 30+) at most every 2 s, scales it to 224 px and runs the same model as TFLite (LiteRT `com.google.ai.edge.litert:litert:1.4.2`, in the module's `build.gradle`).
- On an unsafe screen it covers the display with a 16 px stretched copy (`TYPE_ACCESSIBILITY_OVERLAY`, no tap-through), goes Back after 1.5 s, then lifts the cover. The 3rd unsafe screen within 2 minutes calls `onBlock` (block screen + try).
- To finish:
  1. Add `android:canTakeScreenshot="true"` to `nikao_lock_service.xml`.
  2. Convert the model to `nsfw_mobilenet_v2.tflite` in `src/main/assets` (tfjs → Keras with `tensorflowjs_converter --input_format=tfjs_layers_model --output_format=keras`, then `tf.lite.TFLiteConverter` with float16 or int8 quantisation, about 2.5 MB).
  3. Add the 3 calls in LockService.
  4. Test on a device.
- Limits: apps with `FLAG_SECURE` (some banking and private chats) give no screenshot. One screenshot every 2 s costs battery, so it runs only for the watched apps. A picture can show for up to 2 s before the cover.

**iOS.**
- `SensitiveContentAnalysis` (iOS 17+, `SCSensitivityAnalyzer`) is Apple's on-device nudity check. It works only on pictures and videos that the Nikao app itself handles, not on Safari, YouTube or Telegram. It needs the `com.apple.developer.sensitivecontentanalysis.client` entitlement, and it returns results only when the user (or Screen Time for a child) turns on Settings → Privacy & Security → Sensitive Content Warning. Nikao can use it only to check pictures inside its own app.
- The system Sensitive Content Warning (and Communication Safety for children) blurs nudity in Messages, AirDrop, FaceTime, Contact Posters and in third-party apps that adopt the framework (each app must opt in; check Telegram and others before relying on it). The setup screen should tell the user to turn it on. It is a user switch, so a Screen Time passcode held by the partner keeps it on.
- The Safari content blocker cannot run a model: it is a static rule list. It can hide pictures by URL (`css-display-none` on `img[src*=…]` and resource-type `image` rules for known adult CDNs and stock-photo hosts), which Nikao already does through the lists. A Safari Web Extension (iOS 15+) can run the same `imgguard.js` + TF.js code as the browser extension; that is the way to get picture blurring in iOS Safari.

**Next.**
- Ship the Safari Web Extension build of `imgguard.js` for iOS and macOS Safari.
- Android: steps above.
- CSS `background-image` pictures, `<canvas>`, shadow DOM and cross-origin videos inside iframes are not checked yet (iframes keep cross-origin videos blurred).
- Test with a real labelled set (done by the admin, never in the repo) to tune the thresholds.

## Not built yet

- AppBlock launch-count limits and Wi-Fi conditions.
- Pomodoro/breaks.
- Desktop app-time tracking.
- iOS app.
- TLS certificates for HTTPS block pages on DNS-blocked sites. A DNS-blocked site fails to load instead.
