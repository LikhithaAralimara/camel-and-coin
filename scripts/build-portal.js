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
const STAGE = path.join(DIST, PORTAL);           // the exact files uploaded, servable for testing
const ZIP = path.join(DIST, `${PORTAL}.zip`);

// Website-only files have no place in a portal upload.
const SKIP = new Set(['robots.txt', 'sitemap.xml', 'og.jpg', '.DS_Store']);

fs.rmSync(STAGE, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), STAGE, { recursive: true, filter: (src) => !SKIP.has(path.basename(src)) });

// The portal copy gets its own config.js; public/ (the website) is never touched.
execFileSync(process.execPath, [path.join(__dirname, 'build.js')], {
  stdio: 'inherit',
  env: { ...process.env, PORTAL, ROOM_SERVER_URL: 'p2p', SHARE_PATHS: '0', INVITE_BASE_URL: '', BUILD_JS_DIR: path.join(STAGE, 'js') },
});

fs.rmSync(ZIP, { force: true });
execFileSync('zip', ['-qr', ZIP, '.'], { cwd: STAGE, stdio: 'inherit' });

const files = execFileSync('find', [STAGE, '-type', 'f']).toString().trim().split('\n').length;
console.log(`  ${path.relative(ROOT, ZIP)}  ${(fs.statSync(ZIP).size / 1024).toFixed(0)} kB, ${files} files  (portal: ${PORTAL})`);
console.log(`  staged at ${path.relative(ROOT, STAGE)}/ — serve it to test the exact upload`);
