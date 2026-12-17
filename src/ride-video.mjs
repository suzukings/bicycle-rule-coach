const HAVE_CURRENT_DATA = 2;
const FRAME_EVENTS = ['loadeddata', 'canplay', 'seeked', 'timeupdate', 'progress'];
const OPEN_TIMEOUT = 15_000;
const SEEK_TIMEOUT = 8_000;

function abortError() {
  return new DOMException('Video operation canceled', 'AbortError');
}

function waitForVideo(video, { signal, ready, start, timeout }) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => finish(new Error('Timed out decoding the video frame')), timeout);
    function finish(error) {
      clearTimeout(timer);
      for (const event of FRAME_EVENTS) video.removeEventListener(event, check);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    }
    function check() {
      if (video.error) fail();
      else if (ready()) finish();
    }
    function fail() {
      finish(new Error('This browser could not decode the video'));
    }
    function abort() {
      finish(abortError());
    }
    for (const event of FRAME_EVENTS) video.addEventListener(event, check);
    video.addEventListener('error', fail);
    signal.addEventListener('abort', abort, { once: true });
    try {
      start();
      check();
    } catch (error) {
      finish(error);
    }
  });
}

function timelineEnd(video) {
  if (Number.isFinite(video.duration)) return video.duration;
  if (!video.seekable.length) return 0;
  const end = video.seekable.end(video.seekable.length - 1);
  return Number.isFinite(end) ? end : 0;
}

function playThrough(video, target, draw, shouldContinue, signal, requirePlayback = false) {
  return new Promise((resolve, reject) => {
    if (!shouldContinue() || signal.aborted || document.hidden) {
      resolve(false);
      return;
    }
    let animation;
    let finished = false;
    const timer = setTimeout(fail, SEEK_TIMEOUT + (target - video.currentTime) * 1000);
    function finish(result, error) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      cancelAnimationFrame(animation);
      video.removeEventListener('error', fail);
      video.removeEventListener('ended', check);
      video.removeEventListener('timeupdate', check);
      document.removeEventListener('visibilitychange', check);
      signal.removeEventListener('abort', check);
      video.pause();
      if (error) reject(error);
      else resolve(result);
    }
    function fail() {
      finish(false, new Error('This browser could not play the video'));
    }
    function check() {
      try {
        if (!shouldContinue() || signal.aborted || document.hidden) finish(false);
        else if (video.currentTime >= target || video.ended) finish(true);
      } catch (error) {
        finish(false, error);
      }
    }
    function frame() {
      check();
      if (finished) return;
      try {
        if (video.readyState >= HAVE_CURRENT_DATA) draw();
        animation = requestAnimationFrame(frame);
      } catch (error) {
        finish(false, error);
      }
    }
    video.addEventListener('error', fail);
    video.addEventListener('ended', check);
    video.addEventListener('timeupdate', check);
    document.addEventListener('visibilitychange', check);
    signal.addEventListener('abort', check);
    try {
      Promise.resolve(video.play()).catch((error) => {
        if (error?.name === 'NotAllowedError' && !requirePlayback) finish(true);
        else finish(false, error);
      });
      animation = requestAnimationFrame(frame);
    } catch (error) {
      finish(false, error);
    }
  });
}

