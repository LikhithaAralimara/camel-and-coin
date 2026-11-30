/*
 * Transport. Everything above this file talks to `Net` as if it were a socket.
 *
 *   local   the room manager and the protocol run inside this page, so a game
 *           against a bot needs no backend — which is what makes the static
 *           deploy work. Same engine, same rules, same bot.
 *   remote  a real socket.io connection to a room server, for playing other
 *           people. The client library is fetched on demand, so a visitor who
 *           only plays bots never touches the network.
 *
 *   p2p     no room server: the host's tab runs the room and the other
 *           players connect to it over WebRTC (PeerJS, fetched on demand).
 *
 * window.ROOM_SERVER_URL (from the generated config.js):
 *   ""     this page's own origin
 *   null   no room server — rooms go peer-to-peer
 *   <url>  an always-on server elsewhere
 */
(function (w) {
  'use strict';

  const listeners = {};

  function deliver(event, payload) {
    const fns = listeners[event];
    if (!fns) return;
    for (const fn of fns) {
      try { fn(payload); } catch (e) { console.error('[net] handler failed for ' + event, e); }
    }
  }

  /* ───────────────────────────── local ──────────────────────────────── */
  function createLocal() {
    const Core = w.GameCore;
    if (!Core) throw new Error('core-bundle.js did not load.');

    // Tearing a transport down makes it emit (a disconnect leaves the room,
    // which broadcasts a lobby update). Those events must not reach the app
    // after the switch, or the dead server's room code overwrites the new one.
    let live = true;
    const push = (event, payload) => { if (live) deliver(event, payload); };

    // One page, one client: every broadcast target resolves to us.
    const io = { to: () => ({ emit: push }) };
    const rooms = new Core.rooms.RoomManager(io);
    const socket = { id: 'local-0', data: {}, join() {}, leave() {} };
    const handlers = Core.session.createSession(rooms, io, socket);

    return {
      kind: 'local',
      rooms,
      emit(event, payload, cb) {
        if (!live) return;
        const fn = handlers[event];
        if (!fn) {
          if (cb) cb({ ok: false, error: `"${event}" needs a room server.` });
          return;
        }
        // Keep a real socket's asynchrony so callers behave the same either way.
        setTimeout(() => { if (live) fn(payload, cb); }, 0);
      },
      close() {
        live = false;
        try { handlers.disconnect(); } catch (e) { /* already gone */ }
      },
    };
  }

  /* ───────────────────────────── remote ─────────────────────────────── */
  const PUSHED = ['connect', 'disconnect', 'room:lobby', 'game:update', 'room:opponent',
    'room:stalled', 'room:substituted', 'room:closed', 'chat'];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error('Could not reach the room server.'));
      document.head.appendChild(el);
    });
  }

  async function createRemote() {
    const base = Net.roomServer;
    if (base === null) throw new Error('This deployment has no room server.');
    if (!w.io) await loadScript((base || '') + '/socket.io/socket.io.js');
    if (!w.io) throw new Error('The room server did not serve a client library.');

    const opts = { transports: ['websocket', 'polling'] };
    const sock = base ? w.io(base, opts) : w.io(opts);
    let live = true;
    for (const event of PUSHED) {
      sock.on(event, (payload) => { if (live) deliver(event, payload); });
    }

    return {
      kind: 'remote',
      sock,
      emit(event, payload, cb) { if (live) sock.emit(event, payload, cb); },
      close() {
        live = false;
        try { sock.close(); } catch (e) { /* already closed */ }
      },
    };
  }

  /* ─────────────────────────────── p2p ──────────────────────────────── */
  // No room server at all: the host's tab runs the room manager — the same one
  // it runs for a bot game — and the other players connect straight to it over
  // WebRTC. PeerJS's public broker only introduces the two browsers; game
  // traffic never touches it. The room lives exactly as long as the host's tab.
  // Bundled (js/vendor, MIT) so portal and app builds need no third-party CDN.
  const PEERJS_SRC = 'js/vendor/peerjs.min.js';
  const PEER_PREFIX = 'camelcoin-v1-';           // the broker is shared with every PeerJS app
  const JOIN_TIMEOUT_MS = 12000;
  const REJOIN_TIMEOUT_MS = 6000;               // the broker is slow to notice a vanished host
  const REJOIN_TRIES = 3;

  async function loadPeer() {
    if (!w.Peer) await loadScript(PEERJS_SRC).catch(() => {
      throw new Error('Could not load the connection library. Check your internet connection.');
    });
    if (!w.Peer) throw new Error('The connection library did not load.');
  }

  async function createP2PHost() {
    const Core = w.GameCore;
    if (!Core) throw new Error('core-bundle.js did not load.');
    await loadPeer();

    let live = true;
    let peer = null;
    const conns = new Set();

    // A socket.io-shaped `io`: targets are socket ids or room codes, and a
    // socket joins a code the way it would on the real server.
    const sockets = new Map();                   // id -> deliver(event, payload)
    const groups = new Map();                    // code -> Set<id>
    const io = {
      to(target) {
        return {
          emit(event, payload) {
            if (!live) return;
            const one = sockets.get(target);
            if (one) return one(event, payload);
            for (const id of groups.get(target) || []) {
              const fn = sockets.get(id);
              if (fn) fn(event, payload);
            }
          },
        };
      },
    };
    const rooms = new Core.rooms.RoomManager(io);

    function makeSocket(id, send) {
      sockets.set(id, send);
      return {
        id,
        data: {},
        join(code) { (groups.get(code) || groups.set(code, new Set()).get(code)).add(id); },
        leave(code) { const g = groups.get(code); if (g) g.delete(id); },
      };
    }
    function dropSocket(id) {
      sockets.delete(id);
      for (const g of groups.values()) g.delete(id);
    }

    const hostHandlers = Core.session.createSession(rooms, io, makeSocket('host', deliver));

    function accept(conn) {
      let handlers = null;
      conn.on('open', () => {
        if (!live) return conn.close();
        conns.add(conn);
        const send = (event, payload) => { if (conn.open) conn.send({ t: 'push', event, payload }); };
        handlers = Core.session.createSession(rooms, io, makeSocket(conn.peer, send));
      });
      conn.on('data', (msg) => {
        if (!live || !handlers || !msg || msg.t !== 'emit') return;
        const fn = handlers[msg.event];
        const cb = msg.ack == null ? undefined
          : (result) => { if (conn.open) conn.send({ t: 'ack', id: msg.ack, result }); };
        if (!fn) return cb && cb({ ok: false, error: `Unknown request "${msg.event}".` });
        try { fn(msg.payload, cb); } catch (e) { console.error('[net] p2p handler failed', e); }
      });
      const gone = () => {
        if (!conns.delete(conn)) return;
        try { handlers && handlers.disconnect(); } catch (e) { /* already left */ }
        dropSocket(conn.peer);
      };
      conn.on('close', gone);
      conn.on('error', gone);
    }

    function closePeer() {
      for (const c of conns) { try { c.close(); } catch (e) { /* gone */ } }
      conns.clear();
      if (peer) { try { peer.destroy(); } catch (e) { /* gone */ } }
      peer = null;
    }

    return {
      kind: 'p2p-host',
      rooms,
      emit(event, payload, cb) {
        if (!live) return;
        const fn = hostHandlers[event];
        if (!fn) return cb && cb({ ok: false, error: `"${event}" is not available here.` });
        setTimeout(() => { if (live) fn(payload, cb); }, 0);
      },
      // Claim the broker id for this room code. Rejects with code 'taken' when
      // another live room somewhere already holds it, so the caller can reroll.
      listen(code) {
        closePeer();
        return new Promise((resolve, reject) => {
          const p = new w.Peer(PEER_PREFIX + code, { debug: 0 });
          peer = p;
          let opened = false;
          p.on('open', () => { opened = true; resolve(); });
          p.on('connection', accept);
          // The broker drops idle sockets; reconnect so late joiners still find us.
          p.on('disconnected', () => { if (live && peer === p && !p.destroyed) p.reconnect(); });
          p.on('error', (err) => {
            if (opened) return console.warn('[net] p2p host:', err && err.type);
            const e = new Error(err && err.type === 'unavailable-id'
              ? 'That room code is in use.' : 'Could not reach the connection service. Check your internet connection.');
            e.code = err && err.type === 'unavailable-id' ? 'taken' : 'network';
            reject(e);
          });
        });
      },
      // Anyone besides the host connected right now.
      get guests() { return conns.size; },
      close() {
        // Guests' rooms vanish with this tab; tell them rather than let them retry.
        for (const c of conns) {
          if (c.open) { try { c.send({ t: 'push', event: 'room:closed', payload: {} }); } catch (e) { /* gone */ } }
        }
        try { hostHandlers.disconnect(); } catch (e) { /* already gone */ }
        live = false;
        setTimeout(closePeer, 200);              // let the goodbye flush first
      },
    };
  }

  async function createP2PClient(code) {
    await loadPeer();

    let live = true;
    let ended = false;                           // the host closed the room on purpose
    let conn = null;
    let ackSeq = 0;
    const pending = new Map();
    const peer = new w.Peer({ debug: 0 });
    peer.on('disconnected', () => { if (live && !peer.destroyed) peer.reconnect(); });

    function connect(timeoutMs = JOIN_TIMEOUT_MS) {
      return new Promise((resolve, reject) => {
        const c = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
        let settled = false;
        const fail = (msg) => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error(msg)); } };
        const timer = setTimeout(() => fail('Could not reach that room. Is the host\'s tab still open?'), timeoutMs);
        peer.once('error', (err) => {
          fail(err && err.type === 'peer-unavailable'
            ? `There's no open room ${code}. The host's tab may have closed.`
            : 'Could not reach the connection service. Check your internet connection.');
        });
        c.on('open', () => {
          if (settled) return c.close();
          settled = true;
          clearTimeout(timer);
          conn = c;
          resolve();
          deliver('connect');
        });
        c.on('data', (msg) => {
          if (!live || !msg) return;
          if (msg.t === 'push') {
            if (msg.event === 'room:closed') ended = true;
            deliver(msg.event, msg.payload);
          }
          else if (msg.t === 'ack') {
            const cb = pending.get(msg.id);
            pending.delete(msg.id);
            if (cb) cb(msg.result);
          }
        });
        c.on('close', () => {
          if (conn !== c) return;
          conn = null;
          if (!live || ended) return;
          deliver('disconnect');
          retry(1);
        });
      });
    }

    // A dropped link (a phone switching networks, a sleeping laptop) gets a few
    // tries; a successful one emits 'connect', and the app rejoins its seat.
    function retry(n) {
      if (!live) return;
      if (n > REJOIN_TRIES) return deliver('room:closed', { code });
      setTimeout(() => {
        if (!live || conn) return;
        connect(REJOIN_TIMEOUT_MS).catch(() => retry(n + 1));
      }, 1500 * n);
    }

    await new Promise((resolve, reject) => {
      peer.once('open', resolve);
      peer.once('error', () => reject(new Error('Could not reach the connection service. Check your internet connection.')));
    });
    try {
      await connect();
    } catch (e) {
      live = false;
      peer.destroy();
      throw e;
    }

    return {
      kind: 'p2p-guest',
      code,
      emit(event, payload, cb) {
        if (!live) return;
        if (!conn || !conn.open) return cb && cb({ ok: false, error: 'Not connected to the host.' });
        const msg = { t: 'emit', event, payload };
        if (cb) { msg.ack = ++ackSeq; pending.set(msg.ack, cb); }
        conn.send(msg);
      },
      close() {
        if (conn && conn.open) { try { conn.send({ t: 'emit', event: 'room:leave' }); } catch (e) { /* gone */ } }
        live = false;
        pending.clear();
        try { peer.destroy(); } catch (e) { /* gone */ }
      },
    };
  }

  /* ───────────────────────────── facade ─────────────────────────────── */
  const Net = {
    transport: null,

    get kind() { return Net.transport ? Net.transport.kind : null; },
    get roomServer() {
      return typeof w.ROOM_SERVER_URL === 'undefined' ? '' : w.ROOM_SERVER_URL;
    },
    // How this build plays other people: through a room server when it has
    // one, otherwise browser to browser.
    get onlineMode() {
      if (Net.roomServer !== null) return 'remote';
      return typeof w.RTCPeerConnection === 'function' ? 'p2p' : null;
    },
    get canPlayOnline() { return Net.onlineMode !== null; },
    get isHosting() { return Net.kind === 'p2p-host'; },

    on(event, fn) { (listeners[event] = listeners[event] || []).push(fn); },

    emit(event, payload, cb) {
      if (!Net.transport) {
        if (cb) cb({ ok: false, error: 'Not connected yet.' });
        return;
      }
      Net.transport.emit(event, payload, cb);
    },

    drop() {
      if (Net.transport) Net.transport.close();
      Net.transport = null;
    },

    useLocal() {
      if (Net.kind === 'local') return Promise.resolve(Net.transport);
      Net.drop();
      Net.transport = createLocal();
      return Promise.resolve(Net.transport);
    },

    async useRemote() {
      if (Net.kind === 'remote') return Net.transport;
      Net.drop();
      Net.transport = await createRemote();
      return Net.transport;
    },

    // Always a fresh host: a new room means a new broker id.
    async useP2PHost() {
      Net.drop();
      Net.transport = await createP2PHost();
      return Net.transport;
    },

    async useP2PJoin(code) {
      if (Net.kind === 'p2p-guest' && Net.transport.code === code) return Net.transport;
      Net.drop();
      Net.transport = await createP2PClient(code);
      return Net.transport;
    },
  };

  w.Net = Net;
})(window);
