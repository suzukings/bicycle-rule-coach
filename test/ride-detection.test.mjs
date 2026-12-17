import assert from 'node:assert/strict';
import test from 'node:test';
import { createRideDetection } from '../src/ride-detection.mjs';

const frame = { width: 384, height: 216 };

test('preparation is opt-in and shared, and the reported time measures every real frame', async () => {
  let modelLoads = 0;
  let detections = 0;
  let clock = 10;
  const candidate = { kind: 'signal', color: 'red', bbox: [33, 44, 24, 24] };
  const runner = createRideDetection({
    now: () => clock,
    async createDetector() {
      modelLoads += 1;
      clock += 4500;
      return {
        async detect(canvas) {
          assert.equal(canvas, frame);
          detections += 1;
          clock += detections === 1 ? 1000 : 1000.1;
          return [candidate];
        },
        dispose() {},
      };
    },
  });

  assert.deepEqual(await runner.detect(frame), { status: 'not-ready' });
  assert.equal(modelLoads, 0);
  assert.deepEqual(await Promise.all([runner.prepare(), runner.prepare()]), [true, true]);
  assert.equal(modelLoads, 1);
  assert.deepEqual(await runner.detect(frame), {
    status: 'done', detections: [candidate], elapsedMs: 1000, withinTarget: true,
  });
  const slow = await runner.detect(frame);
  assert.ok(slow.elapsedMs > 1000 && slow.elapsedMs < 1001);
  assert.equal(slow.withinTarget, false);
  assert.equal(detections, 2);
});

test('an analyzed empty frame differs from a failed frame and a missing image', async () => {
  let clock = 0;
  let fail = false;
  const error = new Error('GPU lost');
  const runner = createRideDetection({
    now: () => clock,
    createDetector: async () => ({
      async detect() {
        clock += 16;
        if (fail) throw error;
        return [];
      },
      dispose() {},
    }),
  });

  assert.equal(await runner.prepare(), true);
  assert.deepEqual(await runner.detect(frame), {
    status: 'done', detections: [], elapsedMs: 16, withinTarget: true,
  });
  await assert.rejects(runner.detect({ width: 384, height: 0 }), TypeError);
  fail = true;
  await assert.rejects(runner.detect(frame), (failure) => failure.cause === error && failure.elapsedMs === 16);
  fail = false;
  assert.equal((await runner.detect(frame)).status, 'done');
});

test('cancel discards old results while preventing concurrent analysis and retaining the loaded model', async () => {
  let finish;
  let runs = 0;
  let disposed = 0;
  const runner = createRideDetection({
    createDetector: async () => ({
      detect() {
        runs += 1;
        return runs === 1 ? new Promise((resolve) => { finish = resolve; }) : Promise.resolve([]);
      },
      dispose() { disposed += 1; },
    }),
  });

  assert.equal(await runner.prepare(), true);
  const pending = runner.detect(frame);
  runner.cancel();
  assert.deepEqual(await runner.detect(frame), { status: 'busy' });
  assert.equal(runs, 1);
  finish([{ kind: 'person' }]);
  assert.deepEqual(await pending, { status: 'cancelled' });
  assert.equal((await runner.detect(frame)).status, 'done');
  assert.equal(disposed, 0);
  runner.dispose();
  runner.dispose();
  assert.equal(disposed, 1);
});

test('disposal during inference fences off the result and releases this detector once', async () => {
  let finish;
  let disposed = 0;
  const runner = createRideDetection({
    createDetector: async () => ({
      detect: () => new Promise((resolve) => { finish = resolve; }),
      dispose() { disposed += 1; },
    }),
  });
  await runner.prepare();
  const pending = runner.detect(frame);
  runner.dispose();
  assert.equal(disposed, 0);
  assert.deepEqual(await runner.detect(frame), { status: 'cancelled' });
  finish([]);
  assert.deepEqual(await pending, { status: 'cancelled' });
  runner.dispose();
  assert.equal(disposed, 1);
});

test('disposal during loading releases a model that arrives after leaving the demo', async () => {
  let finish;
  let disposed = 0;
  const runner = createRideDetection({ createDetector: () => new Promise((resolve) => { finish = resolve; }) });
  const pending = runner.prepare();
  await Promise.resolve();
  runner.dispose();
  finish({ dispose() { disposed += 1; } });
  assert.equal(await pending, false);
  assert.equal(await runner.prepare(), false);
  assert.equal(disposed, 1);
});

test('only the current prepare request completes after switching modes during load', async () => {
  let finish;
  let attempts = 0;
  const runner = createRideDetection({
    createDetector() {
      attempts += 1;
      return new Promise((resolve) => { finish = resolve; });
    },
  });
  const previous = runner.prepare();
  runner.cancel();
  const current = runner.prepare();
  await Promise.resolve();
  finish({ dispose() {} });
  assert.deepEqual(await Promise.all([previous, current]), [false, true]);
  assert.equal(attempts, 1);
});

test('model load failures are observable and the next prepare can retry', async () => {
  const error = new Error('offline');
  let attempts = 0;
  const runner = createRideDetection({
    createDetector: async () => {
      if (++attempts === 1) throw error;
      return { dispose() {} };
    },
  });
  await assert.rejects(runner.prepare(), error);
  assert.equal(await runner.prepare(), true);
  assert.equal(attempts, 2);
});
