# Director mode

**Why:** the Instagram reels are recorded from real games. They need games that
replay exactly, and a way to play moves on cue, with visible taps.

Open the game with `?director=1` (nothing changes for players without it). It
exposes `window.Director` (`public/js/director.js`):

```js
Director.speed(0.6)                                   // animation time multiplier (ANIM_SCALE)
await Director.start({ seed: 42, difficulty: 'hard', name: 'Meera', botName: 'Devraj' })
await Director.auto(3)                                // you play 3 turns as a strong player
await Director.until((ev) => ev.t === 'sell' && ev.seat === 0 && ev.cards.length >= 4, 40)
await Director.click({ type: 'take', slot: 2 })       // taps the real card, then the button
Director.click(action, 400, { confirm: false })       // select only, for a screenshot
Director.fast(0.02)                                   // scale pauses >= 300 ms (bot thinking)
Director.state()                                      // full engine state (recording only)
Director.log                                          // every animated event, oldest first
```

## Repeatable games
The deal (`engine.createMatch`) and every bot decision (`bot.chooseAction`,
`bot.chatter`) draw from a seeded generator (mulberry32); effects keep the real
`Math.random`. Same seed → same game, at any speed. Verified: seed 42 played at
0.2× and 0.6× produced identical move sequences up to the same 4-card sell.

Don't call `Director.suggest()` outside a recording script's normal flow: it
draws from the seeded generator, so an extra call shifts the rest of the game.

## Safety
Only the in-page copy of the engine (bot games) is patched. Online rooms
(peer-to-peer or `server.js`) never take a seed from a client, so a player
cannot stack a deck.
