import { createRideDetection, inspectRideSignals } from './ride-detection.mjs';
import { createRideScene } from './ride-scene.mjs';
import { openRideVideo } from './ride-video.mjs';

const checkpoints = [0, 0.21, 0.42, 0.65, 0.84, 1];
const destinations = {
  bicycle: ['住宅街の交差点', 'Residential crossing'],
  scooter: ['公園沿いの道路', 'Road beside a park'],
  wheelchair: ['駅前の歩道', 'Sidewalk by the station'],
};
const objectLabels = {
  person: ['人', 'Person'],
  vehicle: ['車', 'Vehicle'],
  bicycle: ['自転車', 'Bicycle'],
  signal: ['信号', 'Signal'],
  sign: ['標識らしい青い円', 'Possible round blue sign'],
};
const lampLabels = {
  red: ['赤', 'red'],
  yellow: ['黄', 'yellow'],
  green: ['青', 'green'],
  unknown: ['色は未確認', 'color unconfirmed'],
};
const objectColors = {
  person: '#8feabb',
  vehicle: '#bde0ff',
  bicycle: '#dbc3ff',
  signal: '#ffcf87',
  sign: '#a9f0ef',
};
const knownObject = ({ kind, bbox }) =>
  Object.prototype.hasOwnProperty.call(objectLabels, kind) && Array.isArray(bbox) &&
  bbox.length === 4 && bbox.every(Number.isFinite) && bbox[2] > 0 && bbox[3] > 0;

function element(tag, { id, className, text } = {}) {
  const item = document.createElement(tag);
  if (id) item.id = id;
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

function button(id, className) {
  const item = element('button', { id, className });
  item.type = 'button';
  return item;
}

function drawCandidates(canvas, detections, label) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = 'bold 15px system-ui, sans-serif';
  context.textBaseline = 'middle';
  context.lineWidth = 2.5;

  for (const detection of detections) {
    const color = objectColors[detection.kind];
    const [x, y, width, height] = detection.bbox;
    const title = label(detection);
    const titleWidth = context.measureText(title).width + 11;
    const left = Math.min(Math.max(0, x), canvas.width - titleWidth);
    const top = y < 25 ? Math.min(canvas.height - 22, y + height + 3) : y - 23;
    context.strokeStyle = color;
    context.strokeRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(left, top, titleWidth, 21);
    context.fillStyle = '#112831';
    context.fillText(title, left + 5, top + 11);
  }
}

