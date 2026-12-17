import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveRules } from '../src/live-rules.mjs';

const person = { kind:'person', score:.84, bbox:[260,130,54,129] };
const vehicle = { kind:'vehicle', score:.85, bbox:[379,124,160,97] };
const bicycle = { kind:'bicycle', score:.81, bbox:[258,200,66,96] };
const sign = { kind:'sign', cue:'round-blue', bbox:[82,64,49,48] };
const light = (color, extra = {}) => ({
  kind:'signal', source:'signal-review', color, bbox:[310,90,70,25],
  signalContext:'single', multipleHeads:false, multipleColors:false, ...extra,
});
const frame = (items, now, extra = {}) => ({ items, now, width:640, height:360, latency:50, dark:false, ...extra });
function stable(items, options, extra) {
  const live = createLiveRules(options);
  live.update(frame(items,1000,extra));
  return live.update(frame(items,1500,extra));
}

test('unknown or missing detections cannot imply permission or trigger speech', () => {
  for (const items of [[],[null],[{kind:'left'}],[{kind:'sign',cue:'unknown',bbox:sign.bbox}]]) {
    const value = stable(items);
    assert.equal(value.key,'idle');
    assert.equal(value.say,'');
    assert.equal(value.priority,0);
    assert.match(value.text,/見落とし/);
  }
});

test('discard slow, out-of-order, repeated and invalid frames without reviving prior cues', () => {
  const {update,reset}=createLiveRules();
  const item=[light('red')];
  const valid=frame(item,2000);
  for (const invalid of [null,undefined,{},...[
    {items:null},{items:{}},{now:NaN},{now:-1},{latency:NaN},{latency:-1},
    {latency:Symbol()},{latency:1001},{width:0},{height:Infinity},
  ].map(change=>({...valid,...change}))]) {
    const out=update(invalid);
    assert.equal(out.key,'stale');
    assert.equal(out.say,'');
    assert.doesNotMatch(out.text,/赤|青|黄/);
  }
  assert.equal(update(frame(item,2000,{latency:1000})).key,'red');
  assert.equal(update(frame(item,1900)).key,'stale');
  assert.equal(update(frame(item,2100)).say,'');
  assert.equal(update(frame(item,2200,{latency:150})).key,'stale');
  assert.equal(update(frame(item,2300,{latency:300})).key,'stale');
  assert.equal(update(frame(item,2400)).say,'');
  assert.match(update(frame(item,2600)).say,/あかしんごう/);
  reset();
  assert.equal(update(frame(item,100)).say,'');
  assert.match(update(frame(item,300)).say,/あかしんごう/);
});

test('two fresh observations are required and long gaps or an empty scene break continuity', () => {
  const {update}=createLiveRules();
  const next = t=>update(frame([person],t));
  assert.equal(next(1000).key,'pending');
  assert.equal(next(1050).say,'');
  assert.equal(update(frame([],1100)).key,'idle');
  assert.equal(next(1400).say,'');
  assert.equal(next(4001).say,'');
  assert.equal(next(4500).key,'person');
  assert.equal(next(4600).say,'');
});

test('a single stop-colour candidate is shown immediately but a flicker is never spoken', () => {
  const {update}=createLiveRules();
  for (const [i,color] of ['red','green','yellow','red'].entries()) {
    const cue=update(frame([light(color)],500+i*200));
    assert.equal(cue.key,color==='green'?'pending':color);
    assert.equal(cue.say,'');
  }
  const answer=update(frame([light('red')],1550));
  assert.equal(answer.priority,100);
  assert.match(answer.say,/あかしんごう/);
});

test('no color advice for conflicts, duplicate heads, or an unreliable single signal', () => {
  const green=light('green');
  for (const items of [
    [green,green],[green,light('red')],[light('red'),light('unknown')],[light('unknown')],
    [light('blue')],[light('red',{multipleColors:true})],[light('yellow',{multipleHeads:true})],
    [light('green',{signalContext:'conflicting'})],[light('red',{signalContext:'multiple'})],
    [light('red',{bbox:null})],[light('red',{bbox:[700,40,10,11]})],
  ]) {
    for (const english of [false,true]) {
      const result=stable(items,{english});
      assert.equal(result.key,'ambiguous');
      assert.ok(result.say);
      assert.doesNotMatch(result.text+' '+result.say,/赤|黄|青|あかしんごう|きいろしんごう|あおしんごう|\b(red|yellow|green)\b/i);
    }
  }
});

