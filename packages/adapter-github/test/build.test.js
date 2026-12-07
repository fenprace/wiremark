// @ts-check
// Guards the shipped bundle config (scripts/build.mjs): the content script
// must bundle core for the browser, and both wrappers must target the same pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { build } from 'esbuild';

import { BUILD_OPTIONS, MATCHES, manifest, userscriptBanner } from '../scripts/build.mjs';

test('content script bundles core for the browser', async () => {
  const result = await build({ ...BUILD_OPTIONS, write: false, logLevel: 'silent' });
  assert.equal(result.errors.length, 0);
  assert.match(result.outputFiles[0].text, /wiremark-gh/);
});

test('extension and userscript run on the same pages', () => {
  const [script] = manifest().content_scripts;
  assert.deepEqual(script.matches, MATCHES);
  for (const match of MATCHES) assert.ok(userscriptBanner().includes(`// @match        ${match}`));
});
