import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewSignalCandidates, reviewSignalCrop, reviewSignalFrame } from '../src/signal-review-adapter.mjs';

const lampColors = { red: [244, 46, 31], yellow: [244, 180, 31], green: [24, 212, 207] };

function makeFrame(width = 168, height = 68, background = [38, 40, 38]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < data.length; index += 4) {
    data.set([...background, 255], index);
  }
  return { data, width, height };
}

function circle(frame, cx, cy, radius, color) {
  for (let y = Math.max(0, cy - radius); y <= Math.min(frame.height - 1, cy + radius); y += 1) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(frame.width - 1, cx + radius); x += 1) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) {
        frame.data.set([...color, 255], (y * frame.width + x) * 4);
      }
    }
  }
}

function makeHousing(frame, x, y, lit, pitch = 22) {
  for (const [slot, color] of ['green', 'yellow', 'red'].entries()) {
    const cx = x + slot * pitch;
    circle(frame, cx, y, 10, [88, 88, 88]);
    circle(frame, cx, y, 8, color === lit ? lampColors[color] : [23, 25, 24]);
  }
}

for (const [color, rgb] of Object.entries(lampColors)) {
  test(`reads a rounded ${color} lamp with a dark casing`, () => {
    const frame = makeFrame(44, 26);
    circle(frame, 20, 12, 6, rgb);
    assert.deepEqual(reviewSignalCrop(frame), {
      color, multipleColors: false, multipleHeads: false,
    });
  });
}

test('a bright background, cut-off lamp, and white glare remain unknown', () => {
  assert.equal(reviewSignalCrop().color, 'unknown');
  const bright = makeFrame(32, 24, [245, 230, 214]);
  circle(bright, 16, 12, 6, lampColors.red);
  assert.equal(reviewSignalCrop(bright).color, 'unknown');

  const cut = makeFrame(32, 24);
  circle(cut, 4, 12, 6, lampColors.green);
  assert.equal(reviewSignalCrop(cut).color, 'unknown');

  const glare = makeFrame(32, 24);
  circle(glare, 16, 12, 6, [252, 252, 252]);
  assert.equal(reviewSignalCrop(glare).color, 'unknown');
});

test('two distinct lights in one bounding box remain ambiguous, even with the same color', () => {
  for (const right of ['red', 'green']) {
    const wide = makeFrame(58, 25);
    circle(wide, 16, 12, 6, lampColors.red);
    circle(wide, 42, 12, 6, lampColors[right]);
    assert.deepEqual(reviewSignalCrop(wide), {
      color: 'unknown', multipleColors: right !== 'red', multipleHeads: true,
    });
  }
});

test('frame backup recognizes two separate horizontal housings without choosing one', () => {
  const frame = makeFrame();
  makeHousing(frame, 22, 30, 'red');
  makeHousing(frame, 101, 40, 'green');
  const lamps = reviewSignalFrame(frame);
  assert.deepEqual(lamps.map(({ color }) => color), ['red', 'green']);
  assert.ok(lamps[0].bbox[0] + lamps[0].bbox[2] < lamps[1].bbox[0]);
  assert.deepEqual(reviewSignalCandidates(lamps), {
    color: 'unknown', ambiguous: true, conflicting: true, count: 2,
  });
});

test('frame backup cannot turn a lone glowing spot into a horizontal head', () => {
  const frame = makeFrame();
  circle(frame, 70, 30, 8, lampColors.red);
  assert.deepEqual(reviewSignalFrame(frame), []);
});

test('summary shows only the observed color and never chooses among different heads', () => {
  const first = { kind: 'signal', color: 'yellow' };
  const pedestrian = { kind: 'person' };
  assert.deepEqual(reviewSignalCandidates([first, pedestrian]), {
    color: 'yellow', ambiguous: false, conflicting: false, count: 1,
  });
  assert.deepEqual(reviewSignalCandidates([first, { kind: 'signal', color: 'unknown' }]), {
    color: 'unknown', ambiguous: true, conflicting: false, count: 2,
  });
  assert.deepEqual(reviewSignalCandidates([{ ...first, multipleColors: true }]), {
    color: 'unknown', ambiguous: true, conflicting: true, count: 1,
  });
});
