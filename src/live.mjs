// SPDX-License-Identifier: MIT
import { openMap } from './simulator.mjs';
import { clipAudio } from './clip-audio.mjs';
import { openCamera } from './capture.mjs';
import { createDetector } from './vision.mjs';
import { hasLowLight } from './recording-light.mjs';
import { reviewSignalFrame, reviewSignalCandidates } from './signal-review-adapter.mjs';
import {messages} from './action-guide.mjs';
import { createLiveRules, severity } from './live-rules.mjs';

const $ = id => document.getElementById(id);
const file=location.protocol==='file:';
const pref=new URLSearchParams(location.search);
let english=pref.get('lang')==='en';
if(!pref.has('lang'))try{english=localStorage.getItem('brc.live.lang')==='en';}catch{}
const strings=Array.from(document.querySelectorAll('[data-en]'),e=>[e,e.textContent]);
const jaTitle=document.title;
const photos={};
function localFile(name,type){
  return URL.createObjectURL(new Blob([globalThis.brcBytes(name)],{type}));
}
function translate(){
  const lang=english?'en':'ja';
  document.documentElement.lang=lang;
  document.title=tr(jaTitle,'Traffic Support for Bikes, E-scooters and Power Wheelchairs');
  for(const [e,ja] of strings)e.textContent=tr(ja,e.dataset.en);
  $('language').textContent=tr('English','日本語');
  $('language').lang=$('language').hreflang=tr('en','ja');
  $('language').href=file?'#setup':'./live.html?lang='+$('language').lang;
  $('home').href=file?'#setup':tr('./index.html','./en.html');
  if(!file){
    $('record').href=$('home').href+'#capture';
    $('lesson').href='./training/index.html?lang='+lang;
    $('privacy').href='./privacy.html#'+lang;
    $('disclaimer').href='./safety.html#'+lang;
  }else{
    $('install').hidden=true;
    $('disclaimer').hidden=true;
    document.querySelector('nav').hidden=true;
  }
  $('street').setAttribute('aria-label',tr('シーンを選ぶ','Select street'));
  $('street').textContent='';
  for(const o of $('district').options)$('street').add(new Option(o.textContent.split(/　| · /)[0],o.value));
  $('street').value=$('district').value;
  $('recap').hidden=true;
  status.textContent='';
  selectMode();
  storageLabel();
}

const tr = (ja, en) => english ? en : ja;
const feed = $('feed'), boxes = $('boxes'), status = $('status');
const ink = boxes.getContext('2d');
const getLabels = () => english
  ? { person:'Person', bicycle:'Bicycle', vehicle:'Vehicle', signal:'Signal', sign:'Sign' }
  : { person:'人', bicycle:'自転車', vehicle:'車両', signal:'信号', sign:'標識' };
const unclear = () => tr('周囲を直接確認してください。','Check your surroundings directly.');

let active;
const modePref = new URLSearchParams(location.search).get('mode');
if (['bicycle','scooter','wheelchair'].includes(modePref)) $('mode').value = modePref;

function notice(session, message) {
  if (active !== session) return;
  status.textContent = [message,session.voiceError].filter(Boolean).join(' · ');
}

function silence(s){s.narrator?.stop();}
function audioFailed(s){
  s.voiceError=tr('音声なし。停車して設定を確認してください。','Voice unavailable. Check settings when parked.');
  notice(s,s.label);
}
function say(s,text){
  if(text&&s.voice&&active===s&&!s.voiceError&&!s.narrator?.play(text))audioFailed(s);
}
function showAdvice(text,priority){
  const [why,action]=text.split('\n');
  const risk=$('risk'),level=severity(priority);
  const tag=tr({alert:'警告',warning:'注意',check:'確認'},{alert:'ALERT',warning:'CAUTION',check:'CHECK'});
  risk.textContent=action&&level?tag[level]+' · '+why:'';
  risk.dataset.level=level;
  $('advice').textContent=action?tr('対策　','Action · ')+action:why;
}
function resetDisplay(text=unclear(),priority=0){
  ink.clearRect(0,0,boxes.width,boxes.height);
  showAdvice(text,priority);
  $('latency').textContent=$('observed').textContent='';
}

