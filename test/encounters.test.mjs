import test from 'node:test';
import assert from 'node:assert/strict';
import { encounterCases, encounterEvidence, focusedSampleTimes } from '../src/encounters.mjs';

test('guidance keeps rider-only side-passing obligations out of wheelchair cards', () => {
  const bike = encounterCases('bicycle').find(({ id }) => id === 'vehicle-rear-pass');
  const scooter = encounterCases('scooter').find(({ id }) => id === 'vehicle-rear-pass');
  const wheelchair = encounterCases('wheelchair').find(({ id }) => id === 'vehicle-rear-pass');
  assert.match(bike.guide, /追越しを除く/);
  assert.match(bike.confirmation, /18条3項・4項/);
  assert.equal(scooter.guide, bike.guide);
  assert.match(wheelchair.confirmation, /後方は前向きカメラの判定範囲外/);
  assert.doesNotMatch(wheelchair.guide, /左側端|側方通過/);
  assert.deepEqual(encounterCases('unknown'), []);
});

test('candidate classes and screen-center counts drive educational links only', () => {
  const observed = encounterEvidence([
    { kind: 'vehicle', bbox: [0, 20, 100, 70] },
    { kind: 'person', bbox: [400, 20, 100, 70] },
    { kind: 'bicycle', bbox: [700, 20, 80, 50] },
    { kind: 'vehicle', bbox: [800, 30, 140, 120] },
    { kind: 'signal', bbox: [400, 20, 100, 70] },
  ], 900);
  assert.deepEqual(observed.groups, [
    { kind: 'person', count: 1, centerCount: 1, unlocatedCount: 0 },
    { kind: 'vehicle', count: 2, centerCount: 0, unlocatedCount: 1 },
    { kind: 'bicycle', count: 1, centerCount: 0, unlocatedCount: 0 },
  ]);
  assert.equal(observed.recommendedCaseIds[0], 'person-crossing');
  assert.ok(observed.recommendedCaseIds.includes('vehicle-turning'));
  assert.ok(!observed.recommendedCaseIds.includes('vehicle-rear-pass'));
  assert.ok(!observed.recommendedCaseIds.includes('wheelchair-clearance'));
  assert.match(observed.unknown.join(' '), /進行方向.*横断する意図.*後方.*実際の距離/);
  const allCases = new Set(encounterCases('bicycle').map(({ id }) => id));
  assert.ok(observed.recommendedCaseIds.every((id) => allCases.has(id)));
});

test('missing evidence or a missing frame width leaves scene details unknown', () => {
  const absent = encounterEvidence([], 900);
  assert.deepEqual(absent.groups, []);
  assert.deepEqual(absent.recommendedCaseIds, []);
  assert.match(absent.unknown.join(' '), /候補は見つかりませんでした/);
  const unlocated = encounterEvidence([{ kind: 'vehicle', bbox: [400, 0, 100, 50] }]);
  assert.equal(unlocated.groups[0].centerCount, 0);
  assert.equal(unlocated.groups[0].unlocatedCount, 1);
  assert.match(unlocated.unknown.join(' '), /位置を確認できない/);
});

test('an undetected signal cannot select a no-signal crossing or establish road markings', () => {
  const people = [{ kind: 'person', bbox: [350, 30, 50, 100] }];
  const withoutSignal = encounterEvidence(people, 900);
  const withSignal = encounterEvidence([...people, { kind: 'signal', color: 'red' }], 900);
  assert.deepEqual(withoutSignal, withSignal);
  assert.ok(withoutSignal.recommendedCaseIds.includes('person-crossing-unsignalized'));
  assert.ok(withoutSignal.recommendedCaseIds.includes('person-crossing-unmarked'));
  assert.match(withoutSignal.unknown.join(' '), /信号機と横断歩道の有無.*現地で確認/);

  for (const profile of ['bicycle', 'scooter']) {
    const cards = encounterCases(profile);
    const marked = cards.find(({ id }) => id === 'person-crossing-unsignalized');
    const unmarked = cards.find(({ id }) => id === 'person-crossing-unmarked');
    assert.match(marked.guide, /渡ろうとする人.*一時停止/);
    assert.match(marked.confirmation, /38条1項/);
    assert.match(unmarked.guide, /交差点やその直近.*渡っている人.*妨げない/);
    assert.match(unmarked.confirmation, /38条の2/);
  }
  const pedestrian = encounterCases('wheelchair').find(({ id }) => id === 'person-crossing-unmarked');
  assert.match(pedestrian.guide, /近くに横断歩道があればそこを使い/);
  assert.doesNotMatch(pedestrian.guide, /停止線|38条/);
});

test('two and five distinct visible people bring up the group case without judging the width', () => {
  const people = Array.from({ length: 5 }, (_, index) => ({
    kind: 'person',
    bbox: [80 + 150 * index, 40, 60, 120],
  }));
  assert.ok(!encounterEvidence(people.slice(0, 1), 900).recommendedCaseIds.includes('person-group'));
  for (const count of [2, 5]) {
    const observed = encounterEvidence(people.slice(0, count), 900);
    assert.equal(observed.groups[0].count, count);
    assert.equal(observed.groups[0].unlocatedCount, 0);
    assert.equal(observed.recommendedCaseIds[0], 'person-group');
    assert.match(observed.unknown.join(' '), /通過できる幅は分かりません/);
  }
  const group = (profile) => encounterCases(profile).find(({ id }) => id === 'person-group');
  assert.match(group('bicycle').guide, /自転車を降りて押します/);
  assert.match(group('scooter').guide, /特例.*一時停止/);
  assert.match(group('wheelchair').guide, /車いすで通れる幅/);
  assert.doesNotMatch(group('scooter').guide + group('wheelchair').guide, /自転車を降り/);
});

test('focused review samples at most three distinct nearby interior times', () => {
  assert.deepEqual(focusedSampleTimes(5, 10), [4.4, 5, 5.6]);
  assert.deepEqual(focusedSampleTimes(0, 10), [0.05, 0.6]);
  assert.deepEqual(focusedSampleTimes(10, 10), [9.4, 9.95]);
  for (const position of [0, 0.05, 0.1]) {
    const times = focusedSampleTimes(position, 0.1);
    assert.ok(times.length <= 3 && times.length > 0);
    assert.equal(new Set(times).size, times.length);
    assert.ok(times.every((time) => time > 0 && time < 0.1 && Math.abs(time - position) <= 0.6));
  }
  assert.deepEqual(focusedSampleTimes(1, 0), []);
  assert.deepEqual(focusedSampleTimes(1, Number.NaN), []);
  assert.deepEqual(focusedSampleTimes(Number.NaN, 7), []);
});
