# Growth loop

**Why:** a revenue debate (ads/portals vs. direct payments vs. distribution-first)
agreed that with zero users any model earns ≈₹0, so the first job is to get the
game shared and to be able to count it. Monetisation comes from a portal listing
(see `docs/crazygames/crazygames.md`); a paid cosmetics pack and tips wait for
traffic.

## What's in place

- **Match-end share step** (`#matchOverlay`, `G.onMatchEnd` in `public/js/main.js`)
  - *Share result* — Web Share API (`navigator.share({ text, url })`), falling back
    to copying `text url` to the clipboard. Hidden inside a portal (no outbound links).
  - *Challenge a friend* — after a bot match: leaves the bot room, opens a
    peer-to-peer room and lands in the lobby with the invite link.
- **Link previews** — Open Graph + Twitter tags in `public/index.html`, image at
  `public/og.jpg` (1200×630, rendered from `scripts/og.html` with the real card art;
  re-render command is in that file).
- **Search** — `public/robots.txt`, `public/sitemap.xml`, canonical → the Vercel URL.
  No "Jaipur" in titles or meta (trademark).
- **App invites** — `scripts/build-app.js` builds peer-to-peer rooms with invites
  pointing at `https://camel-and-coin.vercel.app` (previously the dead Render host).

## Measuring it (Vercel Web Analytics, Hobby = page views only)

Custom events need Vercel Pro, so the traffic source is in the path:

| Path | Means | Built by |
|---|---|---|
| `/` | direct / search / preview card | — |
| `/i?room=CODE` | someone opened an invite | `paintInvite()` |
| `/s` | someone opened a shared result | Share result button |
| `/ig` | a visit from the Instagram bio link | the Instagram profile |

`vercel.json` rewrites `/i`, `/s` and `/ig` to the page. Links use these paths only when
`window.SHARE_PATHS` is true: on Vercel builds and the app build. GitHub Pages has no
rewrites, so it keeps plain `?room=` links.

The analytics script (`/_vercel/insights/script.js`) is injected only on
`*.vercel.app`. **Analytics must be enabled once** in the Vercel dashboard →
camel-and-coin → Analytics.

Free tier: 50k events/month and one month of history; collection pauses at the cap.

## Next thresholds (from the debate)

- ~100 daily players and a steady share of `/i` + `/s` visits → keep pushing portals.
- ~300 daily players on our own site → reconsider a ₹149 / $2.99 cosmetics pack
  (themes are already a CSS block each, see `[data-theme]` in `public/styles.css`).
