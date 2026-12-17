import { openCamera, startRecording } from './capture.mjs';
import { drawScene } from './scene.mjs';
import { sampleTimes } from './scenarios.mjs';
import { getProfileStatus, profileReviewPrompts } from './mobility-rules.mjs';
import { toSpeechText } from './speech-text.mjs';
import { encounterCases, encounterEvidence, focusedSampleTimes } from './encounters.mjs';

const $ = (id) => document.getElementById(id);
const create = (tag, value) => {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
};

let page = 'learn';
let profileKey = 'bicycle';
let lessonContext = 'road';
let profile = getProfileStatus(profileKey);
let scenarios = profile.scenarios;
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
  const utterance = new SpeechSynthesisUtterance(toSpeechText(phrase));
  speaking = utterance;
  utterance.lang = 'ja-JP';
  utterance.rate = 0.9;
  const japaneseVoices = window.speechSynthesis.getVoices().filter((item) => /^ja([_-]|$)/i.test(item.lang));
  const voice = japaneseVoices.find((item) => item.localService) || japaneseVoices[0];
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

function renderChoices() {
  const choices = $('scene-choices');
  choices.replaceChildren();
  scenarios.forEach((scene, index) => {
    const button = create('button');
    const dot = create('span');
    dot.className = `dot ${scene.color}`;
    dot.setAttribute('aria-hidden', 'true');
    button.append(dot, scene.title);
    button.addEventListener('click', () => {
      stopDemo();
      setScene(index);
    });
    choices.append(button);
  });
}

function profileAppliesToRecording() {
  if (profileKey === 'bicycle') return { key: profileKey, confirmed: true };
  const context = profileKey === 'scooter' ? $('record-context').value : undefined;
  const confirmed = $('record-confirm').checked &&
    (profileKey === 'wheelchair' || Boolean(context));
  return { key: profileKey, context, confirmed };
}

function renderProfile() {
  profile = getProfileStatus(profileKey, lessonContext);
  scenarios = profile.scenarios;
  const bicycle = profileKey === 'bicycle';
  const scooter = profileKey === 'scooter';
  $('lesson-title').textContent = bicycle ? '自分が従う信号はどれ？' : profile.title;
  $('mode-summary').hidden = bicycle;
  $('mode-summary').textContent = profile.summary;
  $('lesson-context-wrap').hidden = !scooter;
  $('lesson-context-summary').textContent = profile.context?.summary || '';
  $('mode-sources').hidden = bicycle;
  const rules = create('a', '警察庁のルール');
  rules.href = profile.source;
  $('mode-sources').replaceChildren(rules);
  if (profile.modelSource) {
    const model = create('a', '国土交通省の型式情報');
    model.href = profile.modelSource;
    $('mode-sources').append(' · ', model);
  }
  if (profile.signalSource) {
    const signals = create('a', '信号の教則');
    signals.href = profile.signalSource;
    $('mode-sources').append(' · ', signals);
  }
  const profileButtons = document.querySelectorAll('[data-mobility]');
  profileButtons.forEach((button) => {
    const active = button.dataset.mobility === profileKey;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('selected', active);
  });
  $('record-profile').hidden = bicycle;
  $('record-context-wrap').hidden = !scooter;
  $('record-confirm-label').textContent = scooter
    ? '車両が特定小型原付に該当することを確認した'
    : '歩行者扱いとなる電動車いすの基準に適合すると確認した';
  for (const id of ['road-guide', 'narrow-guide', 'bicycle-basics']) $(id).hidden = !bicycle;
  renderChoices();
  renderScene();
  $('encounter-cards').replaceChildren(...encounterCases(profileKey).map(createEncounterCard));
}

