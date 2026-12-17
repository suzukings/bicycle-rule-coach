const maxPixels = 640 * 640;
const minDiameter = 10;

function isSignBlue(red, green, blue, alpha) {
  return alpha >= 240 && blue >= 100 && green >= 30 && blue >= green * 1.18 &&
    blue >= red * 1.45 && blue - red >= 36 && red < green * 1.35 + 10;
}

function hasRoundBlueEdge(pixels, count, frameWidth, left, top, width, height) {
  let cornerPixels = 0;
  const rimQuadrants = [0, 0, 0, 0];
  for (let i = 0; i < count; i += 1) {
    const pixel = pixels[i];
    const x = ((pixel % frameWidth - left + 0.5) / width) * 2 - 1;
    const y = ((Math.floor(pixel / frameWidth) - top + 0.5) / height) * 2 - 1;
    const radiusSquared = x * x + y * y;
    if (radiusSquared > 1.22) cornerPixels += 1;
    if (radiusSquared >= 0.48 && radiusSquared <= 1.14) {
      rimQuadrants[(x >= 0 ? 1 : 0) + (y >= 0 ? 2 : 0)] += 1;
    }
  }

  const area = width * height;
  return cornerPixels <= area * 0.024 && rimQuadrants.every((pixels) => pixels >= area * 0.055);
}

// Find a color-and-shape cue for review. A disc does not identify the sign's
// pictogram, the direction it faces, or whether it applies to this sidewalk.
export function findBlueSignCandidates(imageData) {
  const { data, width, height } = imageData ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < minDiameter || height < minDiameter) {
    return [];
  }

  const size = width * height;
  if (size > maxPixels || data?.length !== size * 4) return [];

  const blue = new Uint8Array(size);
  const queue = new Int32Array(size);
  for (let i = 0; i < size; i += 1) {
    const rgba = i * 4;
    blue[i] = isSignBlue(data[rgba], data[rgba + 1], data[rgba + 2], data[rgba + 3]);
  }

  const candidates = [];
  for (let start = 0; start < size; start += 1) {
    if (!blue[start]) continue;
    let count = 1;
    let left = width;
    let right = 0;
    let top = height;
    let bottom = 0;
    queue[0] = start;
    blue[start] = 0;

    function enqueue(index) {
      if (!blue[index]) return;
      queue[count] = index;
      count += 1;
      blue[index] = 0;
    }

    for (let i = 0; i < count; i += 1) {
      const pixel = queue[i];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x > 0) enqueue(pixel - 1);
      if (x < width - 1) enqueue(pixel + 1);
      if (y > 0) enqueue(pixel - width);
      if (y < height - 1) enqueue(pixel + width);
    }

    const boxWidth = right - left + 1;
    const boxHeight = bottom - top + 1;
    const shortSide = Math.min(boxWidth, boxHeight);
    const longSide = Math.max(boxWidth, boxHeight);
    const area = boxWidth * boxHeight;
    if (shortSide < minDiameter || longSide > shortSide * 1.34 || count < area * 0.36 || count > area * 0.86) {
      continue;
    }
    if (left === 0 || top === 0 || right === width - 1 || bottom === height - 1) continue;
    if (!hasRoundBlueEdge(queue, count, width, left, top, boxWidth, boxHeight)) continue;
    candidates.push({ x: left, y: top, width: boxWidth, height: boxHeight });
  }

  return candidates.sort((first, second) => second.width * second.height - first.width * first.height).slice(0, 6);
}
