import test from 'node:test';
import assert from 'node:assert/strict';
import { scenarios, reviewCandidates } from '../src/scenarios.mjs';
import { mobilityProfiles, getProfileStatus, profileReviewPrompts } from '../src/mobility-rules.mjs';

test('the original bicycle scenarios and camera guidance stay intact', () => {
  const frame = [{ kind: 'signal', color: 'red' }, { kind: 'person' }];
  assert.strictEqual(getProfileStatus('bicycle').scenarios, scenarios);
  assert.deepEqual(profileReviewPrompts('bicycle', undefined, frame), reviewCandidates(frame));
});

test('the same pair of signals has a different applicable signal in road and pedestrian contexts', () => {
  const scooter = getProfileStatus('scooter', 'road').scenarios[0];
  const wheelchair = getProfileStatus('wheelchair').scenarios[0];
  assert.equal(scooter.vehicleColor, wheelchair.vehicleColor);
  assert.equal(scooter.pedestrianColor, wheelchair.pedestrianColor);
  assert.match(scooter.applies, /車両用/);
  assert.match(wheelchair.applies, /歩行者用/);
  assert.equal(scooter.status, '赤');
  assert.equal(wheelchair.status, '青');
});

test('scooter contexts teach the appropriate rules without assuming that a plate permits sidewalk access', () => {
  const road = getProfileStatus('scooter', 'road');
  const sidewalk = getProfileStatus('scooter', 'eligibleSidewalk');
  assert.match(mobilityProfiles.scooter.summary, /ナンバーだけでは/);
  assert.match(road.context.summary, /車道の左側/);
  assert.match(sidewalk.context.summary, /特例.*標識.*6km\/h.*緑.*点滅/);
  assert.match(sidewalk.scenarios[0].speech, /歩行者の通行を妨げるときは一時停止/);
  assert.doesNotMatch(profileReviewPrompts('scooter', 'road', []).prompts.join(' '), /6km\/h/);
  assert.match(profileReviewPrompts('scooter', 'eligibleSidewalk', []).prompts.join(' '), /6km\/h.*緑.*点滅/);
});

test('a missing or invalid scooter context cannot produce mode-specific camera advice', () => {
  const redLight = [{ kind: 'signal', color: 'red' }];
  for (const mode of [undefined, 'unknown', 'toString', 'constructor']) {
    const status = getProfileStatus('scooter', mode);
    assert.equal(status.modeConfirmed, false);
    assert.deepEqual(status.scenarios, []);
    const { text, prompts } = profileReviewPrompts('scooter', mode, redLight);
    assert.match(text, /赤/);
    assert.match(prompts.join(' '), /要確認/);
    assert.doesNotMatch(prompts.join(' '), /車道の左側|歩道を通行できる/);
  }
  assert.equal(getProfileStatus('constructor', 'road').modeConfirmed, false);
});

test('wheelchair review handles flashing pedestrian green and retains limits of imagery', () => {
  const flashing = mobilityProfiles.wheelchair.scenarios.find((scene) => scene.pedestrianFlashing);
  assert.equal(flashing.status, '青点滅');
  assert.match(flashing.speech, /まだ渡り始めていないときは、次の青まで待ちます/);
  assert.match(flashing.why, /すでに横断中なら/);
  const { prompts } = profileReviewPrompts('wheelchair', 'eligibleSidewalk', [{ kind: 'vehicle' }]);
  assert.match(prompts.join(' '), /歩行者用信号.*赤や青の点滅/);
  assert.match(prompts.join(' '), /段差、傾斜、すれ違える幅/);
  assert.match(prompts.join(' '), /映像だけでは.*通過できるか分かりません/);
  assert.doesNotMatch(prompts.join(' '), /6km\/h|車道の左側/);
});
