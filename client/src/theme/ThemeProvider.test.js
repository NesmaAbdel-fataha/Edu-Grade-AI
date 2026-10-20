import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveInitialTheme } from './theme.js';

test('an explicit light or dark preference takes precedence over the system theme', () => {
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme('dark', false), 'dark');
});

test('the system preference is used when no explicit theme has been saved', () => {
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
});
