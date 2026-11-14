# iOS: options against the VPN loophole

Date: 2026-11-12. Status: options only, no decision, nothing built.

## The problem

- On iOS, the Nikao block lists work through DNS (the relay).
- A VPN sends DNS through its own tunnel. The Nikao DNS does not see the traffic.
- The Screen Time web filter still works with a VPN, but Nikao can add only 50 domains to it.
- Apple's own adult-site filter runs with the Screen Time filter and catches the well-known sites.
- Thus a site that Apple does not know, and that is not in the 50, goes through when a VPN is on.

## The options

| Option | What it is | Pros | Cons |
|---|---|---|---|
| **A. Four small steps** | No new installs (`denyAppInstallation`), shield installed VPN apps and browsers, report an active VPN, give the 50 places to sites that Apple does not know | Small work. No erase. No new server. | A manual VPN in Settings stays possible. It reports a VPN but does not stop it. |
| **B. iOS 26 URL filter** | `NEURLFilterManager` with a PIR server | No 50-place limit. Covers all browsers. No erase. | New PIR server. Entitlement problems in developer reports. iOS 26 and later only. The person can turn it off. |
| **C. Supervised phone, profile only** | `.mobileconfig` installed with Apple Configurator, removal password with the partner | Strongest lock. No server. Lists still update from the relay. | Full erase of the phone. Needs a Mac. A change to restrictions needs the Mac again. |
| **D. Supervised phone, full MDM** | Same as C, with an MDM server | Same as C, plus changes from a distance and a report if the profile is removed. | Full erase. MDM certificate and server. Risk of App Store rejection (guideline 5.5). |
| **E. Content filter** | `NEFilterDataProvider` | Sees traffic before the VPN. | Apple does not permit it on a personal phone. Not possible without C or D. |
| **F. Nikao as the VPN** | Always-on tunnel in the app | Fills the one VPN place. | The person can turn it off. Apple does not support a tunnel as a filter. |
| **G. Profile with no erase** | `.mobileconfig` that the person installs from a link, on a phone that is not supervised: DNS settings plus a removal password with the partner | No erase. No Mac. No server. The profile cannot be removed without the password. | iOS ignores the strong keys on a phone that is not supervised (`allowVPNCreation`, `ProhibitDisablement`, app block by bundle id). A VPN still goes around DNS. |

## Does it solve the problems?

| Problem | A | B | C | D | F | G |
|---|---|---|---|---|---|---|
| A VPN app goes around DNS | Partly | Not known | Yes | Yes | Partly | No |
| A manual VPN in Settings | No | Not known | Yes | Yes | Partly | No |
| The 50-place limit | Partly | Yes | Yes | Yes | Yes | No |
| The person turns off the DNS profile | No (can report it) | No | Yes | Yes | No | Partly |
| Extra browsers and VPN browsers | Yes | Yes for web pages | Yes | Yes | Partly | No |
| Opera block by bundle id | No (picker only) | No | Yes | Yes | No | No |
| No erase of the phone | Yes | Yes | No | No | Yes | Yes |

Notes:

- A, VPN, "Partly": A stops new VPN apps and shields the installed ones, but not a manual VPN.
- A, 50 places, "Partly": some sites that Apple does not know still do not fit in the 50.
- B, "Not known": no source says if the URL filter works when a VPN is on.
- G, DNS profile, "Partly": the person cannot remove the profile, but can possibly select a different DNS in Settings.
- E is not in this table because it is not available alone.
- G is the Soul Guard method (`soul-guard/ios.mobileconfig`: one `com.apple.dnsSettings.managed` payload) plus a removal password. Its DNS effect is the same as the DNS profile that the Nikao app installs now.

## Mac

- On a Mac, a `.mobileconfig` installs with no erase, and removal needs the admin password.
- The Mac already has the Nikao daemon, so the profile adds less there.

## Not verified

- The facts come from Apple documentation, forum answers and developer reports. Nothing is tested on a phone.
- G: test on a spare iPhone that the removal password works on a phone that is not supervised.
- G: test if the person can select a different DNS while the profile is installed.
- C: test if a backup restore keeps supervision.
- B: test with a VPN on (sample app: Phosphor).

## Recommendation

1. Build A as the default for all iPhones.
2. Test G on a spare iPhone. If the removal password holds, add G to A.
3. Offer C as an optional "maximum lock" for people who accept the erase.
4. Test B before you pay for a PIR server.
5. Do not build D or F.
