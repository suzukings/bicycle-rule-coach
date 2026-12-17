import { maxRecordingSeconds } from './capture.mjs';

const maxClipBytes = 32 * 1024 * 1024;
const durationLimit = maxRecordingSeconds + 2;
const frameRate = 12;
const targetBitrate = 320_000;
const outputTypes = ['video/mp4', 'video/webm;codecs=vp8', 'video/webm'];

function compressionError(code, message, cause) {
  return Object.assign(new Error(message, { cause }), { code });
}

function abortError() {
  return new DOMException('Video compression canceled.', 'AbortError');
}

export function canCompressClip() {
  return typeof globalThis.document?.createElement === 'function'
    && typeof globalThis.HTMLCanvasElement?.prototype?.captureStream === 'function'
    && typeof globalThis.MediaRecorder === 'function'
    && typeof globalThis.requestAnimationFrame === 'function'
    && typeof globalThis.URL?.createObjectURL === 'function';
}

function loadVideoFrame(video, url, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(onError, 10_000);

    function finish(error) {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
      window.removeEventListener('pagehide', onAbort);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (error) reject(error);
      else resolve();
    }

    function onReady() { finish(); }
    function onError() { finish(compressionError('invalid-video', 'The original recording could not be played.')); }
    function onAbort() { finish(abortError()); }
    function onVisibilityChange() { if (document.hidden) onAbort(); }

    if (signal?.aborted || document.hidden) return onAbort();
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    window.addEventListener('pagehide', onAbort, { once: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    video.src = url;
  });
}

function startEncoder(stream) {
  const choices = outputTypes.filter(type => MediaRecorder.isTypeSupported?.(type));
  let cause;
  for (const mimeType of [...choices, undefined]) {
    try {
      const encoder = new MediaRecorder(stream, { videoBitsPerSecond: targetBitrate, mimeType });
      encoder.start(1_000);
      return encoder;
    } catch (error) {
      cause = error;
    }
  }
  throw compressionError('encode-failed', 'This browser could not start video encoding.', cause);
}

