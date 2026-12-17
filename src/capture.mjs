export const maxRecordingSeconds = 120;
const maxRecordingBytes = 32 * 1024 * 1024;
const preferredRecordingTypes = [
  'video/mp4;codecs=avc1.42001E',
  'video/mp4',
  'video/webm;codecs=vp8',
  'video/webm',
];

export async function openCamera(videoElement, { signal } = {}) {
  const checkCancellation = () => {
    if (signal?.aborted) throw new DOMException('Camera request canceled.', 'AbortError');
  };
  checkCancellation();
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('カメラを使うには、対応ブラウザでHTTPSのページを開いてください。');
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 15 },
      },
    });
  } catch (error) {
    checkCancellation();
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      throw new Error('ブラウザのサイト設定でカメラを許可してください。', { cause: error });
    }
    if (error.name === 'NotFoundError') {
      throw new Error('使えるカメラが見つかりませんでした。', { cause: error });
    }
    throw new Error('カメラを開始できませんでした。他のアプリを閉じて再試行してください。', { cause: error });
  }

  function close() {
    for (const track of stream.getTracks()) track.stop();
    if (videoElement.srcObject === stream) {
      videoElement.pause();
      videoElement.srcObject = null;
    }
  }

  try {
    checkCancellation();
    videoElement.muted = true;
    videoElement.playsInline = true;
    videoElement.srcObject = stream;
    await videoElement.play();
    checkCancellation();
  } catch (error) {
    close();
    checkCancellation();
    throw new Error('カメラ映像を表示できませんでした。ページを開き直して再試行してください。', { cause: error });
  }
  return { stream, close };
}

function startMediaRecorder(stream) {
  const supportedTypes = preferredRecordingTypes.filter((type) => MediaRecorder.isTypeSupported?.(type));
  let lastError;
  for (const mimeType of [...supportedTypes, undefined]) {
    try {
      const recorder = new MediaRecorder(stream, { videoBitsPerSecond: 750_000, mimeType });
      recorder.start(1_000);
      return recorder;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error('録画を開始できませんでした。カメラを起動し直して再試行してください。', { cause: lastError });
}

export function startRecording(stream, { onState, onError, onClip } = {}) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('このブラウザは録画に対応していません。SafariかChromeでお試しください。');
  }
  if (!stream.getVideoTracks().some((track) => track.readyState === 'live')) {
    throw new Error('録画する前にカメラを開始してください。');
  }

  const recorder = startMediaRecorder(stream);
  const startedAt = performance.now();
  const deadline = startedAt + maxRecordingSeconds * 1_000;
  const chunks = [];
  let totalBytes = 0;
  let timer;
  let error;
  let stoppedAt;

  function stop() {
    if (recorder.state === 'inactive') return;
    stoppedAt = performance.now();
    recorder.stop();
  }

  function stopWhenHidden() {
    if (document.hidden) stop();
  }

  function cleanup() {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', stopWhenHidden);
    window.removeEventListener('pagehide', stop);
  }

  recorder.addEventListener('dataavailable', (event) => {
    if (error || !event.data.size) return;
    totalBytes += event.data.size;
    if (totalBytes > maxRecordingBytes) {
      error = new Error('録画が容量上限を超えました。短い録画で再試行してください。');
      chunks.length = 0;
      stop();
      return;
    }
    chunks.push(event.data);
  });

  recorder.addEventListener('error', (event) => {
    error = new Error('録画が中断されました。カメラを起動し直して再試行してください。', { cause: event.error });
  });

  recorder.addEventListener('stop', () => {
    const endedAt = Math.min(stoppedAt ?? performance.now(), deadline);
    const durationSeconds = Math.max(0, endedAt - startedAt) / 1_000;
    cleanup();
    onState?.('inactive');
    if (error || !chunks.length) {
      onError?.(error ?? new Error('録画データを取得できませんでした。少し長めに録画してください。'));
      return;
    }
    const type = chunks[0].type || recorder.mimeType;
    const [container] = type.toLowerCase().split(';');
    if (container !== 'video/mp4' && container !== 'video/webm') {
      chunks.length = 0;
      onError?.(new Error('この録画のファイル形式は保存に対応していません。'));
      return;
    }
    const extension = container === 'video/mp4' ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type });
    chunks.length = 0;
    onClip?.({ blob, extension, durationSeconds });
  }, { once: true });

  timer = setTimeout(stop, Math.max(0, deadline - performance.now()));
  document.addEventListener('visibilitychange', stopWhenHidden);
  window.addEventListener('pagehide', stop);
  onState?.('recording');
  return { stop };
}
