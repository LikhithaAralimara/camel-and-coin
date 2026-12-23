# CrazyGames release

**Why:** CrazyGames is the one channel that brings players *and* pays (ad revenue
share) at ₹0 cost, and unlike Poki it doesn't demand web exclusivity, so the
website, GitHub Pages mirror and app all stay. Stay **non-exclusive**.

## Build

```bash
npm run build:crazygames      # -> dist/crazygames.zip (upload this) + dist/crazygames/ (same files, servable)
```

`scripts/build-portal.js` copies `public/` to `dist/crazygames/` (minus robots.txt,
sitemap.xml, og.jpg), writes that copy's own `js/config.js` (`PORTAL=crazygames`,
`ROOM_SERVER_URL=p2p`, `SHARE_PATHS=0`) and zips it. `public/` (the website) is
never touched. Size ≈ 384 KB, 27 files (limits: 250 MB / 1500 files; initial
download ≤ 50 MB, mobile homepage ≤ 20 MB).

Test the exact upload locally: `cd dist/crazygames && python3 -m http.server 4190`.

## Listing assets — `dist/crazygames-listing/`
Made by `~/Desktop/CamelCoin_Instagram/tools/cg-assets.js`.

| File | Requirement |
|---|---|
| `cover-landscape-1920x1080.png` | landscape 16:9 cover, title only |
| `cover-portrait-800x1200.png` | portrait 2:3 cover, title only |
| `cover-square-800x800.png` | square 1:1 cover, title only |
| `preview-landscape-1920x1080.mp4` | 18 s, silent, real gameplay, no cuts |
| `preview-portrait-1080x1620.mp4` | 18 s, silent, portrait 2:3 |

## Listing text (paste into the developer portal)

**Title:** Camel & Coin

**Short description:**
Trade rubies, silk sarees and tea in a Rajasthani bazaar — a two-player card game
of timing and nerve. Play a bot or a friend.

**Description:**
Two merchants, one bazaar, and the Maharaja's favour on the line. Each turn you do
one thing: take a card from the market, grab every camel, swap cards, or sell. Sell
early for the best coins, or hold out for a big sale and a bonus — but your rival
is watching the same market. Win two rounds out of three to take the match.

- Play the bot at three levels: Novice, Merchant, Maharaja
- Or invite a friend to a private room with a link
- Original art: rubies, gold jewellery, silver utensils, silk sarees, tea, embroidered shoes and camels
- Quick rounds; full rules in the game's "How to play"

**Controls:**
Mouse or touch. Click market cards and hand cards to build a move, then press
Take card, Take all camels, Exchange or Sell. Click your herd to add camels to an
exchange. Keyboard: C takes the camels, Enter confirms, Esc closes a panel.

**Tags:** card, strategy, 2 player, trading, board game, multiplayer, casual, india

**Multiplayer:** online with friends (private rooms), lobby size min **2**, max **2**
(extra joiners watch as spectators). Form options ticked: mobile (both orientations),
online multiplayer, SDK audio muting. Not ticked: private lobbies. Progress save: no.

## How the game behaves there (`public/js/ads.js` → `window.Portal`)
- Loads `crazygames-sdk-v3.js` and calls `SDK.init()`. Everything stays a no-op
  unless `SDK.environment === 'crazygames'` (on localhost it reports `local`).
- `loadingStop()` once ready; `gameplayStart()` when the table shows,
  `gameplayStop()` on any other screen and at match end.
- **One ad break:** a `midgame` ad on the match-end screen of a *bot* game, 1.8 s
  after the result lands. The screen's buttons are blocked until it's over; sound
  is muted on `adStarted` and restored after. It is never tied to a navigation
  button and never runs in a room (it would stall the guest). Any `adError`
  (including `adCooldown`, and `adsDisabled` during Basic Launch) just continues.
- Settings: `muteAudio` overrides the in-game sound toggle; `disableChat` hides
  room chat. Both follow `addSettingsChangeListener`.
- Multiplayer (required by the submission form: "invite link & button" and
  `isInstantMultiplayer`):
  - Room data: in an online lobby waiting for a player, `updateRoom({ roomId, isJoinable: true,
    inviteParams: { roomId } })` + `showInviteButton({ roomId })`; once full or started,
    `updateRoom({ isJoinable: false })` + `hideInviteButton()`; leaving or a closed room calls
    `leftRoom()`. Bot games never report a room.
  - `inviteLink({ roomId })` builds the lobby's invite link; `getInviteParam('roomId')` on load
    joins straight away (no name screen on a portal).
  - `isInstantMultiplayer` true at launch → the game opens a new room immediately.
  - `addJoinRoomListener` → an invite accepted while the game is open leaves the current room
    and joins the new one.
  - Verified with two browsers on a mock SDK: instant multiplayer hosted a room, the guest
    joined via the listener over peer-to-peer, and the host's room flipped to not joinable.
- No outbound links: *Share result* is hidden; the colour toggle is hidden and the
  natural colours are used. Chat has a profanity filter and a hide switch.
- `user-select: none` on the page (text inputs excepted).

Verified locally against a mock SDK reporting `environment: 'crazygames'`:
init → loadingStop → settings listener → gameplayStart/Stop → midgame ad at match
end with buttons blocked and sound muted → settings mute/chat → SDK invite links.
No page errors.

## Frame sizes
Checked at 800×450, 907×510, 1077×606 and 1366×768: nothing overflows. Short frames
(≤ 560 px tall, landscape) use a compact layout: cards sized to the height, coin
piles and bonus coins beside the market. Text is ≥ 11 px except the small labels
printed on the cards (CAMEL, RUBY, …), which can't grow on a 56 px card; the card
art carries that information.

## Submission checklist (owner)
1. Developer account at developer.crazygames.com (choose non-exclusive).
2. "Submit a game" → upload `dist/crazygames.zip`. Use the **preview tool** and the
   **QA tool** before submitting:
   - bot game → finish a match → (ads are off in Basic Launch: confirm nothing breaks);
   - host a room, open the invite in a second browser → the guest joins;
   - mute in the CrazyGames UI → the game is silent.
3. Covers, preview videos, text and tags from above.
4. **Ask CrazyGames support** whether connecting to PeerJS's public signalling
   server (`0.peerjs.com`) is allowed for multiplayer. If not, ship bot-only first.
5. Basic Launch runs 7–21 days (≥ 500 plays). Their benchmarks: 10+ min play time,
   10–15 % day-1 retention, 80 %+ conversion. Full Launch (ads on, revenue) is their call.

## Risks
- **Originality:** QA rejects clones. The game has its own name, goods, art and
  palette; the rules follow a published game (rules aren't copyrightable). Keep
  "Jaipur" out of everything, and keep the README disclaimer. The developer terms
  include an IP warranty and indemnity.
- **Multiplayer signalling** (step 4).
- **Card label size** (above).
