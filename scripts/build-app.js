#!/usr/bin/env node
'use strict';
/*
 * Builds the web client for the mobile shell and copies it into the Flutter
 * bundle, so the app carries the whole game and bot play works with no network.
 *
 *   npm run build:app
 *
 * Two settings differ from a web build:
 *   ROOM_SERVER_URL   "p2p": the app isn't on a static host, so it has to ask
 *                     for peer-to-peer rooms explicitly
 *   INVITE_BASE_URL   an invite built from 127.0.0.1 would be useless to the
 *                     person receiving it
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'public');
const DEST = path.join(ROOT, 'app', 'assets', 'web');

// The app hosts rooms peer-to-peer like the website, so app and web players
// can join each other; invites open the website for anyone without the app.
const ROOM_SERVER = process.env.ROOM_SERVER_URL || 'p2p';
const INVITE_BASE = process.env.INVITE_BASE_URL || 'https://camel-and-coin.vercel.app';

execFileSync(process.execPath, [path.join(__dirname, 'build.js')], {
  stdio: 'inherit',
  env: { ...process.env, ROOM_SERVER_URL: ROOM_SERVER, INVITE_BASE_URL: INVITE_BASE, SHARE_PATHS: '1' },
});

fs.rmSync(DEST, { recursive: true, force: true });
fs.cpSync(SRC, DEST, { recursive: true });

// Flutter lists asset directories one by one, so every directory that ends up
// under assets/web has to appear in pubspec.yaml. Fail loudly rather than ship
// a bundle with silently missing scripts.
const dirs = ['assets/web/'];
const walk = (abs, rel) => {
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const next = `${rel}${entry.name}/`;
    dirs.push(next);
    walk(path.join(abs, entry.name), next);
  }
};
walk(DEST, 'assets/web/');

const pubspec = fs.readFileSync(path.join(ROOT, 'app', 'pubspec.yaml'), 'utf8');
const missing = dirs.filter((d) => !pubspec.includes(`- ${d}`));

let files = 0;
let bytes = 0;
const count = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) count(p);
    else { files++; bytes += fs.statSync(p).size; }
  }
};
count(DEST);

console.log(`  bundled ${files} files (${(bytes / 1024).toFixed(0)} kB) into app/assets/web`);
console.log(`  rooms   ${ROOM_SERVER}`);
console.log(`  invites ${INVITE_BASE}`);

if (missing.length) {
  console.error(`\n  pubspec.yaml is missing asset directories:\n${missing.map((d) => `    - ${d}`).join('\n')}`);
  process.exit(1);
}
