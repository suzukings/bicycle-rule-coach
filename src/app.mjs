import { openCamera, startRecording } from './capture.mjs';
import { drawScene } from './scene.mjs';
import { scenarios, reviewCandidates, sampleTimes } from './scenarios.mjs';

const $ = (id) => document.getElementById(id);
const create = (tag, value) => {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
};

let page = 'learn';
let current = 0;
let occluded = false;
let guidanceEnabled = true;
const firstAnswers = new Map();
let demoTimer;
let camera;
let opening = false;
let finalizing = false;
let cameraRequest = 0;
let recording;
let clip;
let analysis;
let speaking;

function stopSpeech() {
  if (speaking) {
    speaking = undefined;
    window.speechSynthesis.cancel();
  }
}

function speak(phrase, status) {
  stopSpeech();
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    status.textContent = 'このブラウザでは読み上げを利用できません。';
    return;
  }
  status.textContent = '';
  const utterance = new SpeechSynthesisUtterance(phrase);
  speaking = utterance;
  utterance.lang = 'ja-JP';
  utterance.rate = 0.9;
  const voice = window.speechSynthesis.getVoices().find((item) => item.localService && /^ja([_-]|$)/i.test(item.lang));
  if (voice) utterance.voice = voice;
  utterance.onend = () => {
    if (speaking === utterance) speaking = undefined;
  };
  utterance.onerror = () => {
    if (speaking !== utterance) return;
    speaking = undefined;
    status.textContent = '読み上げを利用できません。端末の音声設定を確認してください。';
  };
  window.speechSynthesis.speak(utterance);
}

const choiceButtons = scenarios.map((scene, index) => {
  const button = create('button');
  const dot = create('span');
  dot.className = `dot ${scene.color}`;
  dot.setAttribute('aria-hidden', 'true');
  button.append(dot, scene.title);
  button.addEventListener('click', () => {
    stopDemo();
    setScene(index);
  });
  $('scene-choices').append(button);
  return button;
});

function currentCue() {
  const scene = scenarios[current];
  return occluded && scene.occluded ? scene.occluded : scene;
}

function guidanceVisible() {
  return !scenarios[current].options || guidanceEnabled;
}

function renderScene() {
  const scene = scenarios[current];
  const cue = currentCue();
  const status = occluded ? '見通し不良' : scene.status;
  drawScene($('scene'), scene, occluded);
  $('scene').setAttribute('aria-label', `${scene.caption}、${status}`);
  $('scene-badge').textContent = scene.caption;
  $('lamp-text').textContent = status;
  $('lamp-dot').className = `dot ${occluded ? 'neutral' : scene.color}`;
  $('applies').textContent = `確認するルール　${scene.applies}`;
  $('guidance').textContent = cue.speech;
  $('why').textContent = cue.why;
  $('step-count').textContent = `${current + 1} / ${scenarios.length}`;
  $('previous').disabled = current === 0;
  $('next').disabled = current === scenarios.length - 1;
  $('speech-status').textContent = '';
  $('message').hidden = !guidanceVisible();
  $('read').hidden = !guidanceVisible();
  choiceButtons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === current));
    button.classList.toggle('selected', index === current);
  });
  renderTrial(scene, cue);
}

function renderTrial(scene, cue) {
  const trial = $('trial');
  trial.hidden = !scene.options;
  if (trial.hidden) return;
  const answers = $('trial-answers');
  const feedback = $('trial-feedback');
  $('trial-question').textContent = scene.question;
  $('toggle-occlusion').textContent = occluded ? '見える場面に戻す' : '見通しが悪い場面に切り替え';
  $('toggle-occlusion').setAttribute('aria-pressed', String(occluded));
  $('toggle-guide').textContent = guidanceEnabled ? '案内あり' : '案内なし';
  $('toggle-guide').setAttribute('aria-pressed', String(guidanceEnabled));
  answers.replaceChildren();
  const key = `${scene.kind}:${occluded}:${guidanceEnabled}`;
  feedback.textContent = '';
  cue.options.forEach((option, index) => {
    const button = create('button', option);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      answers.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      if (!firstAnswers.has(key)) firstAnswers.set(key, index === scene.correct);
      if (guidanceEnabled) feedback.textContent = index === scene.correct ? 'この場面で選びたい行動です。' : cue.why;
      else feedback.textContent = '回答を記録しました。案内を表示すると理由を確認できます。';
      renderScores();
    });
    answers.append(button);
  });
  renderScores();
}

function renderScores() {
  const scores = [false, true].map((mode) => {
    const answers = Array.from(firstAnswers).filter(([key]) => key.endsWith(`:${mode}`));
    return answers.length ? `${answers.filter(([, correct]) => correct).length} / ${answers.length}` : '未回答';
  });
  $('trial-score').textContent = `初回の回答で安全な行動を選んだ数　案内なし ${scores[0]} ／ 案内あり ${scores[1]}`;
}

