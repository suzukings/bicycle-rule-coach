import { openCamera, startRecording } from './capture.mjs?v=review-beta-20261217';
import { drawScene } from './scene.mjs';
import { sampleTimes } from './scenarios.mjs';
import { getProfileStatus, profileReviewPrompts } from './mobility-rules.mjs';
import { toSpeechText } from './speech-text.mjs?v=bilingual-20261217';
import { encounterCases, encounterEvidence, focusedSampleTimes } from './encounters.mjs?v=bilingual-20261217';
import { englishProfile, englishScene } from './english-lessons.mjs';
import { englishCase, englishReviewPrompts } from './english-evidence.mjs';
import { recordingLightSupported, setRecordingLight, hasLowLight } from './recording-light.mjs';
import { canCompressClip, compressClip } from './clip-compression.mjs';
import { mountDetectionDemo } from './detection-demo.mjs';
import { mountUseCases } from './demo-use-cases.mjs';
import { mountRideDemo } from './ride-demo.mjs?v=ride-demo-20261217-r3';

const $ = (id) => document.getElementById(id);
const english = document.documentElement.lang === 'en';
const pick = (ja, en) => english ? en : ja;
const localizedProfile = (key, mode) => {
  const status = getProfileStatus(key, mode);
  return english ? englishProfile(status, key) : status;
};
const localizedCases = (key) => encounterCases(key).map((item) => english ? englishCase(item, key) : item);
const create = (tag, value) => {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
};

let page = 'demo';
let profileKey = 'bicycle';
let lessonContext = 'road';
let profile = localizedProfile(profileKey);
let scenarios = profile.scenarios;
let current = 0;
let occluded = false;
let guidanceEnabled = true;
const firstAnswers = new Map();
let demoTimer;
let camera;
let opening = false;
let cameraPermission;
let finalizing = false;
let cameraRequest = 0;
let recording;
let clip;
let compression;
let analysis;
let speaking;
let expandedMedia;
const rideDemo = mountRideDemo($('ride-demo'), english);
let detectionDemo;
$('still-demo').addEventListener('toggle', () => {
  if ($('still-demo').open) {
    rideDemo.suspend();
    if (!detectionDemo) {
      detectionDemo = mountDetectionDemo($('detection-demo'));
      mountUseCases($('demo-use-cases'), english);
    }
  } else detectionDemo?.stop();
});

function stopSpeech() {
  if (speaking) {
    speaking = undefined;
    window.speechSynthesis.cancel();
  }
}

