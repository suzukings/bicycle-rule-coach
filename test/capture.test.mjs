import test from 'node:test';
import assert from 'node:assert/strict';
import { openCamera } from '../src/capture.mjs';

function mockCamera(t, getUserMedia) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia } } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous);
    else delete globalThis.navigator;
  });
}

test('permission granted after cancellation releases the late stream before attaching it', async (t) => {
  let grant;
  let stopped = 0;
  mockCamera(t, () => new Promise((resolve) => { grant = resolve; }));
  const video = { srcObject: null, play() { assert.fail('A canceled request must not play'); } };
  const controller = new AbortController();
  const pending = openCamera(video, { signal: controller.signal });
  controller.abort();
  grant({ getTracks: () => [{ stop() { stopped += 1; } }] });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(stopped, 1);
  assert.equal(video.srcObject, null);
});

test('canceling during playback releases only the old stream', async (t) => {
  let played;
  let stopped = 0;
  const oldStream = { getTracks: () => [{ stop() { stopped += 1; } }] };
  const newStream = {};
  mockCamera(t, async () => oldStream);
  const video = {
    srcObject: null,
    play() { return new Promise((resolve) => { played = resolve; }); },
    pause() { assert.fail('The old request must not pause the newer preview'); },
  };
  const controller = new AbortController();
  const pending = openCamera(video, { signal: controller.signal });
  await Promise.resolve();
  assert.equal(video.srcObject, oldStream);
  controller.abort();
  video.srcObject = newStream;
  played();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(stopped, 1);
  assert.equal(video.srcObject, newStream);
});
