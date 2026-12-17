import test from 'node:test';
import assert from 'node:assert/strict';
import { hasLowLight, recordingLightSupported, setRecordingLight } from '../src/recording-light.mjs';

function sampleFrame(pixel) {
  const width = 120;
  const height = 80;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set(pixel(x, y), (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

test('darkness requires both a dark majority and a substantially very-dark region', () => {
  assert.equal(hasLowLight(sampleFrame(() => [14, 18, 22, 255])), true);
  assert.equal(hasLowLight(sampleFrame(() => [100, 110, 120, 255])), false);
  assert.equal(hasLowLight(sampleFrame(() => [31, 31, 31, 255])), false);
  assert.equal(hasLowLight(sampleFrame((x) => x < 60 ? [14, 18, 22, 255] : [90, 100, 110, 255])), false);
});

test('a bright skyline or small light source does not hide a dark road region', () => {
  const scene = sampleFrame((x, y) => (
    y < 24 || (x > 56 && x < 63 && y > 40 && y < 46) ? [240, 240, 240, 255] : [14, 18, 22, 255]
  ));
  assert.equal(hasLowLight(scene), true);
});

test('invalid, transparent and incomplete frames have no brightness result', () => {
  assert.equal(hasLowLight(undefined), null);
  assert.equal(hasLowLight({ width: 120, height: 80, data: new Uint8ClampedArray(8) }), null);
  assert.equal(hasLowLight(sampleFrame(() => [0, 0, 0, 0])), null);
  const partial = sampleFrame((x) => x < 60 ? [0, 0, 0, 255] : [0, 0, 0, 0]);
  assert.equal(hasLowLight(partial), null);
});

test('torch control is explicit and preserves existing non-torch camera settings', async () => {
  let settings = { torch: false };
  let constraints = { width: { ideal: 640 }, frameRate: { ideal: 15 }, torch: false, advanced: [{ focusDistance: 1, torch: false }] };
  const applied = [];
  const stream = {
    getVideoTracks: () => [{
      getCapabilities: () => ({ torch: true }),
      getConstraints: () => constraints,
      getSettings: () => settings,
      applyConstraints: async (next) => {
        applied.push(next);
        constraints = next;
        settings = { torch: next.advanced[next.advanced.length - 1].torch };
      },
    }],
  };
  assert.equal(recordingLightSupported(stream), true);
  assert.equal(applied.length, 0);
  assert.equal(await setRecordingLight(stream, 'false'), false);
  assert.equal(applied.length, 0);
  assert.equal(await setRecordingLight(stream, true), true);
  assert.equal(await setRecordingLight(stream, false), true);
  assert.deepEqual(applied, [true, false].map((torch) => ({
    width: { ideal: 640 },
    frameRate: { ideal: 15 },
    advanced: [{ focusDistance: 1 }, { torch }],
  })));
});

test('unsupported, rejected and unconfirmed settings return failure without throwing', async () => {
  const streamWith = (track) => ({ getVideoTracks: () => [track] });
  const unsupported = streamWith({ getCapabilities: () => ({ torch: false }) });
  const rejection = streamWith({
    getCapabilities: () => ({ torch: true }),
    applyConstraints: async () => { throw new Error('constraint rejected'); },
  });
  const ignored = streamWith({
    getCapabilities: () => ({ torch: true }),
    applyConstraints: async () => {},
    getSettings: () => ({ torch: false }),
  });
  const old = streamWith({ applyConstraints: async () => {} });
  const ended = streamWith({ readyState: 'ended', getCapabilities: () => ({ torch: true }), applyConstraints: async () => {} });
  const throws = streamWith({
    getCapabilities: () => { throw new Error('capabilities failed'); },
    applyConstraints: async () => {},
  });
  for (const stream of [unsupported, old, ended, throws, undefined]) {
    assert.equal(recordingLightSupported(stream), false);
    assert.equal(await setRecordingLight(stream, true), false);
  }
  assert.equal(await setRecordingLight(rejection, true), false);
  assert.equal(await setRecordingLight(ignored, true), false);
});

test('a browser may apply a supported torch constraint without exposing its resulting setting', async () => {
  const stream = {
    getVideoTracks: () => [{
      getCapabilities: () => ({ torch: true }),
      applyConstraints: async () => {},
      getSettings: () => ({}),
    }],
  };
  assert.equal(await setRecordingLight(stream, true), true);
});
