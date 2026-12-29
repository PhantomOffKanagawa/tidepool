import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserPath, chrome } from './phone.mjs';
import { releaseNames } from '../../scripts/native/release.mjs';

const install = new URL('../dist/install/index.html', import.meta.url);
test('both installers link to the matching factory firmware and share the card and USB controls', () => {
  const html = readFileSync(install, 'utf8');
  for (const board of ['cosmic_unicorn', 'matrix_portal_s3']) {
    const id = board.replaceAll('_', '-');
    const section = html.split(`class="board" id="${id}"`)[1].split('<section class="board"')[0];
    const files = releaseNames(board);
    assert.ok(section.includes('/' + files.usb + '"'));
    assert.ok(!section.includes(files.update));
    assert.match(section, /improv-wifi-serial-launch-button/);
    assert.match(section, /marketplace_repository/);
  }
  assert.equal(html.match(/id="studio"/g).length, 1);
});
test('a phone can open the MatrixPortal guide directly and switch boards', {skip: !browserPath()}, async () => {
  const page = await chrome();
  try {
    await page.size(360, 780);
    await page.open(install.href + '#matrix-portal-s3', 1);
    const selected = () => page.eval('document.querySelector(".boards [aria-current]").hash');
    assert.equal(await selected(), '#matrix-portal-s3');
    assert.equal(await page.eval('document.documentElement.scrollWidth'), 360);
    await page.eval('document.querySelector(".boards a").click()');
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(await selected(), '#cosmic-unicorn');
  } finally { await page.close(); }
});