function speak(phrase, status) {
  stopSpeech();
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    status.textContent = pick('このブラウザでは読み上げを利用できません。', 'Read-aloud is unavailable in this browser.');
    return;
  }
  status.textContent = '';
  const utterance = new SpeechSynthesisUtterance(english ? phrase : toSpeechText(phrase));
  speaking = utterance;
  utterance.lang = pick('ja-JP', 'en-US');
  utterance.rate = 0.9; utterance.volume=window.mmSound?.level()??.30;
  const languageMatch = english ? /^en([_-]|$)/i : /^ja([_-]|$)/i;
  const matchingVoices = window.speechSynthesis.getVoices().filter((item) => languageMatch.test(item.lang));
  const voice = matchingVoices.find((item) => item.localService);
  if (!voice) {
    speaking=undefined;
    status.textContent=pick('端末内で使える音声がありません。','No offline voice available.');
    return;
  }
  utterance.voice=voice;
  utterance.onend = () => {
    if (speaking === utterance) speaking = undefined;
  };
  utterance.onerror = () => {
    if (speaking !== utterance) return;
    speaking = undefined;
    status.textContent = pick('読み上げを利用できません。端末の音声設定を確認してください。', 'Check your device’s speech settings to use read-aloud.');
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
  const live = $('live-link');
  if (live) live.href = './live.html?lang=' + (english ? 'en' : 'ja') + '&mode=' + profileKey;
  profile = localizedProfile(profileKey, lessonContext);
  scenarios = english ? profile.scenarios.map((scene) => englishScene(scene, profileKey, lessonContext)) : profile.scenarios;
  const bicycle = profileKey === 'bicycle';
  const scooter = profileKey === 'scooter';
  $('lesson-title').textContent = bicycle ? pick('自分が従う信号はどれ？', 'Which signal applies to me?') : profile.title;
  $('mode-summary').hidden = bicycle;
  $('mode-summary').textContent = profile.summary;
  $('lesson-context-wrap').hidden = !scooter;
  $('lesson-context-summary').textContent = profile.context?.summary || '';
  $('mode-sources').hidden = bicycle;
  const rules = create('a', pick('警察庁のルール', 'National Police Agency rules'));
  rules.href = profile.source;
  $('mode-sources').replaceChildren(rules);
  if (profile.modelSource) {
    const model = create('a', pick('国土交通省の型式情報', 'Transport ministry vehicle information'));
    model.href = profile.modelSource;
    $('mode-sources').append(' · ', model);
  }
  if (profile.signalSource) {
    const signals = create('a', pick('信号の教則', 'Traffic-signal guidance'));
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
    ? pick('車両が特定小型原付に該当することを確認した', 'I verified that this scooter meets the specified small motorized bicycle category.')
    : pick('歩行者扱いとなる電動車いすの基準に適合すると確認した', 'I verified that this powered wheelchair qualifies for pedestrian rules.');
  for (const id of ['road-guide', 'narrow-guide', 'bicycle-basics']) $(id).hidden = !bicycle;
  document.querySelectorAll('[data-hand-profile]').forEach((note) => {
    note.hidden = note.dataset.handProfile !== profileKey;
  });
  if ($('hand-speech-status')) $('hand-speech-status').textContent = '';
  renderChoices();
  renderScene();
  $('encounter-cards').replaceChildren(...localizedCases(profileKey).map(createEncounterCard));
}

function createEncounterCard(item) {
  const article = create('article');
  article.className = 'panel result';
  const source = create('a', pick('ルールの出典', 'Official guidance'));
  source.href = item.source;
  const status = create('p');
  status.className = 'sub';
  status.setAttribute('role', 'status');
  const read = create('button', pick('この場面を読み上げる', 'Read this situation aloud'));
  read.addEventListener('click', () => speak([item.title, item.guide, item.confirmation].join(pick('。', '. ')), status));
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
    rideDemo.setMode(profileKey);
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

$('read-hand-signals')?.addEventListener('click', () => {
  const note = document.querySelector(`[data-hand-profile="${profileKey}"]`);
  speak([$('hand-common').textContent, note?.textContent.trim()].filter(Boolean).join(' '), $('hand-speech-status'));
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
  const status = occluded ? pick('見通し不良', 'Limited visibility') : scene.status;
  drawScene($('scene'), scene, occluded);
  $('scene').setAttribute('aria-label', `${scene.caption}、${status}`);
  $('scene-badge').textContent = scene.pedestrianFlashing
    ? `${scene.caption}${pick('・点滅の静止図', ' · flashing signal shown as a still')}` : scene.caption;
  $('lamp-text').textContent = status;
  $('lamp-dot').className = `dot ${occluded ? 'neutral' : scene.color}`;
  $('applies').textContent = pick(`確認するルール　${scene.applies}`, `Check: ${scene.applies}`);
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
  $('toggle-occlusion').textContent = occluded ? pick('見える場面に戻す', 'Show clear view') : pick('見通しが悪い場面に切り替え', 'Limit the view');
  $('toggle-occlusion').setAttribute('aria-pressed', String(occluded));
  $('toggle-guide').textContent = guidanceEnabled ? pick('案内あり', 'Guidance on') : pick('案内なし', 'Guidance off');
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
      if (guidanceEnabled) feedback.textContent = index === scene.correct ? pick('この場面で選びたい行動です。', 'That is the safer action for this situation.') : cue.why;
      else feedback.textContent = pick('回答を記録しました。案内を表示すると理由を確認できます。', 'Answer recorded. Turn on guidance to see why.');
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
    return answers.length ? `${answers.filter(([, correct]) => correct).length} / ${answers.length}` : pick('未回答', 'none yet');
  });
  $('trial-score').textContent = pick(`初回の回答で安全な行動を選んだ数　案内なし ${scores[0]} ／ 案内あり ${scores[1]}`, `Safer first answers: without guidance ${scores[0]} / with guidance ${scores[1]}`);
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
  $('play').textContent = pick('▶ デモ再生', '▶ Play demo');
  stopSpeech();
}

const cameraMessages = [
  ['HTTPS', 'Open this page over HTTPS in a browser with camera support.'],
  ['許可', 'Allow camera access in your browser settings.'],
  ['見つかり', 'No usable camera was found.'],
  ['容量上限', 'This recording exceeded the size limit. Try a shorter clip.'],
  ['ファイル形式', 'This recording format cannot be saved.'],
  ['録画データ', 'No recording was received. Try again and record for a little longer.'],
];

function cameraErrorMessage(error) {
  if (!english) return error.message;
  return cameraMessages.find(([word]) => error.message?.includes(word))?.[1] ||
    'Camera or recording failed. Close other camera apps and try again.';
}

function hasUnsavedCameraWork() {
  return Boolean(opening || camera || recording || finalizing || clip);
}

$('language-link')?.addEventListener('click', (event) => {
  if (!hasUnsavedCameraWork()) return;
  event.preventDefault();
  $('language-status').textContent = pick(
    '切り替える前にカメラを終了し、必要な映像を保存してから一時録画を消去してください。',
    'To switch languages, turn off the camera, save any clip you need, then clear the temporary clip.',
  );
});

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
  $('play').textContent = pick('■ 再生を止める', '■ Stop demo');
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
  closeExpandedMedia();
  if (page === 'capture') closeCapture();
  if (page === 'demo') {
    detectionDemo?.stop();
    rideDemo.close();
  }
  if (page === 'review') {
    cancelAnalysis();
    cancelCompression();
  }
  page = nextPage;
  document.querySelector('main').dataset.view = page;
  document.querySelectorAll('[data-page]').forEach((button) => {
    const active = button.dataset.page === page;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('selected', active);
  });
  ['learn', 'demo', 'capture', 'review'].forEach((name) => { const section = $(name); if (section) section.hidden = name !== page; });
  if (page === 'capture' || page === 'review') {
    const section = $(page);
    const heading = section.querySelector('h2');
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }
}

