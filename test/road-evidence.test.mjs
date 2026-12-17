import test from 'node:test';
import assert from 'node:assert/strict';
import { findBlueSignCandidates } from '../src/road-evidence.mjs';

const signBlue = [15, 84, 207, 255];
const paint = (image, x, y, color) => image.data.set(color, (y * image.width + x) * 4);

function scene() {
  const width = 96;
  const height = 72;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([134, 141, 147, 255], i);
  return { data, width, height };
}

test('finds a blue disc with a white center mark for manual sign review', () => {
  const image = scene();
  for (let y = 9; y <= 31; y += 1) {
    for (let x = 52; x <= 74; x += 1) {
      if ((x - 63) ** 2 + (y - 20) ** 2 > 11 ** 2) continue;
      paint(image, x, y, Math.abs(x - 63) <= 2 && Math.abs(y - 20) <= 4 ? [250, 250, 250, 255] : signBlue);
    }
  }
  assert.deepEqual(findBlueSignCandidates(image), [{ x: 52, y: 9, width: 23, height: 23 }]);
});

test('returns no candidate for an empty scene', () => {
  assert.deepEqual(findBlueSignCandidates(scene()), []);
});

test('rejects blue square borders, rectangular signs, and a frame-spanning background', () => {
  const image = scene();
  for (let y = 10; y < 30; y += 1) {
    for (let x = 10; x < 30; x += 1) {
      if (x < 14 || x >= 26 || y < 14 || y >= 26) paint(image, x, y, signBlue);
    }
    for (let x = 48; x < 84; x += 1) paint(image, x, y, signBlue);
  }
  for (let y = 60; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) paint(image, x, y, signBlue);
  }
  assert.deepEqual(findBlueSignCandidates(image), []);
});
