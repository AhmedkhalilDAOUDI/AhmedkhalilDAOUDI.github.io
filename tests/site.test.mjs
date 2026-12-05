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
  for (const title of ['Tiny GPT', 'RAGIFY', 'NAGISEN', 'Education']) assert.ok(html.includes(title));
  for (const removed of ['XRAG', 'The Council', 'Hermes', 'TRIA GROUP', 'UFC predictor', 'Spotify pipeline', 'Fraud detection', 'calisthenics', 'mailto:']) assert.ok(!html.includes(removed));
});

test('homepage is ungated and does not point to the personal page', () => {
  assert.ok(!html.includes('birthday'));
  assert.ok(!html.includes('personal.html'));
});

test('Education directly follows the shortened intro; no Background block remains', () => {
  assert.match(html, /then studied QHSE and data engineering\.<\/p>\s*<div class="education" id="education">/);
  assert.ok(html.indexOf('id="education"') < html.indexOf('id="work"'));
  assert.match(css, /\.intro \{[^}]*text-align:center/);
  assert.match(css, /\.timeline \{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /@media \(max-width:600px\) \{ \.timeline\{grid-template-columns:1fr/);
  assert.doesNotMatch(html, /These days I build projects|id="background"|>Experience<|id="beyond"/);
  for (const name of ['EHTP', 'INSA / UPHF', 'Finance and actuarial focus']) assert.ok(html.includes(name));
});

test('the original Personal page is unlinked, unindexed and covered by the birthday screen', () => {
  const personal = read('personal.html');
  const birthday = read('birthday.html');
  const gate = read('birthday.js');
  assert.match(personal, /class="birthday-locked"/);
  for (const page of [personal, birthday]) {
    assert.match(page, /name="robots" content="noindex, nofollow"/);
    assert.match(page, /src="birthday\.js"/);
  }
  assert.match(gate, /location\.replace\('\/birthday\.html'\)/);
  assert.match(gate, /PBKDF2/);
  assert.match(gate, /location\.replace\('\/personal\.html'\)/);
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

test('header shows labeled social logos before Work, without AK, Fields or Contact', () => {
  const header = html.match(/<header.*?<\/header>/s)[0];
  const socials = header.match(/<nav class="social-links".*?<\/nav>/s)[0];
  assert.doesNotMatch(html, /class="brand-mark"|>AK</);
  assert.doesNotMatch(read('personal.html'), /class="brand-mark"|>AK</);
  assert.ok(header.indexOf(socials) < header.indexOf('>Work<'));
  for (const name of ['LinkedIn', 'GitHub', 'Instagram']) assert.ok(socials.includes(`aria-label="${name}"`));
  assert.equal((socials.match(/<svg /g) ?? []).length, 3);
  assert.doesNotMatch(html, /id="(?:about|contact)"|href="#(?:about|contact)"|>Fields<|>Contact</);
  assert.ok(!read('personal.html').includes('./#contact'));
});

test('the résumé placeholder is present without a fake download link', () => {
  assert.match(html, /<span class="resume-placeholder">Résumé coming soon<\/span>/);
  assert.doesNotMatch(html, /href="[^"]*(?:resume|résumé)\.pdf/i);
});
