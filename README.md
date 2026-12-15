# Camel & Coin

**▶ Play it: https://camel-and-coin.vercel.app**

Also mirrored at [likhithaaralimara.github.io/camel-and-coin](https://likhithaaralimara.github.io/camel-and-coin/).

A static site with no server behind it. Bots run in your tab,
and online rooms run peer-to-peer: the host's browser holds the room and a friend
connects straight to it. It never sleeps and costs nothing to keep up.

A two-player Rajasthani trading card game, played in a browser — against a bot,
or against a friend in a private room. Full rules, original artwork, heavy
animation, and no framework.

```bash
npm install
npm start          # → http://localhost:3000
```

`npm start` runs a tiny build first (`scripts/build.js`) that wraps `src/*.js`
into a browser bundle and writes the room-server config. There is no bundler and
no framework; the build is thirty lines of `fs.readFileSync`.

> An independent implementation of the rules of *Jaipur*, the two-player card
> game designed by Sébastien Pauchon. Game rules aren't copyrightable, but the
> name and the artwork are — so this is published under its own name with its
> own drawings, and is not affiliated with or endorsed by Space Cowboys.

---

## Playing

**Against a bot** — pick a difficulty (Novice / Merchant / Maharaja) and press
*Enter the bazaar*. The bot only ever reads what a player sitting at the table can
see: the market, the face-up token piles, its own hand, and your herd, tokens and
*card count*. Before it simulates a candidate move it reshuffles its private copy
of the deck and of the bonus piles, so it cannot peek at the next refill.

**Against a friend** — *Host a room* gives you a four-letter code and an invite
link. Send either one. The second person to arrive takes the other chair and the
game starts by itself; anyone after that watches. Rooms also accept a bot if your
friend is slow, and a dropped player can rejoin on the same link and pick up where
they left off — or you can hand their seat to a bot and play on.

### The invite link and who can reach it

**On the hosted page** the invite link works from any network: the guest's
browser connects directly to the host's over WebRTC. The room lives in the
host's tab, so the host should keep it open (the page warns before closing it).
A guest who drops reconnects for about half a minute before giving up.

**Running `server.js` yourself**, the server binds to `0.0.0.0`, so the lobby shows a **LAN link** (e.g.
`http://192.168.0.101:3000/?room=ABCD`). That works for anyone on the same Wi-Fi.

It will **not** work for someone on another network — a `localhost` or `192.168.x.x`
address means nothing to them. For that, put a tunnel in front of it:

```bash
npx cloudflared tunnel --url http://localhost:3000     # or: ngrok http 3000
```

and share the public URL the tunnel prints, with `/?room=ABCD` on the end.

### Controls

Click market cards and hand cards to assemble a move; the bar underneath tells you
what the current selection would do. Click your herd to add camels to an exchange.
`C` takes the camels, `Enter` confirms, `Esc` closes a panel.

---

## The rules, as implemented

Verified against the Space Cowboys rulebook and locked into `src/rules.js`.

**Deck** — 55 cards: 6 diamond, 6 gold, 6 silver, 8 cloth, 8 spice, 10 leather, 11 camel.

**Setup** — 3 camels are pulled into the market, five cards are dealt to each player
(camels going straight to the herd), and the market is topped up to five.

**A turn is exactly one of:**

| | |
|---|---|
| Take one goods card | into your hand |
| Take every camel | into your herd |
| Exchange 2+ | market cards for the same number from hand and/or herd |
| Sell | cards of a single goods type |

Camels can never be *taken* in an exchange, and you may not hand back a goods type
you are taking in the same swap. Giving camels is always legal, including a
camels-only exchange straight out of your herd. Your hand is capped at seven cards;
the herd does not count toward it. The market is refilled to five at the end of
every take or exchange.

**Selling** pays the *highest remaining* tokens of that type. Diamonds, gold and
silver must be sold two or more at a time.

| Goods | Tokens, paid highest first |
|---|---|
| Diamond *(min 2)* | 7 · 7 · 5 · 5 · 5 |
| Gold *(min 2)* | 6 · 6 · 5 · 5 · 5 |
| Silver *(min 2)* | 5 · 5 · 5 · 5 · 5 |
| Cloth | 5 · 3 · 3 · 2 · 2 · 1 · 1 |
| Spice | 5 · 3 · 3 · 2 · 2 · 1 · 1 |
| Leather | 4 · 3 · 2 · 1 · 1 · 1 · 1 · 1 · 1 |

Selling three, four or five cards in one go also draws a face-down **bonus token**:
3-card `1 1 2 2 2 3 3`, 4-card `4 4 5 5 6 6`, 5-card `8 8 9 10 10`.

**Two rulings this implementation makes explicit**, because the rulebook leaves
room to argue:

- A **short pile** pays out whatever is left and the bonus token is still drawn.
  Selling 4 diamonds when only 2 tokens remain gets you those 2 plus a 4-card bonus.
- Selling **6 or more** of one type draws from the 5-card bonus pile. If the pile
  for that size is exhausted, no bonus is paid and the log says so.

**The round ends** the instant three kinds of goods tokens run out, or when the
market cannot be refilled. The larger herd then takes a 5-rupee camel token —
nobody gets it on a tie.

**Scoring** — most rupees wins the round and a seal of excellence. Ties break on
bonus tokens, then goods tokens, then the camel token. Two seals wins the match;
the deck, tokens and hands reset between rounds and the other player deals.

---

## Components

This bazaar trades its own goods, each on a ground in its natural colour. In
code they keep the rulebook's ids (`diamond`, `gold`, `silver`, `cloth`,
`spice`, `leather`), so the rules engine and the protocol are unchanged; only
the names and drawings in `public/js/cards.js` differ:

