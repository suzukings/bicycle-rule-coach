import { findBlueSignCandidates } from './road-evidence.mjs';
import { reviewSignalCandidates, reviewSignalCrop, reviewSignalFrame } from './signal-review-adapter.mjs';

const scripts = [
  {
    global: 'tf',
    ready: (library) => typeof library?.ready === 'function',
    url: 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
    integrity: 'sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre',
  },
  {
    global: 'cocoSsd',
    ready: (library) => typeof library?.load === 'function',
    url: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js',
    integrity: 'sha384-7qLdgfEQyO9ZQi9ArRHigK+IBto4XPk468jAqc+fnsXaZIcMAhQeLwzggRK7aESl',
  },
];

const modelUrl = 'https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json';
const wasmPath = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm@4.22.0/dist/';

// On CPU-only devices the JS kernels can block the player for several seconds.
// Keep the existing GPU path and fall back to JS if WASM cannot initialize.
async function accelerateCPU() {
  const tf = globalThis.tf;
  if (tf.getBackend() !== 'cpu' || typeof WebAssembly === 'undefined') return;
  try {
    await loadScript({
      global: 'tf',
      ready: library => typeof library?.wasm?.setWasmPaths === 'function',
      url: wasmPath + 'tf-backend-wasm.min.js',
      integrity: 'sha384-8zJmraBl5B7v26aoZux6x4HhlWKyW2wD1RVC4LUkQxHS99ATPEvmsTL6D44t0Acv',
    });
    tf.wasm.setWasmPaths(wasmPath);
    if (await tf.setBackend('wasm')) return;
  } catch {
    // The optional binary can be blocked by network policy or an old browser.
  }
  await tf.setBackend('cpu');
}
const minimumScores = { person: 0.55, bicycle: 0.55, vehicle: 0.55, signal: 0.65 };
const kinds = new Map([
  ['person', 'person'], ['bicycle', 'bicycle'], ['car', 'vehicle'], ['truck', 'vehicle'],
  ['bus', 'vehicle'], ['motorcycle', 'vehicle'], ['traffic light', 'signal'],
]);
const colors = ['unknown', 'red', 'yellow', 'green'];
let libraryLoad;

function loadScript({ global, ready, url, integrity }) {
  if (ready(globalThis[global])) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => finish(false), 20000);

    function finish(loaded) {
      clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      if (loaded && ready(globalThis[global])) {
        resolve();
      } else {
        script.remove();
        reject(new Error(`${global} の読み込みに失敗しました`));
      }
    }

    script.crossOrigin = 'anonymous';
    script.integrity = integrity;
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    script.src = url;
    document.head.append(script);
  });
}

function loadLibraries() {
  if (!libraryLoad) {
    libraryLoad = loadScript(scripts[0])
      .then(() => globalThis.tf.ready())
      .then(accelerateCPU)
      .then(() => loadScript(scripts[1]))
      .catch((error) => {
        libraryLoad = null;
        throw error;
      });
  }
  return libraryLoad;
}

function lampPixel(red, green, blue, alpha) {
  if (alpha < 240) return 0;
  if (red >= 155 && green < red * 0.64 && blue < red * 0.70) return 1;
  if (green >= 145 && red >= green * 0.84 && red <= green * 1.50 && blue < green * 0.62) return 2;
  if (green >= 125 && red < green * 0.65 && blue <= green * 1.24) return 3;
  return 0;
}