function stop(s, message) {
  if (!s || active !== s) return;
  active = undefined;
  s.abort.abort();
  clearTimeout(s.next);clearTimeout(s.mask);clearTimeout(s.seekTimer);
  $('shield').hidden=$('street').hidden=true;
  $('parked').checked=false;$('start').disabled=true;
  document.body.classList.remove('shielded');
  clearTimeout(s.timer);
  clearTimeout(s.expire);
  clearTimeout(s.loadTimer);
  if (s.tick != null) feed.cancelVideoFrameCallback?.(s.tick);
  silence(s);
  s.narrator?.dispose();
  s.detector?.dispose();
  document.body.classList.remove('running','demo','sim');
  $('drive').hidden=true;
  if(s.sim)$('world').width=$('world').height=1;
  $('world').hidden=true;
  feed.hidden=false;
  $('snapshot').hidden = true;
  $('snapshot').width = $('snapshot').height = 1;
  boxes.hidden = false;
  if(!s.sample&&s.summary?.size){
    $('recap').textContent=tr('停車後の振り返り（候補）','After stopping · Possible matches');
    for(const msg of s.summary.values()){
      const line=document.createElement('p');line.textContent=msg.replace('\n',' · ');$('recap').append(line);
    }
    $('recap').hidden=false;
  }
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
  if(s.url)URL.revokeObjectURL(s.url);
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
  resetDisplay(result.text,result.priority);
  const labels=getLabels();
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
      s.lastMatch = {time:s.sampleTime, text:result.text, priority:result.priority, cue:result.key, observed:$('observed').textContent,
        latency:$('latency').textContent, ink:ink.getImageData(0,0,width,height)};
      for (const key of counts.keys()) s.seen.add(key);
      $('hold').disabled = false;
    }
    $('source-label').textContent = observed ? tr('アプリの検出結果','Detected by the app') : tr('アプリが画面を解析中','Scanning the scene');
  }
  if (result.key === 'stale' || (result.key === 'dark' && s.cue!=='dark')) silence(s);
  s.cue=result.key;
  if(!s.sample&&result.say){
    s.summary.set(result.text,result.text);
    if(s.summary.size>4)s.summary.delete(s.summary.keys().next().value);
  }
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
    s.rules.reset(false);
    if(!s.sim)silence(s);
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
  if (s.held || s.changing || s.waiting) return;
  const generation = s.generation;
  if (active !== s) return;
  if (document.hidden) return stop(s);
  const start = performance.now();
  const source=s.sim ? $('world') : feed;
  const stamp=s.sim?s.world.frame:s.stepping?s.presented:
    s.sample||!feed.requestVideoFrameCallback?feed.currentTime:s.lastFrame;
  if ((!s.sim && ((!s.stepping&&feed.paused) || feed.seeking || feed.readyState<2 || !feed.videoWidth || !feed.videoHeight ||
      stamp==null || (!s.sample && start-s.frameTime>1000))) || stamp===s.analyzed) {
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
      s.rules.reset(false);
    }
    paint(s.ctx,source,w,h);
    const dark = hasLowLight(s.ctx.getImageData(0,0,w,h));
    const extra = dark ? [] : scanUpper(s,source,w,h);
    let items=[];
    if(!dark){
      s.pending=s.detector.detect(s.frame);
      items=mergeSignals(await s.pending,extra);
    }
    if (active !== s || document.hidden || generation !== s.generation || s.ended) return;
    const now = performance.now(), latency = now-start;
    const result = s.rules.update({items,width:w,height:h,now,latency,dark,speaking:s.narrator?.speaking,looking:s.looking});
    render(s,items,result,latency,w,h);
    const period = s.eco ? 470 : 285;
    // Single-flight inference. Do not accumulate a queue on slower phones.
    s.timer=setTimeout(()=>analyze(s),Math.max(s.eco ? 150 : 60, period-latency));
  } catch { if (generation === s.generation) stop(s,tr('解析が中断されました。案内は停止しています。','Analysis failed. Guidance has stopped.')); }
}

