import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('home.css');
const html = read('index.html');

test('protected hero and GitHub Pages domain remain in place', () => {
  assert.match(html, /class="hero-name"/);
  assert.match(html, /class="portrait" src="assets\/khalil-cutout-v3\.webp"/);
  assert.match(css, /mask-image:linear-gradient\(to bottom,#000 0 45%,transparent 78%\)/);
  assert.match(css, /mask-image:linear-gradient\(to bottom,#000 0 35%,transparent 65%\)/);
  assert.equal(read('CNAME').trim(), 'daoudiahmedkhalil.com');
});

test('name is a solid colour, no texture anywhere', () => {
  assert.ok(!css.includes('burgundy-texture'));
  assert.match(css, /\.hero-name \{[^}]*color:var\(--name\)/);
});

test('selected content stays within the approved brief', () => {
  assert.equal((html.match(/class="project"/g) ?? []).length, 3);
  for (const title of ['Tiny GPT', 'RAGIFY', 'NAGISEN', 'QHSE internships', 'Beyond work']) assert.ok(html.includes(title));
  for (const removed of ['XRAG', 'The Council', 'Hermes', 'TRIA GROUP', 'UFC predictor', 'Spotify pipeline', 'Fraud detection', 'calisthenics', 'mailto:']) assert.ok(!html.includes(removed));
});

test('homepage is ungated and does not point to the personal page', () => {
  assert.ok(!html.includes('birthday'));
  assert.ok(!html.includes('personal.html'));
});

test('the public checkout does not serve the private pages or gate', () => {
  for (const file of ['personal.html', 'birthday.html', 'birthday.js', 'birthday-ascii.js']) {
    assert.ok(!existsSync(new URL(`../${file}`, import.meta.url)), file);
  }
});

test('the homepage does not claim unverified employment', () => {
  assert.match(html, /QHSE internships/);
  assert.doesNotMatch(html, /Head of QHSE|CANALTEX|Two years leading|Personal Training Coach/i);
});

test('local links, anchor targets and image references resolve', () => {
  for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (target.startsWith('#')) {
      assert.ok(html.includes(`id="${target.slice(1)}"`), target);
    } else if (!/^[a-z]+:/i.test(target)) {
      assert.ok(existsSync(new URL(`../${target}`, import.meta.url)), target);
    }
  }
});