function setScene(index) {
  stopSpeech();
  occluded = false;
  current = index;
  renderScene();
  if ($('sound').checked && guidanceVisible()) speak(currentCue().speech, $('speech-status'));
}

function stopDemo() {
  clearTimeout(demoTimer);
  demoTimer = undefined;
  $('play').textContent = '▶ デモ再生';
  stopSpeech();
}

function scheduleNext() {
  demoTimer = setTimeout(() => {
    if (current < scenarios.length - 1) {
      setScene(current + 1);
      scheduleNext();
    } else {
      stopDemo();
    }
  }, $('sound').checked ? 12000 : 6500);
}

$('play').addEventListener('click', () => {
  if (demoTimer) {
    stopDemo();
    return;
  }
  setScene(current === scenarios.length - 1 ? 0 : current);
  $('play').textContent = '■ 再生を止める';
  scheduleNext();
});
$('previous').addEventListener('click', () => { stopDemo(); setScene(current - 1); });
$('next').addEventListener('click', () => { stopDemo(); setScene(current + 1); });
$('read').addEventListener('click', () => speak(currentCue().speech, $('speech-status')));
$('sound').addEventListener('change', () => { if (!$('sound').checked) stopSpeech(); });
$('toggle-occlusion').addEventListener('click', () => {
  stopDemo();
  occluded = !occluded;
  renderScene();
  if ($('sound').checked && guidanceVisible()) speak(currentCue().speech, $('speech-status'));
});
$('toggle-guide').addEventListener('click', () => {
  stopDemo();
  guidanceEnabled = !guidanceEnabled;
  renderScene();
  if ($('sound').checked && guidanceVisible()) speak(currentCue().speech, $('speech-status'));
});

function selectPage(nextPage) {
  if (nextPage === page) return;
  stopDemo();
  if (page === 'capture') closeCapture();
  if (page === 'review') cancelAnalysis();
  page = nextPage;
  document.querySelectorAll('[data-page]').forEach((button) => {
    const active = button.dataset.page === page;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('selected', active);
  });
  ['learn', 'capture', 'review'].forEach((name) => { $(name).hidden = name !== page; });
}

document.querySelectorAll('[data-page]').forEach((button) => {
  button.addEventListener('click', () => selectPage(button.dataset.page));
});

function renderCapture(status) {
  const isRecording = Boolean(recording);
  $('camera').hidden = !camera || isRecording;
  $('camera-placeholder').hidden = Boolean(camera) && !isRecording;
  $('camera-placeholder').textContent = isRecording ? '● 録画中' : 'カメラはオフ';
  $('start').hidden = isRecording;
  $('start').disabled = opening || finalizing;
  $('start').textContent = camera ? '録画を開始' : 'カメラを起動';
  $('stop').hidden = !camera;
  $('stop').textContent = isRecording ? '録画を終了' : 'カメラを終了';
  if (status) $('record-status').textContent = status;
}

function closeCapture(status) {
  cameraRequest += 1;
  if (recording) {
    const pending = recording;
    recording = undefined;
    finalizing = true;
    pending.stop();
  }
  if (camera) {
    camera.close();
    camera = undefined;
  }
  renderCapture(status);
}

function clearClip() {
  cancelAnalysis();
  const preview = $('clip');
  preview.pause();
  preview.removeAttribute('src');
  preview.load();
  if (clip) URL.revokeObjectURL(clip.url);
  clip = undefined;
  $('findings').replaceChildren();
  renderClip();
}

function renderClip() {
  $('clip').hidden = !clip;
  $('clip-placeholder').hidden = Boolean(clip);
  $('save').hidden = !clip;
  $('clear').hidden = !clip;
  $('analyze').disabled = !clip || Boolean(analysis);
  $('cancel-analysis').hidden = !analysis;
  if (!clip) {
    $('save').removeAttribute('href');
    $('analysis-status').textContent = '録画を停止すると解析できます。';
  }
}

function receiveClip(result) {
  finalizing = false;
  renderCapture();
  clearClip();
  clip = { ...result, url: URL.createObjectURL(result.blob) };
  $('clip').src = clip.url;
  $('save').href = clip.url;
  $('save').download = `bicycle-clip.${result.extension}`;
  $('analysis-status').textContent = '必要なときだけ、映像の一部を端末内で解析できます。初回はモデル取得に約20 MBの通信を使います。';
  renderClip();
  if (page === 'capture' && !document.hidden) selectPage('review');
}

