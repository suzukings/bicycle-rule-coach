function lightTrack(stream) {
  const track = stream?.getVideoTracks?.()?.[0];
  if (track?.readyState !== 'ended'
    && typeof track?.applyConstraints === 'function'
    && track.getCapabilities?.()?.torch === true) return track;
  return null;
}

export function recordingLightSupported(stream) {
  try {
    return Boolean(lightTrack(stream));
  } catch {
    return false;
  }
}

export async function setRecordingLight(stream, enabled) {
  if (typeof enabled !== 'boolean') return false;
  try {
    const track = lightTrack(stream);
    if (!track) return false;
    const constraints = { ...(track.getConstraints?.() ?? {}) };
    delete constraints.torch;
    // Applying constraints replaces the prior set, including recording resolution and frame rate.
    const advanced = (constraints.advanced ?? [])
      .map((entry) => {
        const other = { ...entry };
        delete other.torch;
        return other;
      })
      .filter((entry) => Object.keys(entry).length);
    await track.applyConstraints({ ...constraints, advanced: [...advanced, { torch: enabled }] });
    const applied = track.getSettings?.()?.torch;
    return track.readyState !== 'ended' && (typeof applied !== 'boolean' || applied === enabled);
  } catch {
    return false;
  }
}

export function hasLowLight(frameImageData) {
  const { width, height, data } = frameImageData ?? {};
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 12 || height < 8
    || !ArrayBuffer.isView(data) || data.length !== width * height * 4) return null;

  // Look below the skyline, across the part of the image where the road usually appears.
  const columns = 12;
  const rows = 8;
  let samples = 0;
  let dark = 0;
  let veryDark = 0;
  for (let row = 0; row < rows; row += 1) {
    const y = Math.floor(height * (0.35 + 0.55 * (row + 0.5) / rows));
    for (let column = 0; column < columns; column += 1) {
      const x = Math.floor(width * (0.12 + 0.76 * (column + 0.5) / columns));
      const offset = (y * width + x) * 4;
      if (data[offset + 3] < 240) continue;
      const luma = (54 * data[offset] + 183 * data[offset + 1] + 19 * data[offset + 2]) / 256;
      if (!Number.isFinite(luma)) continue;
      samples += 1;
      if (luma <= 36) dark += 1;
      if (luma <= 24) veryDark += 1;
    }
  }
  if (samples < columns * rows * 0.75) return null;
  return dark >= samples * 0.88 && veryDark >= samples * 0.60;
}
