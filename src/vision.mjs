import { findBlueSignCandidates } from './road-evidence.mjs';
import { reviewSignalCandidates, reviewSignalCrop, reviewSignalFrame } from './signal-review-adapter.mjs';

import {openObjects} from './objects.mjs';
const colors = ['unknown','red','yellow','green'];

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

export async function createDetector({eco=true}={}) {
  const scratch = document.createElement('canvas');
  const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
  if (!scratchCtx) throw new Error('画像の解析を開始できませんでした');
  const model = await openObjects(eco);
  let activeAnalysis;
  let closed = false;

  async function analyze(source) {
    const width = source.videoWidth ?? source.width;
    const height = source.videoHeight ?? source.height;
    if (!width || !height) return [];

    const scale = Math.min(1, 640 / Math.max(width, height));
    const frameWidth = Math.max(1, Math.round(width * scale));
    const frameHeight = Math.max(1, Math.round(height * scale));
    // A caller-owned frozen analysis canvas is already at model resolution.
    // Video and WebGL sources still get an immutable 2D copy.
    const direct=width===frameWidth && height===frameHeight && source.getContext?.('2d');
    const context=direct||scratchCtx, frame=direct?source:scratch;
    if(!direct){
      if(frame.width!==frameWidth)frame.width=frameWidth;
      if(frame.height!==frameHeight)frame.height=frameHeight;
      context.drawImage(source,0,0,frame.width,frame.height);
    }
    const inference=model.detect(frame);
    // Run the independent sign and light scanners while the worker is busy.
    const imageData=context.getImageData(0,0,frame.width,frame.height);
    const observedSignals=reviewSignalFrame(imageData);
    const signBoxes=findBlueSignCandidates(imageData);
    const predictions=await inference;
    if(closed)return [];

    const scaleX = width / frame.width;
    const scaleY = height / frame.height;
    const toSourceBox = ([x, y, boxWidth, boxHeight]) => [x * scaleX, y * scaleY, boxWidth * scaleX, boxHeight * scaleY];
    const detections = [];
    const signalHeads = [];
    for (const prediction of predictions) {
      const kind = prediction.kind;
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

    for (const observed of observedSignals) {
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


    for (const { x, y, width: boxWidth, height: boxHeight } of signBoxes) {
      detections.push({ kind: 'sign', cue: 'round-blue', bbox: toSourceBox([x, y, boxWidth, boxHeight]) });
    }
    return detections;
  }

  return {
    backend:model.backend,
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
      model.dispose();
    },
  };
}
