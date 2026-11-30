/*
 * Masks common abuse in room chat. Deliberately small: it's for a two-person
 * private room, and portals ask for a filter plus a way to hide chat, not a
 * moderation system. Runs on display, so it covers every transport.
 */
(function (w) {
  'use strict';

  // Stems, matched at the start of a word so "class" or "Scunthorpe" survive.
  const STEMS = [
    'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'bastard',
    'asshole', 'motherf', 'nigg', 'fag', 'retard', 'rape',
    'chutiy', 'bhenchod', 'behenchod', 'madarchod', 'bhosd', 'randi', 'gaand', 'lund',
  ];
  const RE = new RegExp(`\\b(${STEMS.join('|')})[a-z]*`, 'gi');

  w.ChatFilter = {
    clean(text) {
      return String(text == null ? '' : text).replace(RE, (m) => m[0] + '•'.repeat(m.length - 1));
    },
  };
})(window);
