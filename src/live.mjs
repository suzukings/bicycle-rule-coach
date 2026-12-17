// SPDX-License-Identifier: MIT
import { openCamera } from './capture.mjs';
import { createDetector } from './vision.mjs';
import { hasLowLight } from './recording-light.mjs';
import { reviewSignalFrame, reviewSignalCandidates } from './signal-review-adapter.mjs';
import { createLiveRules } from './live-rules.mjs';

const $ = id => document.getElementById(id);
const english = document.documentElement.lang === 'en';
const tr = (ja, en) => english ? en : ja;
const feed = $('feed'), boxes = $('boxes'), status = $('status');
const ink = boxes.getContext('2d');
const labels = english
  ? { person:'Person', bicycle:'Bicycle', vehicle:'Vehicle', signal:'Signal', sign:'Sign' }
  : { person:'人', bicycle:'自転車', vehicle:'車両', signal:'信号', sign:'標識' };
const unclear = tr('周囲を直接確認してください。','Check your surroundings directly.');
const synth = window.speechSynthesis;
let active;
const modePref = new URLSearchParams(location.search).get('mode');
if (['bicycle','scooter','wheelchair'].includes(modePref)) $('mode').value = modePref;

function notice(session, message) {
  if (active !== session) return;
  status.textContent = [message,session.voiceError].filter(Boolean).join(' · ');
}

function silence(s) {
  if (!s.utterance) return;
  s.utterance = null;
  synth?.cancel();
}

function say(s, text) {
  if (!text || !s.voice || active !== s || s.voiceError) return;
  const onFail = () => {
    s.voiceError = tr('音声が使えません。安全な場所で設定を確認。','No audio. Check settings while stopped.');
    notice(s,s.label);
  };
  try {
    if (!synth || !window.SpeechSynthesisUtterance) return onFail();
    silence(s);
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = english ? 'en-US' : 'ja-JP';
    const local = synth.getVoices().find(v=>v.localService && v.lang.slice(0,2).toLowerCase() === speech.lang.slice(0,2));
    if (local) speech.voice = local;
    speech.onend = () => { if (s.utterance === speech) s.utterance = null; };
    speech.onerror = () => { if (s.utterance === speech && active === s) onFail(); };
    s.utterance = speech;
    synth.speak(speech);
  } catch { onFail(); }
}

function resetDisplay(text = unclear) {
  ink.clearRect(0,0,boxes.width,boxes.height);
  $('advice').textContent = text;
  $('latency').textContent = $('observed').textContent = '';
}

function stop(s, message) {
  if (!s || active !== s) return;
  active = undefined;
  s.abort.abort();
  clearTimeout(s.timer);
  clearTimeout(s.expire);
  clearTimeout(s.loadTimer);
  if (s.tick != null) feed.cancelVideoFrameCallback?.(s.tick);
  silence(s);
  s.detector?.dispose();
  s.camera?.close();
  feed.pause();
  if (feed.srcObject) {
    feed.srcObject.getTracks().forEach(t=>t.stop());
    feed.srcObject = null;
  }
  feed.removeAttribute('src');
  feed.load();
  s.frame.width = s.frame.height = 1;
  if (s.upper) s.upper.canvas.width = s.upper.canvas.height = 1;
  resetDisplay('');
  $('stage').hidden = true;
  $('setup').hidden = false;
  status.textContent = message || tr('解析を終了しました。','Analysis stopped.');
}

function render(s,items,result,latency,width,height) {
  clearTimeout(s.expire);
  if (boxes.width !== width || boxes.height !== height) {
    boxes.width = width;
    boxes.height = height;
  }
  resetDisplay(result.text);
  $('advice').dataset.cue = result.key;
  const show = result.key !== 'stale' && result.key !== 'dark';
  const counts = new Map();
  for (const item of show ? items : []) {
    const label = labels[item.kind];
    if (!label || !Array.isArray(item.bbox) || !item.bbox.every(Number.isFinite)) continue;
    const [x,y,w,h] = item.bbox;
    counts.set(label, (counts.get(label) || 0)+1);
    ink.strokeStyle = item.kind === 'signal' ? '#ffcc61' : '#56e9da';
    ink.lineWidth = 3;
    ink.strokeRect(x,y,w,h);
  }
  const observed = [...counts].map(([k,n])=>k+' ×'+n).join(' · ');
  $('observed').textContent = observed ? tr('候補 ','Possible ')+observed : tr('目視で確認','Check directly');
  $('latency').textContent = tr('解析 ','Analysis ')+(latency/1000).toFixed(2)+tr(' 秒',' s');
  if (result.key === 'stale' || result.key === 'dark') silence(s);
  say(s,result.say);
  // A stalled video must not leave old boxes or a confident-sounding message.
  s.expire = setTimeout(() => {
    if (active !== s) return;
    resetDisplay(tr('映像の更新待ち。','Waiting for fresh video.'));
    $('advice').dataset.cue = 'waiting';
    s.rules.reset();
    silence(s);
  }, 1400);
}