// A compact, saturated cluster can be a lamp. Conflicting colors and crops
// dominated by one color are left unknown. This only analyzes the crop.
export function classifySignal({ data, width, height }) {
  const size = width * height;
  if (width < 6 || height < 6 || size > 65536 || data?.length !== size * 4) return 'unknown';

  const labels = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) {
    const pixel = i * 4;
    labels[i] = lampPixel(data[pixel], data[pixel + 1], data[pixel + 2], data[pixel + 3]);
  }

  const largest = [0, 0, 0, 0];
  const queue = new Int32Array(size);
  for (let i = 0; i < size; i += 1) {
    const label = labels[i];
    if (!label) continue;

    let count = 1;
    let left = width;
    let right = 0;
    let top = height;
    let bottom = 0;
    queue[0] = i;
    labels[i] = 0;

    function visit(index) {
      if (labels[index] !== label) return;
      labels[index] = 0;
      queue[count] = index;
      count += 1;
    }

    for (let next = 0; next < count; next += 1) {
      const pixel = queue[next];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x > 0) visit(pixel - 1);
      if (x < width - 1) visit(pixel + 1);
      if (pixel >= width) visit(pixel - width);
      if (pixel < size - width) visit(pixel + width);
    }
    const spanX = right - left + 1;
    const spanY = bottom - top + 1;
    const shortSide = Math.min(spanX, spanY);
    const longSide = Math.max(spanX, spanY);
    if (shortSide >= 2 && longSide <= shortSide * 2.5 && count >= spanX * spanY * 0.33) {
      largest[label] = Math.max(largest[label], count);
    }
  }

  const minimumCluster = Math.max(5, Math.ceil(size * 0.012));
  const candidates = [1, 2, 3].filter((label) => largest[label] >= minimumCluster);
  if (candidates.length !== 1 || largest[candidates[0]] > size * 0.42) return 'unknown';
  return colors[candidates[0]];
}

function cropBounds(box, frame) {
  if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) return null;
  const [x, y, width, height] = box;
  const left = Math.max(0, Math.floor(x));
  const top = Math.max(0, Math.floor(y));
  const right = Math.min(frame.width, Math.ceil(x + width));
  const bottom = Math.min(frame.height, Math.ceil(y + height));
  if (right <= left || bottom <= top) return null;
  return [left, top, right - left, bottom - top];
}

function overlapWithSmallerBox(first, second) {
  const [ax, ay, aw, ah] = first;
  const [bx, by, bw, bh] = second;
  const width = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
  const height = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  return width * height / Math.min(aw * ah, bw * bh);
}

