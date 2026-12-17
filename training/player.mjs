import { createRideDetection } from '../src/ride-detection.mjs';
import { analyzeFrame } from './frame.mjs';

const $ = id => document.getElementById(id);
const video = document.querySelector('video');
const boxes = $('boxes');
const review = $('review');
const detector = createRideDetection();
const chapters = [
  [0, '川の土手', 'Riverbank'],
  [9, '信号のある交差点', 'Signalized intersection'],
  [24, '駅前の商店街', 'Station shopping street'],
  [33, '街道沿いの歩道', 'Roadside sidewalk'],
  [41, '自転車可の緑道', 'Shared greenway'],
  [48, '住宅街の細い道', 'Narrow residential path'],
];
const labels = {
  person: ['人', 'Person'], bicycle: ['自転車', 'Bicycle'], vehicle: ['車両', 'Vehicle'],
  sign: ['青い円形標識の候補', 'Possible round blue sign'], signal: ['信号の候補', 'Possible signal'],
  red: ['赤', 'Red'], yellow: ['黄', 'Yellow'], green: ['青', 'Green'], unknown: ['色不明', 'Color unknown'],
};

const translated = [...document.querySelectorAll('[data-en]')].map(el => [el, el.textContent, el.dataset.en]);
let english = new URLSearchParams(location.search).get('lang') === 'en';
const pick = (ja, en) => english ? en : ja;
let busy = false;
let revision = 0;
let pending;
let results;
let notice;
let chapterIndex;