function watch(s) {
  if (!feed.requestVideoFrameCallback) return;
  const next = (_, data) => {
    if (active !== s) return;
    s.lastFrame = data.mediaTime;
    s.frameTime = performance.now();
    s.tick = feed.requestVideoFrameCallback(next);
  };
  s.tick = feed.requestVideoFrameCallback(next);
}

// Both views are drawn synchronously from the same decoded frame, before
// yielding to inference. The camera and lesson differ only in caption masks.
function paint(ctx, video, w, h, sample) {
  ctx.drawImage(video,0,0,w,h);
  if (!sample) return;
  ctx.fillStyle = '#888';
  ctx.fillRect(0,0,w*.24,h*.13);
  ctx.fillRect(w*.78,0,w*.22,h*.13);
  ctx.fillRect(0,h*.83,w,h*.17);
}

function scanUpper(s, video, w, h) {
  if (w <= h) return [];
  // The shape scanner requires a minimum lamp diameter. Scale uniformly
  // by at most 2x the source width. Extra pixels cannot recover lost detail.
  const width = Math.min(1280,video.videoWidth*2);
  const fullHeight = Math.round(width*video.videoHeight/video.videoWidth);
  const height = Math.min(Math.ceil(fullHeight/2),Math.floor(409600/width));
  if (width <= w || height < 6) return [];
  if (!s.upper) s.upper = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  if (!s.upper) return [];
  const canvas = s.upper.canvas;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  paint(s.upper,video,width,fullHeight,s.sample);
  return reviewSignalFrame(s.upper.getImageData(0,0,width,height)).map(item => {
    const [x,y,a,b] = item.bbox;
    return {...item,bbox:[x*w/width,y*h/fullHeight,a*w/width,b*h/fullHeight]};
  });
}

function overlaps([x,y,w,h],[a,b,c,d]) {
  const dx = Math.max(0,Math.min(x+w,a+c)-Math.max(x,a));
  const dy = Math.max(0,Math.min(y+h,b+d)-Math.max(y,b));
  return dx*dy >= .5*Math.min(w*h,c*d);
}

function mergeSignals(items, extra) {
  if (!extra.length) return items;
  const signals = items.filter(item=>item.kind==='signal');
  for (const candidate of extra) {
    const matches = signals.filter(head=>overlaps(candidate.bbox,head.bbox));
    if (!matches.length) {
      items.push(candidate);
      signals.push(candidate);
      continue;
    }
    for (const head of matches) {
      const conflict = head.color!=='unknown' && candidate.color!=='unknown' && head.color!==candidate.color;
      head.multipleColors = Boolean(head.multipleColors || candidate.multipleColors || conflict);
      head.multipleHeads = Boolean(head.multipleHeads || candidate.multipleHeads || matches.length>1);
      if (head.multipleHeads || head.multipleColors) head.color='unknown';
      else if (head.color==='unknown') head.color=candidate.color;
    }
  }
  const {conflicting,ambiguous} = reviewSignalCandidates(signals);
  for (const head of signals) {
    if (conflicting) head.signalContext='conflicting';
    else if (ambiguous) head.signalContext='multiple';
  }
  return items;
}

