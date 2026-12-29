import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { manifest, matrixProblems, sumOf } from '../scripts/native/esphome.mjs';
import { releaseNames } from '../scripts/native/release.mjs';

it('publishes a separate USB installer and OTA manifest for each board behind release approval', () => {
  const workflow = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8');
  assert.match(workflow, /environment: release[^]*npm run release[^]*gh release create/);
  const pico = releaseNames('cosmic_unicorn'), s3 = releaseNames('matrix_portal_s3');
  assert.equal(s3.usb,'tidepool-matrix-portal-s3.factory.bin');
  assert.equal(s3.update,'tidepool-matrix-portal-s3.ota.bin');
  for (const file of [...Object.values(pico), ...Object.values(s3)]) {
    assert.ok(workflow.includes('native/build/release-$VERSION/' + file + '"'), file);
  }
  const app = Buffer.alloc(128);
  app[0] = 0xe9;
  app[12] = 9;
  app.write('1.3.0', 64);
  const factory = Buffer.concat([app, Buffer.alloc(65536-app.length), app]);
  assert.deepEqual(matrixProblems(factory,app,'1.3.0'), []);
  assert.ok(matrixProblems(factory,app,'1.3.1').length);
  const [build] = manifest('1.3.0', s3.update, app, 'ESP32-S3').builds;
  assert.equal(build.chipFamily,'ESP32-S3');
  assert.equal(build.ota.path,s3.update);
  assert.equal(build.ota.md5,sumOf(app));
  app[80] = 1;
  assert.ok(matrixProblems(factory,app,'1.3.0').length);
  factory[12] = 0;
  assert.ok(matrixProblems(factory,factory.subarray(65536),'1.3.0').length);
});