async function startCapture() {
  if (opening || finalizing) return;
  if (!camera) {
    if (!window.MediaRecorder) {
      renderCapture('このブラウザでは録画できません。ルールデモは利用できます。');
      return;
    }
    const request = ++cameraRequest;
    opening = true;
    renderCapture('カメラの利用を許可すると映像を表示します。');
    $('camera').hidden = false;
    try {
      const opened = await openCamera($('camera'));
      if (request !== cameraRequest || page !== 'capture' || document.hidden) {
        opened.close();
        return;
      }
      camera = opened;
      opened.stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (camera === opened) closeCapture('カメラが切断されました。');
      }, { once: true }));
      renderCapture('カメラの向きを確認し、停車した状態で録画を開始してください。');
    } catch (error) {
      if (request === cameraRequest) renderCapture(error.message);
    } finally {
      opening = false;
      renderCapture();
    }
    return;
  }
  if (clip && !window.confirm('前の一時録画は新しい録画の確定時に置き換わります。続けますか？')) return;
  try {
    recording = startRecording(camera.stream, {
      onState(state) {
        if (state === 'inactive') {
          finalizing = true;
          recording = undefined;
          closeCapture('録画を終了しました。');
        }
      },
      onError(error) {
        finalizing = false;
        renderCapture(error.message);
      },
      onClip: receiveClip,
    });
    $('camera').pause();
    renderCapture('録画中。止まってから操作してください。最大2分で終了します。');
  } catch (error) {
    closeCapture(error.message);
  }
}

$('start').addEventListener('click', startCapture);
$('stop').addEventListener('click', () => closeCapture('カメラを終了しました。'));
$('map').addEventListener('click', () => closeCapture('地図を開くためカメラを終了しました。'));
$('clear').addEventListener('click', clearClip);

function cancelAnalysis() {
  if (!analysis || analysis.signal.aborted) return;
  analysis.abort();
  renderClip();
  if (clip) $('analysis-status').textContent = '解析を中止しました。';
}

function seek(video, time, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('映像のコマを読み込めませんでした。')), 5000);
    const onError = () => finish(new Error('このブラウザでは録画形式を解析できません。'));
    const onAbort = () => finish(new Error('解析を中止しました。'));
    const onSeek = () => finish();

    function finish(error) {
      clearTimeout(timeout);
      video.removeEventListener('seeked', onSeek);
      video.removeEventListener('error', onError);
      signal.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolve();
    }
    if (signal.aborted) {
      onAbort();
      return;
    }
    video.addEventListener('seeked', onSeek);
    video.addEventListener('error', onError);
    signal.addEventListener('abort', onAbort);
    try {
      if (video.readyState >= 2 && Math.abs(video.currentTime - time) < 0.05 && !video.seeking) finish();
      else video.currentTime = time;
    } catch (error) {
      finish(error);
    }
  });
}

function addFinding(time, items) {
  const article = create('article');
  article.className = 'panel result';
  const seconds = time.toFixed(1);
  const { text, prompts } = reviewCandidates(items);
  article.append(create('h3', `約 ${seconds} 秒`), create('p', text));
  prompts.forEach((prompt) => article.append(create('p', prompt)));
  const controls = create('div');
  controls.className = 'row';
  const show = create('button', 'このコマを見る');
  show.addEventListener('click', () => {
    $('clip').pause();
    $('clip').currentTime = time;
    $('clip').scrollIntoView({ block: 'nearest' });
  });
  const read = create('button', '読み上げる');
  const status = create('p');
  status.className = 'sub';
  status.setAttribute('role', 'status');
  read.addEventListener('click', () => speak([text, ...prompts].join(' '), status));
  controls.append(show, read);
  article.append(controls, status);
  $('findings').append(article);
}

async function analyzeClip() {
  if (!clip || analysis) return;
  const run = new AbortController();
  const selectedClip = clip;
  analysis = run;
  const video = $('clip');
  const canvas = create('canvas');
  const context = canvas.getContext('2d');
  const times = sampleTimes(Number.isFinite(video.duration) ? Math.min(video.duration, selectedClip.durationSeconds) : selectedClip.durationSeconds);
  let detector;
  let finished = 0;
  $('findings').replaceChildren();
  renderClip();
  try {
    if (!times.length || !context || !video.videoWidth) throw new Error('映像を再生できる状態になってから、もう一度お試しください。');
    canvas.width = Math.min(384, video.videoWidth);
    canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
    video.pause();
    video.controls = false;
    $('analysis-status').textContent = '物体検出モデルを読み込んでいます。';
    const { createDetector } = await import('./vision.mjs');
    if (run.signal.aborted) return;
    detector = await createDetector();
    for (const time of times) {
      if (run.signal.aborted) return;
      await seek(video, time, run.signal);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const items = await detector.detect(canvas);
      if (run.signal.aborted) return;
      addFinding(time, items);
      finished += 1;
      $('analysis-status').textContent = `${finished} / ${times.length} コマを解析しました。`;
    }
  } catch (error) {
    if (!run.signal.aborted) $('analysis-status').textContent = error.message || 'この端末で解析できませんでした。';
  } finally {
    if (detector) detector.dispose();
    if (analysis === run) {
      analysis = undefined;
      renderClip();
    }
    if (!analysis) video.controls = true;
  }
}

$('analyze').addEventListener('click', analyzeClip);
$('cancel-analysis').addEventListener('click', cancelAnalysis);
function pausePage() {
  stopDemo();
  closeCapture();
  cancelAnalysis();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pausePage(); });
window.addEventListener('pagehide', pausePage);
renderScene();
renderCapture();
renderClip();