document.querySelectorAll('[data-page]').forEach((button) => {
  button.addEventListener('click', () => selectPage(button.dataset.page));
});

function closeExpandedMedia() {
  if (!expandedMedia) return;
  const { button, panel } = expandedMedia;
  expandedMedia = undefined;
  panel.classList.remove('media-presentation');
  panel.removeAttribute('role');
  panel.removeAttribute('aria-modal');
  panel.removeAttribute('aria-label');
  document.body.classList.remove('media-presentation');
  button.textContent = pick('画面を広げる', 'Expand view');
  button.setAttribute('aria-pressed', 'false');
}

for (const id of ['expand-camera', 'expand-review']) {
  $(id)?.addEventListener('click', () => {
    if (expandedMedia) {
      closeExpandedMedia();
      return;
    }
    const button = $(id);
    const panel = button.closest('.screen');
    if (!panel) return;
    expandedMedia = { button, panel };
    document.body.classList.add('media-presentation');
    panel.classList.add('media-presentation');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', pick('映像の拡大表示', 'Expanded media view'));
    button.textContent = pick('元の画面に戻る', 'Return to normal view');
    button.setAttribute('aria-pressed', 'true');
    button.focus();
  });
}

document.addEventListener('keydown', (event) => {
  if (!expandedMedia) return;
  if (event.key === 'Escape') {
    const { button } = expandedMedia;
    closeExpandedMedia();
    button.focus();
    return;
  }
  if (event.key !== 'Tab') return;
  const { panel } = expandedMedia;
  const targets = [...panel.querySelectorAll('button:not(:disabled), a[href], video[controls]')]
    .filter((element) => element.getClientRects().length);
  const first = targets[0];
  const last = targets[targets.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
});

function renderCapture(status) {
  const isRecording = Boolean(recording);
  $('camera').hidden = !camera || isRecording;
  $('camera-placeholder').hidden = Boolean(camera) && !isRecording;
  $('camera-placeholder').textContent = isRecording ? pick('● 録画中', '● Recording') : pick('カメラはオフ', 'Camera is off');
  $('start').hidden = isRecording;
  $('start').disabled = opening || finalizing;
  $('start').textContent = camera ? pick('録画を開始', 'Start recording') : pick('カメラを起動', 'Turn on camera');
  $('stop').hidden = !camera && !cameraPermission;
  if ($('expand-camera')) $('expand-camera').hidden = !camera;
  $('stop').textContent = isRecording ? pick('録画を終了', 'Stop recording')
    : cameraPermission ? pick('カメラ起動を中止', 'Cancel camera setup') : pick('カメラを終了', 'Turn off camera');
  const modeLocked = Boolean(opening || camera || recording || finalizing);
  $('record-profile').disabled = modeLocked;
  document.querySelectorAll('[data-mobility]').forEach((button) => { button.disabled = modeLocked; });
  const lightControl = $('phone-light');
  if (lightControl) {
    const unavailable = Boolean(camera && !recordingLightSupported(camera.stream));
    lightControl.disabled = Boolean(opening || finalizing || isRecording || (unavailable && !lightControl.checked));
    $('phone-light-status').textContent = unavailable
      ? pick('このカメラとブラウザでは、補助ライトを制御できません。', 'This camera and browser do not expose phone light controls.')
      : pick('対応端末では録画の開始時に点灯します。停車中に設定し、夜道では車体の前照灯を使います。', 'On supported devices, the light turns on when recording starts. Set it while stopped and use the vehicle’s headlight at night.');
  }
  if (!hasUnsavedCameraWork() && $('language-status')) $('language-status').textContent = '';
  if (!modeLocked) $('record-context').disabled = !$('record-confirm').checked;
  if (status) $('record-status').textContent = status;
}

function closeCapture(status) {
  cameraRequest += 1;
  if (cameraPermission) {
    cameraPermission.abort();
    cameraPermission = undefined;
    opening = false;
  }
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
  if (expandedMedia?.button.id === 'expand-camera') closeExpandedMedia();
  renderCapture(status);
}

function clearClip() {
  cancelAnalysis();
  cancelCompression();
  if (expandedMedia?.button.id === 'expand-review') closeExpandedMedia();
  const preview = $('clip');
  preview.pause();
  preview.removeAttribute('src');
  preview.load();
  if (clip) {
    URL.revokeObjectURL(clip.url);
    if (clip.compressed) URL.revokeObjectURL(clip.compressed.url);
  }
  clip = undefined;
  $('findings').replaceChildren();
  renderClip();
}

function formatClipSize(bytes) {
  const unit = bytes >= 1_000_000 ? 'MB' : 'KB';
  const size = bytes / (unit === 'MB' ? 1_000_000 : 1000);
  return `${new Intl.NumberFormat(pick('ja-JP', 'en-US'), { maximumFractionDigits: unit === 'MB' ? 1 : 0 }).format(size)} ${unit}`;
}

function selectedClipFile() {
  return clip?.variant === 'compressed' ? clip.compressed : clip;
}

function renderClip() {
  const file = selectedClipFile();
  const busy = Boolean((analysis && !analysis.signal.aborted) || compression);
  $('clip').hidden = !file;
  $('clip-placeholder').hidden = Boolean(clip);
  $('clip-tools').hidden = !clip;
  $('save').hidden = !file;
  $('clear').hidden = !clip;
  $('analyze').disabled = !clip || Boolean(analysis || compression);
  $('analyze-near').disabled = !clip || Boolean(analysis || compression);
  $('cancel-analysis').hidden = !analysis || analysis.signal.aborted;
  $('preview-original').disabled = !clip || busy;
  $('preview-compressed').disabled = !clip?.compressed || busy;
  $('compress-clip').disabled = !clip || busy || Boolean(clip.compressed) || !canCompressClip();
  $('cancel-compress').hidden = !compression;
  $('cancel-compress').disabled = Boolean(compression?.controller.signal.aborted);
  $('compression-progress').hidden = !compression;
  if (file) {
    const compact = clip.variant === 'compressed';
    const variantLabel = compact ? pick('圧縮版', 'Smaller copy') : pick('元の動画', 'Original');
    const duration = Number.isFinite(clip.durationSeconds) ? Math.max(1, Math.round(clip.durationSeconds)) : null;
    const time = duration === null ? '' : pick(`約 ${duration} 秒 · `, `About ${duration} sec · `);
    $('clip-meta').textContent = `${variantLabel} · ${time}${formatClipSize(file.blob.size)}`;
    $('save').href = file.url;
    $('save').download = `bicycle-clip${compact ? '-smaller' : ''}.${file.extension}`;
    $('preview-original').setAttribute('aria-pressed', String(!compact));
    $('preview-original').classList.toggle('selected', !compact);
    $('preview-compressed').setAttribute('aria-pressed', String(compact));
    $('preview-compressed').classList.toggle('selected', compact);
  }
  const clipLabel = $('clip-profile');
  clipLabel.hidden = !clip;
  if (clip) {
    const { key, context, confirmed } = clip.profile;
    const recordedProfile = localizedProfile(key, context);
    const detail = confirmed ? recordedProfile.context?.label : pick('区分または通行条件は要確認', 'Category or route conditions need confirmation');
    clipLabel.textContent = pick('録画時の選択　', 'Selected when recorded: ') + recordedProfile.label + (detail ? ` / ${detail}` : '');
  }
  if (!clip) {
    $('save').removeAttribute('href');
    $('clip-meta').textContent = '';
    $('compression-status').textContent = '';
    $('analysis-status').textContent = pick('録画を停止すると解析できます。', "Stop recording before analyzing a clip.");
    if (!hasUnsavedCameraWork() && $('language-status')) $('language-status').textContent = '';
  }
}

function receiveClip(result, recordedProfile) {
  finalizing = false;
  renderCapture();
  clearClip();
  clip = { ...result, profile: recordedProfile, variant: 'original', url: URL.createObjectURL(result.blob) };
  showClipVariant('original');
  $('compression-status').textContent = canCompressClip()
    ? pick('内容を確認して保存できます。容量を減らしたいときは圧縮を選びます。', 'Check the video before saving. Compress it if you need a smaller file.')
    : pick('このブラウザでは録画の圧縮を利用できません。元の動画を再生して保存できます。', 'Video compression is unavailable here. You can preview and save your original recording.');
  if (page === 'capture' && !document.hidden) selectPage('review');
}

function showClipVariant(variant) {
  if (!clip || (analysis && !analysis.signal.aborted) || (variant === 'compressed' && !clip.compressed)) return;
  clip.variant = variant;
  const video = $('clip');
  const file = selectedClipFile();
  video.pause();
  if (video.getAttribute('src') !== file.url) {
    video.src = file.url;
    $('findings').replaceChildren();
  }
  $('analysis-status').textContent = pick('必要なときだけ、映像の一部を端末内で解析できます。初回はモデル取得に約20 MBの通信を使います。', "Analyze selected frames on this device when needed. The first model download uses about 20 MB of data.");
  renderClip();
}

function cancelCompression() {
  if (!compression || compression.controller.signal.aborted) return;
  compression.controller.abort();
  if (clip) {
    $('compression-status').textContent = pick('圧縮を中止しました。元の動画は保存できます。', 'Compression canceled. Your original recording is still available.');
    renderClip();
  }
}

async function compressCurrentClip() {
  if (!clip || clip.compressed || compression || (analysis && !analysis.signal.aborted) || !canCompressClip()) return;
  const source = clip;
  const run = { controller: new AbortController() };
  compression = run;
  $('clip').pause();
  $('compression-progress').value = 0;
  $('compression-status').textContent = pick('端末内で圧縮しています。終わるまでこの画面を開いてください。', 'Compressing on this device. Keep this screen open.');
  renderClip();
  try {
    const result = await compressClip(source.blob, {
      signal: run.controller.signal,
      durationSeconds: source.durationSeconds,
      onProgress(progress) {
        if (compression === run && !run.controller.signal.aborted) $('compression-progress').value = progress;
      },
    });
    if (clip !== source || run.controller.signal.aborted) return;
    if (result.blob.size >= source.blob.size) {
      $('compression-status').textContent = pick('これ以上小さくできなかったため、元の動画を保存できます。', 'The original was already as small. You can save it.');
      return;
    }
    source.compressed = { ...result, url: URL.createObjectURL(result.blob) };
    const before = formatClipSize(source.blob.size);
    const after = formatClipSize(result.blob.size);
    $('compression-status').textContent = pick(`圧縮できました。${before} → ${after}。両方を再生して選べます。`, `Compressed from ${before} to ${after}. You can preview and save either version.`);
    showClipVariant('compressed');
  } catch (error) {
    if (!run.controller.signal.aborted && clip === source) {
      $('compression-status').textContent = pick('この動画の圧縮はできませんでした。元の動画は再生して保存できます。', 'This clip could not be compressed. You can still preview and save its original.');
    }
  } finally {
    if (compression === run) {
      compression = undefined;
      renderClip();
    }
  }
}

async function startCapture() {
  if (opening || finalizing) return;
  if (!camera) {
    if (!window.MediaRecorder) {
      renderCapture(pick('このブラウザでは録画できません。ルールデモは利用できます。', "Recording is unavailable in this browser. You can still use the rule demo."));
      return;
    }
    const request = ++cameraRequest;
    const permission = new AbortController();
    cameraPermission = permission;
    opening = true;
    renderCapture(pick('カメラの利用を許可すると映像を表示します。', "Allow camera access to open a preview."));
    $('camera').hidden = false;
    try {
      const opened = await openCamera($('camera'), { signal: permission.signal });
      if (request !== cameraRequest || page !== 'capture' || document.hidden) {
        opened.close();
        return;
      }
      camera = opened;
      opened.stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (camera === opened) closeCapture(pick('カメラが切断されました。', "The camera was disconnected."));
      }, { once: true }));
      renderCapture(pick('カメラの向きを確認し、停車した状態で録画を開始してください。', "Check the camera angle and start recording while stopped."));
    } catch (error) {
      if (request === cameraRequest) renderCapture(cameraErrorMessage(error));
    } finally {
      if (cameraPermission === permission) {
        cameraPermission = undefined;
        opening = false;
        renderCapture();
      }
    }
    return;
  }
  if (clip && !window.confirm(pick('前の一時録画は新しい録画の確定時に置き換わります。続けますか？', "The new recording will replace the previous temporary clip. Continue?"))) return;
  const useLight = $('phone-light')?.checked;
  if (useLight) {
    const activeCamera = camera;
    opening = true;
    renderCapture(pick('録画用の補助ライトを確認しています。', 'Checking the recording light.'));
    const showedLight = await setRecordingLight(activeCamera.stream, true);
    opening = false;
    if (camera !== activeCamera || page !== 'capture' || document.hidden) {
      if (showedLight && camera === activeCamera) closeCapture();
      renderCapture();
      return;
    }
    if (!showedLight) {
      // An application error or interruption can leave the physical state
      // unknown; release the track to extinguish any active light.
      closeCapture(pick('補助ライトを確認できませんでした。ライトの設定を見直してカメラを開き直してください。', 'The light could not be confirmed. Check the light setting and reopen the camera.'));
      return;
    }
  }
  const recordedProfile = profileAppliesToRecording();
  try {
    recording = startRecording(camera.stream, {
      onState(state) {
        if (state === 'inactive') {
          finalizing = true;
          recording = undefined;
          closeCapture(pick('録画を終了しました。', "Recording ended."));
        }
      },
      onError(error) {
        finalizing = false;
        renderCapture(cameraErrorMessage(error));
      },
      onClip(result) { receiveClip(result, recordedProfile); },
    });
    $('camera').pause();
    const recordingMessage = useLight
      ? pick('補助ライトをつけて録画中。終了時に消灯します。', 'Recording with the phone light. The light turns off when recording ends.')
      : pick('録画中。止まってから操作してください。最大2分で終了します。', 'Recording. Stop before using the controls. The recording ends after two minutes.');
    renderCapture(recordingMessage);
  } catch (error) {
    closeCapture(error.message);
  }
}