test('scene priorities favour stop signals and people over other objects or green', () => {
  assert.equal(stable([vehicle,person,bicycle,light('red')]).key,'red');
  assert.equal(stable([light('yellow'),vehicle]).key,'yellow');
  assert.equal(stable([light('green'),person,vehicle]).key,'person');
  assert.equal(stable([vehicle,light('green')]).key,'vehicle');
  assert.equal(stable([bicycle,sign]).key,'bicycle');
  assert.equal(stable([person,bicycle]).key,'bicycle');
  assert.equal(stable([person,{...bicycle,bbox:[420,158,60,80]}]).key,'person');
  assert.equal(stable([person,person]).key,'person');
  assert.equal(stable([person,{...person,bbox:[263,124,54,137]}]).key,'person');
  for (const n of [2,5]) {
    const group=Array.from({length:n},(_,i)=>({...person,bbox:[50+60*i,94,55,140]}));
    const result=stable([...group,light('green'),vehicle]);
    assert.equal(result.key,'crowd');
    assert.doesNotMatch(result.text,/\d人|通れます/);
  }
});

test('darkness suppresses colour and clears prior speech confirmation', () => {
  const {update}=createLiveRules({mode:'wheelchair'});
  const red=[light('red')];
  update(frame(red,1000));
  assert.equal(update(frame(red,1400,{dark:true})).key,'dark');
  const dark=update(frame(red,1900,{dark:true}));
  assert.match(dark.say,/段差/);
  assert.doesNotMatch(dark.say,/しんごう|信号/);
  assert.equal(update(frame(red,2200)).say,'');
  assert.match(update(frame(red,2800)).say,/あかしんごう/);
});

test('suppress repeated speech, allow higher priority signals and reset all cooldowns', () => {
  const {update,reset}=createLiveRules();
  const call=(item,t)=>update(frame([item],t));
  call(sign,1000);
  assert.ok(call(sign,1200).say);
  assert.equal(call(sign,1400).say,'');
  call(person,1800);
  assert.equal(call(person,2100).say,'');
  call(light('red'),2400);
  assert.ok(call(light('red'),2700).say);
  for (let t=3000;t<17700;t+=300) assert.equal(call(light('red'),t).say,'');
  assert.ok(call(light('red'),17700).say);
  reset();
  assert.equal(call(light('red'),17900).say,'');
  assert.ok(call(light('red'),18100).say);
});

test('different modes preserve the conditions for signs, pedestrian signals and yellow', () => {
  const signs = ['bicycle','scooter','wheelchair'].map(mode=>stable([sign],{mode}).text);
  assert.match(signs[0],/自転車/);
  assert.match(signs[1],/走行モード/);
  assert.match(signs[2],/歩行者/);
  const yellow = stable([light('yellow')]);
  assert.match(yellow.say,/きいろしんごう/);
  assert.match(yellow.text,/原則停止.*近すぎて安全に止まれない/);
  assert.match(stable([light('yellow')],{english:true}).text,/unless already too close/);
  for (const color of ['red','green','yellow']) {
    const cue=stable([light(color)],{mode:'wheelchair'});
    assert.match(cue.text,/歩行者/);
    assert.doesNotMatch(cue.text,/停止線|停止位置/);
  }
});

test('each mode uses the selected language, short cautions and no clearance to proceed', () => {
  for (const mode of ['bicycle','scooter','wheelchair']) for (const english of [false,true]) {
    for (const items of [[light('green')],[light('red')],[light('yellow')],[light('unknown')],
      [person],[vehicle],[bicycle],[sign],[person,{...person,bbox:[73,102,46,94]}]]) {
      const r=stable(items,{mode,english});
      assert.deepEqual(Object.keys(r).sort(),['key','priority','say','text']);
      assert.ok(r.priority>0 && r.priority<=100);
      assert.ok(r.say && r.say.length<=(english?82:38));
      if (english) assert.doesNotMatch(r.text+r.say,/[ぁ-龥]/u);
      else assert.match(r.say,/[ぁ-龥]/u);
      assert.doesNotMatch(r.text+' '+r.say,/進め|進んで|発進|通行可|急停止|違反|安全です|\b(go|proceed|safe to cross|violation)\b/i);
    }
  }
});
