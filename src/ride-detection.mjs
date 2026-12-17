import { reviewSignalFrame } from './signal-review-adapter.mjs';

const targetMs = 1000;

export function inspectRideSignals(canvas, now = () => performance.now()) {
  const started = now();
  const context = canvas.getContext('2d');
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const signals = reviewSignalFrame(pixels);
  return { signals, elapsedMs: Math.max(0, now() - started) };
}

async function loadRideDetector() {
  const { createDetector } = await import('./vision.mjs?v=review-beta-20261217');
  return createDetector();
}

export function createRideDetection({ createDetector = loadRideDetector, now = () => performance.now() } = {}) {
  let loading;
  let detector;
  let detecting = false;
  let closed = false;
  let revision = 0;

  async function prepare() {
    if (closed) return false;
    const requestedRevision = revision;
    if (!detector && !loading) {
      loading = Promise.resolve().then(createDetector).then((instance) => {
        if (closed) instance.dispose();
        else detector = instance;
      }).finally(() => { loading = undefined; });
    }

    try {
      if (loading) await loading;
    } catch (error) {
      if (requestedRevision !== revision) return false;
      throw error;
    }
    return requestedRevision === revision && Boolean(detector);
  }

  async function detect(canvas) {
    if (closed) return { status: 'cancelled' };
    if (!detector) return { status: 'not-ready' };
    if (detecting) return { status: 'busy' };
    if (!(canvas?.width > 0 && canvas.height > 0)) throw new TypeError('A rendered frame is required');

    const requestedRevision = revision;
    detecting = true;
    const start = now();
    let detections;
    let cause;
    try {
      detections = await detector.detect(canvas);
    } catch (error) {
      cause = error;
    } finally {
      detecting = false;
      if (closed) {
        detector.dispose();
        detector = undefined;
      }
    }

    const elapsedMs = Math.max(0, now() - start);
    if (requestedRevision !== revision) return { status: 'cancelled' };
    if (!Array.isArray(detections)) {
      const failure = new Error('Frame detection failed');
      failure.cause = cause;
      failure.elapsedMs = elapsedMs;
      throw failure;
    }
    return { status: 'done', detections, elapsedMs, withinTarget: elapsedMs <= targetMs };
  }

  // Rendering may advance independently; a pending run keeps its lock until
  // it settles, even when its result is no longer relevant to the current view.
  function cancel() {
    revision += 1;
  }

  function dispose() {
    if (closed) return;
    closed = true;
    cancel();
    if (!detecting && detector) {
      detector.dispose();
      detector = undefined;
    }
  }

  return { prepare, detect, cancel, dispose, get backend(){return detector?.backend;} };
}