async function begin(sample,sim=false) {
  if (active || document.hidden || (!sample&&!$('parked').checked)) return;
  finishPreview();
  const frame = document.createElement('canvas');
  const s = active = {
    frame, sample, sim, generation:0, seen:new Set(), summary:new Map(), ctx:frame.getContext('2d',{willReadFrequently:true}),
    abort:new AbortController(), voice:$('voice').checked, eco:$('eco').checked,
    label:sim ? tr('枠はアプリが検出した候補です','Boxes show possible matches') : sample ? tr('3D映像を解析中','Analyzing 3D video') : tr('停車テスト中・移動中は見ない、触らない','Stationary test · Eyes off the screen when moving'),
    rules:createLiveRules({mode:$('mode').value,english})
  };
  document.body.classList.add('running');
  document.body.classList.toggle('demo',sample);
  document.body.classList.toggle('sim',sim);
  $('drive').hidden=!sim;
  feed.hidden=sim;
  $('street').hidden=!sim;
  $('street').disabled=true;
  $('street').value=$('district').value;
  if(sim)for(const btn of $('drive').children)btn.disabled=true;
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
  $(sim?'stage':'stop').focus({preventScroll:true});
  window.scrollTo(0,0);
  if(s.voice)s.narrator=clipAudio(english);
  s.loadTimer=setTimeout(()=>stop(s,tr('準備がタイムアウトしました。保存データとカメラの設定を確認。','Setup timed out. Check offline data and camera permissions.')),60000);
  try {
    if(sample && !sim) {
      await mediaPack();
      if(active!==s)return;
      s.url=localFile('clip-clean-v041.mp4','video/mp4');
    } else if(!sample) {
      s.camera=await openCamera(feed,{signal:s.abort.signal});
      if (active !== s) return s.camera.close();
      // Allow a short parked alignment check, then remove the visual incentive.
      s.mask=setTimeout(()=>{
        if(active!==s)return;
        $('shield').hidden=false;
        document.body.classList.add('shielded');
      },5000);
      const track=s.camera.stream.getVideoTracks()[0];
      if (!track || track.readyState==='ended' || track.getSettings?.().facingMode==='user')
        return stop(s,tr('前方を映せる背面カメラを確認してください。','Check the rear camera and its direction.'));
      track.addEventListener('ended',()=>stop(s,tr('カメラが切断されました。','Camera disconnected.')),{once:true});
    }
    if(!s.eco)await largeModel();
    if(active!==s)return;
    s.detector=await createDetector({eco:s.eco});
    if (active!==s)return s.detector.dispose();
    if (s.voice && !(await s.narrator?.ready))audioFailed(s);
    if (active!==s)return;
    if(sim){
      clearTimeout(s.loadTimer);
      return loadStreet(s,true);
    }
    if(sample){
      // Serialize decoder setup with local inference and speech initialization.
      // A failed support-clip decoder may be reloaded once, never the camera.
      for(let attempt=0;attempt<2;attempt++){
        if(active!==s)return;
        feed.muted=true;
        feed.preload='auto';
        feed.src=s.url;
        feed.playbackRate=1;
        s.playedAt=performance.now();
        try{await feed.play();break;}
        catch(e){
          if(active!==s)return;
          if(attempt||e?.name==='NotAllowedError')
            return stop(s,tr('補助映像を再生できません。上の「3Dデモを開始」をお試しください。','Clip unavailable. Try Start 3D simulation instead.'));
          feed.removeAttribute('src');feed.load();
          await new Promise(resolve=>setTimeout(resolve,250));
        }
      }
    }
    if (active !== s) return;
    clearTimeout(s.loadTimer);
    notice(s,s.label);
    s.lastGood=performance.now();
    if(!sample)watch(s);
    await analyze(s);
  } catch(error) {
    if (active !== s) return;
    const denied = ['NotAllowedError','SecurityError'].includes(error.cause?.name);
    stop(s,denied ? tr('カメラが許可されていません。3D映像でも試せます。','Camera blocked. Try the 3D clip.')
      : tr('準備できませんでした。カメラと保存データを確認してください。','Setup failed. Check camera access and stored files.'));
  }
}
let preview;
function finishPreview(){
  preview?.dispose();preview=null;
  $('preview').textContent=tr('案内の声を聞く','Preview voice');
  $('preview-note').textContent='';
}
$('preview').addEventListener('click',async()=>{
  if(preview)return finishPreview();
  const p=preview=clipAudio(english);
  $('preview').textContent=tr('試聴を止める','Stop preview');
  $('preview-note').textContent=tr('準備中…','Loading voice…');
  const ready=await p?.ready;
  if(p!==preview)return;
  const text=messages($('mode').value,english).spread.voice;
  if(ready&&p.play(text,finishPreview))$('preview-note').textContent=text;
  else {finishPreview();$('preview-note').textContent=tr('音声を再生できません。','Audio unavailable.');}
});
$('voice').addEventListener('change',()=>{
  finishPreview();$('preview').disabled=!$('voice').checked;
});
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
  if(!s?.sample || !s.lastMatch || s.changing || s.ended) return;
  if(s.held) {
    s.held=false;
    if(s.sim){
      for(const btn of $('drive').children)btn.disabled=false;
      $('motion').disabled=false;
      s.world.hold(false);if(s.ended)nextStreet(s);
    }
    s.lastMatch=null;
    $('hold').disabled=true;
    $('snapshot').hidden=true;
    $('toggle').hidden=true;
    boxes.hidden=false;
    $('hold').textContent=tr('見比べる','Compare');
    $('source-label').textContent=tr('アプリが画面を解析中','Scanning the scene');
    resetDisplay();
    s.rules.reset(false);
    s.lastGood=performance.now();
    notice(s,s.label);
    if(s.sim)$('stage').focus({preventScroll:true});
    try {
      if(s.stepping){s.seekAt=performance.now();stepClip(s);}
      else if(!s.sim)await feed.play();
      if(active===s&&!s.held)await analyze(s);
    }
    catch { if (!s.held) stop(s,tr('再生を再開できません。','Could not resume.')); }
    return;
  }
  s.held=true;
  s.generation++;
  clearTimeout(s.timer);
  clearTimeout(s.expire);
  if(s.sim) {
    clearTimeout(s.next);s.world.hold(true);
    for(const btn of $('drive').children)btn.disabled=true;
  } else {clearTimeout(s.seekTimer);feed.pause();}
  silence(s);
  const m=s.lastMatch;
  $('snapshot').hidden=false;
  ink.putImageData(m.ink,0,0);
  boxes.hidden=false;
  showAdvice(m.text,m.priority);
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
  if(!photos[mode])photos[mode]=localFile(mode+'.jpg','image/jpeg');
  $('view-example').src=photos[mode];
  $('view-title').textContent=tr('3Dでの視点例・','Example view · ')+$('mode').selectedOptions[0].textContent;
}
$('mode').addEventListener('change',()=>{finishPreview();selectMode();});
$('simulate').addEventListener('click',()=>begin(true,true));
function nextStreet(s){
  clearTimeout(s.next);
  s.next=setTimeout(()=>{
    if(active!==s||!s.ended||s.changing)return;
    const menu=$('street');
    menu.selectedIndex=(menu.selectedIndex+1)%menu.options.length;
    loadStreet(s,false);
  },900);
}
function leaveCompare(s){
  s.held=false;
  s.lastMatch=null;
  $('hold').disabled=true;
  $('hold').textContent=tr('見比べる','Compare');
  $('snapshot').hidden=$('toggle').hidden=true;
  boxes.hidden=false;
}
async function loadStreet(s,auto){
  if(!s?.sim||s!==active)return;
  const ticket=++s.generation;
  const current=()=>active===s&&ticket===s.generation;
  s.changing=true;s.ended=false;s.waiting=!auto;s.looking=false;
  clearTimeout(s.next);clearTimeout(s.timer);clearTimeout(s.expire);
  s.world?.dispose();s.world=null;
  silence(s);s.rules.reset(false);s.analyzed=null;
  leaveCompare(s);
  const district=$('street').value,mode=$('mode').value;
  $('district').value=district;
  $('guidance').textContent=$('mode').selectedOptions[0].textContent;
  $('street').disabled=true;
  for(const b of $('drive').children)b.disabled=true;
  resetDisplay(tr('次のシーンを準備中…','Preparing street…'));
  $('source-label').textContent='3D';
  if(s.pending)try{await s.pending;}catch{}
  if(!current())return;
  let canvas=$('world');
  if(canvas.dataset.renderer==='cpu'||canvas.dataset.quality!==String(s.eco)||canvas.getContext('webgl')?.isContextLost()){
    const fresh=document.createElement('canvas');
    fresh.id='world';fresh.dataset.quality=String(s.eco);
    canvas.replaceWith(fresh);canvas=fresh;
  }
  canvas.hidden=false;
  canvas.width=s.eco?640:960;canvas.height=canvas.width*9/16;
  canvas.setAttribute('aria-hidden','true');

  const failed=()=>{if(current())stop(s,tr('3Dを表示できません。ヘルプの軽量映像をお試しください。','3D unavailable. Try the clip in Help.'));};
  try{
    const world=await openMap(canvas,{mode,district,eco:s.eco,auto,signal:s.abort.signal,onError:failed,
      onChange:({moving,ended,look})=>{
        if(active!==s||s.world!==world)return;
        s.looking=look!==0;
        $('motion').textContent=ended?tr('到着','End'):moving?tr('止まる','Brake'):tr('進む','Move');
        $('motion').disabled=ended||s.held;
        $('motion').toggleAttribute('data-parked',!moving);
        $('left').setAttribute('aria-pressed',String(look>0));
        $('right').setAttribute('aria-pressed',String(look<0));
        $('left').textContent=look>0?tr('正面','Ahead'):tr('← 左','← Left');
        $('right').textContent=look<0?tr('正面','Ahead'):tr('右 →','Right →');
        if(ended&&!s.ended){
          s.ended=true;s.waiting=true;
          $('hold').disabled=true;
          clearTimeout(s.timer);clearTimeout(s.expire);
          notice(s,tr('到着。次のシーンで停止します。','End of street. The next starts stopped.'));
          nextStreet(s);
        }
      }
    });
    if(!current())return world.dispose();
    s.world=world;s.changing=false;
    if(world.software)$('guidance').textContent+=tr(' · 軽量3D',' · Lite 3D');
    $('street').disabled=false;
    for(const b of $('drive').children)b.disabled=false;
    world.start();
    $('stage').focus({preventScroll:true});
    if(auto){
      resetDisplay();notice(s,s.label);s.lastGood=performance.now();analyze(s);
    }else{
      $('source-label').textContent=tr('停止中','Stopped');
      resetDisplay(tr('「進む」かスペースで出発します。','Press Space or Move to start.'));
      $('advice').dataset.cue='parked';
      notice(s,tr('← → で視点を変えられます。','Use ← → to look around.'));
    }
  }catch{failed();}
}
$('street').addEventListener('change',()=>loadStreet(active,false));
$('motion').addEventListener('click',()=>{
  const s=active;
  if(!s?.world||s.held||s.ended||s.changing)return;
  s.world.toggle();
  if(s.waiting){
    s.waiting=false;s.rules.reset(false);s.lastGood=performance.now();
    resetDisplay();notice(s,s.label);analyze(s);
  }
  $('stage').focus({preventScroll:true});
});
for(const [name,sign] of [['left',1],['right',-1]]){
  $(name).addEventListener('click',()=>{
    const s=active;
    if(!s?.world||s.held||s.ended||s.changing)return;
    s.rules.reset(false);
    s.world.steer($(name).getAttribute('aria-pressed')==='true'?0:sign);
    $('stage').focus({preventScroll:true});
  });
}
$('reset').addEventListener('click',()=>loadStreet(active,true));
document.addEventListener('keydown',event=>{
  const s=active;
  if(!s?.world||s.held||s.ended||s.changing||event.altKey||event.ctrlKey||event.metaKey||
     event.target?.closest?.('input, select, textarea, button, a, [contenteditable]'))return;
  const id=event.code==='Space'||event.key===' '?'motion':event.key==='ArrowLeft'?'left':event.key==='ArrowRight'?'right':'';
  if(!id)return;
  event.preventDefault();
  if(!event.repeat)$(id).click();
});
$('parked').addEventListener('change',()=>{$('start').disabled=!$('parked').checked;});

