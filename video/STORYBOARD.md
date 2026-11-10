# Nikao ad: storyboard

Vertical 1080x1920, 30 fps, 43 s. For Reels, TikTok and Shorts (organic and paid).
Style: dark motion graphics. A flat silhouette of a man, a phone mock-up, and the real Nikao block screen.
All search terms on screen are clean. No explicit words or images.
Keep the important text between y = 250 and y = 1600 (the app interfaces cover the top and bottom).

Exact times are in `src/timeline.json`.

## Main ad: "Again and again" (NikaoAd, 43 s)

| # | Time | Picture | On-screen text | Music |
|---|------|---------|----------------|-------|
| 1 | 0:00–0:05 | Dark bedroom. Moon in the window. A man sits on the edge of the bed. Phone light on his face. Slow push-in to the phone. | "11:47 PM" / *"Just one quick look."* | Heartbeat at 60 BPM. A low drone starts at 3 s. |
| 2 | 0:05–0:11 | **Try 1.** Phone close-up. Browser. He types "mature scenes". The Nikao block screen slides up. | Header "TRY 1", then "Blocked." Phone: "Search blocked". Verse Galatians 5:16. Only "Close". | Heartbeat starts to speed up. A chime on the block. |
| 3 | 0:11–0:16 | **Try 2.** A second browser. "steamy movie clips". Blocked. | "Blocked again." Phone: "Website blocked", **"This is your 2nd try today. Call Daniel now, before anything else."**, green "Call Daniel now" button, ghost "Close". | Faster. Drone higher. |
| 4 | 0:16–0:20 | **Try 3.** An image site. "stock photo women". Blocked. A notification drops in. | "Daniel is alerted." Phone: "Website blocked", 3rd-try line. Notification: "Daniel has been alerted. 3rd try today. Nikao sent him a message." | Faster. Hi-hat ticks start. Two-note "alert" ping. |
| 5 | 0:20–0:23 | **Try 4.** Home screen. He taps "Free VPN". Blocked. | "A VPN? Blocked." Phone: "App blocked". | Faster, higher. |
| 6 | 0:23–0:25.5 | **Try 5.** He taps "Telegram". Blocked. More camera shake. | "Telegram? Blocked." Phone: "Post blocked". | Peak: ~150 BPM. The drone stops at the cut. |
| 7 | 0:25.5–0:29.5 | Wide shot. The green light of the block screen on his face. He lowers the phone, then puts it face down on the bed. The room goes dark. | (none) | Heartbeat slows down and fades. Near silence. |
| 8 | 0:29.5–0:35.5 | He bows his head. His hands come together under his chin. Warm light comes in through the window. | *"Lord, I can't fight this alone."* / *"Help me."* | Calm pad (C major 9), slow attack. |
| 9 | 0:35.5–0:39 | Black-green with a soft warm glow. Words fade in one by one. | *"Sin shall not have dominion over you."* / "Romans 6:14" | Pad moves to F major 7. |
| 10 | 0:39–0:43 | Nikao icon, name, call to action. | "Nikao" / *"νικάω · I overcome"* / "It blocks the search. It calls your brother." / button "Download Nikao" / "Android · iOS · Desktop" | Pad resolves to C. Fade out. |

Sound-off viewing: the header words ("Blocked again.", "Daniel is alerted.") tell the story without audio.

## Short variants: "offending paths" (10–15 s each)

Each one shows one way people try to get around a blocker, and Nikao stops it.
Same look, same heartbeat music (shorter ramp), same end card with a new tagline.

### A. VPN attempt (built: `VpnShort`, 13 s, `out/nikao-vpn.mp4`)

| Time | Picture | Text |
|------|---------|------|
| 0:00–0:02 | Black. Big text. | *"I'll just turn on a VPN."* |
| 0:02–0:06 | Home screen. He taps "Free VPN". Block screen. | "TRY 1" / "A VPN? Blocked." Phone: "App blocked", "VPNs cannot switch Nikao off." |
| 0:06–0:09.5 | He taps a second app, "Secure Proxy". Block screen. | "TRY 2" / "Blocked again." Phone: 2nd-try line and "Call Daniel now". |
| 0:09.5–0:13 | End card. | "A VPN won't switch it off. Your partner gets the call." / "Download Nikao" |

Music: heartbeat 60 to 150 BPM in 8 s, chime on each block, short pad on the end card.

### B. Uninstall attempt (script, 12 s)

| Time | Picture | Text |
|------|---------|------|
| 0:00–0:02 | Black. Big text. | *"Fine. I'll just delete the app."* |
| 0:02–0:05 | Phone settings. He presses "Uninstall" on Nikao. | "TRY 1" |
| 0:05–0:08 | Nikao screen: "Uninstall locked. Ask your partner for the code." (Check the real tamper-lock screen text before the build.) | "Locked." |
| 0:08–0:10 | Notification: "Daniel has been alerted." | "Daniel knows." |
| 0:10–0:12 | End card. | "You can't delete it in a weak moment. That is the point." / "Download Nikao" |

### C. Other-browser attempt (script, 12 s)

| Time | Picture | Text |
|------|---------|------|
| 0:00–0:02 | Black. Big text. | *"It only blocks Chrome, right?"* |
| 0:02–0:05 | Browser 1: types "steamy movie clips". Block screen. | "Browser 1: Blocked." |
| 0:05–0:07 | Browser 2 (other colour): same search. Block screen with the 2nd-try line. | "Browser 2: Blocked." |
| 0:07–0:09 | Fast cuts: a third browser, then an in-app browser in a chat app. Each one blocked (1 s each). | "Every browser. Every app." |
| 0:09–0:12 | End card. | "One filter for the whole phone. And a brother on call." / "Download Nikao" |

To build B or C: add a block to `src/timeline.json`, copy `src/VpnShort.tsx`, register it in `src/Root.tsx`, and run `node scripts/music.mjs <id>`.
