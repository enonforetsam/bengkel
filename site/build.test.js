'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(__dirname, 'dist');
execFileSync(process.execPath, [path.join(__dirname, 'build.js')]);
const read = name => fs.readFileSync(path.join(dist, name), 'utf8');

test('the downloadable workshop is the same standalone document served by the site', () => {
  const html = read('workshop/index.html');
  assert.equal(html, fs.readFileSync(path.join(root, 'Bengkel.html'), 'utf8'));
  assert.match(html, /<title>Bengkel · Command centre<\/title>/);
  assert.match(html, /data-rail-action/);
  assert.match(read('index.html'), /href="\/workshop\/index.html" download="Bengkel.html"/);
});

test('local dependencies exist and stay inside the static site', () => {
  for (const page of ['index.html', '404.html', 'hq/index.html', 'emojis/index.html', 'marketplace/index.html']) {
    const base = new URL(page, 'https://example.test/');
    const html = read(page);
    for (const [,tag,src] of html.matchAll(/<(script|link|img|a)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) {
      const url = new URL(src, base);
      if (url.protocol === 'data:') continue;
      if (url.origin !== base.origin) {
        assert.ok(tag === 'a' || tag === 'link' && url.href === 'https://bengkel.io/', src);
        continue;
      }
      const name = url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
      assert.ok(fs.existsSync(path.join(dist, name)), page + ' needs ' + src);
    }
  }
  for (const font of read('assets/typography.css').matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.join(dist,'assets',font[1])), font[1]);
  }
  assert.ok(!fs.existsSync(path.join(dist, 'app')));
});

test('each starter includes an illustration and a valid kit', () => {
  const { catalogueFor } = require('../tools/workshop-kits/validate.cjs');
  const { check } = catalogueFor(require('../tools/workshop-kits/catalogue.json'));
  const starters = require('./marketplace/starters.json');
  assert.equal(starters.length, 6);
  for (const entry of starters) {
    check(entry.kit);
    assert.match(read('marketplace/' + entry.cover + '.svg'), /<svg/);
  }
});

test('the public homepage links to the OS source and the separate planner', () => {
  const html = read('index.html');
  assert.match(html, /href="https:\/\/github.com\/enonforetsam\/bengkel-os"/);
  assert.match(html, /href="https:\/\/github.com\/enonforetsam\/bengkel-browser"/);
  assert.doesNotMatch(html, /(?:src|href)="\/app\//);
});
