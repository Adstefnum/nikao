# Testing Nikao safely

How to test the filter and try to bypass it, without exposure to adult content and without locking yourself out.

## 1. Connect the safety agent

The agent is an MCP server (`desktop/mcp.js`) that talks to the local daemon on `127.0.0.1:47800`.

```sh
claude mcp remove nikao -s local
claude mcp add nikao -s local -- node /Users/adstefnum/Documents/nikao/desktop/mcp.js
claude mcp list   # nikao must show "Connected"
```

Restart Claude Code after you add it.

| Tool | What it does |
|---|---|
| `safety_check` | Audits the Mac (DNS, SafeSearch, browser policies, extension, VPN apps, lock, sync, autostart). Gives a fix for each failure. |
| `probe_sites` | Tells you if each URL is `blocked` or `OPEN`. It never loads the page. Max 50 targets. |
| `tighten` | Adds sites, keywords, apps or categories. It can only add. It never removes or loosens. |

Probe without the agent:

```sh
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"targets":["https://www.google.com/search?q=mature+sfx"]}' \
  http://127.0.0.1:47800/local/probe
```

## 2. Safe ways to test

1. **Test without content.** Use `probe_sites` for search URLs, misspellings, proxies, translators, caches and mirrors. The result is `blocked` or `OPEN`. You never see the page.
2. **Use a harmless test word.** Add a test word (for example `nikaotestword`) as a keyword. Test search bypasses, typed text and page titles with it. Nothing adult appears.
3. **Test the image filter with safe images.** Use swimwear or beach photos from Pexels. They raise the "sexy" score but are not pornography.
4. **Use a separate test space.** Use a second macOS user account, a separate Chrome profile with the extension, or Android emulator-5560 (never emulator-5554).
5. **Keep a way out.** While you test, install the daemon with `--admin`. Then this command removes it even when the lock is on:

   ```sh
   sudo node desktop/install.js --uninstall --admin
   ```

   The `--admin` bypass is for testing only. Remove it before public release.
6. **Record each bypass.** Write down the URL or the steps, then add a block and a test in `shared/engine.test.js`. You do not need to open the content to prove the bypass.

## 3. What to avoid

- Do not open real adult sites to check a result. The probe gives the same answer.
- Use VPNs, DNS changes and web proxies only on your own devices and networks. Do not use them on work or school networks.
- Do not test on the account that your accountability partner watches. The partner gets a report of each blocked try.

## 4. After you add keywords

New keywords live in `shared/lists.js`. To make them active:

1. Run the tests: `node --test shared/*.test.js`
2. Rebuild the extension copy: `npm run build:extension`
3. Deploy the relay: `npx vercel --prod --yes`
4. Restart the daemon: `sudo launchctl kickstart -k system/app.nikao.daemon`
   (After a reinstall with the new code, the daemon gets the new list by itself within 10 minutes.)
5. Reload the extension in `chrome://extensions`.
