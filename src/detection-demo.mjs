/* These two example frames are original staged illustrations for this project. */
const samples = [
  {
    title: ['交差点の手前', 'Before the crossing'],
    image: 'data:image/jpeg;base64,' + [
      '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',
    ].join(''),
  },
  {
    title: ['交差点まわり', 'Around the crossing'],
    image: 'data:image/jpeg;base64,' + [
      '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',
    ].join(''),
  },
];

const kinds = {
  person: { name: ['人候補', 'Possible person'], color: '#84ffc6' },
  vehicle: { name: ['車候補', 'Possible vehicle'], color: '#8bdcff' },
  bicycle: { name: ['自転車候補', 'Possible bicycle'], color: '#dec2ff' },
  signal: { name: ['信号候補', 'Possible signal'], color: '#ffe280' },
  sign: { name: ['標識候補', 'Possible sign'], color: '#fdbafe' },
};

const signalColors = {
  red: ['赤', 'Red'],
  yellow: ['黄', 'Yellow'],
  green: ['青', 'Green'],
  unknown: ['色は不明', 'Color unknown'],
};

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function demoButton(label, className) {
  const button = node('button', label, className);
  button.type = 'button';
  return button;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function circle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
}

function drawExampleSignal(context, x, y, pitch, active) {
  const radius = pitch * 0.38;
  context.fillStyle = '#667580';
  context.fillRect(x - pitch * 0.65, y - radius * 1.45, pitch * 3.3, radius * 2.9);
  const lampColors = ['#43f69a', '#ffce48', '#fc3b43'];
  for (let slot = 0; slot < lampColors.length; slot += 1) {
    const centerX = x + slot * pitch;
    circle(context, centerX, y, radius * 1.24);
    context.fillStyle = '#151e26';
    context.fill();
    circle(context, centerX, y, radius);
    context.fillStyle = slot === active ? lampColors[slot] : '#2d3942';
    context.fill();
  }
}

// In the crossing example the lamps and the generic bicycle sign are drawn
// as controlled test features onto the staged photograph. The detector sees
// only the resulting image pixels, without access to these coordinates.
function drawCrossingFixtures(context, width, height) {
  context.save();
  context.scale(width / 500, height / 281);
  drawExampleSignal(context, 312, 27, 22, 2);
  drawExampleSignal(context, 115, 58, 17, 0);

  context.translate(474, 78);
  circle(context, 0, 0, 23);
  context.fillStyle = '#0b56bb';
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = '#f3f5f7';
  context.lineJoin = 'round';
  circle(context, -9, 6, 5.8);
  context.stroke();
  circle(context, 9, 6, 5.8);
  context.stroke();
  context.beginPath();
  context.moveTo(-9, 6);
  context.lineTo(-4, -4);
  context.lineTo(5, -4);
  context.lineTo(-1, 6);
  context.lineTo(-9, 6);
  context.moveTo(-1, 6);
  context.lineTo(-7, -8);
  context.lineTo(-10, -8);
  context.moveTo(9, 6);
  context.lineTo(5, -8);
  context.lineTo(10, -8);
  context.stroke();
  context.restore();
}

function drawFrame(canvas, image, detections, translate, crossing) {
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.drawImage(image, 0, 0);
  if (crossing) drawCrossingFixtures(context, canvas.width, canvas.height);
  context.font = 'bold 13px system-ui, sans-serif';

  for (const { kind, bbox } of detections) {
    const [x, y, width, height] = bbox;
    const { name, color } = kinds[kind];
    const label = translate(name);
    const boxWidth = context.measureText(label).width + 10;
    const labelX = Math.max(0, Math.min(x, canvas.width - boxWidth));
    const labelY = Math.max(0, Math.min(y - 18, canvas.height - 18));
    context.strokeStyle = '#132434';
    context.lineWidth = 4;
    context.strokeRect(x, y, width, height);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.fillStyle = '#132434';
    context.fillRect(labelX, labelY, boxWidth, 18);
    context.fillStyle = color;
    context.fillText(label, labelX + 5, labelY + 13);
  }
  return true;
}

