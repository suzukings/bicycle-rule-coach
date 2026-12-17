import assert from 'node:assert/strict';
import test from 'node:test';
import { canCompressClip, compressClip } from '../src/clip-compression.mjs';

function mockBrowser(t, { width = 640, height = 360, duration = 4, empty = false, rejectMP4 = false } = {}) {
  const events = {
    removed: false, revoked: false, loaded: false, releaseCount: 0, encoderStops: 0,
  };
  const track = { stop() { events.releaseCount += 1; } };
  class FakeCanvas {
    getContext() { return { drawImage() {} }; }
    captureStream(rate) {
      events.output = [this.width, this.height, rate];
      return { getTracks: () => [track] };
    }
  }
  class FakeVideo extends EventTarget {
    constructor() {
      super();
      this.style = {};
      this.currentTime = 0;
      this.videoWidth = width;
      this.videoHeight = height;
      this.duration = duration;
    }
    setAttribute() {}
    removeAttribute() {}
    set src(value) {
      events.sourceURL = value;
      queueMicrotask(() => this.dispatchEvent(new Event('loadeddata')));
    }
    pause() {}
    load() { events.loaded = true; }
    remove() { events.removed = true; }
    play() {
      queueMicrotask(() => this.dispatchEvent(new Event('ended')));
      return Promise.resolve();
    }
  }
  class FakeRecorder extends EventTarget {
    static isTypeSupported() { return true; }
    constructor(stream, options) {
      super();
      if (rejectMP4 && options.mimeType === 'video/mp4') throw new Error('Unsupported fixture encoder');
      this.mimeType = options.mimeType;
      this.state = 'inactive';
      events.options = options;
    }
    start() { this.state = 'recording'; }
    stop() {
      events.encoderStops += 1;
      this.state = 'inactive';
      queueMicrotask(() => {
        const chunk = new Event('dataavailable');
        chunk.data = new Blob(empty ? [] : ['encoded'], { type: this.mimeType });
        this.dispatchEvent(chunk);
        this.dispatchEvent(new Event('stop'));
      });
    }
  }
  const documentFixture = Object.assign(new EventTarget(), {
    body: { append(video) { events.appended = video; } },
    createElement: (name) => (name === 'video' ? new FakeVideo() : new FakeCanvas()),
    hidden: false,
  });
  const browser = {
    document: documentFixture,
    window: new EventTarget(),
    HTMLCanvasElement: FakeCanvas,
    MediaRecorder: FakeRecorder,
    requestAnimationFrame: (callback) => setTimeout(() => callback(performance.now()), 1),
    cancelAnimationFrame: clearTimeout,
    URL: {
      createObjectURL: () => 'blob:original-fixture',
      revokeObjectURL(url) { events.revoked = url; },
    },
  };
  for (const [key, value] of Object.entries(browser)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  return events;
}

test('downscales portrait footage and falls back to WebM while retaining the original', async (t) => {
  const events = mockBrowser(t, { width: 360, height: 640, duration: Infinity, rejectMP4: true });
  const original = new Blob(['the original recording'], { type: 'video/webm' });
  const progress = [];
  assert.equal(canCompressClip(), true);
  const result = await compressClip(original, { durationSeconds: 4, onProgress: (value) => progress.push(value) });
  assert.deepEqual(events.output, [270, 480, 12]);
  assert.equal(events.options.videoBitsPerSecond, 320_000);
  assert.equal(result.width, 270);
  assert.equal(result.height, 480);
  assert.equal(result.extension, 'webm');
  assert.equal(await result.blob.text(), 'encoded');
  assert.equal(await original.text(), 'the original recording');
  assert.deepEqual(progress, [0, 1]);
  assert.equal(events.releaseCount, 1);
  assert.equal(events.revoked, 'blob:original-fixture');
  assert.equal(events.removed, true);
});

test('keeps small even dimensions and rejects an empty encoder result', async (t) => {
  const events = mockBrowser(t, { width: 161, height: 91, empty: true });
  const original = new Blob(['original'], { type: 'video/mp4' });
  await assert.rejects(compressClip(original), { code: 'encode-failed' });
  assert.deepEqual(events.output, [160, 90, 12]);
  assert.equal(events.releaseCount, 1);
  assert.equal(events.revoked, 'blob:original-fixture');
});

test('aborting after the encoder opens releases its track and the original video URL', async (t) => {
  const events = mockBrowser(t);
  const controller = new AbortController();
  const original = new Blob(['original'], { type: 'video/mp4' });
  const compression = compressClip(original, {
    signal: controller.signal,
    onProgress: () => controller.abort(),
  });
  await assert.rejects(compression, { name: 'AbortError' });
  assert.equal(events.encoderStops, 1);
  assert.equal(events.releaseCount, 1);
  assert.equal(events.revoked, 'blob:original-fixture');
  assert.equal(events.removed, true);
});

test('rejects long input before opening an encoder', async (t) => {
  const events = mockBrowser(t, { duration: 130 });
  await assert.rejects(compressClip(new Blob(['original'])), { code: 'too-long' });
  assert.equal(events.output, undefined);
  assert.equal(events.revoked, 'blob:original-fixture');
});