$('start').addEventListener('click', startCapture);
$('stop').addEventListener('click', () => closeCapture(pick('カメラを終了しました。', "The camera is off.")));
$('map').addEventListener('click', () => closeCapture(pick('地図を開くためカメラを終了しました。', "The camera was turned off before opening the map.")));
$('clear').addEventListener('click', clearClip);
$('preview-original').addEventListener('click', () => showClipVariant('original'));
$('preview-compressed').addEventListener('click', () => showClipVariant('compressed'));
$('compress-clip').addEventListener('click', compressCurrentClip);
$('cancel-compress').addEventListener('click', cancelCompression);
$('record-confirm').addEventListener('change', () => renderCapture());
$('phone-light')?.addEventListener('change', () => renderCapture());

function cancelAnalysis() {
  if (!analysis || analysis.signal.aborted) return;
  analysis.abort();
  $('clip').controls = true;
  renderClip();
  if (clip) $('analysis-status').textContent = pick('解析を中止しました。', "Analysis canceled.");
}

function seek(video, time, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error(pick('映像のコマを読み込めませんでした。', "This video frame could not be read."))), 5000);
    const onError = () => finish(new Error(pick('このブラウザでは録画形式を解析できません。', "This browser cannot analyze the recording format.")));
    const onAbort = () => finish(new Error(pick('解析を中止しました。', "Analysis canceled.")));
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
  snapshot.setAttribute('aria-label', pick(`抽出した録画のコマ。候補の枠は${boxes}件。`, `Sampled recording frame with ${boxes} candidate boxes.`));
  const figure = create('figure');
  figure.className = 'finding-frame';
  figure.append(snapshot, create('figcaption', pick('候補の位置。互いの進路と間隔は映像を見て確認します。', "Candidate positions. Review the video to check actual paths and spacing.")));
  return figure;
}