function encodePlayback(video, canvas, context, stream, { signal, onProgress, durationSeconds }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted || document.hidden) {
      reject(abortError());
      return;
    }

    const encoder = startEncoder(stream);
    const chunks = [];
    let bytes = 0;
    let lastFrameAt = -Infinity;
    let lastProgress = 0;
    let frameRequest;
    let finishedPlayback = false;
    let settled = false;
    let playTimeout;
    let finishTimeout;
    const maxEncodeTimeout = setTimeout(() => {
      settle(compressionError('encode-failed', 'Video compression did not finish in time.'));
    }, (durationLimit + 13) * 1_000);

    function settle(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(playTimeout);
      clearTimeout(finishTimeout);
      clearTimeout(maxEncodeTimeout);
      cancelAnimationFrame(frameRequest);
      encoder.removeEventListener('dataavailable', collect);
      encoder.removeEventListener('error', onEncodeError);
      encoder.removeEventListener('stop', onStop);
      video.removeEventListener('ended', stopAfterPlayback);
      video.removeEventListener('error', onVideoError);
      signal?.removeEventListener('abort', onAbort);
      window.removeEventListener('pagehide', onAbort);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (encoder.state !== 'inactive') {
        try { encoder.stop(); } catch { /* The capture track is released below. */ }
      }
      if (error) reject(error);
      else resolve(result);
    }

    function onAbort() { settle(abortError()); }
    function onVisibilityChange() { if (document.hidden) onAbort(); }
    function onVideoError() { settle(compressionError('invalid-video', 'The original recording could not be played.')); }
    function onEncodeError(event) {
      settle(compressionError('encode-failed', 'Video encoding was interrupted.', event.error));
    }

    function collect(event) {
      if (!event.data?.size) return;
      bytes += event.data.size;
      if (bytes > maxClipBytes) {
        settle(compressionError('encode-failed', 'The compressed recording exceeded the size limit.'));
        return;
      }
      chunks.push(event.data);
    }

    function onStop() {
      const mimeType = chunks[0]?.type || encoder.mimeType;
      const container = mimeType?.toLowerCase().split(';')[0];
      if (!finishedPlayback || !chunks.length || !['video/mp4', 'video/webm'].includes(container)) {
        settle(compressionError('encode-failed', 'No playable compressed recording was created.'));
        return;
      }
      const blob = new Blob(chunks, { type: mimeType });
      const extension = container === 'video/mp4' ? 'mp4' : 'webm';
      settle(null, { blob, extension, width: canvas.width, height: canvas.height });
      onProgress?.(1);
    }

    function stopAfterPlayback() {
      if (settled || finishedPlayback) return;
      finishedPlayback = true;
      cancelAnimationFrame(frameRequest);
      finishTimeout = setTimeout(() => {
        settle(compressionError('encode-failed', 'The browser could not finalize the compressed recording.'));
      }, 8_000);
      try { encoder.stop(); } catch (error) { onEncodeError({ error }); }
    }

    function copyFrame(timestamp) {
      if (settled || finishedPlayback) return;
      const seconds = video.currentTime;
      if (seconds > durationLimit) {
        settle(compressionError('too-long', 'Only recordings of up to two minutes can be compressed.'));
        return;
      }
      if (timestamp - lastFrameAt >= 1_000 / frameRate - 1) {
        try {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
        } catch (error) {
          onEncodeError({ error });
          return;
        }
        lastFrameAt = timestamp;
      }
      const total = Number.isFinite(video.duration) ? video.duration : (durationSeconds || maxRecordingSeconds);
      const progress = Math.min(0.99, seconds / total);
      if (progress > lastProgress + 0.01) {
        lastProgress = progress;
        onProgress?.(progress);
      }
      if (!settled) frameRequest = requestAnimationFrame(copyFrame);
    }

    encoder.addEventListener('dataavailable', collect);
    encoder.addEventListener('error', onEncodeError, { once: true });
    encoder.addEventListener('stop', onStop, { once: true });
    video.addEventListener('ended', stopAfterPlayback, { once: true });
    video.addEventListener('error', onVideoError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    window.addEventListener('pagehide', onAbort, { once: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    onProgress?.(0);
    if (settled) return;
    playTimeout = setTimeout(() => {
      settle(compressionError('invalid-video', 'The original recording did not start playing.'));
    }, 10_000);
    Promise.resolve(video.play()).then(() => {
      clearTimeout(playTimeout);
      if (!settled && !finishedPlayback) frameRequest = requestAnimationFrame(copyFrame);
    }, onVideoError);
  });
}

export async function compressClip(blob, { signal, onProgress, durationSeconds } = {}) {
  if (signal?.aborted) throw abortError();
  if (!canCompressClip()) {
    throw compressionError('unsupported', 'Video compression is unavailable in this browser.');
  }
  if (!(blob instanceof Blob) || !blob.size || blob.size > maxClipBytes) {
    throw compressionError('invalid-video', 'Choose a valid recording within the size limit.');
  }
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  let stream;
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('aria-hidden', 'true');
    Object.assign(video.style, {
      position: 'fixed', width: '1px', height: '1px', top: '0', left: '0', opacity: '0', pointerEvents: 'none',
    });
    document.body.append(video);
    await loadVideoFrame(video, url, signal);
    const { videoWidth, videoHeight, duration } = video;
    if (!videoWidth || !videoHeight || duration <= 0) {
      throw compressionError('invalid-video', 'The original recording has no video frames.');
    }
    if (Number.isFinite(duration) && duration > durationLimit) {
      throw compressionError('too-long', 'Only recordings of up to two minutes can be compressed.');
    }
    const scale = Math.min(1, 480 / Math.max(videoWidth, videoHeight), 270 / Math.min(videoWidth, videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.floor(videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.floor(videoHeight * scale / 2) * 2);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw compressionError('unsupported', 'The browser could not create a video drawing surface.');
    try {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream = canvas.captureStream(frameRate);
    } catch (error) {
      throw compressionError('encode-failed', 'The browser could not capture the compressed video frames.', error);
    }
    return await encodePlayback(video, canvas, context, stream, { signal, onProgress, durationSeconds });
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    URL.revokeObjectURL(url);
  }
}
