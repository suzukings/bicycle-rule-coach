import { encounterCases } from '../src/encounters.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mobilityProfiles, profileReviewPrompts } from '../src/mobility-rules.mjs';
import { toSpeechText } from '../src/speech-text.mjs';

test('黄信号 is spoken as きいろしんごう and candidate colors keep their meaning', () => {
  assert.equal(toSpeechText('黄信号です。原則、停止線の手前で止まります。'),
    'きいろしんごうです。原則、ていしせんの手前で止まります。');
  assert.equal(toSpeechText('赤信号、青信号、黄色信号。'), 'あかしんごう、あおしんごう、きいろしんごう。');
  assert.equal(toSpeechText('信号機候補（黄）が写っている可能性があります。'),
    'きいろに見える信号機の候補が写っている可能性があります。');
  assert.equal(toSpeechText('信号機候補（色不明）'), '色が分からない信号機の候補');
});

test('spoken signal colors keep particles, and unrelated kanji compounds are preserved', () => {
  assert.equal(toSpeechText('青になりました。信号は赤です。赤や青の点滅なら待ちます。'),
    'あおになりました。信号はあかです。あかやあおの点滅なら待ちます。');
  assert.equal(toSpeechText('赤字。緑の表示灯。'), '赤字。緑のひょうじとう。');
});

test('traffic terms, vehicle categories, and speeds have explicit readings', () => {
  assert.equal(toSpeechText('対面する車両用信号、歩行者用信号、横断歩道、一時停止、徐行、左折、右折、電動車いす。'),
    'たいめんするしゃりょうよう信号、ほこうしゃよう信号、おうだんほどう、いちじていし、じょこう、させつ、うせつ、電動くるまいす。');
  assert.equal(toSpeechText('特例特定小型原動機付自転車の最高速度表示灯。6km/hと20km/h。'),
    'とくれいとくていこがたげんどうきつきじてんしゃのさいこうそくどひょうじとう。時速ろっキロメートルと時速にじゅっキロメートル。');
  assert.equal(toSpeechText('時速6km/h。６ｋｍ／ｈ。126km/h。'),
    '時速ろっキロメートル。時速ろっキロメートル。126km/h。');
});

test('spoken phrases across all scenarios and all recording review modes normalize safely', () => {
  const phrases = [];
  for (const profile of Object.values(mobilityProfiles)) {
    const scenes = [...profile.scenarios, ...Object.values(profile.contexts ?? {}).flatMap(({ scenarios }) => scenarios)];
    for (const scene of scenes) {
      phrases.push(scene.speech);
      if (scene.occluded) phrases.push(scene.occluded.speech);
    }
  }
  const candidates = [
    [], [{ kind: 'signal', color: 'red' }], [{ kind: 'signal', color: 'yellow' }],
    [{ kind: 'signal', color: 'green' }], [{ kind: 'signal', color: 'unknown' }],
    [{ kind: 'signal', color: 'red' }, { kind: 'signal', color: 'green' }],
    [{ kind: 'person' }], [{ kind: 'vehicle' }], [{ kind: 'bicycle' }],
  ];
  for (const [profile, mode] of [['bicycle'], ['scooter'], ['scooter', 'road'],
    ['scooter', 'eligibleSidewalk'], ['wheelchair']]) {
    for (const items of candidates) {
      const { text, prompts } = profileReviewPrompts(profile, mode, items);
      phrases.push([text, ...prompts].join(' '));
    }
  }
  assert.ok(phrases.length >= 60);
  for (const phrase of phrases) {
    const spoken = toSpeechText(phrase);
    assert.ok(spoken.length);
    assert.doesNotMatch(spoken, /[赤青黄黃]信号|信号機候補（[赤青黄]）|\d+km\/h|undefined/u);
    assert.equal(toSpeechText(spoken), spoken);
  }
});


test('passing and meeting guidance uses clear spoken terms across profiles', () => {
  const text = '対向車とすれ違うときは、右左折する車と後輪を確認。側方通過では左側端に寄る。';
  assert.equal(toSpeechText(text), 'たいこうしゃとすれ違うときは、みぎやひだりに曲がる車とこうりんを確認。そくほうつうかではひだりがわのはしに寄る。');
  for (const key of ['bicycle', 'scooter', 'wheelchair']) {
    for (const card of encounterCases(key)) {
      const spoken = toSpeechText([card.title, card.guide, card.confirmation].join('。'));
      assert.ok(spoken.length > 20);
      assert.doesNotMatch(spoken, /undefined|右左折|側方通過|対向車/);
    }
  }
});

test('spoken hand signals disambiguate the arms and the direction of the gesture', () => {
  assert.equal(
    toSpeechText('手信号。左腕または右腕を斜め下に伸ばす。二段階右折。方向指示器。'),
    'てしんごう。ひだりうでまたはみぎうでをななめしたに伸ばす。にだんかいうせつ。ほうこうしじき。',
  );
});