function addFinding(time, items, recordedProfile, frame, dark) {
  const article = create('article');
  article.className = 'panel result';
  const seconds = time.toFixed(1);
  const key = recordedProfile.confirmed ? recordedProfile.key : '';
  const promptBuilder = english ? englishReviewPrompts : profileReviewPrompts;
  const { text, prompts } = promptBuilder(key, recordedProfile.context, items);
  const evidence = encounterEvidence(items, frame.width);
  const labels = english ? { person: 'Person', vehicle: 'Vehicle', bicycle: 'Bicycle', signal: 'Signal', sign: 'Sign candidate' } : { person: '人', vehicle: '車両', bicycle: '自転車', signal: '信号機', sign: '標識候補' };
  const people = evidence.groups.find(({ kind }) => kind === 'person');
  const cameraPosition = evidence.groups.filter(({ kind, centerCount }) => kind !== 'person' && centerCount)
    .map(({ kind, centerCount }) => pick(`${labels[kind]}の候補${centerCount}件`, `${labels[kind]} candidates: ${centerCount}`));
  article.append(create('h3', pick(`約 ${seconds} 秒`, `About ${seconds} seconds`)), create('p', text));
  const picture = evidenceFrame(frame, items, labels);
  if (picture) article.append(picture);
  const observations = [];
  const signs = items.filter(({ kind }) => kind === 'sign');
  if (signs.length) observations.push(pick(
    `青い丸形の標識候補 ${signs.length}件。図柄、補助標識、通行区間は映像と現地で確認します。`,
    `Round blue sign candidates: ${signs.length}. Check the symbol, supplementary plates, and the affected part of the road.`,
  ));
  const lights = items.filter(({ kind }) => kind === 'signal');
  if (lights.length > 1 || lights.some(({ multipleColors }) => multipleColors)) {
    const colors = {
      red: pick('赤', 'red'), green: pick('青', 'green'), yellow: pick('黄', 'yellow'), unknown: pick('不明', 'unclear'),
    };
    const ordered = [...lights].sort((a, b) => (a.bbox?.[0] || 0) - (b.bbox?.[0] || 0));
    const colorsInView = ordered.map(({ color }) => colors[color] || colors.unknown).join(pick('、', ', '));
    observations.push(pick(
      `信号候補の色を画面の左から表示：${colorsInView}。自分に適用される信号は現地で確認します。`,
      `Signal candidates from left to right: ${colorsInView}. Verify on site which signal applies to you.`,
    ));
  }
  if (dark === true) observations.push(pick(
    '照明不足で要確認。暗い部分や映像外にも人や車がいる可能性があります。',
    'Low light: check the scene. People or vehicles may be obscured in dark areas or outside the frame.',
  ));
  if (people) {
    observations.push(pick(`このコマの人の候補 ${people.count}人（中央付近 ${people.centerCount}人）。`, `Possible people in this frame: ${people.count}. Near the image center: ${people.centerCount}.`));
    if (people.count >= 2) observations.push(pick('複数の人が写っています。幅に余裕があるか確認し、安全な間隔が取れなければ手前で待ちましょう。', 'Several people may be visible. Check the available space and wait if you cannot pass with enough clearance.'));
  }
  if (cameraPosition.length) observations.push(pick(`画面中央付近に${cameraPosition.join('、')}。進路との重なりは要確認です。`, `Near the image center: ${cameraPosition.join('; ')}. Check whether your paths actually overlap.`));
  observations.forEach((observation) => article.append(create('p', observation)));
  prompts.forEach((prompt) => article.append(create('p', prompt)));
  const cases = key ? localizedCases(key).filter(({ id }) => evidence.recommendedCaseIds.includes(id)) : [];
  if (cases.length) {
    const details = create('details');
    const title = create('summary', pick('すれ違い・横断で確認する場面', "Passing and crossing situations to check"));
    const cards = create('div');
    cards.className = 'results';
    cards.append(...cases.map(createEncounterCard));
    details.append(title, cards);
    article.append(details);
  }
  const controls = create('div');
  controls.className = 'row';
  const show = create('button', pick('このコマを見る', "Show this frame"));
  show.addEventListener('click', () => {
    $('clip').pause();
    $('clip').currentTime = time;
    $('clip').scrollIntoView({ block: 'nearest' });
  });
  const read = create('button', pick('読み上げる', "Read aloud"));
  const status = create('p');
  status.className = 'sub';
  status.setAttribute('role', 'status');
  read.addEventListener('click', () => speak([text, ...observations, ...prompts].join(' '), status));
  controls.append(show, read);
  article.append(controls, status);
  $('findings').append(article);
}

