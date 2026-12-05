import { readFileSync, existsSync } from 'node:fs';
import { pbkdf2Sync } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('home.css');
const sharedCss = read('site.css');
const html = read('index.html');
const personal = read('personal.html');
const gate = read('birthday.js');

test('protected hero and GitHub Pages domain remain in place', () => {
  assert.match(html, /class="hero-name"/);
  assert.match(html, /class="portrait" src="assets\/khalil-cutout-v3\.webp"/);
  assert.match(css, /mask-image:linear-gradient\(to bottom,#000 0 45%,transparent 78%\)/);
  assert.match(css, /mask-image:linear-gradient\(to bottom,#000 0 35%,transparent 65%\)/);
  assert.equal(read('CNAME').trim(), 'daoudiahmedkhalil.com');
});

test('name is a solid colour, no texture anywhere', () => {
  for (const sheet of [css, sharedCss]) assert.ok(!sheet.includes('burgundy-texture'));
  assert.match(css, /\.hero-name \{[^}]*color:var\(--name\)/);
});

test('selected content stays within the approved brief', () => {
  assert.equal((html.match(/class="project[ "]/g) ?? []).length, 4);
  for (const title of ['RAGIFY', 'Hermes', 'The Council', 'NAGISEN', 'Personal Training Coach']) assert.ok(html.includes(title));
  for (const removed of ['XRAG', 'TRIA GROUP', 'UFC predictor', 'Spotify pipeline', 'Fraud detection', 'calisthenics', 'mailto:']) assert.ok(!html.includes(removed));
  for (const cover of ['meditations', 'brothers-karamazov', 'crime-and-punishment', 'anna-karenina', 'zarathustra']) assert.ok(existsSync(new URL(`../assets/covers/${cover}.webp`, import.meta.url)));
});

test('homepage is ungated and does not point to the personal page', () => {
  assert.ok(!html.includes('birthday'));
  assert.ok(!html.includes('personal.html'));
});

test('personal page is gated and hidden from search', () => {
  assert.match(personal, /class="birthday-locked"/);
  assert.match(personal, /<script src="birthday\.js">/);
  assert.match(personal, /name="robots" content="noindex/);
});

test('gate stores only a hash, and the hash matches the answer', () => {
  assert.ok(!/valueAsNumber\s*!==\s*12/.test(gate));
  const salt = gate.match(/const salt = '([0-9a-f]+)'/)[1];
  const iterations = Number(gate.match(/const iterations = (\d+)/)[1]);
  const expected = gate.match(/const expected = '([0-9a-f]+)'/)[1];
  const hash = answer => pbkdf2Sync(answer, salt, iterations, 32, 'sha256').toString('hex');
  assert.equal(hash('12-12'), expected);
  assert.notEqual(hash('12-11'), expected);
});
