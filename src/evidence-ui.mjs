import { findBlueSignCandidates } from './road-evidence.mjs';

const evidence = document.getElementById('road-evidence');
const video = document.getElementById('clip');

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
    throw new Error('映像を再生できる状態で、見たいコマに合わせてください。');
  }
  video.pause();
  const timestamp = video.currentTime;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(480, video.videoWidth);
  canvas.height = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !Number.isFinite(timestamp)) throw new Error('このコマは取得できませんでした。');
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return { canvas, context, timestamp };
}

function mount() {
  const panel = element('article', '', 'panel strip road-evidence');
  panel.setAttribute('aria-labelledby', 'road-evidence-title');
  const title = element('h3', '映像で標識と左折車を確認');
  title.id = 'road-evidence-title';
  const intro = element('p', '録画の再生位置を確認したい場面に合わせ、表示中のコマを取り込みます。', 'sub');
  const sections = element('div', '', 'evidence-sections');
  const signSection = element('section', '', 'evidence-section');
  const carSection = element('section', '', 'evidence-section');
  const signButton = button('表示中のコマで標識候補を確認');
  const beforeButton = button('手前のコマを入れる');
  const afterButton = button('後のコマを入れる');
  const clear = button('比較を消去');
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

  const timeLabel = (timestamp) => `再生位置 ${timestamp.toFixed(2)} 秒`;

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
    if (before) comparison.append(figure(before, `手前のコマ · ${timeLabel(before.timestamp)}`));
    if (after) comparison.append(figure(after, `後のコマ · ${timeLabel(after.timestamp)}`));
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
      signPreview.replaceChildren(figure(frame, `標識の確認用コマ · ${timeLabel(frame.timestamp)}`));
      signStatus.textContent = candidates.length
        ? `青い円形の候補 ${candidates.length} 箇所。枠の中の絵柄と、どちら側の歩道に向いているかを確認してください。`
        : 'このコマで青い円形の候補は見つかりませんでした。標識の有無は不明です。';
    } catch {
      signPreview.replaceChildren();
      signStatus.textContent = 'このコマは取り込めませんでした。別の再生位置でお試しください。';
    }
  });

  beforeButton.addEventListener('click', () => {
    try {
      before = currentFrame();
      after = undefined;
      renderComparison();
      carStatus.textContent = '続く場面に再生位置を移し、「後のコマを入れる」を押してください。';
    } catch (error) {
      carStatus.textContent = error.message;
    }
  });

  afterButton.addEventListener('click', () => {
    try {
      const frame = currentFrame();
      if (!before || frame.timestamp <= before.timestamp) {
        carStatus.textContent = '「手前のコマ」より後の再生位置を選んでください。';
        return;
      }
      after = frame;
      renderComparison();
      carStatus.textContent = '車両の向きと縁石・車線を手掛かりに、進路が重なる場所が見えるか確認してください。';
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
    element('h4', '歩道の標識'),
    element('p', '青い円の候補を枠で示します。「自転車及び歩行者専用」などの絵柄や補助標識は目視で確認します。', 'sub'),
    signButton, signStatus, signPreview,
  );
  carSection.append(
    element('h4', '左折車と自分の進路'),
    element('p', '左折前後の2コマを比べます。車の向き、自分が走っていた側、縁石や路面表示を確認します。', 'sub'),
    actions, carStatus, comparison,
  );
  sections.append(signSection, carSection);
  panel.append(title, intro, sections);
  evidence.replaceChildren(panel);
  sourceChanged();
}

if (evidence && video) mount();