$('start').addEventListener('click',()=>begin(false));
$('sample').addEventListener('click',()=>begin(true));
$('stop').addEventListener('click',()=>stop(active));
// Some embedded WebKit decoders with no playback clock run a muted movie
// straight to EOS. Play the same source using a time-bounded seek clock
// in that case. The detector always sees decoded pixels, never cue times.
function stepClip(s) {
  if(active!==s||s.held||!s.stepping)return;
  const now=performance.now();
  if(!feed.seeking&&feed.readyState>=2){
    s.presented=feed.currentTime;
    if(s.analyzed==null && s.presented<.1){
      s.seekTimer=setTimeout(()=>stepClip(s),100);
      return;
    }
    const dt=Math.min(.18,Math.max(0,(now-s.seekAt)/1000));
    if(s.presented>=feed.duration-.1)return stop(s,tr('3D映像が終了しました。','3D clip complete.'));
    if(dt>=.08){
      s.seekAt=now;
      feed.currentTime=Math.min(feed.duration-.04,feed.currentTime+dt);
    }
  }
  s.seekTimer=setTimeout(()=>stepClip(s),110);
}
feed.addEventListener('seeked',()=>{
  const s=active;
  if(s?.stepping){
    s.presented=feed.currentTime;
    if(s.analyzed==null && !s.held){
      clearTimeout(s.timer);
      s.timer=setTimeout(()=>analyze(s),0);
    }
  }
});
feed.addEventListener('ended',()=>{
  const s=active;
  if(!s?.sample||s.sim||s.stepping)return;
  if(feed.duration>10 && performance.now()-s.playedAt<2500 && !s.lastMatch){
    s.stepping=true;s.analyzed=null;s.presented=null;s.lastGood=performance.now();
    s.generation++;s.rules.reset(false);clearTimeout(s.timer);clearTimeout(s.expire);
    feed.pause();
    // Seek only after the decoder has left its ended callback.
    s.seekTimer=setTimeout(()=>{
      if(active!==s||s.held)return;
      feed.currentTime=.05;s.lastGood=s.seekAt=performance.now();
      stepClip(s);s.timer=setTimeout(()=>analyze(s),180);
    },0);
    return;
  }
  stop(s,tr('3D映像が終了しました。','3D clip complete.'));
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden){finishPreview();stop(active);} });
window.addEventListener('pagehide',()=>{finishPreview();stop(active);});

