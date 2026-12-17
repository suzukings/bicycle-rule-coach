import test from 'node:test';
import assert from 'node:assert/strict';
import { scenarios, reviewCandidates, sampleTimes } from '../src/scenarios.mjs';

test('visible and occluded examples teach distinct actions based on visibility', () => {
  const pedestrian = scenarios.find(({ kind }) => kind === 'pedestrian');
  const truck = scenarios.find(({ kind }) => kind === 'turn');
  assert.match(pedestrian.speech, /一時停止/);
  assert.match(pedestrian.occluded.speech, /遮られ.*確認/);
  assert.match(truck.speech, /横に入らず/);
  assert.match(truck.occluded.speech, /見通し.*確認/);
  for (const scene of [pedestrian, truck]) {
    assert.ok(scene.options[scene.correct]);
    assert.ok(scene.occluded.options[scene.correct]);
  }
});

test('recorded frames with conflicting signals do not identify an active color', () => {
  const result = reviewCandidates([
    { kind: 'signal', color: 'red' }, { kind: 'signal', color: 'green' },
    { kind: 'person' },
  ]);
  assert.match(result.text, /複数の信号機候補.*人の候補/);
  assert.doesNotMatch(result.text, /赤|青|発進/);
  assert.match(result.prompts[0], /従う信号を確認/);
  assert.match(result.prompts[0], /赤なら停止位置の手前で止まり、青でも周囲の安全を確認/);
});

test('no detections are reported without suggesting road clearance', () => {
  const result = reviewCandidates([]);
  assert.match(result.text, /候補が得られません.*画面外や物陰/);
  assert.match(result.prompts.join(' '), /自分が従う信号を確認.*速度を落とし、必要なら止まって/);
  assert.doesNotMatch([result.text, ...result.prompts].join(' '), /通過できます|発進できます|危険はありません/);
});

test('road-user candidates suggest specific actions with conditions', () => {
  const result = reviewCandidates([{ kind: 'person' }, { kind: 'vehicle' }, { kind: 'bicycle' }]);
  assert.equal(result.prompts.length, 4);
  assert.match(result.prompts[1], /渡ろうとする人がいたら、停止線の手前で一時停止.*通行できる歩道でも、人の通行を妨げるときは一時停止/);
  assert.match(result.prompts[2], /進路を横切るときは、車の横に入らず、手前で待ちます/);
  assert.match(result.prompts[3], /間隔を空けます.*狭い場所ですれ違うときは速度を落とし、間隔が取れなければ止まって譲ります/);
  assert.doesNotMatch(result.text, /左折|横断中|向かってきています/);
});

test('analysis is limited to five points that exclude clip boundaries', () => {
  assert.deepEqual(sampleTimes(0), []);
  assert.deepEqual(sampleTimes(Infinity), []);
  assert.deepEqual(sampleTimes(0.8), [0.4]);
  assert.deepEqual(sampleTimes(120), [12, 36, 60, 84, 108]);
});