export async function createDetector() {
  await loadLibraries();
  const frame = document.createElement('canvas');
  const context = frame.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('画像の解析を開始できませんでした');
  const model = await globalThis.cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl });
  const near = document.createElement('canvas');
  const nearContext = near.getContext('2d');
  let activeAnalysis;
  let closed = false;

  async function analyze(source) {
    const width = source.videoWidth ?? source.width;
    const height = source.videoHeight ?? source.height;
    if (!width || !height) return [];

    const scale = Math.min(1, 640 / Math.max(width, height));
    const frameWidth = Math.max(1, Math.round(width * scale));
    const frameHeight = Math.max(1, Math.round(height * scale));
    if (frame.width !== frameWidth) frame.width = frameWidth;
    if (frame.height !== frameHeight) frame.height = frameHeight;
    context.drawImage(source, 0, 0, frame.width, frame.height);

    const start = performance.now();
    const predictions = await model.detect(frame, 30, minimumScores.person);
    if (closed) return [];

    // Check the entire view first. With spare compute, look for smaller
    // people and cycles on the near left and around the left third of the
    // view. Skip these optional passes on slow / data-saving devices.
    if (nearContext && frameWidth >= 360 && frameWidth > frameHeight &&
        !globalThis.navigator?.connection?.saveData) {
      const half = Math.round(frameWidth / 2);
      const side = Math.min(Math.round(frameWidth / 3), frameHeight);
      const regions = [
        [0, half, Math.min(frameHeight, Math.round(half * 5 / 6))],
        [Math.round(frameWidth / 3 - side / 2), side, side],
      ];
      for (const [left, w, h] of regions) {
        const nearby = predictions.some(p => ['person', 'bicycle'].includes(p.class)
          && p.bbox[0] < frameWidth / 2 && p.bbox[3] >= frameHeight / 5);
        if (nearby || performance.now() - start >= 380) break;
        const top = frameHeight - h;
        near.width = w;
        near.height = h;
        nearContext.drawImage(frame, left, top, w, h, 0, 0, w, h);
        let closer;
        try {
          closer = await model.detect(near, 15, minimumScores.person);
        } catch {
          // Keep the full-frame result if an optional crop cannot run.
          break;
        }
        if (closed) return [];
        for (const {bbox, score, class: name} of closer) {
          if (!['person', 'bicycle'].includes(name)) continue;
          const clipped = cropBounds(bbox, near);
          if (!clipped) continue;
          clipped[0] += left;
          clipped[1] += top;
          if (predictions.some(p => p.class === name && overlapWithSmallerBox(p.bbox, clipped) >= 0.5)) continue;
          predictions.push({class: name, score, bbox: clipped});
        }
      }
    }

    const scaleX = width / frame.width;
    const scaleY = height / frame.height;
    const toSourceBox = ([x, y, boxWidth, boxHeight]) => [x * scaleX, y * scaleY, boxWidth * scaleX, boxHeight * scaleY];
    const detections = [];
    const signalHeads = [];
    for (const prediction of predictions) {
      const kind = kinds.get(prediction.class);
      if (!kind || prediction.score < minimumScores[kind]) continue;
      const box = cropBounds(prediction.bbox, frame);
      if (!box) continue;

      const result = { kind, score: prediction.score, bbox: toSourceBox(box) };
      if (kind === 'signal') {
        const { color, multipleColors, multipleHeads } = reviewSignalCrop(context.getImageData(...box));
        result.color = color;
        result.multipleColors = multipleColors;
        result.multipleHeads = multipleHeads;
        signalHeads.push(result);
      }
      detections.push(result);
    }

    const imageData = context.getImageData(0, 0, frame.width, frame.height);
    for (const observed of reviewSignalFrame(imageData)) {
      const box = cropBounds(observed.bbox, frame);
      if (!box) continue;
      const bbox = toSourceBox(box);
      const overlapping = signalHeads.filter(signal => overlapWithSmallerBox(signal.bbox, bbox) >= 0.5);
      if (overlapping.length) {
        for (const signal of overlapping) {
          if (observed.multipleHeads) {
            signal.multipleHeads = true;
            signal.color = 'unknown';
          }
          if (observed.multipleColors) signal.multipleColors = true;
          if (signal.color !== 'unknown' && observed.color !== 'unknown' && signal.color !== observed.color) {
            signal.color = 'unknown';
            signal.multipleColors = true;
          }
        }
        continue;
      }
      const signal = { ...observed, bbox };
      signalHeads.push(signal);
      detections.push(signal);
    }

    if (signalHeads.length) {
      // A frame can show heads for different directions. Each color stays
      // attached to its own box, with unresolved applicability across heads.
      const { ambiguous, conflicting } = reviewSignalCandidates(signalHeads);
      const signalContext = conflicting ? 'conflicting' : ambiguous ? 'multiple' : 'single';
      for (const signal of signalHeads) signal.signalContext = signalContext;
    }

    const signBoxes = findBlueSignCandidates(imageData);
    for (const { x, y, width: boxWidth, height: boxHeight } of signBoxes) {
      detections.push({ kind: 'sign', cue: 'round-blue', bbox: toSourceBox([x, y, boxWidth, boxHeight]) });
    }
    return detections;
  }

  return {
    async detect(source) {
      if (closed) return [];
      if (activeAnalysis) return activeAnalysis;
      activeAnalysis = analyze(source);
      try {
        return await activeAnalysis;
      } finally {
        activeAnalysis = null;
      }
    },
    dispose() {
      if (closed) return;
      closed = true;
      if (activeAnalysis) {
        void activeAnalysis.then(() => model.dispose(), () => model.dispose());
      } else {
        model.dispose();
      }
    },
  };
}
