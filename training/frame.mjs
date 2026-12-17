// Both the player and the offline QA runner pass a paused video or a canvas.
// Only pixels and detector output enter this analysis. Output uses 640 x 360.
import { inspectRideSignals } from '../src/ride-detection.mjs';
import { reviewSignalCandidates } from '../src/signal-review-adapter.mjs';

function canvas2d(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable');
  return ctx;
}

function overlap([x, y, w, h], [u, v, a, b]) {
  const width = Math.max(0, Math.min(x+w, u+a) - Math.max(x, u));
  const height = Math.max(0, Math.min(y+h, v+b) - Math.max(y, v));
  return width * height >= 0.5 * Math.min(w*h, a*b);
}

export async function analyzeFrame(detector, video) {
  const start = performance.now();
  const full = canvas2d(1280, 720);
  full.drawImage(video, 0, 0, 1280, 720);
  // Ignore title chips and both caption rows. Keep the upper centre visible.
  full.fillStyle = '#777';
  full.fillRect(0, 0, 300, 85);
  full.fillRect(1000, 0, 280, 87);
  full.fillRect(0, 600, 1280, 120);

  const reduced = canvas2d(640, 360);
  reduced.drawImage(full.canvas, 0, 0, 640, 360);
  // Small overhead lamps can fall below the diameter threshold when scaled.
  // Keep the original pixel density and respect the signal scanner pixel cap.
  const upper = canvas2d(1280, 310);
  upper.drawImage(full.canvas, 0, 0);
  const native = inspectRideSignals(upper.canvas);
  const result = await detector.detect(reduced.canvas);
  if (result.status !== 'done') return result;
  const detections = result.detections.map(d => ({ ...d }));
  for (const signal of native.signals) {
    const bbox = signal.bbox.map(n => n / 2);
    const found = detections.filter(d => d.kind === 'signal' && overlap(d.bbox, bbox));
    if (!found.length) {
      detections.push({ ...signal, bbox });
      continue;
    }
    for (const d of found) {
      const conflict = d.color !== 'unknown' && signal.color !== 'unknown' && d.color !== signal.color;
      d.multipleHeads = Boolean(d.multipleHeads || signal.multipleHeads);
      d.multipleColors = Boolean(d.multipleColors || signal.multipleColors || conflict);
      if (d.multipleHeads || d.multipleColors) d.color = 'unknown';
      else if (d.color === 'unknown') d.color = signal.color;
    }
  }
  const signals = detections.filter(d => d.kind === 'signal');
  const { conflicting, ambiguous } = reviewSignalCandidates(signals);
  for (const signal of signals) {
    signal.signalContext = conflicting ? 'conflicting' : ambiguous ? 'multiple' : 'single';
  }
  const elapsedMs = performance.now() - start;
  return { status: 'done', detections, elapsedMs, withinTarget: elapsedMs <= 1000 };
}
