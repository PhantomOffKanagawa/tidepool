// The built page is one file that works offline.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { renderPage } from '../scripts/build.mjs';

const page = await renderPage();
it('is one complete page without anything from outside', () => {
  assert.match(page, /^<!DOCTYPE html>/); assert.doesNotMatch(page, /\/\*(STYLE|SCRIPT)\*\//); assert.ok(page.length < 1.5e6, `${page.length} bytes`);
  const found = page.match(/https?:\/\/[^\s"'`)<]+/g) || []; assert.deepEqual(found.filter(u => !/^http:\/\/www\.w3\.org\//.test(u)), [], 'addresses in the page'); // w3.org: names of formats, never fetched
  assert.doesNotMatch(page, /<(link|iframe|img|script|object|embed|video|audio|source)\b[^>]*\s(src|href|data)\s*=/i); assert.doesNotMatch(page, /@import|\burl\((?!\s*['"]?(?:data:|#))/i);
  assert.doesNotMatch(page, /\b(fetch|importScripts)\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/);
});
it('holds a script the browser can parse, and no development code', () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]; assert.equal(scripts.length, 1); new Script(scripts[0][1]); assert.doesNotMatch(page, /dev-events|dev-error/);
});