export function mountRideDemo(root, english) {
  const say = (ja, en) => english ? en : ja;
  const label = ({ kind, color, multipleColors, multipleHeads }) => {
    const name = say(...objectLabels[kind]);
    if (kind !== 'signal') return name;
    const lamp = !multipleColors && !multipleHeads && lampLabels[color] ? lampLabels[color] : lampLabels.unknown;
    return `${name} ${say(...lamp)}`;
  };
  const sceneLabel = element('span', { id: 'ride-scene-label' });
  const stage = element('div', { id: 'ride-stage' });
  const frame = element('canvas');
  const overlay = element('canvas');
  for (const canvas of [frame, overlay]) {
    canvas.width = 480;
    canvas.height = 270;
  }
  frame.dataset.rideFrame = '';
  frame.setAttribute('role', 'img');
  overlay.dataset.rideOverlay = '';
  overlay.setAttribute('aria-hidden', 'true');
  stage.append(frame, overlay);

  const tray = element('div', { className: 'ride-tray' });
  const start = button('ride-start', 'primary');
  const next = button('ride-next');
  next.textContent = say('一場面進む', 'Step forward');
  next.hidden = true;
  const useSample = button('ride-real-sample');
  useSample.textContent = say('実写で試す', 'Try real footage');
  tray.append(start, useSample, next);

  const status = element('p', { id: 'ride-status', className: 'ride-status' });
  status.setAttribute('role', 'status');
  const progress = element('progress', { id: 'ride-progress' });
  progress.max = 100;
  progress.value = 0;
  progress.setAttribute('aria-label', say('デモの進み具合', 'Ride demo progress'));
  const stageTop = element('div', { className: 'ride-stage-top' });
  const sceneType = element('span');
  stageTop.append(sceneLabel, sceneType);
  const screen = element('div', { className: 'panel screen ride-screen' });
  screen.append(tray, stageTop, stage, progress, status);

  const time = element('output', { id: 'ride-elapsed' });
  time.textContent = '—';
  time.setAttribute('aria-live', 'off');
  const clockNote = element('p', { id: 'ride-target', className: 'sub', text: say('目標 1秒以内', 'Target: within 1 second') });
  const signalTime = element('p', { id: 'ride-signal-time', className: 'sub' });
  const list = element('ul', { id: 'ride-detections' });
  const result = element('p', { id: 'ride-result' });
  const advice = element('p', { id: 'ride-advice', className: 'sub' });
  const readout = element('div', { className: 'panel ride-readout' });
  const reading = element('div', { className: 'ride-reading' });
  reading.append(element('h3', { text: say('前方の検知候補', 'Candidate detections ahead') }), result, list, advice);
  const clock = element('div', { className: 'ride-clock' });
  clock.append(element('h3', { text: say('コマの解析時間', 'Frame analysis time') }), time, clockNote, signalTime);
  readout.append(reading, clock);
  const fileInput = element('input', { id: 'ride-local-file' });
  fileInput.type = 'file';
  fileInput.accept = 'video/*,.mp4,.webm,.mov';
  fileInput.hidden = true;
  const useVideo = button('ride-open-video');
  useVideo.textContent = say('手元の動画で試す', 'Try your own road video');
  const restoreDemo = button('ride-restore-demo');
  restoreDemo.textContent = say('合成デモに戻る', 'Return to the simulation');
  restoreDemo.hidden = true;
  const videoControls = element('div', { className: 'ride-video-controls' });
  const credits = element('a', { text: say('実写の出典とライセンス', 'Footage credit and license') });
  credits.href = './ride-footage.html';
  videoControls.append(useVideo, fileInput, restoreDemo, credits);
  root.replaceChildren(screen, readout, videoControls);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let model = createRideDetection();
  let modelReady = false;
  let renderer;
  let sceneRequest;
  let mode = 'bicycle';
  let phase = 'idle';
  let token = 0;
  let position = 0;
  let checkpoint = 0;
  let timer;
  let video;
  let videoRequest;
  let videoName;

  function updateControls() {
    const names = {
      idle: ['走行デモを始める', 'Start ride demo'],
      preparing: ['準備を中止', 'Cancel setup'],
      playing: ['一時停止', 'Pause'],
      paused: ['再開', 'Resume'],
      finished: ['もう一度走る', 'Ride again'],
      failed: ['もう一度試す', 'Try again'],
    };
    start.textContent = say(...names[phase]);
    next.hidden = !modelReady || phase !== 'paused';
    useSample.hidden = Boolean(video) || phase === 'preparing' || phase === 'playing';
  }

  function showPosition(point) {
    position = point;
    if (!video) renderer?.draw(frame, { mode, progress: point });
    progress.value = Math.round(point * 100);
  }

  function resetReadout() {
    drawCandidates(overlay, [], label);
    time.textContent = '—';
    delete time.dataset.elapsedMs;
    clockNote.textContent = say('目標 1秒以内', 'Target: within 1 second');
    signalTime.textContent = '';
    delete signalTime.dataset.elapsedMs;
    result.textContent = say('デモを始めると候補が表示されます。', 'Candidates appear after starting the ride.');
    list.replaceChildren();
    advice.textContent = '';
  }

  async function openScene() {
    if (!sceneRequest) {
      sceneRequest = createRideScene().catch((error) => {
        sceneRequest = undefined;
        throw error;
      });
    }
    renderer = await sceneRequest;
  }

  function showFindings(detections, elapsedMs, withinTarget) {
    const findings = detections.filter(knownObject);
    drawCandidates(overlay, findings, label);
    time.dataset.elapsedMs = String(elapsedMs);
    time.textContent = `${(elapsedMs / 1000).toFixed(3)} ${say('秒', 's')}`;
    clockNote.textContent = withinTarget
      ? say('解析 1秒以内', 'Analysis within 1 second')
      : say('目標の1秒を超過', 'Over the 1-second target');
    const counts = new Map();
    for (const item of findings) {
      const name = label(item);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    list.replaceChildren(...Array.from(counts, ([name, count]) => element('li', {
      text: count === 1 ? name : `${name} × ${count}`,
    })));
    result.textContent = findings.length
      ? say(`${findings.length}件の候補`, `${findings.length} candidate${findings.length === 1 ? '' : 's'}`)
      : say('このコマでは候補を確認できませんでした。', 'No candidates were confirmed in this frame.');
    const kinds = new Set(findings.map(({ kind }) => kind));
    advice.textContent = kinds.has('person')
      ? say('歩行者の動きと進路を確認。通行を妨げそうなときは待ちます。', 'Check where people are moving. Wait if you would get in their way.')
      : kinds.has('signal')
        ? say('自分に向いた信号と、周囲の安全を確認します。', 'Check which signal applies to you and check your surroundings.')
        : kinds.has('vehicle') || kinds.has('bicycle')
          ? say('車や自転車の動きと間隔を確認します。', 'Check how vehicles and cycles are moving and leave room.')
          : kinds.has('sign')
            ? say('標識の図柄・補助標識と、通行できる範囲を確認します。', 'Check the sign, any supplementary plate, and where it applies.')
            : say('実際の道では、目視で周囲を確認します。', 'On the road, check your surroundings directly.');
  }

  function animateTo(target, run) {
    const origin = position;
    if (video) {
      const options = { progress: target, shouldContinue: () => run === token };
      const viewed = target > origin && !reduceMotion.matches && video.advance
        ? video.advance(frame, options) : video.draw(frame, options);
      return viewed.then((done) => {
        if (run !== token || done === false) return false;
        showPosition(target);
        return true;
      });
    }
    if (origin === target || reduceMotion.matches) {
      showPosition(target);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      let started;
      function animate(now) {
        if (run !== token) { resolve(false); return; }
        started ??= now;
        const fraction = Math.min((now - started) / 1050, 1);
        showPosition(origin + (target - origin) * fraction);
        if (fraction < 1) requestAnimationFrame(animate);
        else resolve(true);
      }
      requestAnimationFrame(animate);
    });
  }

  function stop() {
    ++token;
    clearTimeout(timer);
    model.cancel();
  }

  function sayIdle() {
    status.textContent = modelReady
      ? say('始めると景色が進み、候補を枠で示します。', 'Start to move ahead and see candidates outlined.')
      : say('初回に約20 MBのモデルを取得します。カメラの許可は不要です。', 'First run downloads about 20 MB. No camera access is needed.');
    updateControls();
  }

  function sourceLabel() {
    const caption = video ? videoName : say(...destinations[mode]);
    sceneLabel.textContent = caption;
    frame.setAttribute('aria-label', caption);
    sceneType.textContent = video ? say('実写動画', 'Real footage') : say('合成の一人称映像', 'Simulated first-person view');
    restoreDemo.hidden = !video;
  }

  function clearVideo() {
    videoRequest?.abort();
    videoRequest = undefined;
    video?.dispose();
    video = undefined;
    videoName = undefined;
  }

  function startOver() {
    stop();
    checkpoint = 0;
    phase = 'idle';
    showPosition(0);
    resetReadout();
    sayIdle();
  }

  function pause() {
    stop();
    phase = modelReady ? 'paused' : 'idle';
    status.textContent = say('一時停止しました。', 'Paused.');
    updateControls();
  }

  function failed() {
    phase = 'failed';
    status.textContent = modelReady
      ? say('このコマを検知できませんでした。もう一度試せます。', 'Could not process this frame. You can try again.')
      : say('検知を準備できませんでした。通信状態を確認して、もう一度試せます。', 'Could not prepare detection. Check your connection and try again.');
    updateControls();
  }

  async function analyzeNext(run, singleStep) {
    if (run !== token) return;
    try {
      drawCandidates(overlay, [], label);
      list.replaceChildren();
      result.textContent = say('次のコマを確認しています。', 'Checking the next frame.');
      advice.textContent = '';
      status.textContent = say('前方を確認中', 'Scanning ahead');
      if (!await animateTo(checkpoints[checkpoint], run) || run !== token) return;
      const quick = inspectRideSignals(frame);
      signalTime.dataset.elapsedMs = String(quick.elapsedMs);
      signalTime.textContent = say(
        `信号候補 ${quick.signals.length}件 · ${(quick.elapsedMs / 1000).toFixed(3)}秒`,
        `Signal scan: ${quick.signals.length} · ${(quick.elapsedMs / 1000).toFixed(3)} s`,
      );
      if (quick.signals.length) {
        drawCandidates(overlay, quick.signals, label);
        result.textContent = say('信号の候補を表示中。人や車は解析中です。', 'Showing signal candidates while looking for people and vehicles.');
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (run !== token) return;
      }
      const review = await model.detect(frame);
      if (run !== token) return;
      if (review.status === 'busy') {
        timer = setTimeout(() => void analyzeNext(run, singleStep), 80);
        return;
      }
      if (review.status !== 'done') {
        throw new Error('No result from frame detection');
      }
      showFindings(review.detections, review.elapsedMs, review.withinTarget);
      checkpoint += 1;

      if (checkpoint === checkpoints.length) {
        phase = 'finished';
        status.textContent = say('走行デモが終了しました。乗り物を変えて試せます。', 'Ride complete. Choose another mode to try it.');
      } else if (singleStep) {
        phase = 'paused';
        status.textContent = say('一場面進みました。', 'Advanced one step.');
      } else {
        status.textContent = say('検知枠を表示中', 'Showing detection boxes');
        timer = setTimeout(() => void analyzeNext(run, false), 1650);
      }
      updateControls();
    } catch {
      if (run === token) failed();
    }
  }

  async function run(singleStep = false) {
    if (phase === 'finished') startOver();
    const current = ++token;
    phase = modelReady ? 'playing' : 'preparing';
    updateControls();
    if (!modelReady) status.textContent = say('初回の検知モデルを準備中です。', 'Preparing the detection model for the first run.');
    try {
      let ready = await model.prepare();
      if (current !== token) return;
      if (!ready) ready = await model.prepare();
      if (current !== token) return;
      if (!ready) throw new Error('Detector preparation did not complete');
      modelReady = true;
      if (!video) await openScene();
      if (current !== token) return;
      phase = 'playing';
      updateControls();
      void analyzeNext(current, singleStep);
    } catch {
      if (current === token) failed();
    }
  }

  start.addEventListener('click', () => {
    if (phase === 'preparing' || phase === 'playing') pause();
    else void run();
  });
  next.addEventListener('click', () => void run(true));

  async function chooseVideo(load, name, play) {
    stop();
    clearVideo();
    const request = new AbortController();
    videoRequest = request;
    phase = 'idle';
    updateControls();
    start.disabled = true;
    useSample.disabled = true;
    status.textContent = say('動画を端末内で開いています。', 'Opening the video on your device.');
    let source;
    try {
      source = await openRideVideo(await load(), { signal: request.signal, end: 8 });
      if (request.signal.aborted) { source.dispose(); return; }
      await source.draw(frame, { progress: 0 });
      if (request.signal.aborted) { source.dispose(); return; }
      video = source;
      videoName = name;
      sourceLabel();
      startOver();
      if (play) void run();
    } catch {
      source?.dispose();
      if (request.signal.aborted) return;
      sourceLabel();
      startOver();
      status.textContent = say('動画を読み込めませんでした。別のMP4動画などで試せます。', 'Could not read this video. Try a supported file, such as an MP4.');
    } finally {
      if (videoRequest === request) {
        videoRequest = undefined;
        start.disabled = false;
        useSample.disabled = false;
      }
    }
  }

  useVideo.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (file) void chooseVideo(() => file, say('手元の動画・冒頭8秒まで', 'Your road video · first 8 seconds'), false);
  });
  useSample.addEventListener('click', () => void chooseVideo(async () => {
    const parts = await Promise.all([import('./ride-sample-1.mjs'), import('./ride-sample-2.mjs'), import('./ride-sample-3.mjs')]);
    const bytes = atob(parts.map(({ default: chunk }) => chunk).join(''));
    return new Blob([Uint8Array.from(bytes, (character) => character.charCodeAt(0))], { type: 'video/mp4' });
  }, say('愛知県長久手市・自転車からの実写', 'Nagakute, Aichi · Bicycle POV'), true));
  restoreDemo.addEventListener('click', () => setMode(mode));

  function setMode(value) {
    if (!Object.prototype.hasOwnProperty.call(destinations, value)) return;
    mode = value;
    clearVideo();
    start.disabled = false;
    useSample.disabled = false;
    sourceLabel();
    startOver();
  }

  setMode(mode);
  void openScene().then(() => showPosition(position)).catch(() => {
    status.textContent = say('風景の読み込みに失敗しました。開始すると再試行します。', 'Could not open the scenery. Start the ride to try again.');
  });

  return {
    setMode,
    suspend() {
      if (phase === 'preparing' || phase === 'playing') pause();
    },
    close() {
      stop();
      clearVideo();
      start.disabled = false;
      useSample.disabled = false;
      sourceLabel();
      model.dispose();
      model = createRideDetection();
      modelReady = false;
      startOver();
    },
  };
}
