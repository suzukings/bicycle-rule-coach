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
});

test('no detections are reported without suggesting road clearance', () => {
  const result = reviewCandidates([]);
  assert.match(result.text, /候補が得られません/);
  assert.doesNotMatch(result.text, /通過できます|発進できます|危険はありません/);
});

test('analysis is limited to five points that exclude clip boundaries', () => {
  assert.deepEqual(sampleTimes(0), []);
  assert.deepEqual(sampleTimes(Infinity), []);
  assert.deepEqual(sampleTimes(0.8), [0.4]);
  assert.deepEqual(sampleTimes(120), [12, 36, 60, 84, 108]);
});
