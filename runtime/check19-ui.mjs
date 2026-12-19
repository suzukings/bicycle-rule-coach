// SPDX-License-Identifier: MIT
import {acceptedKey,localKey,preflight,newReading,remember,forget,consent,guard,check,problem,reason} from './check19-core.mjs';
import {runChart} from './chart19.mjs?v=191';
import {runCamera} from './camera19.mjs?v=21';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),en=params.get('lang')==='en';
const t=(ja,english)=>en?english:ja;
if(en){
 document.documentElement.lang='en';document.title='Device check | MichiMimi';
 for(const node of document.querySelectorAll('[data-en]'))node.textContent=node.dataset.en;
 $('lang').textContent='日本語';$('lang').lang='ja';$('privacy').href='./privacy.html#en';
}
params.set('lang',t('en','ja'));$('lang').href='?'+params.toString();
const lang=t('ja','en');
$('oldTest').href+='&lang='+lang;
$('enter').href='./live.html?lang='+lang+'#demo';
$('tour24').href='./live.html?lang='+lang+'#start';
import {capable,announce,recordOuter} from './outer20.mjs?v=23';
import {qualify} from './gate21.mjs?v=23';
const longMode=kind=>['loop10','use10','loop30','use30'].includes(kind);
const rolling=kind=>kind==='loop'||kind==='use'||longMode(kind);
const minutes=kind=>kind==='loop30'||kind==='use30'?30:kind==='loop10'||kind==='use10'?10:3;
const clipCount=kind=>minutes(kind)*2;
const choices=q=>q.options||[q.allowed];
const isRecording=kind=>['use','use10','use30'].includes(kind);
const durationLabel=kind=>minutes(kind)+t('分',' min');
const recordingLabel=kind=>durationLabel(kind)+(isRecording(kind)?t('録画',' recording'):t('テスト',' test'));
const capture=kind=>kind==='real'||rolling(kind);
let speaker=null,selected='real',reviewParts=[];
const realFirst=params.get('step')==='real';
let notice=false,confirmUntil=0,confirmTimer=null,clipURL='',expires=0,expireTimer=0;
$('go20').href='./device-check.html?lang='+lang+'&v=24&step=real';
$('other20').href='./device-check.html?lang='+lang+'&v=24';
if(realFirst){
 $('choice24').hidden=true;
 $('realCard').hidden=$('other20').hidden=false;
 $('camera').hidden=$('otherCard').hidden=$('chartCard').hidden=true;
 $('steps').lastElementChild.querySelector('span').textContent=t('実写テスト','Record');
 $('realAnchor').after($('latest'),$('sync'));
 $('pageTitle').textContent=t('外カメラの静止録画テスト','Stationary rear recording');
 document.title=t('外カメラの静止テスト｜ミチミミ','Rear recording | MichiMimi');
}
const cameraFirst=params.get('step')==='outer';
const retest=!cameraFirst&&params.get('retry')==='1';
if(cameraFirst){
 $('hub').prepend($('camera'));
 $('steps').lastElementChild.querySelector('span').textContent=t('カメラ確認','Camera');
 $('camera').open=true;$('mode').value='outer';
}
const points={direct:['確認','OK'],late:['更新後に確認','After refresh'],replay:['再生して確認','Replayed'],range:['再生位置のずれ','Time mismatch'],unready:['映像待ち','Not ready'],mark:['印を確認できず','Invalid mark'],stale:['時刻のずれ','Stale frame'],seek:['移動に失敗','Seek failed'],read:['読取失敗','Read failed'],skip:['未測定','Skipped']};
const stateLabel={
 presented:['表示フレーム数で確認','Presented frames verified'],
 counter:['フレーム数で確認','Frame count verified'],
 pixels:['映像の変化と再生時刻で確認','Changing image and time verified'],
 frozen:['映像の変化が不足','Too little image change'],
 unready:['映像の準備が未完了','Waiting for frames'],
 unreadable:['映像を読み取れず','Could not read frames'],
 open:['起動できず','Start failed'],muted:['映像入力が中断','Feed muted'],ended:['入力が終了','Track ended'],paused:['再生が停止','Playback paused'],stalled:['映像が更新されず','No fresh frame'],dark:['明るさ不足','Too dark'],running:['計測を完了できず','Measurement incomplete'],ready:['更新を確認','Fresh frames']};