/** Decode actual frames from a local file or an app-provided video URL. */
export async function openRideVideo(fileOrUrl, { signal, start = 0, end } = {}) {
  if (signal?.aborted) throw abortError();

  const video = document.createElement('video');
  const lifetime = new AbortController();
  let objectUrl;
  let closed = false;
  video.preload = 'auto';
  video.playsInline = true;
  video.muted = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');

  const decoded = () => !video.seeking && video.readyState >= HAVE_CURRENT_DATA &&
    video.videoWidth > 0 && video.videoHeight > 0;
  function dispose() {
    if (closed) return;
    closed = true;
    signal?.removeEventListener('abort', dispose);
    lifetime.abort();
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
  signal?.addEventListener('abort', dispose, { once: true });

  try {
    let src;
    if (typeof fileOrUrl === 'string') {
      const url = new URL(fileOrUrl, document.baseURI);
      if (url.protocol === 'http:' || url.protocol === 'https:') video.crossOrigin = 'anonymous';
      src = url.href;
    } else {
      objectUrl = URL.createObjectURL(fileOrUrl);
      src = objectUrl;
    }
    await waitForVideo(video, {
      signal: lifetime.signal,
      ready: decoded,
      start: () => { video.src = src; },
      timeout: OPEN_TIMEOUT,
    });

    const total = timelineEnd(video);
    const first = Number.isFinite(start) ? Math.max(0, start) : 0;
    const requestedEnd = Number.isFinite(end) ? end : total;
    const last = total > 0 ? Math.min(total, requestedEnd) : requestedEnd;
    if (!(last > first)) throw new Error('No seekable time range was found in the video');

    // Avoid seeking just beyond the last drawable frame.
    const duration = last - first;
    const drawableEnd = last - Math.min(0.067, duration / 4);
    let pending = Promise.resolve();
    function queue(task) {
      const operation = pending.then(() => {
        if (lifetime.signal.aborted) throw abortError();
        return task();
      });
      pending = operation.catch(() => {});
      return operation;
    }
    function position(progress) {
      const fraction = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
      return first + (drawableEnd - first) * fraction;
    }
    function painter(canvas) {
      const context = canvas.getContext('2d');
      if (!context || !canvas.width || !canvas.height) throw new Error('No canvas available for the video');
      const scale = Math.min(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
      const width = video.videoWidth * scale;
      const height = video.videoHeight * scale;
      return () => {
        context.save();
        try {
          context.fillStyle = '#14252b';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        } finally {
          context.restore();
        }
      };
    }
    async function seek(target) {
      video.pause();
      if (!decoded() || Math.abs(video.currentTime - target) > 0.01) {
        await waitForVideo(video, {
          signal: lifetime.signal,
          ready: () => decoded() && Math.abs(video.currentTime - target) < 0.15,
          start: () => { video.currentTime = target; },
          timeout: SEEK_TIMEOUT,
        });
      }
      if (lifetime.signal.aborted) throw abortError();
    }
    function draw(canvas, { progress = 0 } = {}) {
      return queue(async () => {
        await seek(position(progress));
        painter(canvas)();
      });
    }
    function advance(canvas, { progress = 0, shouldContinue = () => true } = {}) {
      return queue(async () => {
        if (!shouldContinue()) return false;
        const target = position(progress);
        if (video.currentTime < first - 0.01) await seek(first);
        const paint = painter(canvas);
        if (target - video.currentTime > 0.07 &&
          !await playThrough(video, target, paint, shouldContinue, lifetime.signal)) return false;
        if (!shouldContinue()) return false;
        await seek(target);
        if (!shouldContinue()) return false;
        paint();
        return true;
      });
    }
    function replay(canvas, { progress = 0, shouldContinue = () => true, onFrame = () => {} } = {}) {
      return queue(async () => {
        if (!shouldContinue()) return false;
        const paint = painter(canvas);
        function emit() {
          paint();
          const seconds = video.currentTime;
          const normalized = Math.min(1, Math.max(0, (seconds - first) / (drawableEnd - first)));
          onFrame({ progress: normalized, seconds });
        }
        await seek(position(progress));
        if (!shouldContinue()) return false;
        emit();
        if (video.currentTime >= drawableEnd) return true;
        if (!await playThrough(video, drawableEnd, emit, shouldContinue, lifetime.signal, true)) return false;
        if (!shouldContinue()) return false;
        await seek(drawableEnd);
        if (!shouldContinue()) return false;
        emit();
        return true;
      }).catch((error) => {
        if (error?.name === 'AbortError' && lifetime.signal.aborted) return false;
        throw error;
      });
    }
    return { advance, draw, replay, dispose, duration, drawableDuration: drawableEnd - first, video };
  } catch (error) {
    dispose();
    throw error;
  }
}
