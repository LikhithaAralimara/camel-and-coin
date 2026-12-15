# CrazyGames build

**Why:** CrazyGames is the one channel that brings players *and* pays (ad revenue
share) at ₹0 cost, and unlike Poki it doesn't demand web exclusivity, so the
website, GitHub Pages mirror and app all stay.

## Build

```bash
npm run build:crazygames     # -> dist/crazygames.zip (index.html at the root)
npm run build                # afterwards, to put public/js/config.js back for the website
```

`scripts/build-portal.js` sets `PORTAL=crazygames`, `ROOM_SERVER_URL=p2p`,
`SHARE_PATHS=0`, and leaves `robots.txt`, `sitemap.xml` and `og.jpg` out of the zip.

## How the game behaves there (`public/js/ads.js` → `window.Portal`)

- Loads `crazygames-sdk-v3.js` and calls `SDK.init()`. Everything stays a no-op
  unless `SDK.environment === 'crazygames'` (on localhost it reports `local`).
- `gameplayStart()` when the table shows, `gameplayStop()` on any other screen and
  at match end (`show()` in `public/js/main.js`).
- **One ad break:** a `midgame` ad after a *bot* match, when the player presses
  Rematch, Back to menu or Challenge a friend. Sound is muted while it plays.
  Never in a peer-to-peer room: an ad in the host's tab would stall the guest.
- Invites use `SDK.game.inviteLink({ roomId })`; an opened invite is read with
  `SDK.game.getInviteParam('roomId')` and joins the room.
- *Share result* is hidden (portals don't allow links out to our domain).
- The colour toggle is hidden and the natural colours are used. The game's own
  goods (rubies, jewellery, silver utensils, silk sarees, tea, shoes) keep it
  "distinguishable from existing games", which CrazyGames requires to pay.
- Room chat: abuse is masked (`public/js/chatfilter.js`) and players can hide chat.

## Submission checklist (owner)

1. Developer account at developer.crazygames.com.
2. Upload `dist/crazygames.zip`; test in their **QA tool / preview**:
   - bot game → finish a match → ad plays once, sound returns afterwards;
   - host a room in one window, open the SDK invite link in another → the guest
     joins (peer-to-peer must work inside their iframe; if it doesn't, list as
     bot-only by building without rooms and say so in the description);
   - no requests to our own domain.
3. Title "Camel & Coin"; description and tags must not use "Jaipur".
4. Starts as *Basic Launch* (ads off). Full Launch (ads on, revenue share) is
   CrazyGames' decision based on player metrics.

## Legal note

The rules are an implementation of a published game; rules aren't copyrightable,
but the developer terms include an IP warranty and indemnity. Keep the name, the
goods and the art our own, and keep the README disclaimer.
