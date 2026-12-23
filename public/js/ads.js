/*
 * Portal adapter. Everything outside this file talks to `Portal`, which is a
 * no-op unless the build targets a portal (window.PORTAL from config.js) AND
 * the page is actually running there. Our own site never loads an SDK and
 * never shows an ad.
 *
 *   crazygames   CrazyGames SDK v3: gameplay start/stop, one midgame ad after
 *                a match against a bot, and the portal's own invite links
 *                (portals don't allow links out to our domain).
 *
 * Ads only ever run after a bot match: an ad in a host's tab would stall a
 * peer-to-peer room for the guest.
 */
(function (w) {
  'use strict';

  const SDK_SRC = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

  let sdk = null;          // CrazyGames.SDK once it is up and on the portal
  let playing = false;
  // The portal's own player settings; they take priority over the game's.
  const settings = { muteAudio: false, disableChat: false };
  const watchers = [];
  function applySettings(s) {
    settings.muteAudio = !!(s && s.muteAudio);
    settings.disableChat = !!(s && s.disableChat);
    watchers.forEach((fn) => { try { fn(settings); } catch (e) { console.error(e); } });
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error('SDK failed to load'));
      document.head.appendChild(el);
    });
  }

  const Portal = {
    get name() { return w.PORTAL || null; },
    // Running inside the portal with a live SDK.
    get active() { return !!sdk; },
    settings,
    // Called now and whenever the portal's settings change.
    onSettings(fn) { watchers.push(fn); fn(settings); },

    async init() {
      if (Portal.name !== 'crazygames') return;
      try {
        await loadScript(SDK_SRC);
        const S = w.CrazyGames && w.CrazyGames.SDK;
        if (!S) return;
        await S.init();
        // 'local' and 'disabled' mean we're not on CrazyGames: stay a no-op.
        if (S.environment !== 'crazygames') return;
        sdk = S;
        try { sdk.game.loadingStop(); } catch (e) { /* older SDK */ }
        try {
          applySettings(sdk.game.settings);
          sdk.game.addSettingsChangeListener(applySettings);
        } catch (e) { /* settings unavailable */ }
      } catch (e) {
        console.warn('[portal] SDK unavailable:', e && e.message);
      }
    },

    gameplayStart() {
      if (!sdk || playing) return;
      playing = true;
      try { sdk.game.gameplayStart(); } catch (e) { /* ignore */ }
    },

    gameplayStop() {
      if (!sdk || !playing) return;
      playing = false;
      try { sdk.game.gameplayStop(); } catch (e) { /* ignore */ }
    },

    // Resolves when the ad is over (or there was none), so callers can await it.
    matchEndAd() {
      if (!sdk) return Promise.resolve();
      return new Promise((resolve) => {
        const wasMuted = w.FX && w.FX.isMuted();
        const done = () => { if (w.FX) w.FX.setMuted(wasMuted); resolve(); };
        try {
          sdk.ad.requestAd('midgame', {
            adStarted: () => { if (w.FX) w.FX.setMuted(true); },
            adFinished: done,
            adError: done,
          });
        } catch (e) { done(); }
      });
    },

    // The portal's own link to a room, or null to build our usual one.
    inviteLink(code) {
      if (!sdk) return null;
      try { return sdk.game.inviteLink({ roomId: code }); } catch (e) { return null; }
    },

    // A room code the portal opened us with, if any.
    inviteRoom() {
      if (!sdk) return null;
      try { return sdk.game.getInviteParam('roomId') || null; } catch (e) { return null; }
    },

    // Launched from the portal's multiplayer page: go straight into a new room.
    get instantMultiplayer() {
      if (!sdk) return false;
      try { return !!sdk.game.isInstantMultiplayer; } catch (e) { return false; }
    },

    // Room data, so the portal's own Join/Invite works. A room is joinable
    // while it waits for its second player; the invite button follows suit.
    roomOpen(code) {
      if (!sdk) return;
      try { sdk.game.updateRoom({ roomId: code, isJoinable: true, inviteParams: { roomId: code } }); } catch (e) { /* older SDK */ }
      try { sdk.game.showInviteButton({ roomId: code }); } catch (e) { /* removed in newer SDKs */ }
    },
    roomFull(code) {
      if (!sdk) return;
      try { sdk.game.updateRoom({ roomId: code, isJoinable: false }); } catch (e) { /* older SDK */ }
      try { sdk.game.hideInviteButton(); } catch (e) { /* removed */ }
    },
    roomLeft() {
      if (!sdk) return;
      try { sdk.game.leftRoom(); } catch (e) { /* older SDK */ }
      try { sdk.game.hideInviteButton(); } catch (e) { /* removed */ }
    },

    // An invite accepted while the game is already open.
    onJoinRoom(fn) {
      if (!sdk) return;
      try { sdk.game.addJoinRoomListener((params) => { if (params && params.roomId) fn(String(params.roomId)); }); } catch (e) { /* older SDK */ }
    },
  };

  w.Portal = Portal;
})(window);
