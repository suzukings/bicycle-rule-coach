// SPDX-License-Identifier: MIT
import { openMap } from './simulator.mjs';
import { clipAudio } from './clip-audio.mjs';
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
  s.narrator?.stop();
  if (!s.utterance) return;
  s.utterance = null;
  synth?.cancel();
}

function say(s, text) {
  if (!text || !s.voice || active !== s || s.voiceError) return;
  if (s.narrator?.play(text)) return;
  if (s.narrator) {
    s.narrator.dispose();
    s.narrator = null;
    s.label = '3D demo · Device voice';
    notice(s,s.label);
  }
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
  s.narrator?.dispose();
  s.detector?.dispose();
  document.body.classList.remove('running','demo','sim');
  $('drive').hidden=true;
  $('world').hidden=true;
  feed.hidden=false;
  $('snapshot').hidden = true;
  $('snapshot').width = $('snapshot').height = 1;
  boxes.hidden = false;
  if (s.sample && s.seen.size) {
    $('recap').textContent = tr('今回、アプリが見つけた候補　','Possible matches in your run · ')+[...s.seen].join(' / ');
    $('recap').hidden = false;
  }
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
  $(s.sim?'simulate':s.sample?'sample':'start').focus({preventScroll:true});
  if(s.sample) window.scrollTo(0,0);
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
  if (s.sample) {
    if (observed) {
      // Preserve the exact analysed pixels rather than a later decoded frame.
      const still = $('snapshot');
      if (still.width !== width || still.height !== height) {still.width=width; still.height=height;}
      still.getContext('2d').drawImage(s.frame,0,0);
      s.lastMatch = {time:s.sampleTime, text:result.text, cue:result.key, observed:$('observed').textContent,
        latency:$('latency').textContent, ink:ink.getImageData(0,0,width,height)};
      for (const key of counts.keys()) s.seen.add(key);
      $('hold').disabled = false;
    }
    $('source-label').textContent = observed ? tr('アプリの検出結果','Detected by the app') : tr('アプリが画面を解析中','Scanning the scene');
  }
  if (result.key === 'stale' || result.key === 'dark') silence(s);
  say(s,result.say);
  // A stalled video must not leave old boxes or a confident-sounding message.
  s.expire = setTimeout(() => {
    if (active !== s) return;
    if(s.sim && s.world?.frame===s.analyzed){
      resetDisplay(tr('左右を見たり、最初に戻って試せます。','Look left or right, or reset the scene.'));
      $('source-label').textContent=tr('停止中','Stopped');
    } else resetDisplay(tr('映像の更新待ち。','Waiting for fresh video.'));
    $('advice').dataset.cue = 'waiting';
    if (s.sample && !s.sim) $('source-label').textContent=tr('映像の更新待ち','Waiting for video');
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

// The input clip is an uncaptioned master. Both sources use the same pixels.
function paint(ctx, video, w, h) { ctx.drawImage(video,0,0,w,h); }

function scanUpper(s, video, w, h) {
  if (w <= h) return [];
  // The shape scanner requires a minimum lamp diameter. Scale uniformly
  // by at most 2x the source width. Extra pixels cannot recover lost detail.
  const width = Math.min(1280,(video.videoWidth||video.width)*2);
  const fullHeight = Math.round(width*(video.videoHeight||video.height)/(video.videoWidth||video.width));
  const height = Math.min(Math.ceil(fullHeight/2),Math.floor(409600/width));
  if (width <= w || height < 6) return [];
  if (!s.upper) s.upper = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  if (!s.upper) return [];
  const canvas = s.upper.canvas;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  paint(s.upper,video,width,fullHeight);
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
  if (s.held) return;
  const generation = s.generation;
  if (active !== s) return;
  if (document.hidden) return stop(s);
  const start = performance.now();
  const source=s.sim ? $('world') : feed;
  const stamp=s.sim ? s.world.frame : feed.requestVideoFrameCallback ? s.lastFrame : feed.currentTime;
  if ((!s.sim && (feed.paused || feed.readyState<2 || !feed.videoWidth || !feed.videoHeight ||
      stamp==null || start-s.frameTime>1000)) || stamp===s.analyzed) {
    if (!s.sim && start-s.lastGood>8000) return stop(s,tr('映像が途切れました。安全な場所で再開してください。','Video interrupted. Restart while stopped.'));
    s.timer=setTimeout(()=>analyze(s),150);
    return;
  }
  s.analyzed=stamp;
  s.sampleTime=s.sim ? s.world.time : stamp;
  s.lastGood=start;
  const originalW=s.sim?source.width:feed.videoWidth, originalH=s.sim?source.height:feed.videoHeight;
  const scale=Math.min(1,640/Math.max(originalW,originalH));
  const w=Math.max(1,Math.round(originalW*scale)), h=Math.max(1,Math.round(originalH*scale));
  try {
    if (s.frame.width !== w || s.frame.height !== h) {
      s.frame.width=w;
      s.frame.height=h;
      s.rules.reset();
    }
    paint(s.ctx,source,w,h);
    const dark = hasLowLight(s.ctx.getImageData(0,0,w,h));
    const extra = dark ? [] : scanUpper(s,source,w,h);
    const items = dark ? [] : mergeSignals(await s.detector.detect(s.frame),extra);
    if (active !== s || document.hidden || generation !== s.generation) return;
    const now = performance.now(), latency = now-start;
    const result = s.rules.update({items,width:w,height:h,now,latency,dark});
    render(s,items,result,latency,w,h);
    const period = s.eco ? 710 : 330;
    // Single-flight inference. Do not accumulate a queue on slower phones.
    s.timer=setTimeout(()=>analyze(s),Math.max(s.eco ? 150 : 60, period-latency));
  } catch { if (generation === s.generation) stop(s,tr('解析が中断されました。案内は停止しています。','Analysis failed. Guidance has stopped.')); }
}

async function begin(sample,sim=false) {
  if (active || document.hidden) return;
  finishPreview();
  const frame = document.createElement('canvas');
  const s = active = {
    frame, sample, sim, generation:0, seen:new Set(), ctx:frame.getContext('2d',{willReadFrequently:true}),
    abort:new AbortController(), voice:$('voice').checked, eco:$('eco').checked,
    label:sim ? tr('枠はアプリが検出した候補です','Boxes show possible matches') : sample ? tr('3D映像を解析中','Analyzing 3D video') : tr('カメラ映像を解析中','Analyzing camera video'),
    rules:createLiveRules({mode:$('mode').value,english})
  };
  document.body.classList.add('running');
  document.body.classList.toggle('demo',sample);
  document.body.classList.toggle('sim',sim);
  $('drive').hidden=!sim;
  feed.hidden=sim;
  if(sim){
    const canvas=document.createElement('canvas');
    canvas.id='world';
    canvas.width=s.eco?704:960;canvas.height=canvas.width*9/16;
    canvas.setAttribute('aria-hidden','true');
    $('world').replaceWith(canvas);
    for(const btn of $('drive').children)btn.disabled=true;
  }
  $('recap').hidden=true;
  $('compare').hidden=$('source-label').hidden=!sample;
  $('hold').textContent=tr('見比べる','Compare');
  $('hold').disabled=true;
  $('toggle').hidden=true;
  $('guidance').textContent=sim ? $('mode').selectedOptions[0].textContent+' · '+$('district').selectedOptions[0].textContent.split(/　| · /)[0] : sample ? tr('3D体験・カメラと同じ検出機能','3D · App analysis') : tr('試作中・目視で確認','Test only · Check ahead yourself');
  $('source-label').textContent=tr('準備中','Getting ready');
  $('setup').hidden=true;
  $('stage').hidden=false;
  $('advice').dataset.cue='loading';
  resetDisplay(tr('準備中。まだ案内はありません。','Preparing. No guidance yet.'));
  notice(s,sim?tr('3Dマップと検出モデルを準備中…','Preparing the map and detector…'):tr('映像と検出モデルを準備しています。','Preparing the video and detection model.'));
  $('stop').focus({preventScroll:true});
  window.scrollTo(0,0);
  let opening;
  if (sample && english && s.voice) {
    s.narrator=clipAudio();
    opening=(async()=>{
      if (await s.narrator?.ready && active===s) {
        await new Promise(resolve=>{
          const t=setTimeout(resolve,2700);
          if (!s.narrator.play('Demo only. Look around you.',()=>{clearTimeout(t);resolve();})) {
            clearTimeout(t); resolve();
          }
        });
      } else if(active===s) {
        s.narrator?.dispose();s.narrator=null;
        s.label='3D demo · Device voice';
        say(s,'Demo only. Look around you.');
      }
    })();
  } else say(s,tr('試作版です。周囲を直接確認してください。','Prototype. Check your surroundings directly.'));
  s.loadTimer=setTimeout(()=>stop(s,tr('準備がタイムアウトしました。通信とカメラの設定を確認。','Setup timed out. Check network and camera permissions.')),60000);
  try {
    if(sim) {
      const mode=$('mode').value,district=$('district').value;
      const failed=()=>stop(s,tr('3Dを表示できません。ヘルプの軽量映像をお試しください。','3D unavailable. Try the clip under Help.'));
      try {
        s.world=await openMap($('world'), {mode,district,eco:s.eco,signal:s.abort.signal,onError:failed,
          onChange:({moving,ended,look})=>{
            if (active!==s) return;
            $('motion').textContent=ended?tr('到着','End'):moving?tr('止まる','Brake'):tr('進む','Move');
            $('motion').disabled=ended||s.held===true;
            $('motion').toggleAttribute('data-parked',!moving);
            $('left').setAttribute('aria-pressed',String(look>0));
            $('right').setAttribute('aria-pressed',String(look<0));
            $('left').textContent=look>0?tr('正面','Ahead'):tr('← 左','← Left');
            $('right').textContent=look<0?tr('正面','Ahead'):tr('右 →','Right →');
          }
        });
        if (active!==s)return s.world.dispose();
      } catch {return failed();}
    } else if (sample) {
      feed.src='./training/clip-clean-v041.mp4';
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
    if (sample) {
      if (opening) await opening;
      if (active!==s) return;
      if(sim){
        for(const btn of $('drive').children)btn.disabled=false;
        s.world.start();
      } else await feed.play();
    }
    if (active !== s) return;
    clearTimeout(s.loadTimer);
    notice(s,s.label);
    s.lastGood=performance.now();
    if(!sim)watch(s);
    await analyze(s);
  } catch(error) {
    if (active !== s) return;
    const denied = ['NotAllowedError','SecurityError'].includes(error.cause?.name);
    stop(s,denied ? tr('カメラが許可されていません。3D映像でも試せます。','Camera blocked. Try the 3D clip.')
      : tr('準備できませんでした。カメラ、映像、通信環境を確認してください。','Setup failed. Check camera, playback and network access.'));
  }
}
let preview;
function finishPreview() {
  preview?.dispose();
  preview=null;
  $('preview').textContent='Preview English voice';
  $('preview-note').textContent='';
}
if (english) {
  $('preview').hidden=false;
  $('preview').addEventListener('click',async()=>{
    if (preview) return finishPreview();
    const p=preview=clipAudio();
    $('preview').textContent='Stop preview';
    $('preview-note').textContent='Loading voice…';
    const ready=await p?.ready;
    if (p!==preview) return;
    const text='Someone may be ahead. Watch for pedestrians.';
    if (ready && p.play(text,finishPreview)) {
      $('preview-note').textContent=text;
    } else {
      finishPreview();
      $('preview-note').textContent='Preview unavailable. The clip will try your device voice.';
    }
  });
  $('voice').addEventListener('change',()=>{
    finishPreview();
    $('preview').disabled=!$('voice').checked;
  });
}
function compareLabel(s) {
  $('source-label').textContent = tr('映像 ', 'Frame ')+s.lastMatch.time.toFixed(1)+tr('秒 · ',' s · ')+
    (boxes.hidden?tr('元の映像','Original'):tr('検出枠あり','App detection'));
  $('toggle').textContent=boxes.hidden?tr('枠を表示','Show boxes'):tr('枠を隠す','Hide boxes');
}
$('toggle').addEventListener('click',()=>{
  if (!active?.held) return;
  boxes.hidden=!boxes.hidden;
  compareLabel(active);
});
$('hold').addEventListener('click',async()=>{
  const s=active;
  if(!s?.sample || !s.lastMatch) return;
  if(s.held) {
    s.held=false;
    if(s.sim){
      for(const btn of $('drive').children)btn.disabled=false;
      $('motion').disabled=$('motion').textContent===tr('到着','End');
      s.world.hold(false);
    }
    s.lastMatch=null;
    $('hold').disabled=true;
    $('snapshot').hidden=true;
    $('toggle').hidden=true;
    boxes.hidden=false;
    $('hold').textContent=tr('見比べる','Compare');
    $('source-label').textContent=tr('アプリが画面を解析中','Scanning the scene');
    resetDisplay();
    s.rules.reset();
    s.lastGood=performance.now();
    notice(s,s.label);
    try { if(!s.sim)await feed.play(); if (active===s && !s.held) await analyze(s); }
    catch { if (!s.held) stop(s,tr('再生を再開できません。','Could not resume.')); }
    return;
  }
  s.held=true;
  s.generation++;
  clearTimeout(s.timer);
  clearTimeout(s.expire);
  if(s.sim) {
    s.world.hold(true);
    for(const btn of $('drive').children)btn.disabled=true;
  } else feed.pause();
  silence(s);
  const m=s.lastMatch;
  $('snapshot').hidden=false;
  ink.putImageData(m.ink,0,0);
  boxes.hidden=false;
  $('advice').textContent=m.text;
  $('advice').dataset.cue=m.cue;
  $('observed').textContent=m.observed;
  $('latency').textContent=m.latency;
  $('hold').textContent=tr('続ける','Resume');
  $('toggle').hidden=false;
  compareLabel(s);
  notice(s,tr('直近の検出コマです。「枠を隠す」で元映像と比較できます。','Latest matched frame. Toggle the boxes to compare.'));
});
function selectMode(){
  const mode=$('mode').value;
  $('view-example').src='./training/maps/'+mode+'.jpg';
  $('view-title').textContent=tr('3Dでの視点例・','Example view · ')+$('mode').selectedOptions[0].textContent;
}
$('mode').addEventListener('change',selectMode);
selectMode();
$('simulate').addEventListener('click',()=>begin(true,true));
$('motion').addEventListener('click',()=>active?.world?.toggle());
for(const [name,sign] of [['left',1],['right',-1]]) {
  $(name).addEventListener('click',()=>active?.world?.steer($(name).getAttribute('aria-pressed')==='true'?0:sign));
}
$('reset').addEventListener('click',()=>{
  const s=active;
  if(!s?.world||s.held)return;
  clearTimeout(s.timer);clearTimeout(s.expire);
  silence(s);s.rules.reset();s.lastMatch=null;s.analyzed=null;s.generation++;
  $('hold').disabled=true;
  resetDisplay();s.world.restart();
  s.timer=setTimeout(()=>analyze(s),250);
});
$('start').addEventListener('click',()=>begin(false));
$('sample').addEventListener('click',()=>begin(true));
$('stop').addEventListener('click',()=>stop(active));
feed.addEventListener('ended',()=>{ if(active?.sample)stop(active,tr('3D映像が終了しました。','3D clip complete.')); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden){finishPreview();stop(active);} });
window.addEventListener('pagehide',()=>{finishPreview();stop(active);});
