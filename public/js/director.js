/*
 * Director mode (?director=1): scripted, repeatable games for recording
 * videos. Off unless the URL asks for it; nothing here runs for players.
 *
 * Repeatable: the deal and every bot decision draw from a seeded generator
 * (wrapped around engine.createMatch and the bot only), so a seed always
 * plays out the same game at any animation speed. Confetti and other effects
 * keep using the real Math.random. Online rooms are untouched: this only
 * patches the in-page copy of the engine used for bot games.
 *
 *   await Director.start({ seed: 42, difficulty: 'hard', name: 'Meera', botName: 'Devraj' })
 *   await Director.auto(3)              // you play 3 turns as a strong bot would
 *   await Director.until((ev) => ev.t === 'sell' && ev.cards.length >= 4, 40)
 *   await Director.click({ type: 'sell', good: 'cloth' })   // taps the real UI
 *   Director.speed(0.25)                // animation time multiplier
 */
(function (w) {
  'use strict';

  if (!new URLSearchParams(location.search).has('director')) return;
  document.documentElement.classList.add('director');

  const Core = w.GameCore;
  let timeScale = 1;
  const realSetTimeout = w.setTimeout.bind(w);
  w.setTimeout = (fn, ms, ...args) => realSetTimeout(fn, ms >= 300 ? ms * timeScale : ms, ...args);
  const sleep = (ms) => new Promise((r) => realSetTimeout(r, ms));

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let rng = Math.random;
  const seeded = (fn) => function (...args) {
    const prev = Math.random;
    Math.random = rng;
    try { return fn.apply(this, args); } finally { Math.random = prev; }
  };
  Core.engine.createMatch = seeded(Core.engine.createMatch);
  Core.bot.chooseAction = seeded(Core.bot.chooseAction);
  Core.bot.chatter = seeded(Core.bot.chatter);

  // Every event the table has animated, oldest first, for until() and captions.
  // Engine events carry their kind in `t`: deal, take, camels, exchange, sell, …
  const log = [];
  Net.on('game:update', (p) => { if (p && p.events) log.push(...p.events); });

  let code = null;
  const room = () => Net.transport && Net.transport.rooms && Net.transport.rooms.get(code);
  const state = () => { const r = room(); return r && r.match && r.match.state; };

  // Resolves once the table has finished animating everything it was sent.
  async function idle(settle = 250) {
    for (;;) {
      await sleep(60);
      if (!Game.G.busy && !Game.G.queue.length) { await sleep(settle); if (!Game.G.busy) return; }
    }
  }

  async function myTurn(timeout = 30000) {
    const t0 = Date.now();
    for (;;) {
      const st = state();
      if (st && st.matchOver) return false;
      if (st && !st.roundOver && st.turn === 0) { await idle(); return true; }
      if (Date.now() - t0 > timeout) return false;
      await sleep(80);
    }
  }

  /* --------------------------------------------------------------- tapping */
  // A visible tap, so a viewer can follow what was pressed.
  function tapAt(el) {
    const r = el.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'director-tap';
    dot.style.left = `${r.left + r.width / 2}px`;
    dot.style.top = `${r.top + r.height / 2}px`;
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
  async function tap(el, pause) {
    if (!el) throw new Error('director: nothing to tap');
    tapAt(el);
    el.click();
    await sleep(pause);
  }
  const handCard = (id) => document.querySelector(`#hand .card[data-id="${id}"]`);
  const marketCard = (slot) => document.querySelector(`#market .slot[data-slot="${slot}"] .card`)
    || document.querySelector(`#market [data-slot="${slot}"]`);

  const Director = {
    log,
    state,
    get code() { return code; },

    speed(k) { w.ANIM_SCALE = k; },

    // Scale every pause of 300 ms or more (bot thinking, round breaks) — for
    // searching games quickly. Timing never touches the seeded generator.
    fast(k = 1) { timeScale = k; },

    async start({ seed = 1, difficulty = 'normal', name = 'You', botName = null } = {}) {
      rng = mulberry32(seed >>> 0);
      log.length = 0;
      document.getElementById('nameInput').value = name;
      await Net.useLocal();
      const r = await new Promise((res) => Net.emit('room:create',
        { name, vsBot: true, difficulty, playerId: 'director' }, res));
      if (!r || !r.ok) throw new Error('director: could not start');
      code = r.code;
      if (botName) {
        const rm = room();
        rm.seats[1].name = botName;
        rm.match.state.players[1].name = botName;
        Net.transport.rooms.emitUpdate(rm, [], { kind: 'rename' });
      }
      await idle(600);
      return code;
    },

    idle,
    myTurn,

    // What a strong player would do now, without doing it.
    suggest(level = 'hard') {
      return Core.bot.chooseAction(state(), 0, level);
    },

    // Play an action by tapping the real cards and buttons. With confirm:false
    // it only selects (for a screenshot of the move about to happen).
    async click(action, pause = 420, { confirm = true } = {}) {
      if (!(await myTurn())) return false;
      const st = state();
      if (action.type === 'camels') {
        // Like a player: tap a camel in the market, then confirm.
        await tap(document.querySelector('#market .card.iscamel'), pause);
        if (confirm) await tap(document.getElementById('btnCamels'), pause);
      } else if (action.type === 'take') {
        await tap(marketCard(action.slot), pause);
        if (confirm) await tap(document.getElementById('btnTake'), pause);
      } else if (action.type === 'sell') {
        const cards = st.players[0].hand.filter((c) => c.good === action.good);
        const n = action.count === undefined ? cards.length : action.count;
        for (const c of cards.slice(0, n)) await tap(handCard(c.id), pause * 0.6);
        if (confirm) await tap(document.getElementById('btnSell'), pause);
      } else if (action.type === 'exchange') {
        for (const s of action.takeSlots) await tap(marketCard(s), pause * 0.6);
        for (const id of action.give) await tap(handCard(id), pause * 0.6);
        for (let i = 0; i < (action.camels | 0); i++) await tap(document.getElementById('herdBtn'), pause * 0.6);
        if (confirm) await tap(document.getElementById('btnExchange'), pause);
      }
      if (confirm) await idle();
      return true;
    },

    // Play n of your turns as a strong player would.
    async auto(n = 1, level = 'hard', pause) {
      for (let i = 0; i < n; i++) {
        if (!(await myTurn())) return false;
        await Director.click(Director.suggest(level), pause);
      }
      return true;
    },

    // Keep playing until an animated event matches, or give up after max turns.
    async until(pred, max = 60, level = 'hard', pause) {
      let seen = log.length;
      for (let i = 0; i < max; i++) {
        for (; seen < log.length; seen++) if (pred(log[seen], state())) return log[seen];
        if (!(await myTurn())) {
          for (; seen < log.length; seen++) if (pred(log[seen], state())) return log[seen];
          return null;
        }
        await Director.click(Director.suggest(level), pause);
      }
      return null;
    },
  };

  w.Director = Director;
})(window);
