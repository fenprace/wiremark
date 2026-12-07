// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveTheme } from '../src/theme.js';

test('explicit GitHub color mode wins over the OS preference', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('auto or missing color mode follows the OS preference', () => {
  assert.equal(resolveTheme('auto', true), 'dark');
  assert.equal(resolveTheme('auto', false), 'light');
  assert.equal(resolveTheme(undefined, true), 'dark');
});
