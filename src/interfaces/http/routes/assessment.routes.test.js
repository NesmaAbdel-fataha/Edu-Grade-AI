import assert from 'node:assert/strict';
import test from 'node:test';
import router from './assessment.routes.js';

const registered = router.stack
  .filter((layer) => layer.route)
  .map((layer) => ({ path: layer.route.path, methods: Object.keys(layer.route.methods) }));

const isRegistered = (method, path) =>
  registered.some((route) => route.path === path && route.methods.includes(method));

// The client uploads straight to storage through these paths. A port that drops
// them breaks every client still running a cached bundle, so keep them pinned.
test('exam paper direct-to-storage upload routes are registered', () => {
  assert.ok(isRegistered('post', '/:id/exam-papers/direct-upload-url'));
  assert.ok(isRegistered('post', '/:id/exam-papers/confirm-direct-upload'));
});

test('answer key direct-to-storage upload routes are registered', () => {
  assert.ok(isRegistered('post', '/:id/answer-keys/direct-upload-url'));
  assert.ok(isRegistered('post', '/:id/answer-keys/confirm-direct-upload'));
});

test('multipart upload routes stay available as the fallback', () => {
  assert.ok(isRegistered('post', '/:id/exam-papers'));
  assert.ok(isRegistered('post', '/:id/answer-keys'));
});
