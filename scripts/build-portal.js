#!/usr/bin/env node
'use strict';
/*
 * Builds the upload for a game portal: the static site with the portal's SDK
 * switched on, zipped with index.html at the root.
 *
 *   npm run build:crazygames      ->  dist/crazygames.zip
 *
 * Settings that differ from a web build:
 *   PORTAL            turns on public/js/ads.js for that portal
 *   ROOM_SERVER_URL   "p2p": rooms go browser to browser, as on the website
 *   SHARE_PATHS       off: portals don't allow links out to our domain, and
 *                     the portal's own invite links replace ours
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PORTAL = process.argv[2] || 'crazygames';
const DIST = path.join(ROOT, 'dist');
const ZIP = path.join(DIST, `${PORTAL}.zip`);

execFileSync(process.execPath, [path.join(__dirname, 'build.js')], {
  stdio: 'inherit',
  env: { ...process.env, PORTAL, ROOM_SERVER_URL: 'p2p', SHARE_PATHS: '0', INVITE_BASE_URL: '' },
});

fs.mkdirSync(DIST, { recursive: true });
fs.rmSync(ZIP, { force: true });
// Website-only files have no place in a portal upload.
execFileSync('zip', ['-qr', ZIP, '.', '-x', 'robots.txt', 'sitemap.xml', 'og.png', '*.DS_Store'],
  { cwd: path.join(ROOT, 'public'), stdio: 'inherit' });

console.log(`  ${path.relative(ROOT, ZIP)}  ${(fs.statSync(ZIP).size / 1024).toFixed(0)} kB  (portal: ${PORTAL})`);
console.log('  public/js/config.js now targets the portal; run `npm run build` before serving the website locally.');