const next=params.get('next');
if(next&&/^\/(?![\/\\])/.test(next)){
 const dest=new URL(next,location.href),root=new URL('./',location.href).pathname;
 if(dest.origin===location.origin&&dest.pathname.startsWith(root)&&/^\/(?:(?:live|index|en|street-056|ride-056|vision-056|lesson-056|training\/index)(?:\.html)?|training\/)?$/.test('/'+dest.pathname.slice(root.length))&&!dest.username&&!dest.password&&!/^#(?:record|capture)/.test(dest.hash)){
  dest.searchParams.set('lang',lang);$('enter').href=dest.href;
  if(!/\/live(?:\.html)?$/.test(dest.pathname)||dest.hash!=='#demo'){
   $('enter').textContent=t('選んだページを開く','Open the selected page');
   $('tour24').hidden=dest.hash==='#start'||(!dest.hash&&/\/live(?:\.html)?$/.test(dest.pathname));
  }
 }
}
const codecName={hevc:'HEVC',avc:'H.264',mp4:'MP4',webm:'WebM',vp8:'VP8',vp9:'VP9',auto:t('自動','Auto'),none:'—'};
const description={
 seam:['区間のつなぎ目を確認できませんでした','Could not verify a clip boundary'],
 model:['映像の事前確認を準備できませんでした','Could not run the camera safety check'],
 unclear:['明るさや映像の変化が不足しています','Insufficient light or image detail'],
 blocked:['撮影範囲を確認できず中止しました','Stopped by the privacy check'],
 ok:['確認できました','Verified'],partial:['一部の項目は未確認です','Partly verified'],
 hidden:['画面が非表示になったため中止しました','Stopped when the page was hidden'],
 cancel:['中止しました','Cancelled'],noapi:['必要な機能がありません','Required feature missing'],
 busy:['カメラを開けません。ほかのアプリを閉じてください','Camera busy. Close other apps.'],
 denied:['アクセスが許可されませんでした','Permission was not granted'],
 stalled:['映像の更新を確認できませんでした','No fresh image confirmed'],
 ended:['カメラが停止しました','Camera stopped'],
 wrongCamera:['指定したカメラの向きを確認できません','Could not verify the requested camera'],
 noPair:['両方の映像を維持できませんでした','Both feeds could not stay active'],
 unsupported:['このブラウザでは判定できません','Cannot verify on this browser'],
 lowLight:['暗すぎるため判定を保留しました','Too dark to verify'],
 storage:['一時領域を確認できません。空き容量を確認してください','Storage check failed. Check space.'],
 decode:['3か所の再生を確認できませんでした','Could not verify all three playback points'],
 size:['設定した解像度または容量の範囲外でした','Resolution or size outside the test limits'],
 slow:['目標のフレーム数を下回りました','Frame count below target'],
 gap:['描画の遅れまたは録画時間のずれがありました','Drawing or timing gap detected'],
 missing:['動画データを取得できませんでした','Missing recording data'],
 timeout:['応答がなく中止しました','Timed out'],
 permission:['開始音声を再生できず中止しました','Could not play the announcement'],
 interrupted:['処理が途中で止まりました','Interrupted'],
 encoder:['録画を開始できません。形式を変更してください','Try another encoding format'],
 changed:['指定した圧縮形式を確認できませんでした','Could not confirm the chosen codec'],
 unknown:['確認できませんでした。再診断してください','Inconclusive. Run the check again.']
};
const why=r=>rolling(r.kind)&&r.outcome==='changed'?t('確認済みの画質と違うため再試験が必要です','Resolution or codec changed. Retest required.'):capture(r.kind)&&r.outcome==='gap'&&r.sync_ms>250?t('映像の更新に間隔が空きました','Gap between source updates'):capture(r.kind)&&r.outcome==='encoder'?t('録画を開始できませんでした','Recorder unavailable'):capture(r.kind)&&r.outcome==='permission'?t('告知音声を確認できず中止しました','Audio notice not confirmed'):r.kind==='real'&&r.outcome==='changed'?t('画面の向きや映像サイズが変わりました','Frame size or orientation changed'):t(...(description[r.outcome]||description.unknown));
const names={loop10:['10分テスト','10 min test'],loop30:['30分テスト','30 min test'],use10:['10分録画','10 min recording'],use30:['30分録画','30 min recording'],loop:['連続・循環テスト','Rotation test'],use:['外カメラの循環録画','Rear recording'],real:['外カメラ録画','Rear recording'],check:['端末診断','Device check'],chart:['図形の録画','Test pattern'],cycle:['循環保存','Rotation'],outer:['外カメラ','Rear camera'],inner:['内カメラ','Front camera'],dual:['内外カメラ','Dual camera']};
const title=r=>t(...names[r.kind==='camera'?r.mode:r.kind]);
const forms=Array.from($('terms').querySelectorAll('input'));
let data=null,active=null,pass='',screen='',saved=[],local=true;
const create=(tag,txt,cls='')=>{const el=document.createElement(tag);el.textContent=txt;el.className=cls;return el};
const tell=x=>{$('message').textContent=x};
function show(section){
 screen=section;
 for(const name of ['intro','matrix','terms','hub','running'])$(name).hidden=name!==section;
 const step=section==='terms'?1:section==='hub'||section==='running'?2:0;
 [...$('steps').children].forEach((li,i)=>{li.classList.toggle('past',i<step);if(step===i)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
 $('lang').hidden=$('privacy').hidden=section==='running';
 $('sync').hidden=section!=='hub';
 tell('');scrollTo(0,0);
 if(section==='running')$('status').focus({preventScroll:true});
 else $('pageTitle').focus({preventScroll:true});
}
function drawResults(){
 const parent=$('results');parent.replaceChildren();
 function row(label,note,state,name){
  const wrap=create('div','','row'),text=create('div','');text.append(create('strong',label),create('small',note));
  wrap.append(text,create('span',name||(state===1?t('利用可能','Available'):state===0?t('非対応','Unavailable'):t('未確認','Untested')),state===1?'badge':state===0?'badge off':'badge warn'));
  parent.append(wrap);
 }
 const i=data.info;
 row(t('交通ルール学習','Traffic lessons'),t('カメラを使わず学習できます。','No camera required.'),1);
 row(t('図形の録画','Pattern recording'),i.canvas&&i.record?t('実際の圧縮・再生は30秒テストで確認します。','Try a 30-second sample to verify encoding and decoding.'):t('図形の取り込みか録画機能が使えません。','Canvas capture or recording unavailable.'),i.canvas&&i.record?2:0,i.canvas&&i.record?t('テスト可能','Test ready'):'');
 const fmt=[i.h264?'H.264':'',i.hevc?'HEVC':'',i.mp4?'MP4':'',i.webm?'WebM':''].filter(Boolean);
 row(t('録画形式','Video formats'),fmt.join(' / ')||t('対応形式の回答がありません。','No format reported.'),fmt.length?1:2,fmt.length?t('対応候補','Reported'):'');
 row(t('端末内の一時保存','Temporary storage'),i.storage?t('試験データを保存・読み出し・消去しました。','Test data written, read and removed.')+(i.quota?t(' サイト用の推定残量 ',' Website quota remaining ')+(data.space/1e9).toFixed(2)+' GB':''):t('ブラウザの空き容量や設定を確認してください。','Check free space and browser settings.'),i.storage?1:2,i.storage?t('確認済み','Verified'):'');
 const q=qualify(saved,data),phase=q.allowed;
 const max=choices(q).includes('use30')?30:choices(q).includes('use10')?10:3;
 const blocked=capable(data)||(rolling(phase)&&data.space!==null&&data.space<180000000);
 row(t('外カメラ録画','Rear recording'),blocked?t('対応機能または一時保存領域が不足しています。','Requires camera support and temporary storage.'):phase==='use'?t('停止中、1回'+max+'分まで使えます。3分を超える録画には、時間ごとに試験合格が必要です。','Stationary recording for up to '+max+' min. Longer recordings require separate tests.'):phase==='loop'?t('30秒の試験に合格。次は3分の連続・循環テストです。','Short test passed. Run the three-minute rotation test.'):t('停止中に30秒と3分の実写テストを行い、両方に合格すると使えます。','Pass the 30-second and three-minute stationary tests to enable recording.'),blocked?0:phase==='use'?1:2,blocked||phase==='use'?'':t('テスト可能','Test ready'));
 row(t('内外同時録画','Dual recording'),t('このWeb版は外カメラだけを録画します。','Rear camera recording only.'),0);
 row(t('音声案内','Voice prompts'),t('本体スピーカーと音量30％以上はご自身で確認してください。','Check phone speaker output and at least 30% volume yourself.'),i.audio?2:0,i.audio?t('再生候補','Reported'):'');
 row(t('位置情報','Location'),t('この診断では取得しません。','No location requested here.'),i.geo?2:0,i.geo?t('未使用','Off'):'');
 row(t('動画の共有','File sharing'),t('写真アプリへの保存は未確認です。','Saving to Photos is unverified.'),i.share?2:0);
 $('next').textContent=consent()?(realFirst?t('録画テストへ','Recording tests'):t('体験を選ぶ','Choose an activity')):t('利用条件を確認する','Review terms');
}
function restore(){
 try{
  const entries=JSON.parse(localStorage.getItem(localKey)||'[]');
  if(Array.isArray(entries))saved=entries.filter(x=>x?.r&&Object.keys(names).includes(x.r.kind==='camera'?x.r.mode:x.r.kind)&&Object.keys(description).includes(x.r.outcome)&&Number.isFinite(x.at)).slice(0,30);
 }catch{local=false}
}
function syncStatus(){
 $('sync').textContent=local?t('診断結果はこのブラウザにのみ保存されます。','Results stay in this browser.'):t('結果を端末に保存できませんでした。','Results could not be saved on this device.');
}
function saveHistory(){
 try{localStorage.setItem(localKey,JSON.stringify(saved));local=true}catch{local=false}
 $('history').replaceChildren(...saved.slice(0,12).map(({r,at})=>create('p',new Date(at).toLocaleString(t('ja-JP','en-US'))+'　'+title(r)+' · '+why(r)+(r.bytes?' / '+codecName[r.codec]+' '+Math.min(r.width||r.height,r.height)+'p / '+(r.bytes/1e6).toFixed(2)+' MB':''))));
 syncStatus();
}
function log(r){
 if(!consent())return;
 saved.unshift({r,at:Date.now(),rev:longMode(r.kind)?230:rolling(r.kind)?220:r.kind==='real'?200:192});saved=saved.slice(0,30);saveHistory();

}
function logCheck(){
 const r=newReading('check','none',data.flags);r.outcome='ok';r.detail='base';log(r);
}

function config(){return $('size').value+'-'+$('type').value}
function permit(){
 if(realFirst)permitReal();
 const i=data?.info,blocked=!!active||!consent()||!i;
 const full=data?.space!==null&&data?.space<32000000;
 const chart=blocked||!i.secure||!i.canvas||!i.record||full;
 $('chart').disabled=chart||!$('safe').checked;
 $('longer').hidden=!pass||config()!==pass||!i?.storage;
 $('capacity').hidden=!(data.space!==null&&data.space<180000000);
 $('cycle').disabled=$('chart').disabled||$('longer').hidden||!$('capacity').hidden;
 $('tryCam').disabled=blocked||!i.camera||!i.audio||!$('camSafe').checked;
 $('accept').disabled=!forms.every(x=>x.checked)||!data;
 $('hint').textContent=full?t('一時領域の空きが少ないため、テストを保留します。','Insufficient space for this test.'):chart?t('図形の録画機能を確認できません。','Chart recording unavailable.'):!i.storage?t('端末内の保存は未確認です。メモリ上で再生を試します。','Storage unverified. Testing playback in memory.'):t('画面を切り替えると中止します。負荷が高い場合は720pを試せます。','Changing apps stops the test. Try 720p if needed.');
 $('camHint').textContent=!i?.camera||!i.audio?t('カメラまたは開始音声が使えません。','Camera or audio announcement unavailable.'):'';
}
function hub(){
 document.body.classList.remove('busy20');
 $('running').classList.remove('real20','isRec20');
 $('live20').hidden=true;
 resetNotice();
 if(!consent()||!data)return show('intro');
 $('safe').checked=$('camSafe').checked=false;
 $('install').hidden=data.info.standalone;
 permit();show('hub');syncStatus();
}
async function scan(returning=false){
 if(active)return;
 const ac=active=new AbortController();
 $('scan').disabled=true;$('wait').textContent=t('録画形式と保存機能を確認中…','Checking formats and storage…');
 try{
  data=await preflight(ac.signal);check(ac.signal);
  const type=$('type');type.replaceChildren();
  for(const key of new Set(['auto',...data.types.map(([k])=>k)]))type.add(new Option(codecName[key],key));
  $('retest').hidden=!retest;
  if(retest){
   $('chartCard').open=true;
   $('size').value='1080';
   const hevc=data.types.some(([k])=>k==='hevc');
   if(hevc)type.value='hevc';
   $('mode').value='outer';
   $('retest').textContent=hevc?t('再テストでは前回と同じ1080p・HEVCを選択済みです。カメラは別の操作で外側だけを確認できます。','1080p HEVC selected for a repeat test. Check the rear camera separately.'):t('このブラウザではHEVCを選べないため、自動設定です。','HEVC unavailable. Using the automatic setting.');
  }
  pass='';$('latest').hidden=true;drawResults();
  active=null;
  if(consent()){
   const same=consent().flags===data.flags;
   remember(data.flags);
   if(!returning||!same)logCheck();
   if(returning&&same){
    hub();
    if(realFirst){
     // A previous completed 3-minute run can supply an estimate only.
     // Do not restore videos or change the current device qualification.
     const sample=saved.find(x=>['loop','use'].includes(x.r.kind)&&x.r.rotation===1&&x.r.segments===6&&
      x.r.flags===data.flags&&Number.isSafeInteger(x.r.bytes)&&x.r.bytes>0&&
      Number.isSafeInteger(x.r.elapsed_ms)&&x.r.elapsed_ms>0);
     if(sample){
      const m=sample.r.bytes*600000/sample.r.elapsed_ms/1e6;
      const history=create('details','');
      history.append(create('summary',t('直近3分の測定からの容量推計','Estimate from your last three-minute run')),
       create('p',t('10分 約'+Math.round(m)+' MB ／ 30分 約'+Math.round(m*3)+' MB（累計）','Estimated total · 10 min ≈ '+Math.round(m)+' MB / 30 min ≈ '+Math.round(m*3)+' MB')),
       create('p',t('一時保持するのは1本目と直近4本です。この3分間の測定だけでは長時間の動作は確認できません。','Only the first and latest four clips are kept temporarily. The three-minute run alone cannot verify longer sessions.')));
      $('latest').replaceChildren(history);$('latest').hidden=false;
     }
    }else{
     const last=saved.find(x=>x.r.kind!=='check'&&!capture(x.r.kind));if(last&&!cameraFirst)render(last.r,true);
    }
   }else show('matrix');
  }else show('matrix');
 }catch(e){tell(t('診断を完了できませんでした。再度お試しください。','Check interrupted. Try again.'))}
 finally{active=null;$('scan').disabled=false;$('wait').textContent=''}
}
function render(r,previous=false){
 $('tryOuter').hidden=!data?.info?.camera||!data?.info?.audio||!(r.mode==='dual'&&r.outcome!=='ok'||r.kind==='chart'&&retest);
 const el=$('latest');
 if(!realFirst){
  const live=r.kind==='camera';
  $(live?'cameraAnchor':'chartAnchor').after(el,$('sync'));
  if(!previous){
   $(live?'camera':'chartCard').open=true;
   requestAnimationFrame(()=>{if(screen==='hub')el.scrollIntoView({block:'start'})});
  }
 }
 el.hidden=false;el.classList.toggle('warn',r.outcome!=='ok');
 el.replaceChildren(create('h3',(previous?t('前回の結果　','Last result · '):'')+title(r)+' · '+why(r)));
 const p=txt=>el.append(create('p',txt));
 if(r.kind==='camera'){
  const [side,state]=(r.detail||'').split('_');
  if(['inner','outer','dual'].includes(side)&&Object.keys(stateLabel).includes(state)&&r.outcome!=='ok')p(t(...names[side])+' · '+t(...stateLabel[state]));
  if(r.outcome==='ok'&&['presented','pixels','counter'].includes(state))p(t(...stateLabel[state]));
  if(r.detail==='duplicate')p(t('2つのカメラを区別できませんでした。','Could not identify two distinct cameras.'));
  if(r.elapsed_ms>=100||r.frames||r.frames2){
   p((r.mode==='inner'?t('内','Front'):t('外','Rear'))+' '+r.frames+t('回',' updates')+(r.mode==='dual'?t(' / 内 ',' / Front ')+r.frames2+t('回',' updates'):'')+' · '+(r.elapsed_ms/1000).toFixed(1)+' s');
   p(t('最長更新間隔 ','Longest update gap ')+r.gap_ms+' ms'+(r.width?' · '+r.width+' × '+r.height+(r.mode==='dual'?t('（外）',' (rear)'):''):''));
  }
  p(t('実写の録画は確認していません。','Camera recording was not tested.'));
  if(r.outcome==='ok'&&r.mode==='outer')p(t('外カメラの確認は終了です。同じテストを繰り返す必要はありません。','Rear camera check complete. No repeat needed.'));
  if(r.outcome==='stalled')p(t('カメラ故障かどうかは判定できません。この結果は保留にします。','This result is inconclusive. It cannot establish a camera fault.'));
  if(r.outcome!=='ok'&&r.mode==='dual')p(t('外カメラ単独でも確認できます。','You can check the rear camera separately.'));
 }else{
  if(r.bytes){
   p(codecName[r.codec]+' · '+(r.width?r.width+' × '+r.height+' · ':'')+(r.bytes/1e6).toFixed(2)+' MB · '+(r.elapsed_ms/1000).toFixed(1)+' s');
   p(t('一時保存 ','Storage ')+(r.stored?t('確認済み','verified'):t('未確認','unverified'))+(rolling(r.kind)?t('　直近の検証区間の再生 ',' · Last checked clip '):t('　再生 ',' · Playback '))+r.markers+'/3');
   const detail=(r.detail||'').split('.');
   if(detail.length===3&&detail.every(k=>Object.keys(points).includes(k))){
    const labels=t(['冒頭','中間','末尾'],['Start','Middle','End']);
    p(detail.map((k,i)=>labels[i]+' '+t(...points[k])).join('　/　'));
   }
   p((r.frames&&r.elapsed_ms&&(!rolling(r.kind)||r.segments===clipCount(r.kind))?r.frames+t('フレーム',' frames')+' · '+(r.frames*1000/r.elapsed_ms).toFixed(1)+' fps':t('フレーム数は未確認','Frame count unknown'))+t('　最長描画間隔 ',' · Longest draw gap ')+r.gap_ms+' ms');
   if(r.kind==='cycle')p(r.segments+'/6 '+t('本　保護と整理 ',' segments · rotation ')+(r.rotation?t('確認済み','verified'):t('未確認','unverified')));
  }
  if(capture(r.kind)){
   if(rolling(r.kind)){
    const n=clipCount(r.kind),long=longMode(r.kind);
    p(t('検証済み区間 ','Segments checked ')+r.segments+'/'+n+' · '+(r.rotation?t('保護・削除を確認','Protection and rotation verified'):t('循環保存は未確認','Rotation unverified')));
    if(r.rotation&&Array.isArray(r.parts)&&r.parts.length===n+2){
     const counts=r.parts.slice(0,n);
     if(long)p(t('30秒ごとのフレーム数 ','Frames per 30 s ')+Math.min(...counts)+'–'+Math.max(...counts));
     else p(t('区間別のフレーム数 ','Frames per clip ')+counts.join(' / '));
     if(r.outcome==='gap')p(t('描画の間隔が最も長い区間は','Longest draw gap in clip ')+r.parts[n]+t('本目、映像更新は',' · Longest update gap in clip ')+r.parts[n+1]+t('本目です。',''));
    }
    if(!long&&r.rotation&&r.bytes>0&&r.elapsed_ms>0){
     const ten=r.bytes*600000/r.elapsed_ms/1e6;
     p(t('この映像からの推計　10分 約'+Math.round(ten)+' MB ／ 30分 約'+Math.round(ten*3)+' MB（累計）','Estimated total encoded data · 10 min ≈ '+Math.round(ten)+' MB / 30 min ≈ '+Math.round(ten*3)+' MB'));
     p(t('一時保存の対象は最初の1本と直近4本です。今回の実測は3分までで、長時間の動作はこの試験では未確認です。','Only the first and latest four clips are kept temporarily. This three-minute run does not verify longer sessions.'));
    }
    if(r.rotation)p(long?t('保護した1本目と直近4本の再生を確認しました。','Playback verified for the first and latest four clips.'):t('6本の再生と5か所のつなぎ目を確認しました。','Playback and all five clip boundaries checked.'));
    if(r.outcome==='gap'||r.outcome==='slow')p(t('録画の安定性が基準に届かず、この時間の利用は保留です。','Recording stability did not pass for this duration.'));
    if(r.rotation&&clipURL)p(isRecording(r.kind)?t('5本から選んで再生できます。残り時間は全区間共通です。','Choose from five clips. One timer applies to all clips.'):t('試験後は最後の30秒だけ再生できます。','Only the final clip is available after this test.'));
    if(long&&!isRecording(r.kind)&&r.outcome==='ok')p(t(minutes(r.kind)+'分の試験に合格しました。録画は改めて選んでください。',minutes(r.kind)+' min test passed. Select a recording to start a new session.'));
   }
   if(r.frames2)p(t('映像の更新を確認した回数 ','Observed source updates ')+r.frames2+t('回 · 最長確認間隔 ',' · Longest interval ')+r.sync_ms+' ms');
   if(r.kind==='real'&&r.outcome==='ok')p(t('30秒の録画・一時保存・3か所の再生を確認しました。','Recording, encrypted storage and playback at three points verified.'));
   else if(['blocked','unclear','lowLight','stalled'].includes(r.outcome))p(t('顔の映り込みや暗さを避け、明るい机に色の違う物を置いてください。','Keep faces out and aim at objects with contrast in a well-lit place.'));
   else if(r.outcome==='model')p(t('端末内の確認機能が必要です。通信を確認してページを開き直してください。','Check your connection and reopen the page to load the on-device check.'));
   else if(r.outcome==='permission')p(t('本体から告知が聞こえる状態でやり直してください。','Retry when the speaker announcement is audible.'));
   if(!clipURL)p(t('再生できる動画は残していません。','No playable clip was retained.'));
   return;
  }
  p(t('図形の結果です。カメラ録画や走行中の性能は未確認です。','Pattern only. Camera recording and riding performance are unverified.'));
  if(r.codec==='hevc'&&r.outcome==='decode'&&data.types.some(([k])=>k==='avc'))p(t('同じ画質のまま、録画形式だけH.264に変えて比較できます。','For comparison, keep the resolution and switch to H.264.'));
  else if(['slow','gap','size','encoder'].includes(r.outcome)&&$('size').value==='1080')p(t('720pに変更し、もう一度試してください。','Select 720p and run the test again.'));
 }
}
let lastUpdate='';
function tick(phase,part,ms){
 if(capture(active?.kind))return tickReal(phase,ms,part);
 const camera=['live','open','sound'].includes(phase);
 const secs=camera?10:30,elapsed=Math.min(secs,Math.floor(ms/1000));
 const tag=phase+'-'+part+'-'+elapsed;
 if(tag===lastUpdate)return;lastUpdate=tag;
 const label={live:['映像の更新を確認中','Checking camera updates'],sound:['開始音声を再生中','Playing announcement'],open:['カメラの起動を確認中','Starting camera'],draw:['テスト図形を録画中','Recording test pattern'],verify:['保存と再生を確認中','Checking storage and playback']};
 const text=t(...label[phase]);if($('status').textContent!==text)$('status').textContent=text;
 $('drawing').hidden=phase!=='draw';$('review').hidden=phase!=='verify';
 $('timer').textContent=phase==='open'||phase==='sound'?'':elapsed+' / '+secs+' s';
 $('progress').value=100*elapsed/secs;
 $('stage').textContent=camera?t('録画なし','No recording'):active.kind==='cycle'?part+' / 6':t('カメラ不使用','Camera off');
}
async function run(kind){
 if(realFirst)return;
 const live=kind==='camera',id=live?'tryCam':kind;
 permit();
 if(active||!data||!consent()||document.hidden||$(id).disabled)return;
 const ac=active=new AbortController();ac.kind=kind;lastUpdate='';
 const r=newReading(kind,live?$('mode').value:'none',data.flags);
 r.detail=live?'sound':'base';
 $('retest').hidden=true;
 const codec=$('type').value,height=Number($('size').value);
 const options={codec,width:height===1080?1920:1280,height,types:data.types.filter(([k])=>codec==='auto'||k===codec)};
 $('safe').checked=$('camSafe').checked=false;
 if(!live)pass='';
 $('stop').disabled=false;
 $('liveLabel').textContent=live?title(r):t('図形のみ','Chart only');
 tick(live?'sound':'draw',1,0);show('running');
 try{
  check(ac.signal);
  if(live)await runCamera($('feeds'),r,ac.signal,tick);
  else {
   if(navigator.storage?.estimate){
    try{
     const q=await guard(navigator.storage.estimate(),2400,ac.signal);
     if(Number.isFinite(q.quota)&&q.quota>0&&Number.isFinite(q.usage))data.space=Math.max(0,q.quota-q.usage);
    }catch{check(ac.signal)}
   }
   if(data.space!==null&&data.space<(kind==='cycle'?180000000:32000000))throw problem('storage');
   await runChart({canvas:$('drawing'),video:$('review')},r,options,ac.signal,tick);
  }
  check(ac.signal);
  if(!live&&r.outcome==='ok')pass=config();
 }catch(e){r.outcome=reason(ac.signal.aborted?ac.signal.reason:e)}
 finally{
  active=null;
  if(consent()){
   log(r);hub();render(r);
  }else show('intro');
 }
}
function resetNotice(){
 clearTimeout(confirmTimer);confirmUntil=0;notice=false;
 $('safe20').checked=$('sound20').checked=false;
 $('capture20').disabled=true;$('ready20').hidden=true;
 $('setup20').hidden=!!clipURL;
 $('other20').hidden=!realFirst;
}
// Read the latest local camera qualification on return from another tab.
// A failed local write must never be replaced with an older passing history.
function refreshGate(){
 if(!realFirst||active||!data||!local||!consent()||screen!=='hub')return;
 restore();
 if(!choices(qualify(saved,data)).includes(selected)){
  resetNotice();speaker=null;
 }
 permitReal();
}
function permitReal(){
 let missing=data&&capable(data);
 if(data&&!notice&&!active){
  const q=qualify(saved,data),options=choices(q);
  if(!options.includes(selected))selected=q.allowed;
  const picker=$('period23');
  $('periodRow').hidden=options.length<2;
  if(picker.dataset.choices!==options.join(',')){
   picker.replaceChildren();
   if(options.length>1)for(const kind of options)picker.add(new Option(recordingLabel(kind),kind));
   picker.dataset.choices=options.join(',');
  }
  picker.value=selected;
  if(rolling(selected)&&data.space!==null&&data.space<180000000)missing='storage';
  const long=longMode(selected),loop=selected==='loop',use=isRecording(selected),duration=durationLabel(selected);
  $('gate21').dataset.stage=use?'use':selected;
  $('ring21').hidden=!rolling(selected);
  if(rolling(selected))$('ring21').textContent=t('30秒ずつ'+clipCount(selected)+'本を録画し、1本目と直近4本だけを一時保持します。全編は保存できません。約1分ごとに告知し、途中で中止すると全区間を破棄します。',clipCount(selected)+' clips of 30 seconds each. Only the first and latest four are kept temporarily. Full sessions cannot be saved. A notice repeats about every minute. Stopping discards everything.');
  $('title21').textContent=long?recordingLabel(selected):use?t('外カメラの循環録画','Rear recording'):loop?t('連続・循環テスト','Rotation test'):t('外カメラで30秒録画','Rear camera · 30 s');
  $('format21').textContent=q.proof?Math.min(q.proof.width,q.proof.height)+'p · '+codecName[q.proof.codec]+' · '+duration:t('1080p目標・HEVC優先','Target 1080p · HEVC preferred');
  $('state21').textContent=missing?t('現在は録画できません','Recording unavailable'):use?t('外カメラ録画を利用可能','Rear recording available'):long?t(duration+'録画は試験合格後に使えます',duration+' recording requires a test'):loop?t('1 / 2　30秒の実写テストに合格','1 / 2 · Short test passed'):t('1 / 2　まずは30秒の静止テスト','1 / 2 · Short stationary test');
  const longer=options.includes('loop10')&&options.includes('loop30')?t('10分・30分の録画は、それぞれの試験に合格すると使えます。','10 and 30 min recordings require separate tests.'):options.includes('loop30')?t('30分の録画には30分の試験が必要です。','A 30 min test is required for 30 min recording.'):options.includes('loop10')?t('10分の録画には10分の試験が必要です。','A 10 min test is required for 10 min recording.'):'';
  $('next21').textContent=missing?t(...description[missing]):use?t('停止中の物だけを撮影します。終了後は5本から選んで再生できます。','Record objects while stationary. Choose from five clips afterwards. ')+longer:long?t('録画後に1本目と直近4本を検証します。試験後に再生できるのは最後の30秒だけです。','We check the first and last four clips after recording. Only the final 30 s can be replayed after a test.'):loop?t('次は3分間の録画です。録画後に6本の再生・つなぎ目・循環保存を確認します。結果が出るまでこの画面を開いておいてください。','Record for three minutes. Keep this page open for playback, transition and rotation checks after recording.'):t('合格すると、3分間の連続・循環テストに進めます。','Pass to continue to a three-minute test.');
  $('capture20').textContent=use?t('聞こえました。'+duration+'録画する','I heard it · Record for '+duration):rolling(selected)?t('聞こえました。'+duration+'テストする','I heard it · Test for '+duration):t('聞こえました。30秒録画する','I heard it · Record for 30 s');
 }
 $('period23').disabled=!data||!!active||!!clipURL||notice;
 $('announce20').disabled=!data||!!missing||!!active||!!clipURL||notice||!consent()||!$('safe20').checked||!$('sound20').checked;
 $('realHint').textContent=missing?t(...description[missing]):t('ここでは音声だけが流れます。','Only the notice plays at this step.');
}
function clearClip(){
 clearInterval(expireTimer);reviewParts=[];$('pick21').replaceChildren();$('pickRow').hidden=true;
 if(!clipURL)return;
 const v=$('play20');
 v.pause();v.removeAttribute('src');v.load();
 URL.revokeObjectURL(clipURL);clipURL='';expires=0;
 $('memory').hidden=true;$('setup20').hidden=false;
 if(realFirst&&screen==='hub'){
  $('latest').append(create('p',t('再生用の動画を破棄しました。','Playback copy discarded.')));
  permitReal();
 }
}
function offerClip(blob){
 if(document.hidden||!consent())return;
 clearClip();
 reviewParts=Array.isArray(blob)?blob:[{part:1,blob}];
 $('pickRow').hidden=reviewParts.length<2;
 for(const item of reviewParts)$('pick21').add(new Option(t('区間 ','Clip ')+item.part+' · '+(item.part===1?t('保護','Protected'):t('通常','Regular')),String(item.part)));
 $('pick21').selectedIndex=reviewParts.length-1;
 clipURL=URL.createObjectURL(reviewParts.at(-1).blob);
 const v=$('play20');v.muted=true;v.playsInline=true;v.disableRemotePlayback=true;
 v.src=clipURL;v.preload='auto';
 $('watch').textContent=t('端末で再生','Play on device');
 $('memory').hidden=false;$('setup20').hidden=true;
 expires=Date.now()+60000;
 const count=()=>{
  const left=Math.ceil((expires-Date.now())/1000);
  if(left<=0||document.hidden){clearClip();return}
  $('left20').textContent=t('あと'+left+'秒で映像を自動破棄します。','Discarding video in '+left+' s.');
 };
 expireTimer=setInterval(count,250);count();
}
$('watch').onclick=async e=>{
 if(!e.isTrusted||!clipURL||!consent()||Date.now()>=expires||document.hidden)return clearClip();
 const v=$('play20');
 if(!v.paused){v.pause();return}
 try{if(v.ended)v.currentTime=0;await v.play()}catch{clearClip()}
};
$('play20').onplaying=()=>{$('watch').textContent=t('一時停止','Pause')};
$('play20').onpause=()=>{$('watch').textContent=t('再生','Play')};
$('play20').onended=()=>{if(reviewParts.length===1)clearClip()};
$('pick21').onchange=()=>{
 if(!clipURL||document.hidden||!consent()||Date.now()>=expires)return clearClip();
 const item=reviewParts[$('pick21').selectedIndex],v=$('play20');
 v.pause();URL.revokeObjectURL(clipURL);
 clipURL=URL.createObjectURL(item.blob);v.src=clipURL;v.load();
};
$('discard').onclick=clearClip;
for(const id of ['play20','live20','review']){
 $(id).oncontextmenu=e=>e.preventDefault();
 $(id).addEventListener('enterpictureinpicture',()=>{clearClip();if(capture(active?.kind))cancel('interrupted')});
}
function tickReal(phase,ms,part){
 const kind=active?.kind,loop=rolling(kind),n=clipCount(kind);
 const limit=phase==='warm'?3:30,seconds=Math.min(limit,Math.floor(ms/1000));
 const tag=phase+part+'-'+seconds;if(lastUpdate===tag)return;lastUpdate=tag;
 const rec=phase==='record',live=rec||phase==='warm',after=['store','verifyReal'].includes(phase);
 const labels={prepare:['映り込みの確認を準備中','Preparing the privacy check'],open:['外カメラを起動中','Opening the rear camera'],warm:['撮影範囲を確認中','Checking the scene'],record:['外カメラで録画中','Recording rear camera'],store:['暗号化して端末に一時保存中','Checking encrypted storage'],verifyReal:['冒頭・中間・末尾を再生確認中','Checking playback at three points']};
 $('running').classList.toggle('isRec20',rec);
 $('liveLabel').textContent=rec?t('録画中','REC'):after?t('撮影終了','Camera off'):t('録画前','Not recording');
 const heading=t(...labels[phase]);if($('status').textContent!==heading)$('status').textContent=heading;
 $('drawing').hidden=true;$('review').hidden=phase!=='verifyReal';
 $('live20').hidden=!(live||phase==='open');
 $('stage').textContent=rec?t('音声なし','No microphone'):after?t('端末内で確認','On device'):t('実写テスト','Stationary test');
 $('timer').textContent=live?t('残り '+(limit-seconds)+' 秒',(limit-seconds)+' s left'):'';
 $('progress').hidden=!live;$('progress').value=100*seconds/limit;
 if(loop&&phase==='verifyReal'){
  const total=longMode(kind)?5:6,verified=longMode(kind)&&part>5?part-n+5:part;
  $('stage').textContent=t('録画終了・再生確認 ','Camera off · Verifying ')+verified+'/'+total;
  $('progress').hidden=false;$('progress').value=100*(verified-1)/total;
 }
 if(loop&&rec){
  const elapsed=(part-1)*30+seconds,left=n*30-elapsed;
  $('stage').textContent=t('区間 ','Clip ')+part+'/'+n;
  const clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  $('timer').textContent=longMode(kind)?t('残り '+clock,clock+' left'):t('残り '+left+' 秒',left+' s left');
  $('progress').value=100*elapsed/(n*30);
 }
 $('stop').textContent=t('中止して破棄','Stop and discard');
}
$('period23').onchange=()=>{
 if(!data||active||notice||clipURL||!realFirst||screen!=='hub')return;
 const desired=$('period23').value;
 refreshGate();
 const q=qualify(saved,data);
 selected=choices(q).includes(desired)?desired:q.allowed;
 resetNotice();speaker=null;tell('');permitReal();
};
$('safe20').onchange=$('sound20').onchange=permitReal;
$('abort20').onclick=()=>{if(active)cancel('cancel');else{resetNotice();permitReal()}};
$('announce20').onclick=async e=>{
 refreshGate();permitReal();
 if(!e.isTrusted||!realFirst||active||!data||!consent()||screen!=='hub'||document.hidden||$('announce20').disabled)return;
 tell('');
 const ac=active=new AbortController();ac.kind='notice';$('period23').disabled=true;
 $('ready20').hidden=false;$('other20').hidden=$('setup20').hidden=$('latest').hidden=true;
 $('prompt20').textContent=t('本体スピーカーから告知が聞こえることを確認してください。','Listen for the notice on the built-in speaker.');
 $('heard20').focus();$('capture20').disabled=true;
 try{
  speaker=await announce(ac.signal,rolling(selected),false,null,minutes(selected));check(ac.signal);if(!consent())throw problem('cancel');
  notice=true;confirmUntil=Date.now()+30000;
  $('prompt20').textContent=t('本体から告知が聞こえたら、下のボタンを押してください。外カメラで約3秒間、撮影範囲を確認してから録画します。','If you heard the notice, press the button. A short scene check will run before recording.');
  $('capture20').disabled=false;
  confirmTimer=setTimeout(()=>{if(notice){resetNotice();permitReal();tell(t('確認時間が過ぎました。告知からやり直してください。','Confirmation expired. Play the notice again.'))}},30000);
 }catch(err){
  const r=newReading(selected,'outer',data.flags);r.detail='base';r.outcome=reason(ac.signal.aborted?ac.signal.reason:err);
  if(consent()){log(r);hub();render(r)}else resetNotice();
 }finally{active=null;permitReal()}
};
$('capture20').onclick=async e=>{
 refreshGate();
 if(!e.isTrusted||!realFirst||active||!notice||!data||!consent()||screen!=='hub'||document.hidden||$('capture20').disabled)return;
 if(Date.now()>=confirmUntil||!$('safe20').checked||!$('sound20').checked||capable(data)){resetNotice();permitReal();return}
 resetNotice();
 const qualification=qualify(saved,data);
 if(!choices(qualification).includes(selected)||!speaker){permitReal();return}
 const ac=active=new AbortController();ac.kind=selected;
 const r=newReading(selected,'outer',data.flags);r.detail='base';
 let clip=null;
 lastUpdate='';$('stop').disabled=false;
 document.body.classList.add('busy20');$('running').classList.add('real20');
 tick('prepare',1,0);show('running');
 try{
  clip=await recordOuter({live:$('live20'),review:$('review')},r,data,ac,tick,{...qualification,allowed:selected,speaker});
  check(ac.signal);
 }catch(err){
  clip=null;r.outcome=reason(ac.signal.aborted?ac.signal.reason:err);
  if(!Object.hasOwn(description,r.outcome))r.outcome='unknown';
 }finally{
  ac.abort();active=null;speaker=null;
  $('progress').hidden=false;
  if(consent()){
   log(r);hub();if(clip&&!document.hidden)try{offerClip(clip)}catch{clearClip()}
   render(r);permitReal();
  }else {document.body.classList.remove('busy20');show('intro')}
  clip=null;
 }
};
document.addEventListener('freeze',leave);
window.addEventListener('pageshow',e=>{if(e.persisted&&realFirst){resetNotice();clearClip();permitReal()}});


function cancel(why){
 if(active){$('stop').disabled=true;active.abort(problem(why))}
}
$('scan').onclick=()=>scan();
$('redo').onclick=()=>{show('intro');scan()};
$('next').onclick=()=>{if(consent())hub();else{forms.forEach(x=>x.checked=false);permit();show('terms')}};
$('back').onclick=()=>{forms.forEach(x=>x.checked=false);show('matrix')};
$('accept').onclick=()=>{
 if(!data||active||!forms.every(x=>x.checked))return;
 if(!remember(data.flags))return tell(t('同意を保存できません。このサイトのデータ保存を許可してください。','Enable website storage before continuing.'));
 logCheck();drawResults();hub();
};
$('report').onclick=()=>{drawResults();show('matrix')};
$('reset').onclick=()=>{
 if(!confirm(t('利用同意とこの端末の診断履歴を消去しますか？','Clear consent and this device’s reports?')))return;
 forget();try{localStorage.removeItem(localKey)}catch{}location.reload();
};
for(const x of [...forms,$('safe'),$('camSafe')]){x.checked=false;x.onchange=permit}
$('tryOuter').onclick=()=>{
 if(active||!consent())return;
 $('camera').open=true;$('mode').value='outer';$('camSafe').checked=$('safe').checked=false;
 $('camera').scrollIntoView({block:'start'});permit();
};
for(const id of ['size','type','mode'])$(id).onchange=()=>{$('retest').hidden=true;$('safe').checked=$('camSafe').checked=false;permit()};
$('chart').onclick=()=>run('chart');$('cycle').onclick=()=>run('cycle');$('tryCam').onclick=()=>run('camera');
$('stop').onclick=()=>cancel('cancel');
function leave(){
 resetNotice();clearClip();
 cancel('hidden');$('safe').checked=$('camSafe').checked=false;
 if(data&&!active)permit();
}
window.addEventListener('pagehide',leave);
window.addEventListener('storage',e=>{if(e.key===localKey)refreshGate()});
window.addEventListener('pageshow',e=>{if(e.persisted)refreshGate()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshGate()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
window.addEventListener('storage',e=>{if((e.key===acceptedKey||e.key===null)&&!consent()){cancel('cancel');location.reload()}});
window.addEventListener('pageshow',e=>{if(e.persisted&&screen==='hub'&&!consent())location.reload()});
$('scan').disabled=false;$('wait').textContent='';
if(consent()){restore();saveHistory();scan(true)}
else if(realFirst)scan();