async function analyzeClip(focused) {
  if (!clip || analysis || compression) return;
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
    if (!times.length || !context || !video.videoWidth) throw new Error(pick('映像を再生できる状態になってから、もう一度お試しください。', "Wait until the clip is ready to play, then try again."));
    canvas.width = Math.min(384, video.videoWidth);
    canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
    video.pause();
    video.controls = false;
    $('analysis-status').textContent = pick('物体検出モデルを読み込んでいます。', "Loading the object detection model.");
    const { createDetector } = await import('./vision.mjs?v=review-beta-20261217');
    if (run.signal.aborted) return;
    detector = await createDetector();
    for (const time of times) {
      if (run.signal.aborted) return;
      await seek(video, time, run.signal);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const items = await detector.detect(canvas);
      if (run.signal.aborted) return;
      const frame = context.getImageData(0, 0, canvas.width, canvas.height);
      addFinding(time, items, selectedClip.profile, canvas, hasLowLight(frame));
      finished += 1;
      $('analysis-status').textContent = pick(`${finished} / ${times.length} コマを解析しました。`, `Analyzed ${finished} of ${times.length} frames.`);
    }
  } catch (error) {
    if (!run.signal.aborted) $('analysis-status').textContent = english ? 'Analysis could not finish. Check video playback and your connection for the model download.' : (error.message || 'この端末で解析できませんでした。');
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
  detectionDemo?.stop();
  rideDemo.suspend();
  closeCapture();
  cancelAnalysis();
  cancelCompression();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pausePage(); });
window.addEventListener('pagehide', pausePage);
renderProfile();
renderCapture();
renderClip();

if (location.hash === '#capture') selectPage('capture');

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {
      // Learning and recording remain available while online.
    });
  }, { once: true });
}