let stored='loading';
function storageLabel(){
  $('storage').textContent=stored==='ok'?tr('オフライン用データを保存済み','Offline data saved'):
    stored==='unsupported'?tr('このブラウザでは保存できません。オンラインで開くか、PCの単体版を使ってください。','Offline installation is unavailable. Open online or use the standalone file on a computer.'):
    stored==='loading'?tr('初回データを保存中…','Saving the offline files…'):
    tr('オフライン保存を確認できません。空き容量とブラウザ設定を確認してください。','Offline storage unconfirmed. Check free space and browser settings.');
}
async function install(){
  if(file)return;
  if(!('serviceWorker' in navigator)||!window.isSecureContext){
    stored='unsupported';storageLabel();return;
  }
  try{
    const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    if(!registration){stored='unsupported';storageLabel();return;}
    // Once an earlier version controls the page, ready can point to the
    // previous snapshot until the new worker has finished installation.
    const candidate=registration.installing||registration.waiting;
    if(candidate)await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(false),90000);
      function finish(ok){
        candidate.removeEventListener('statechange',check);
        clearTimeout(timer);
        if(ok)resolve();else reject(Error('Incomplete snapshot'));
      }
      function check(){
        if(candidate.state==='activated')finish(true);
        if(candidate.state==='redundant')finish(false);
      }
      candidate.addEventListener('statechange',check);check();
    });
    const reg=await navigator.serviceWorker.ready;
    const ok=await new Promise(resolve=>{
      const channel=new MessageChannel();
      const t=setTimeout(()=>resolve(false),6000);
      channel.port1.onmessage=e=>{clearTimeout(t);resolve(e.data==='051r2');};
      reg.active.postMessage('offline-version',[channel.port2]);
    });
    stored=ok?'ok':'unconfirmed';
  }catch(e){stored=e?.name==='SecurityError'?'unsupported':'unconfirmed';}
  storageLabel();
}
$('language').addEventListener('click',e=>{
  e.preventDefault();
  if(active)return;
  finishPreview();english=!english;translate();
  try{localStorage.setItem('brc.live.lang',english?'en':'ja');}catch{}
  if(!file){
    const url=new URL(location.href);
    url.searchParams.set('lang',english?'en':'ja');
    history.replaceState(null,'',url.href);
  }
});
$('original').addEventListener('click',async e=>{
  e.preventDefault();finishPreview();
  try{await mediaPack();}catch{status.textContent=tr('映像を開けません。','Clip unavailable.');return;}
  const link=document.createElement('a');
  const href=link.href=localFile('Bicycle_Rule_Coach_3D_Mobile.mp4','video/mp4');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(href),125000);
});
// Keep the large model and the two optional films out of the JS heap on
// the default mobile path. The controller serves these immutable script
// packs solely from its installed snapshot. Without a controller they
// are acquired together during the initial site download.
const packages=new Map();
let saving;
function pack(name,key){
  if(globalThis.brcData?.[key])return Promise.resolve();
  if(file)return Promise.reject(Error('Incomplete file'));
  if(!packages.has(name))packages.set(name,new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='./runtime/'+name+'-051.js';
    script.onload=()=>{script.remove();globalThis.brcData[key]?resolve():reject(Error('Missing pack'));};
    script.onerror=()=>{script.remove();reject(Error('Missing pack'));};
    document.head.append(script);
  }));
  return packages.get(name);
}
async function mediaPack(){await saving;await pack('media','clip-clean-v041.mp4');}
async function largeModel(){
  await saving;
  await Promise.all([pack('weights0','tiny0'),pack('weights1','tiny1')]);
}
async function prepare(){
  await install();
  if(file || (stored==='ok'&&navigator.serviceWorker.controller))return;
  await Promise.all([pack('media','clip-clean-v041.mp4'),pack('weights0','tiny0'),pack('weights1','tiny1')]);
}
if(!globalThis.brcData?.['river.bin']||!globalThis.brcData?.['guide-ja-v051.mp3']||
   !globalThis.brcBytes){
  $('boot').textContent=tr('データを読み込めません。初回保存をやり直してください。','Missing offline data. Reload to save the complete app.');
}else{
  $('boot').hidden=true;
  $('simulate').disabled=$('sample').disabled=$('preview').disabled=false;
  translate();
  saving=prepare().catch(()=>{
    stored='unconfirmed';storageLabel();
    $('sample').disabled=true;$('eco').checked=true;$('eco').disabled=true;
  });
}
