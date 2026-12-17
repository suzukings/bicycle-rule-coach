// SPDX-License-Identifier: MIT
// Portions adapted from Signal Review:
// https://github.com/suzukings/signal-review/tree/884a3cf544b467967ecab4e90d4e4fd1d02f175c
// Copyright (c) 2026 suzukingdom (to the extent of any copyright held).
// Distributed under the MIT license terms in the project LICENSE.

const colors = ['unknown', 'red', 'yellow', 'green'];
const rays = Array.from({ length: 24 }, (_, index) => {
  const angle = index * Math.PI / 12;
  return [Math.cos(angle), Math.sin(angle)];
});

// Hue bands from Signal Review. White glare and desaturated pixels are
// excluded before checking the shape and the surrounding casing.
function classifyHue(red, green, blue) {
  const high = Math.max(red, green, blue);
  const spread = high - Math.min(red, green, blue);
  if (high < 96 || spread < 42 || spread < high * 0.285) return 0;
  const hue = high === red ? 60 * (green - blue) / spread
    : high === green ? 120 + 60 * (blue - red) / spread
      : 240 + 60 * (red - green) / spread;
  if ((hue >= -26 && hue <= 19) || hue >= 334) return 1;
  if (hue >= 28 && hue <= 65) return 2;
  if (hue >= 97 && hue <= 192 && green > red * 1.2) return 3;
  return 0;
}

function pixelLuma(data, index) {
  return data[index] * 0.27 + data[index + 1] * 0.59 + data[index + 2] * 0.14;
}

function casingDarkness(data, width, height, cx, cy, spanX, spanY, brightness) {
  let dark = 0;
  let samples = 0;
  for (const [dx, dy] of rays) {
    const x = Math.round(cx + 0.68 * spanX * dx);
    const y = Math.round(cy + 0.68 * spanY * dy);
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const index = 4 * (y * width + x);
    if (data[index + 3] < 220) continue;
    samples += 1;
    if (pixelLuma(data, index) < Math.min(144, brightness * 0.62)) dark += 1;
  }
  return samples >= 12 ? dark / samples : 0;
}

function findLamps(image, maxPixels, minimumDiameter, minimumDarkness) {
  const { data, width, height } = image ?? {};
  const size = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
    width < 6 || height < 6 || size > maxPixels || data?.length !== size * 4) return [];

  const labels = new Uint8Array(size);
  const queue = new Int32Array(size);
  for (let index = 0; index < size; index += 1) {
    const pixel = index * 4;
    if (data[pixel + 3] >= 240) labels[index] = classifyHue(data[pixel], data[pixel + 1], data[pixel + 2]);
  }

  const lamps = [];
  for (let start = 0; start < size; start += 1) {
    const hue = labels[start];
    if (!hue) continue;
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;
    let brightness = 0;
    let count = 1;
    queue[0] = start;
    labels[start] = 0;

    // Eight-neighbor components preserve the corners of small round lamps.
    for (let current = 0; current < count; current += 1) {
      const index = queue[current];
      const y = Math.floor(index / width);
      const x = index - y * width;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      const pixel = index * 4;
      brightness += Math.max(data[pixel], data[pixel + 1], data[pixel + 2]);
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row += 1) {
        for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column += 1) {
          const neighbor = row * width + column;
          if (labels[neighbor] !== hue) continue;
          labels[neighbor] = 0;
          queue[count] = neighbor;
          count += 1;
        }
      }
    }

    const spanX = right - left + 1;
    const spanY = bottom - top + 1;
    const fill = count / (spanX * spanY);
    const ratio = spanX / spanY;
    const diameter = (spanX + spanY) / 2;
    const average = brightness / count;
    if (diameter < minimumDiameter || Math.min(spanX, spanY) < 5 ||
      ratio <= 0.7 || ratio >= 1.37 || fill <= 0.60 || fill >= 0.93 || average < 118) continue;

    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    if (casingDarkness(data, width, height, cx, cy, spanX, spanY, average) < minimumDarkness) continue;
    let round = 0;
    for (let index = 0; index < count; index += 1) {
      const position = queue[index];
      const y = Math.floor(position / width);
      const x = position - y * width;
      if (((x - cx) / spanX) ** 2 + ((y - cy) / spanY) ** 2 <= 0.265) round += 1;
    }
    if (round / count <= 0.933) continue;
    lamps.push({
      hue, cx, cy, diameter,
      cut: left === 0 || top === 0 || right === width - 1 || bottom === height - 1,
    });
    if (lamps.length > 16) break;
  }
  return lamps;
}

export function reviewSignalCrop(imageData) {
  const lamps = findLamps(imageData, 65_536, 8, 0.55);
  return {
    color: lamps.length === 1 && !lamps[0].cut ? colors[lamps[0].hue] : 'unknown',
    multipleColors: new Set(lamps.map(({ hue }) => hue)).size > 1,
    multipleHeads: lamps.length > 1,
  };
}