function showChapter() {
  const index = video.currentTime >= 57 ? -1 : chapters.filter(([start]) => start <= video.currentTime).length - 1;
  if (chapterIndex === index) return;
  chapterIndex = index;
  [...$('chapters').children].forEach((button, i) => {
    if (i === index) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  $('scene').textContent = index < 0 ? pick('おわりに', 'Closing') : chapters[index][english ? 2 : 1];
}

function controls() {
  const action = results ? pick('結果を閉じる', 'Close results') : pick('止めて解析', 'Pause & analyze');
  if (review.textContent !== action) review.textContent = action;
  const transport = video.ended ? pick('もう一度', 'Replay') :
    video.paused ? pick('再生', 'Play') : pick('一時停止', 'Pause');
  if ($('play').textContent !== transport) $('play').textContent = transport;
  const disabled = Boolean(busy || video.error || video.seeking || video.readyState < 2 || video.currentTime >= 57);
  if (review.disabled !== disabled) review.disabled = disabled;
  showChapter();
}

function status() {
  $('findings').textContent = '';
  $('info').hidden = Boolean(results);
  $('caution').hidden = !results;
  const out = $('status');
  delete out.dataset.elapsedMs;
  out.textContent = notice ? pick(...notice) : '';
  if (!results) return;
  const { detections, elapsedMs, time } = results;
  const position = time.toFixed(2);
  const seconds = (elapsedMs / 1000).toFixed(3);
  out.dataset.elapsedMs = String(elapsedMs);
  const count = detections.length;
  const findings = count ? pick('候補 ' + count + ' 件', count + (count === 1 ? ' candidate' : ' candidates')) :
    pick('候補を見つけられませんでした', 'No candidates found');
  out.textContent = pick(position + '秒の映像　解析 ' + seconds + '秒　' + findings,
    'Frame at ' + position + ' s · Analysis ' + seconds + ' s · ' + findings);
  detections.forEach((d, i) => {
    const item = document.createElement('li');
    const number = document.createElement('span');
    number.textContent = String(i + 1);
    let name = pick(...labels[d.kind]);
    if (d.kind === 'signal') {
      name += ' · ' + pick(...labels[d.color || 'unknown']);
      if (d.signalContext !== 'single') name += pick('（複数の可能性）', ' (possibly multiple)');
    }
    // A model score describes the object class, not the signal colour.
    if (d.kind !== 'signal' && Number.isFinite(d.score)) {
      name += pick('　スコア ', ' · Score ') + d.score.toFixed(2);
    }
    item.append(number, name);
    $('findings').append(item);
  });
}

function draw(detections) {
  const ctx = boxes.getContext('2d');
  ctx.clearRect(0, 0, boxes.width, boxes.height);
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  detections.forEach(({ bbox: [x, y, width, height] }, i) => {
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#102936';
    ctx.strokeRect(x, y, width, height);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#74ffe0';
    ctx.strokeRect(x, y, width, height);
    const left = Math.min(x, boxes.width - 31);
    const top = y < 26 ? y : y - 25;
    ctx.fillStyle = '#102936';
    ctx.fillRect(left, top, 31, 25);
    ctx.fillStyle = 'white';
    ctx.fillText(String(i + 1), left + 15.5, top + 20);
  });
  boxes.hidden = !detections.length;
}

function invalidate() {
  revision++;
  detector.cancel();
  results = undefined;
  notice = undefined;
  boxes.hidden = true;
  video.controls = true;
  status();
  controls();
}

async function inspect() {
  if (review.disabled) return;
  video.pause();
  invalidate();
  const request = revision;
  const time = video.currentTime;
  busy = true;
  controls();
  notice = ['検知モデルを準備しています…', 'Preparing the detector…'];
  status();
  try {
    if (!await detector.prepare() || revision !== request) return;
    notice = ['このコマを解析しています…', 'Checking this frame…'];
    status();
    const result = await analyzeFrame(detector, video);
    if (revision !== request || result.status !== 'done') return;
    results = { ...result, time };
    // Native controls can cover the burnt-in subtitles while paused.
    video.controls = false;
    draw(result.detections);
  } catch {
    if (revision !== request) return;
    invalidate();
    notice = ['解析できませんでした。通信環境を確認して再度お試しください。',
      'Analysis unavailable. Check your connection and try again.'];
  } finally {
    busy = false;
    controls();
    status();
  }
}

function seekPending() {
  if (pending !== undefined && video.readyState >= 1) {
    video.currentTime = pending;
    pending = undefined;
  }
}

async function play(start) {
  invalidate();
  if (video.error) video.load();
  pending = start;
  seekPending();
  const rect = $('stage').getBoundingClientRect();
  if (rect.top < 0 || rect.bottom > innerHeight) $('stage').scrollIntoView({ block: 'start' });
  try {
    await video.play();
  } catch (error) {
    if (error.name === 'AbortError' || video.error) return;
    notice = ['動画の再生ボタンを押してください。', 'Use the play button on the video.'];
    status();
  }
}

// The optional transcript provides larger text and chapter links. The
// detector never receives caption text, chapter names or a playback time.
let captions;
function renderCaptions() {
  if (!captions) return;
  $('lines').textContent = '';
  for (const [start, , ja, en] of captions) {
    const button = document.createElement('button');
    button.type = 'button';
    const time = document.createElement('time');
    time.dateTime = 'PT' + start + 'S';
    time.textContent = '0:' + String(Math.floor(start)).padStart(2, '0');
    button.append(time, pick(ja, en));
    button.addEventListener('click', () => play(start));
    $('lines').append(button);
  }
}

$('transcript').addEventListener('toggle', async () => {
  if (!$('transcript').open || captions) return;
  try {
    const response = await fetch('./cues.json');
    if (!response.ok) throw new Error('Transcript unavailable');
    captions = await response.json();
    renderCaptions();
  } catch {
    $('lines').textContent = pick('台本を読み込めませんでした。', 'Transcript unavailable.');
  }
});

function localize() {
  document.documentElement.lang = english ? 'en' : 'ja';
  document.title = pick('3D自転車講習 · 自転車ルールコーチ', '3D cycling lesson · Bicycle Rule Coach');
  $('language').lang = pick('en', 'ja');
  $('language').textContent = pick('English', '日本語');
  $('back').href = pick('../index.html', '../en.html');
  $('privacy').href = pick('../privacy.html#ja', '../privacy.html#en');
  video.setAttribute('aria-label', pick('3D自転車講習', '3D cycling lesson'));
  for (const [el, ja, en] of translated) el.textContent = pick(ja, en);
  $('chapters').textContent = '';
  for (const [start, ja, en] of chapters) {
    const button = document.createElement('button');
    button.type = 'button';
    const time = document.createElement('time');
    time.dateTime = 'PT' + start + 'S';
    time.textContent = '0:' + String(start).padStart(2, '0');
    button.append(time, pick(ja, en));
    button.addEventListener('click', () => play(start));
    $('chapters').append(button);
  }
  renderCaptions();
  chapterIndex = undefined;
  controls();
  status();
}

$('language').addEventListener('click', () => {
  english = !english;
  localize();
  const url = new URL(location.href);
  url.searchParams.set('lang', document.documentElement.lang);
  history.replaceState(null, '', url);
});
$('play').addEventListener('click', () => {
  if (video.paused) play(video.ended ? 0 : undefined);
  else video.pause();
});
review.addEventListener('click', () => results ? invalidate() : inspect());
video.addEventListener('loadedmetadata', seekPending);
video.addEventListener('play', invalidate);
video.addEventListener('seeking', invalidate);
for (const event of ['pause', 'seeked', 'loadeddata', 'timeupdate', 'ended', 'canplay']) {
  video.addEventListener(event, controls);
}
video.addEventListener('error', () => {
  invalidate();
  notice = ['動画を読み込めませんでした。接続を確認し、再生を押してください。',
    'Video unavailable. Check your connection and press Play to retry.'];
  status();
});
window.addEventListener('pagehide', event => {
  video.pause();
  invalidate();
  if (!event.persisted) detector.dispose();
});
localize();
