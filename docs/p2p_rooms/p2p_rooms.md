# Peer-to-peer rooms

**Why:** online rooms used to need `server.js` running on Render. The Render free
tier ran out, so a static build (GitHub Pages) now hosts rooms itself, browser
to browser. There's no server to pay for or keep awake.

## How it works

- **Host** (`createP2PHost` in `public/js/net.js`): runs the same `RoomManager` +
  `createSession` the server runs. A socket.io-shaped `io` shim routes
  `io.to(code | socketId).emit(...)` to the host's own UI or over a WebRTC data
  channel. Each guest connection gets its own session, with the peer id as its
  socket id.
- **Broker id:** `camelcoin-v1-<ROOM CODE>` on PeerJS's public broker
  (`0.peerjs.com`). If another live room already holds the code
  (`unavailable-id`), `main.js` leaves that room and creates a new code (up to 3 retries).
- **Guest** (`createP2PClient`): sends `{t:'emit', event, payload, ack}` messages
  and receives `{t:'ack'}` / `{t:'push'}` messages. `connect` / `disconnect` are
  emitted like a socket's, so the existing rejoin logic in `main.js` works unchanged.
- **Leaving:** a host that closes the room cleanly sends `room:closed` to every
  guest. If the tab dies instead, each guest retries 3 times (about 30 s) and then
  shows "room closed". The page warns before the host closes a tab with a guest connected.
- **Mode:** `Net.onlineMode` is `remote` when `ROOM_SERVER_URL` isn't `null`,
  otherwise `p2p` (when the browser has `RTCPeerConnection`).
- PeerJS `1.5.5` is bundled at `public/js/vendor/peerjs.min.js` (MIT) and loaded only when a room is opened.

## Limits

- The room lasts only as long as the host's tab.
- The host's browser holds the full game state, so hidden cards are visible in devtools.
- STUN only. Symmetric-NAT networks would need a TURN server in `iceServers`.

## Testing locally

```bash
GITHUB_ACTIONS=1 node scripts/build.js        # config.js -> ROOM_SERVER_URL = null
cd public && python3 -m http.server 4173
```

Host at `http://localhost:4173`, join at `http://127.0.0.1:4173/?room=CODE`.
Different origins get separate localStorage, so the two tabs get separate player
ids. Run `npm run build` afterwards to restore the server-mode config.