async function analyze(s) {
  if (active !== s) return;
  if (document.hidden) return stop(s);
  const start = performance.now();
  const stamp = feed.requestVideoFrameCallback ? s.lastFrame : feed.currentTime;
  if (feed.paused || feed.readyState < 2 || !feed.videoWidth || !feed.videoHeight ||
      stamp == null || stamp === s.analyzed || start - s.frameTime > 1000) {
    if (start - s.lastGood > 8000) return stop(s,tr('映像が途切れました。安全な場所で再開してください。','Video interrupted. Restart while stopped.'));
    s.timer = setTimeout(()=>analyze(s),150);
    return;
  }
  s.analyzed = stamp;
  s.lastGood = start;
  const scale = Math.min(1,640/Math.max(feed.videoWidth,feed.videoHeight));
  const w = Math.max(1,Math.round(feed.videoWidth*scale)), h = Math.max(1,Math.round(feed.videoHeight*scale));
  try {
    if (s.frame.width !== w || s.frame.height !== h) {
      s.frame.width=w;
      s.frame.height=h;
      s.rules.reset();
    }
    paint(s.ctx,feed,w,h,s.sample);
    const dark = hasLowLight(s.ctx.getImageData(0,0,w,h));
    const extra = dark ? [] : scanUpper(s,feed,w,h);
    const items = dark ? [] : mergeSignals(await s.detector.detect(s.frame),extra);
    if (active !== s || document.hidden) return;
    const now = performance.now(), latency = now-start;
    const result = s.rules.update({items,width:w,height:h,now,latency,dark});
    render(s,items,result,latency,w,h);
    const period = s.eco ? 710 : 330;
    // Single-flight inference. Do not accumulate a queue on slower phones.
    s.timer=setTimeout(()=>analyze(s),Math.max(s.eco ? 150 : 60, period-latency));
  } catch { stop(s,tr('解析が中断されました。案内は停止しています。','Analysis failed. Guidance has stopped.')); }
}

async function begin(sample) {
  if (active || document.hidden) return;
  const frame = document.createElement('canvas');
  const s = active = {
    frame, sample, ctx:frame.getContext('2d',{willReadFrequently:true}),
    abort:new AbortController(), voice:$('voice').checked, eco:$('eco').checked,
    label:sample ? tr('3D映像を解析中','Analyzing 3D video') : tr('カメラ映像を解析中','Analyzing camera video'),
    rules:createLiveRules({mode:$('mode').value,english})
  };
  $('setup').hidden=true;
  $('stage').hidden=false;
  $('advice').dataset.cue='loading';
  resetDisplay(tr('準備中。まだ案内はありません。','Preparing. No guidance yet.'));
  notice(s,tr('映像と検出モデルを準備しています。','Preparing the video and detection model.'));
  say(s,tr('試作版です。周囲を直接確認してください。','Prototype. Check your surroundings directly.'));
  s.loadTimer=setTimeout(()=>stop(s,tr('準備がタイムアウトしました。通信とカメラの設定を確認。','Setup timed out. Check network and camera permissions.')),60000);
  try {
    if (sample) {
      feed.src='./training/Bicycle_Rule_Coach_3D_Mobile.mp4';
      feed.muted=true;
      feed.preload='auto';
      feed.load();
    } else {
      s.camera=await openCamera(feed,{signal:s.abort.signal});
      if (active !== s) return s.camera.close();
      const track=s.camera.stream.getVideoTracks()[0];
      if (!track || track.readyState==='ended' || track.getSettings?.().facingMode==='user')
        return stop(s,tr('前方を映せる背面カメラを確認してください。','Check the rear camera and its direction.'));
      track.addEventListener('ended',()=>stop(s,tr('カメラが切断されました。','Camera disconnected.')),{once:true});
    }
    s.detector=await createDetector();
    if (active !== s) return s.detector.dispose();
    if (sample) await feed.play();
    if (active !== s) return;
    clearTimeout(s.loadTimer);
    notice(s,s.label);
    s.lastGood=performance.now();
    watch(s);
    await analyze(s);
  } catch(error) {
    if (active !== s) return;
    const denied = ['NotAllowedError','SecurityError'].includes(error.cause?.name);
    stop(s,denied ? tr('カメラが許可されていません。3D映像でも試せます。','Camera blocked. Try the 3D clip.')
      : tr('準備できませんでした。カメラ、映像、通信環境を確認してください。','Setup failed. Check camera, playback and network access.'));
  }
}
$('start').addEventListener('click',()=>begin(false));
$('sample').addEventListener('click',()=>begin(true));
$('stop').addEventListener('click',()=>stop(active));
feed.addEventListener('ended',()=>{ if(active?.sample)stop(active,tr('3D映像が終了しました。','3D clip complete.')); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden)stop(active); });
window.addEventListener('pagehide',()=>stop(active));