| Good (id) | Ground | What the card shows | Tokens |
|---|---|---|---|
| Rubies (`diamond`) | red | a cut ruby flanked by two smaller ones | 7 · 7 · 5 · 5 · 5 |
| Jewellery (`gold`) | yellow | a beaded gold necklace with a ruby pendant | 6 · 6 · 5 · 5 · 5 |
| Silver utensils (`silver`) | blue | a lota on a thali, with a tumbler | 5 · 5 · 5 · 5 · 5 |
| Silk sarees (`cloth`) | pink | three folded sarees with zari borders | 5 · 3 · 3 · 2 · 2 · 1 · 1 |
| Tea (`spice`) | green | a woven basket heaped with tea leaves | 5 · 3 · 3 · 2 · 2 · 1 · 1 |
| Shoes (`leather`) | tan | a pair of embroidered juttis | 4 · 3 · 2 · 1 · 1 · 1 · 1 · 1 · 1 |
| Camels | sand | a dromedary in a saddle blanket | — |

The menu's **Colours** button switches the website to an alternate *Bazaar* set
of grounds (teal, indigo, slate, vermilion, maroon, olive, emerald back).
Portal builds always use the natural colours.

Goods tokens are round discs with a milled rim, the goods art showing through,
and the rupee value. Bonus tokens carry their pile size (3, 4 or 5) on the back
and their value on the face, so an opponent's token shows you which pile it came
from and nothing more. The camel token is the 5-rupee disc for the largest herd,
and all 55 cards share one back: deep madder red with a gold medallion.

Everything is drawn as inline SVG from a single palette block in `styles.css`,
where each good owns a ground colour (`--c1/--c2/--c3`, overridden under
`[data-theme="bazaar"]`) and an object colour (`--o1/--o2/--o3/--o4`). A card, its token, its pile, its row in the rules sheet
and its row in the sell panel all read from that one block, so they cannot drift.

**A note on the art:** these are original drawings of this game's own goods.
They are not copies of the published illustrations, which are Space Cowboys'
copyright.

---

## Layout

```
server.js              express + socket.io host for online rooms
scripts/build.js       writes public/js/core-bundle.js and public/js/config.js
scripts/build-app.js   web bundle for the Flutter app in app/
scripts/build-portal.js  npm run build:crazygames -> dist/crazygames.zip
scripts/og.html        source of public/og.jpg, the link-preview image
src/rules.js           every constant, with the rulebook cited
src/engine.js          pure game logic: (state, action) -> { state, events[] }
src/bot.js             opponent AI — public information only
src/rooms.js           rooms, invites, reconnects, bot turn scheduling
src/session.js         the wire protocol, shared by the server and the browser
public/js/net.js       transport: in-page, peer-to-peer (WebRTC), or a remote socket
public/js/ads.js       portal adapter (CrazyGames SDK); a no-op on our own site
public/js/chatfilter.js  masks abuse in room chat
public/js/vendor/      PeerJS 1.5.5 (MIT), bundled
public/                index.html, styles.css, js/{cards,anim,game,main}.js
test/invariants.js     fuzz harness + rule fixtures
```