export function mountDetectionDemo(root) {
  const english = document.documentElement.lang === 'en';
  const say = (ja, en) => english ? en : ja;
  const translate = ([ja, en]) => say(ja, en);
  const panel = node('article', '', 'panel screen');
  const aside = node('article', '', 'panel readout');
  const stage = node('div', '', 'stage');
  const canvas = node('canvas');
  canvas.width = 500;
  canvas.height = 280;
  canvas.style.objectFit = 'contain';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', say('サンプル画像', 'Sample image'));
  stage.append(canvas);

  const choices = node('div', '', 'player row');
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', say('見る場面', 'Scene to view'));
  const sampleButtons = samples.map(({ title }, index) => {
    const choice = demoButton(translate(title));
    choice.addEventListener('click', () => void show(index));
    choices.append(choice);
    return choice;
  });
  panel.append(stage, choices);

  const run = demoButton(say('この場面を検知', 'Detect this scene'), 'primary');
  const runBoth = demoButton(say('2場面を続けて見る', 'Detect both scenes'));
  const cancel = demoButton(say('中止', 'Cancel'));
  cancel.hidden = true;
  const controls = node('div', '', 'row');
  controls.append(run, runBoth, cancel);

  const status = node('p', '', 'sub');
  status.setAttribute('role', 'status');
  const details = node('ul');
  details.hidden = true;
  const notice = node('p', '', 'box');
  notice.hidden = true;
  aside.append(
    node('h3', say('映像の検知デモ', 'Road detection demo')),
    node('p', say(
      '作成した2枚の合成サンプルを使います。検知を始めると、初回は約20 MBのモデルを取得し、端末内で解析します。',
      'Uses two staged sample images, including illustrated signals and a sign. Start detection to download about 20 MB the first time and process the images on this device.',
    ), 'sub'),
    controls,
    status,
    details,
    notice,
  );

  const grid = node('div', '', 'grid');
  grid.append(panel, aside);
  root.replaceChildren(grid);
  const images = new Map();
  const results = new Map();
  let selected = 0;
  let renderNumber = 0;
  let operation;

  function imageAt(index) {
    if (!images.has(index)) images.set(index, loadImage(samples[index].image));
    return images.get(index);
  }

  function showDetails(detections) {
    details.replaceChildren();
    details.hidden = !detections.length;
    for (const item of detections) {
      const label = translate(kinds[item.kind].name);
      const observation = item.kind === 'signal'
        ? ': ' + translate((!item.multipleHeads && !item.multipleColors && signalColors[item.color]) || signalColors.unknown)
        : item.kind === 'sign' ? ': ' + say('青い円形、種類は未確認', 'Blue circle, sign type unconfirmed') : '';
      details.append(node('li', label + observation));
    }

    const severalSignals = detections.filter(({ kind }) => kind === 'signal').length > 1 ||
      detections.some(({ signalContext }) => signalContext === 'multiple' || signalContext === 'conflicting');
    notice.hidden = false;
    notice.textContent = severalSignals
      ? say(
        '複数の信号候補が写っています。自分に適用される信号は要確認です。',
        'Several possible signals are visible. Which one applies to your route needs checking.',
      )
      : say(
        '枠は映像内の候補です。信号や標識の色・種類、通行の判断は現地で確かめてください。',
        'Boxes mark image candidates. Check the actual signal, sign, and route before making a road decision.',
      );
  }

  async function show(index) {
    const render = ++renderNumber;
    selected = index;
    sampleButtons.forEach((button, position) => {
      button.classList.toggle('selected', position === index);
      button.setAttribute('aria-pressed', String(position === index));
    });
    const findings = results.get(index);
    details.hidden = true;
    notice.hidden = true;
    if (!operation) status.textContent = findings
      ? say(`${findings.length}件の候補を表示しています。`, `Showing ${findings.length} candidate(s).`)
      : say('「この場面を検知」を押すと候補を探します。', 'Select “Detect this scene” to look for candidates.');

    canvas.setAttribute('aria-label', translate(samples[index].title));
    try {
      const image = await imageAt(index);
      if (render !== renderNumber) return;
      if (!drawFrame(canvas, image, findings || [], translate, index === 1)) throw new Error('canvas-unavailable');
      if (findings) showDetails(findings);
    } catch (error) {
      if (render !== renderNumber) return;
      run.disabled = true;
      runBoth.disabled = true;
      status.textContent = say('サンプル画像を表示できませんでした。', 'Could not display this sample image.');
      if (operation) throw error;
    }
  }

  function setBusy(busy) {
    root.setAttribute('aria-busy', String(busy));
    run.disabled = busy;
    runBoth.disabled = busy;
    cancel.hidden = !busy;
    cancel.disabled = false;
    for (const button of sampleButtons) button.disabled = busy;
  }

  function stop() {
    if (!operation || operation.stopped) return;
    operation.stopped = true;
    operation.detector?.dispose();
    operation.resume?.();
    cancel.disabled = true;
    status.textContent = say('検知を中止しました。表示済みの候補は場面を選び直すと確認できます。', 'Detection canceled. Reopen a processed scene to see its candidates.');
  }

  async function detect(indices) {
    if (operation) return;
    const work = { stopped: false, detector: null, resume: null };
    operation = work;
    setBusy(true);
    try {
      await show(indices[0]);
      if (work.stopped) return;
      status.textContent = say('検知モデルを準備しています。', 'Preparing the detection model.');
      const { createDetector } = await import('./vision.mjs?v=review-beta-20261217');
      if (work.stopped) return;
      work.detector = await createDetector();
      if (work.stopped) return;

      for (const [position, index] of indices.entries()) {
        results.delete(index);
        await show(index);
        if (work.stopped) break;
        status.textContent = say(`場面 ${position + 1} / ${indices.length} を検知しています。`, `Detecting scene ${position + 1} of ${indices.length}.`);
        const detections = await work.detector.detect(canvas);
        if (work.stopped) break;
        const valid = detections.filter(({ kind, bbox }) =>
          Object.prototype.hasOwnProperty.call(kinds, kind) && Array.isArray(bbox) && bbox.length === 4 &&
          bbox.every(Number.isFinite) && bbox[2] > 0 && bbox[3] > 0);
        results.set(index, valid);
        await show(index);
        if (work.stopped) break;
        status.textContent = valid.length
          ? say(`${valid.length}件の候補を検出しました。`, `Detected ${valid.length} candidate(s).`)
          : say('この映像から候補を確認できませんでした。', 'Could not confirm candidates from this frame.');
        if (position + 1 < indices.length) {
          // Leave time to examine each result before showing the next sample.
          await new Promise((resolve) => {
            const timer = setTimeout(resolve, 1350);
            work.resume = () => {
              clearTimeout(timer);
              resolve();
            };
          });
          work.resume = null;
          if (work.stopped) break;
        }
      }
    } catch {
      if (!work.stopped) status.textContent = say(
        '検知を完了できませんでした。通信状態やブラウザを確認して、もう一度お試しください。',
        'Detection could not finish. Check the connection or browser and try again.',
      );
    } finally {
      work.detector?.dispose();
      operation = null;
      setBusy(false);
    }
  }

  run.addEventListener('click', () => void detect([selected]));
  runBoth.addEventListener('click', () => void detect(samples.map((_, index) => index)));
  cancel.addEventListener('click', stop);
  void show(0);
  return { stop };
}
