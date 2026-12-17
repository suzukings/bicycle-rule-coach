import { findBlueSignCandidates } from './road-evidence.mjs';

const evidence = document.getElementById('road-evidence');
const video = document.getElementById('clip');
const pick = (ja, en) => document.documentElement.lang === 'en' ? en : ja;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text) {
  const node = element('button', text);
  node.type = 'button';
  return node;
}

function currentFrame() {
  if (!video.controls || video.readyState < 2 || video.seeking || !video.videoWidth) {
    throw new Error(pick('映像を再生できる状態で、見たいコマに合わせてください。', 'Load the recording and seek to the frame you want to review.'));
  }
  video.pause();
  const timestamp = video.currentTime;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(480, video.videoWidth);
  canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !Number.isFinite(timestamp)) throw new Error(pick('このコマは取得できませんでした。', 'This frame could not be captured.'));
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return { canvas, context, timestamp };
}

function mount() {
  const panel = element('article', '', 'panel strip road-evidence');
  panel.setAttribute('aria-labelledby', 'road-evidence-title');
  const title = element('h3', pick('映像で標識と左折車を確認', 'Review signs and left-turning vehicles'));
  title.id = 'road-evidence-title';
  const intro = element('p', pick('録画の再生位置を確認したい場面に合わせ、表示中のコマを取り込みます。', 'Seek to the scene you want to review and capture the current frame.'), 'sub');
  const sections = element('div', '', 'evidence-sections');
  const signSection = element('section', '', 'evidence-section');
  const carSection = element('section', '', 'evidence-section');
  const signButton = button(pick('表示中のコマで標識候補を確認', 'Check this frame for possible signs'));
  const beforeButton = button(pick('手前のコマを入れる', 'Capture the earlier frame'));
  const afterButton = button(pick('後のコマを入れる', 'Capture the later frame'));
  const clear = button(pick('比較を消去', 'Clear comparison'));
  clear.hidden = true;
  const actions = element('div', '', 'row');
  actions.append(beforeButton, afterButton, clear);
  const comparison = element('div', '', 'evidence-comparison');
  const signPreview = element('div', '', 'evidence-preview');
  const signStatus = element('p', '', 'sub');
  const carStatus = element('p', '', 'sub');
  signStatus.setAttribute('role', 'status');
  carStatus.setAttribute('role', 'status');
  let before;
  let after;
  let source;

  const timeLabel = (timestamp) => pick(`再生位置 ${timestamp.toFixed(2)} 秒`, `at ${timestamp.toFixed(2)} s`);

  function figure(frame, caption) {
    const node = element('figure');
    frame.canvas.setAttribute('role', 'img');
    frame.canvas.setAttribute('aria-label', caption);
    node.append(frame.canvas, element('figcaption', caption));
    return node;
  }

  function syncButtons() {
    const ready = Boolean(video.getAttribute('src')) && video.controls &&
      video.readyState >= 2 && !video.seeking && Boolean(video.videoWidth);
    signButton.disabled = !ready;
    beforeButton.disabled = !ready;
    afterButton.disabled = !ready || !before;
    clear.hidden = !before;
  }

  function renderComparison() {
    comparison.replaceChildren();
    if (before) comparison.append(figure(before, `${pick('手前のコマ', 'Earlier frame')} · ${timeLabel(before.timestamp)}`));
    if (after) comparison.append(figure(after, `${pick('後のコマ', 'Later frame')} · ${timeLabel(after.timestamp)}`));
    syncButtons();
  }

  function resetComparison() {
    before = undefined;
    after = undefined;
    carStatus.textContent = '';
    renderComparison();
  }

  function sourceChanged() {
    const nextSource = video.getAttribute('src');
    if (source !== nextSource) {
      source = nextSource;
      resetComparison();
      signPreview.replaceChildren();
      signStatus.textContent = '';
    }
    syncButtons();
  }

  signButton.addEventListener('click', () => {
    try {
      const frame = currentFrame();
      const { canvas, context } = frame;
      const candidates = findBlueSignCandidates(context.getImageData(0, 0, canvas.width, canvas.height));
      for (const { x, y, width, height } of candidates) {
        context.lineWidth = 4;
        context.strokeStyle = '#14202a';
        context.strokeRect(x, y, width, height);
        context.lineWidth = 2;
        context.strokeStyle = '#ffe169';
        context.strokeRect(x, y, width, height);
      }
      signPreview.replaceChildren(figure(frame, `${pick('標識の確認用コマ', 'Sign review frame')} · ${timeLabel(frame.timestamp)}`));
      signStatus.textContent = candidates.length
        ? pick(
          `青い円形の候補 ${candidates.length} 箇所。枠の中の絵柄と、どちら側の歩道に向いているかを確認してください。`,
          `Possible blue circles: ${candidates.length}. Check the symbols in the boxes and which sidewalk the signs face.`,
        )
        : pick('このコマで青い円形の候補は見つかりませんでした。標識の有無は不明です。', 'No possible blue circles were found in this frame. A sign may still be present.');
    } catch {
      signPreview.replaceChildren();
      signStatus.textContent = pick('このコマは取り込めませんでした。別の再生位置でお試しください。', 'This frame could not be captured. Try another playback position.');
    }
  });

  beforeButton.addEventListener('click', () => {
    try {
      before = currentFrame();
      after = undefined;
      renderComparison();
      carStatus.textContent = pick('続く場面に再生位置を移し、「後のコマを入れる」を押してください。', 'Seek to a later point and select “Capture the later frame.”');
    } catch (error) {
      carStatus.textContent = error.message;
    }
  });

  afterButton.addEventListener('click', () => {
    try {
      const frame = currentFrame();
      if (!before || frame.timestamp <= before.timestamp) {
        carStatus.textContent = pick('「手前のコマ」より後の再生位置を選んでください。', 'Choose a playback position after the earlier frame.');
        return;
      }
      after = frame;
      renderComparison();
      carStatus.textContent = pick(
        '車両の向きと縁石・車線を手掛かりに、進路が重なる場所が見えるか確認してください。',
        'Use the vehicle’s orientation, curbs and lane markings to check where the paths may cross.',
      );
    } catch (error) {
      carStatus.textContent = error.message;
    }
  });

  clear.addEventListener('click', resetComparison);
  for (const event of ['loadeddata', 'canplay', 'seeking', 'seeked', 'emptied', 'error']) {
    video.addEventListener(event, syncButtons);
  }
  const observer = new MutationObserver(sourceChanged);
  observer.observe(video, { attributes: true, attributeFilter: ['src', 'controls'] });

  signSection.append(
    element('h4', pick('歩道の標識', 'Sidewalk signs')),
    element('p', pick(
      '青い円の候補を枠で示します。「自転車及び歩行者専用」などの絵柄や補助標識は目視で確認します。',
      'Boxes highlight possible blue circles. Check symbols such as “Bicycles and pedestrians only” and any supplementary signs yourself.',
    ), 'sub'),
    signButton, signStatus, signPreview,
  );
  carSection.append(
    element('h4', pick('左折車と自分の進路', 'Left-turning vehicles and your path')),
    element('p', pick(
      '左折前後の2コマを比べます。車の向き、自分が走っていた側、縁石や路面表示を確認します。',
      'Compare two frames around the turn. Check the vehicle’s orientation, your side of the road, curbs and road markings.',
    ), 'sub'),
    actions, carStatus, comparison,
  );
  sections.append(signSection, carSection);
  panel.append(title, intro, sections);
  evidence.replaceChildren(panel);
  sourceChanged();
}

if (evidence && video) mount();
