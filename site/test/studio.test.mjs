import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const repo = new URL('../../', import.meta.url);
const dist = new URL('site/dist/', repo);

test('the welcome preview loads the exact Marketplace card built from this checkout', () => {
  const welcome = new URL('welcome/index.html', dist);
  const iframe = readFileSync(welcome, 'utf8').match(/<iframe\b[^>]*\bsrc=["']([^"']+)["'][^>]*\btitle=["']Tidepool Studio["']/i);
  assert.ok(iframe, 'Missing Tidepool Studio iframe in the built welcome page');
  const demo = new URL(iframe[1], welcome);
  assert.equal(demo.href, new URL('studio/index.html', dist).href);
  const html = readFileSync(demo, 'utf8');
  assert.match(html, /<tidepool-studio\b/);
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)];
  assert.equal(scripts.length, 1, 'Expected one external script in the Studio preview');
  const script = new URL(scripts[0][1], demo);
  const { filename } = JSON.parse(readFileSync(new URL('hacs.json', repo), 'utf8'));
  assert.equal(script.href, new URL('studio/' + filename, dist).href);

  // Use the same command as release.yml. Never compare against a previous release.
  execFileSync('npm', ['run', 'build:studio'], { cwd: repo });
  const card = readFileSync(new URL('native/build/' + filename, repo));
  assert.ok(card.length > 0);
  assert.ok(readFileSync(script).equals(card), 'Pages preview differs from the Marketplace card. Rebuild the site.');
});
