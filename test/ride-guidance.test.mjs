import test from 'node:test';
import assert from 'node:assert/strict';
import { intersectionGuide, intersectionActions, sidewalkAdvice } from '../src/ride-guidance.mjs';
import { toSpeechText } from '../src/speech-text.mjs';

const signal = (color, extra = {}) => ({kind:'signal', color, ...extra});
const person = {kind:'person'};
const bicycle = {kind:'bicycle'};
for (const action of Object.keys(intersectionActions)) {
  test('red overrides the choice of ' + action + ' in both languages', () => {
    const [ja,en] = intersectionGuide([person,signal('red')],action);
    assert.match(ja,/停止線の直前で止ま/);
    assert.match(en,/stop immediately/);
    assert.doesNotMatch(ja,/直進|左折|右折/);
  });
}
test('yellow explains the exception for a rider too close to stop safely', () => {
  const [ja,en] = intersectionGuide([signal('yellow')],'straight');
  assert.match(ja,/停止が原則.*安全に止まれない/);
  assert.match(en,/too close to stop safely/);
});
for (const [name,signals] of Object.entries({
  missing:[], unknown:[signal('unknown')], conflict:[signal('red'),signal('green')],
  sameColor:[signal('green'),signal('green')], heads:[signal('green',{multipleHeads:true})],
  colors:[signal('green',{multipleColors:true})], context:[signal('green',{signalContext:'conflicting'})],
})) {
  test('withholds directional guidance for ' + name, () => {
    for (const action of Object.keys(intersectionActions)) {
      const [ja,en]=intersectionGuide(signals,action);
      assert.match(ja,/判断できません/);
      assert.match(en,/cannot tell/);
    }
  });
}
test('green directions still prioritize pedestrians and do not authorize departure', () => {
  for (const [action, expected] of Object.entries({straight:/左折車/,left:/左端.*徐行/,right:/二段階右折.*次の対面信号/})) {
    const [ja,en]=intersectionGuide([signal('green'),person],action);
    assert.match(ja,/横断する人を優先/);
    assert.match(ja,expected);
    assert.match(en,/Yield to people crossing/);
    assert.doesNotMatch(ja,/進んでください|安全です|発進してください/);
  }
});
test('an unknown action or a prototype property cannot grant a positive indication', () => {
  for (const action of [undefined,'unknown','constructor','__proto__']) {
    assert.match(intersectionGuide([signal('green')],action)[0],/判断できません/);
  }
});
test('a rider and a person do not imply two independent pedestrians', () => {
  const [ja,en] = sidewalkAdvice([bicycle,person]);
  assert.match(ja,/歩行者を優先.*一時停止.*降りて押/);
  assert.match(en,/pedestrians.*dismount/);
  assert.doesNotMatch(ja,/2人|二人|対向車/);
});
test('no sightings do not imply a safe or authorized sidewalk',()=>{
  assert.match(sidewalkAdvice([])[0],/見落とし.*認められた歩道/);
  assert.match(sidewalkAdvice([person])[0],/一時停止/);
  assert.match(sidewalkAdvice([bicycle])[1],/dismount/);
});
test('spoken Japanese keeps the requested pronunciation for yellow and a two-stage right',()=>{
  assert.match(toSpeechText('黄信号。二段階右折'),/きいろしんごう.*にだんかいうせつ/);
});
