# Nikao ad video (draft)

A vertical (1080x1920, 30 fps) motion-graphics ad for Reels, TikTok and Shorts, made with [Remotion](https://remotion.dev).
The scene plan is in [STORYBOARD.md](STORYBOARD.md).

## Commands

```bash
npm install
npm run dev                                         # open Remotion Studio (preview)
node scripts/music.mjs main                         # make the soundtrack again after a timing change
node scripts/music.mjs vpnShort
npx remotion render NikaoAd out/nikao-ad.mp4        # main ad, 43 s
npx remotion render VpnShort out/nikao-vpn.mp4      # "VPN attempt" variant, 13 s
```

## Files

- `src/timeline.json`: all scene times, search terms and block-screen text. The picture and the music both read it.
- `src/NikaoAd.tsx`, `src/VpnShort.tsx`: the two compositions.
- `src/scenes/`: one file for each scene.
- `src/Phone.tsx`: the phone mock-up and a copy of the real block screen (`app/blocked.tsx`).
- `src/Room.tsx`: the dark room and the man, as flat SVG shapes.
- `scripts/music.mjs`: writes `public/music-<id>.wav` and `src/beats-<id>.json`.

If you change a time in `timeline.json`, run `node scripts/music.mjs <id>` again.

## Placeholders

- **Music.** The soundtrack is a placeholder. `scripts/music.mjs` makes it from sine waves and noise:
  a heartbeat from 60 to 150 BPM, a rising drone, a chime on each block, then a calm pad.
  We own it, so no licence is necessary. To use licensed music, put the file in `public/`
  and change the `<Audio src=…>` line in `src/NikaoAd.tsx`. Keep the tempo rise in the tries
  and the change to calm music at the prayer (frame 885, 29.5 s).
- **The man** is a flat silhouette, not a real person.
- **Partner name** "Daniel" and the times "11:47 PM" are examples.
- No voice-over.

## Rendering note

On this Intel Mac the Chrome that Remotion downloads did not render (it timed out).
`remotion.config.ts` uses the installed Google Chrome when it exists.
