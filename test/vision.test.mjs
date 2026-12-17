import assert from 'node:assert/strict';
import test from 'node:test';
import { classifySignal } from '../src/vision.mjs';

function createCrop(width = 32, height = 20) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data.set([32, 34, 33, 255], i);
  }
  return { data, width, height };
}

function paint(crop, left, top, width, height, [red, green, blue]) {
  for (let y = top; y < top + height; y += 1) {
    for (let x = left; x < left + width; x += 1) {
      crop.data.set([red, green, blue, 255], (y * crop.width + x) * 4);
    }
  }
}

for (const [expected, rgb] of [
  ['red', [244, 46, 31]],
  ['yellow', [244, 180, 31]],
  ['green', [24, 212, 207]],
]) {
  test(`classifies a clear ${expected} lamp in a traffic-light crop`, () => {
    const crop = createCrop();
    paint(crop, 9, 7, 5, 5, rgb);
    assert.equal(classifySignal(crop), expected);
  });
}

test('holds mixed colors and diffuse color as unknown', () => {
  const crop = createCrop();
  paint(crop, 2, 7, 5, 5, [250, 0, 0]);
  paint(crop, 20, 7, 5, 5, [0, 230, 220]);
  assert.equal(classifySignal(crop), 'unknown');

  paint(crop, 0, 0, crop.width, crop.height, [0, 230, 220]);
  assert.equal(classifySignal(crop), 'unknown');
});

test('ignores small frames, isolated pixels, narrow streaks, and white glare', () => {
  assert.equal(classifySignal(createCrop(5, 5)), 'unknown');
  const crop = createCrop();
  for (let x = 0; x < crop.width; x += 2) paint(crop, x, 10, 1, 1, [250, 0, 0]);
  paint(crop, 6, 3, 4, 4, [250, 250, 250]);
  paint(crop, 1, 15, 20, 2, [0, 230, 220]);
  assert.equal(classifySignal(crop), 'unknown');
});