// A dark circular lens needs rim contrast. A uniform dark background is
// insufficient evidence for a traffic-signal housing.
function inspectDarkLens(image, x, y, pitch) {
  const { data, width, height } = image;
  if (x - pitch * 0.48 < 1 || x + pitch * 0.48 > width - 2 ||
    y - pitch * 0.48 < 1 || y + pitch * 0.48 > height - 2) return null;
  const luma = (a, b) => pixelLuma(data, (Math.round(b) * width + Math.round(a)) * 4);
  let dark = 0;
  let edgeCount = 0;
  let contrast = 0;
  let brightness = 0;
  let rimAverage = 0;
  let rimSquared = 0;
  for (const [dx, dy] of rays) {
    const ux = pitch * dx;
    const uy = pitch * dy;
    const center = luma(x + ux * 0.239, y + uy * 0.239);
    const inner = luma(x + ux * 0.36, y + uy * 0.36);
    const outer = luma(x + ux * 0.463, y + uy * 0.463);
    const edge = Math.max(Math.abs(outer - inner), Math.abs(center - inner) * 0.74);
    contrast += Math.min(edge, 72);
    if (edge > 10) edgeCount += 1;
    if (center < 136 && inner < 150) dark += 1;
    brightness += center;
    rimAverage += inner;
    rimSquared += inner * inner;
  }
  const average = brightness / rays.length;
  if (dark < 18 || edgeCount < 10 || contrast / rays.length < 10 || average > 125) return null;
  const deviation = Math.sqrt(Math.max(0, rimSquared / rays.length - (rimAverage / rays.length) ** 2));
  const penalty = Math.min(1, Math.max(0, (pitch - 32) / 24)) * Math.max(0, deviation - 9);
  return { score: (contrast / rays.length + edgeCount * 1.45) * 0.7 + (dark - 18) * 2 - penalty, average };
}

function fitHorizontalHousing(image, lamp) {
  const slot = 3 - lamp.hue;
  let best = null;
  for (let index = 0; index <= 16; index += 1) {
    const pitch = lamp.diameter * (1.13 + index * 0.045);
    for (const tilt of [-0.1, -0.05, 0, 0.05, 0.1]) {
      const x = lamp.cx - slot * pitch;
      const y = lamp.cy - slot * tilt * pitch;
      if (x - pitch * 0.4 < 0 || x + pitch * 2.4 > image.width) continue;
      const slots = [0, 1, 2].filter((candidate) => candidate !== slot);
      const lenses = slots.map((candidate) => inspectDarkLens(image, x + candidate * pitch, y + candidate * pitch * tilt, pitch));
      if (lenses.some((lens) => !lens) || Math.abs(lenses[0].average - lenses[1].average) > 55) continue;
      const score = lenses[0].score + lenses[1].score - Math.abs(pitch / lamp.diameter - 1.46) * 42 - Math.abs(tilt) * 75;
      if (score >= 56 && (!best || score > best.score)) best = { x, y, pitch, tilt, score };
    }
  }
  return best;
}

// Fallback for a visible horizontal head when the object model produced no
// signal bounding box. This checks only one illuminated round lamp and two
// dark companion lenses. It never interprets arrows or the applicable lane.
export function reviewSignalFrame(imageData) {
  const lamps = findLamps(imageData, 409_600, 10, 0.58);
  if (lamps.length > 16) return [];
  const results = [];
  for (const lamp of lamps) {
    if (lamp.cut) continue;
    const fit = fitHorizontalHousing(imageData, lamp);
    if (!fit) continue;
    const { x, y, pitch, tilt } = fit;
    const left = Math.max(0, x - 0.65 * pitch);
    const right = Math.min(imageData.width, x + 2.65 * pitch);
    const top = Math.max(0, y - 0.65 * pitch + Math.min(0, 2 * tilt * pitch));
    const bottom = Math.min(imageData.height, y + 0.65 * pitch + Math.max(0, 2 * tilt * pitch));
    const nearbyLamps = lamps.filter(({ cx, cy }) => cx >= left && cx <= right && cy >= top && cy <= bottom);
    results.push({
      kind: 'signal',
      color: nearbyLamps.length === 1 ? colors[lamp.hue] : 'unknown',
      multipleColors: new Set(nearbyLamps.map(({ hue }) => hue)).size > 1,
      multipleHeads: nearbyLamps.length > 1,
      bbox: [left, top, right - left, bottom - top],
      source: 'signal-review',
    });
  }
  return results;
}

export function reviewSignalCandidates(items = []) {
  const signals = items.filter(({ kind }) => kind === 'signal');
  const knownColors = new Set(signals.map(({ color }) => color).filter((color) => colors.slice(1).includes(color)));
  const conflicting = knownColors.size > 1 || signals.some(({ multipleColors }) => multipleColors);
  const ambiguous = signals.length > 1 || conflicting || signals.some(({ multipleHeads }) => multipleHeads);
  const count = signals.length;
  return {
    color: count === 1 && !ambiguous ? (knownColors.values().next().value ?? 'unknown') : 'unknown',
    ambiguous,
    conflicting,
    count,
  };
}