function createEncounterCard(item) {
  const article = create('article');
  article.className = 'panel result';
  const source = create('a', 'ルールの出典');
  source.href = item.source;
  const status = create('p');
  status.className = 'sub';
  status.setAttribute('role', 'status');
  const read = create('button', 'この場面を読み上げる');
  read.addEventListener('click', () => speak([item.title, item.guide, item.confirmation].join('。'), status));
  const actions = create('div');
  actions.className = 'row';
  actions.append(read, source);
  article.append(create('h3', item.title), create('p', item.guide), create('p', item.confirmation), actions, status);
  return article;
}

document.querySelectorAll('[data-mobility]').forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.mobility === profileKey || opening || camera || recording || finalizing) return;
    stopDemo();
    profileKey = button.dataset.mobility;
    current = 0;
    occluded = false;
    guidanceEnabled = true;
    $('record-confirm').checked = false;
    $('record-context').value = '';
    renderProfile();
  });
});

$('lesson-context').addEventListener('change', (event) => {
  stopDemo();
  lessonContext = event.target.value;
  current = 0;
  occluded = false;
  guidanceEnabled = true;
  renderProfile();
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
  $('scene-badge').textContent = scene.pedestrianFlashing ? `${scene.caption}・点滅の静止図` : scene.caption;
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
  $('scene-choices').querySelectorAll('button').forEach((button, index) => {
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
  $('trial-sources').hidden = profileKey !== 'bicycle';
  $('toggle-occlusion').hidden = !scene.occluded;
  $('trial-question').textContent = scene.question;
  $('toggle-occlusion').textContent = occluded ? '見える場面に戻す' : '見通しが悪い場面に切り替え';
  $('toggle-occlusion').setAttribute('aria-pressed', String(occluded));
  $('toggle-guide').textContent = guidanceEnabled ? '案内あり' : '案内なし';
  $('toggle-guide').setAttribute('aria-pressed', String(guidanceEnabled));
  answers.replaceChildren();
  const key = `${scoreGroup()}${scene.kind}:${occluded}:${guidanceEnabled}`;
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

function scoreGroup() {
  return `${profileKey}:${profile.mode || ''}:`;
}

function renderScores() {
  const group = scoreGroup();
  const scores = [false, true].map((mode) => {
    const answers = Array.from(firstAnswers).filter(([key]) => key.startsWith(group) && key.endsWith(`:${mode}`));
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
  const modeLocked = Boolean(opening || camera || recording || finalizing);
  $('record-profile').disabled = modeLocked;
  document.querySelectorAll('[data-mobility]').forEach((button) => { button.disabled = modeLocked; });
  if (!modeLocked) $('record-context').disabled = !$('record-confirm').checked;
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
  $('analyze-near').disabled = !clip || Boolean(analysis);
  $('cancel-analysis').hidden = !analysis;
  const clipLabel = $('clip-profile');
  clipLabel.hidden = !clip;
  if (clip) {
    const { key, context, confirmed } = clip.profile;
    const recordedProfile = getProfileStatus(key, context);
    const detail = confirmed ? recordedProfile.context?.label : '区分または通行条件は要確認';
    clipLabel.textContent = `録画時の選択　${recordedProfile.label}${detail ? ` ／ ${detail}` : ''}`;
  }
  if (!clip) {
    $('save').removeAttribute('href');
    $('analysis-status').textContent = '録画を停止すると解析できます。';
  }
}

function receiveClip(result, recordedProfile) {
  finalizing = false;
  renderCapture();
  clearClip();
  clip = { ...result, profile: recordedProfile, url: URL.createObjectURL(result.blob) };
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
  const recordedProfile = profileAppliesToRecording();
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
      onClip(result) { receiveClip(result, recordedProfile); },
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
$('record-confirm').addEventListener('change', () => renderCapture());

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

function evidenceFrame(source, detections, labels) {
  const snapshot = create('canvas');
  snapshot.width = Math.min(300, source.width);
  const scale = snapshot.width / source.width;
  snapshot.height = Math.max(1, Math.round(source.height * scale));
  const context = snapshot.getContext('2d');
  if (!context) return;
  context.drawImage(source, 0, 0, snapshot.width, snapshot.height);
  context.font = 'bold 12px sans-serif';
  let boxes = 0;
  for (const { kind, bbox } of detections) {
    if (!labels[kind] || !Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(Number.isFinite)) continue;
    const [x, y, width, height] = bbox.map((value) => value * scale);
    const left = Math.max(0, x);
    const top = Math.max(0, y);
    const right = Math.min(snapshot.width, x + width);
    const bottom = Math.min(snapshot.height, y + height);
    if (right <= left || bottom <= top) continue;
    context.lineWidth = 2;
    context.strokeStyle = '#ffde65';
    context.strokeRect(left, top, right - left, bottom - top);
    const tag = labels[kind];
    const tagWidth = context.measureText(tag).width + 8;
    const tagX = Math.min(left, snapshot.width - tagWidth);
    const tagY = Math.min(top, snapshot.height - 16);
    context.fillStyle = '#122838';
    context.fillRect(tagX, tagY, tagWidth, 16);
    context.fillStyle = '#fff';
    context.fillText(tag, tagX + 4, tagY + 12);
    boxes += 1;
  }
  snapshot.setAttribute('role', 'img');
  snapshot.setAttribute('aria-label', `抽出した録画のコマ。候補の枠は${boxes}件。`);
  const figure = create('figure');
  figure.className = 'finding-frame';
  figure.append(snapshot, create('figcaption', '候補の位置。互いの進路と間隔は映像を見て確認します。'));
  return figure;
}

function addFinding(time, items, recordedProfile, frame) {
  const article = create('article');
  article.className = 'panel result';
  const seconds = time.toFixed(1);
  const key = recordedProfile.confirmed ? recordedProfile.key : '';
  const { text, prompts } = profileReviewPrompts(key, recordedProfile.context, items);
  const evidence = encounterEvidence(items, frame.width);
  const labels = { person: '人', vehicle: '車両', bicycle: '自転車', signal: '信号機' };
  const cameraPosition = evidence.groups.filter(({ centerCount }) => centerCount)
    .map(({ kind, centerCount }) => `${labels[kind]}の候補${centerCount}件`);
  article.append(create('h3', `約 ${seconds} 秒`), create('p', text));
  const picture = evidenceFrame(frame, items, labels);
  if (picture) article.append(picture);
  if (cameraPosition.length) {
    article.append(create('p', `画面中央付近に${cameraPosition.join('、')}。進路との重なりは要確認です。`));
  }
  prompts.forEach((prompt) => article.append(create('p', prompt)));
  const cases = key ? encounterCases(key).filter(({ id }) => evidence.recommendedCaseIds.includes(id)) : [];
  if (cases.length) {
    const details = create('details');
    const title = create('summary', 'すれ違い・横断で確認する場面');
    const cards = create('div');
    cards.className = 'results';
    cards.append(...cases.map(createEncounterCard));
    details.append(title, cards);
    article.append(details);
  }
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

async function analyzeClip(focused) {
  if (!clip || analysis) return;
  const run = new AbortController();
  const selectedClip = clip;
  analysis = run;
  const video = $('clip');
  const canvas = create('canvas');
  const context = canvas.getContext('2d');
  const duration = Number.isFinite(video.duration) ? Math.min(video.duration, selectedClip.durationSeconds) : selectedClip.durationSeconds;
  const times = focused ? focusedSampleTimes(video.currentTime, duration) : sampleTimes(duration);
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
      addFinding(time, items, selectedClip.profile, canvas);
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

$('analyze').addEventListener('click', () => analyzeClip(false));
$('analyze-near').addEventListener('click', () => analyzeClip(true));
$('cancel-analysis').addEventListener('click', cancelAnalysis);
function pausePage() {
  stopDemo();
  closeCapture();
  cancelAnalysis();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pausePage(); });
window.addEventListener('pagehide', pausePage);
renderProfile();
renderCapture();
renderClip();