### One protocol, three transports

`src/session.js` holds every `room:*` and `game:*` handler. The server binds them
to a socket.io connection. The browser binds the *same* handlers to an in-page
transport, with the same `RoomManager` and the same bot, so a game against a bot
runs entirely in the tab and needs no backend at all. `public/js/net.js` picks:

| You click | Build has a room server | Build has none (GitHub Pages) |
|---|---|---|
| Play a bot | local, in-page | local, in-page |
| Host / Join a room | socket.io to the server | p2p: the host's tab is the server |

**Peer-to-peer rooms.** The host's tab runs a `RoomManager` and gives each guest its
own `createSession`, behind a small socket.io-shaped `io` that routes
`io.to(code | socketId)` to the host itself or over a WebRTC data channel. The
room code doubles as the host's id on PeerJS's free public broker
(`camelcoin-v1-<CODE>`), which only introduces the two browsers; game traffic
goes directly between them. A code already held on the broker is rerolled.

Since the host's tab is the server, the host's browser technically holds the
hidden state (the opponent's hand, the deck order), which is fine for games among
friends. Very strict networks (some corporate or campus Wi-Fi) can block a direct
connection; that would need a TURN relay in `iceServers`.

The socket.io client and PeerJS are only fetched when you actually open a room,
so a visitor who only plays bots never makes a network request.

---

## Deploying

**GitHub Pages (what's running now).** `.github/workflows/pages.yml` runs the rule
suite, builds, and publishes `public/` on every push to `main`. With no
`ROOM_SERVER_URL` set, rooms go peer-to-peer, so this one static deploy is the
whole game. Asset paths are relative and invite links keep the directory, so the
same build works at a domain root or under a project subpath. `vercel.json` is set
up the same way for `vercel --prod`.

**Optional: your own room server.** `server.js` still works for LAN play or
self-hosting (`npm start`), and `render.yaml` describes it as one web service. To
send a static build's rooms to such a server instead of peer-to-peer, set
`ROOM_SERVER_URL` (on Pages, a repository variable under Settings → Secrets and
variables → Actions → Variables) and redeploy.

`scripts/build.js` bakes it into `public/js/config.js`:

| `ROOM_SERVER_URL` | Result |
|---|---|
| unset, running locally | the page's own origin (`server.js`) |
| unset, on Pages / Vercel / Netlify | no room server, so rooms go peer-to-peer |
| `same-origin` | this deploy serves its own rooms |
| a URL | that server is used for rooms |

**The room host is authoritative** (the server, or the host's tab). Clients send actions, never state. Every outbound
payload passes through `serializeFor(state, seat)` and `redactEvents(events, seat)`,
which are the only paths from the game to a socket. They send the opponent's hand as
a *count*, the deck as a *count*, and the opponent's bonus tokens as *count + size* —
the values stay secret until the round ends.

**Events, not snapshots.** Every action returns an ordered list of what moved where
(`take`, `camels`, `exchange`, `sell`, `refill`, `turn`, `round_end`). The client
replays them one group at a time through an animation queue, measuring source and
destination rectangles around each step so cards fly along real paths instead of
teleporting. Input is locked and inbound updates are buffered until the queue drains.
Every flight is bounded by a watchdog, so a paused tab or a dropped frame can never
strand the board.

---

## Tests

```bash
npm test          # 400 fuzzed matches + 18 targeted rule fixtures
```

The harness plays random-legal and bot-driven matches while asserting, after every
single action:

- card conservation — all 55 accounted for across deck, market, hands, herds and sales
- hand never exceeds 7; herds never go negative
- token piles only shrink, stay in rulebook order, and no token is ever paid twice
- `serializeFor(seat)` contains no card from the other hand and no card from the deck
- the bot does not disturb the live game while it is thinking
- a seal is awarded at most once per completed round
- every match terminates

Rule fixtures cover the first diamond sale paying 7+7, the minimum-sale rule, short
piles, exhausted bonus piles, 6-card sales, both exchange restrictions, the hand cap,
both round-end triggers, the camel token tie, the tiebreak chain, and best-of-three.
