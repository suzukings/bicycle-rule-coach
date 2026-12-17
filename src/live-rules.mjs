// SPDX-License-Identifier: MIT
// Frame-level cues, never a right of way, lane, distance or a prediction.
// Traffic Order art. 2 (including flashing lights, arrows and yellow exceptions)
// https://laws.e-gov.go.jp/law/335CO0000000270
// https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html
// https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html
// https://www.npa.go.jp/bureau/traffic/anzen/e_wheelchair.html
import { toSpeechText } from './speech-text.mjs';

// Prototype timing guards in ms. They are not stopping distances or validated
// travel-safety thresholds. Use a monotonic clock shared by capture and update.
const MAX_AGE = 1000;
const MAX_GAP = 2500;
const CONFIRM_MS = 100;
const VOICE_GAP = 4500;
const REPEAT_GAP = 15000;

function messages(mode, english) {
  const chair = mode === 'wheelchair';
  const scooter = mode === 'scooter';
  const cue = (priority, ja, en, spokenJa = ja, spokenEn = en) => ({
    priority, text: english ? en : ja,
    voice: english ? spokenEn : toSpeechText(spokenJa),
  });
  return {
    idle: cue(0, '見落としがあります。周囲を直接確認してください。', 'Hazards may be missed. Look around you.', '', ''),
    pending: cue(0, '周囲を自分の目で確認してください。', 'Check your surroundings directly.', '', ''),
    stale: cue(0, '解析結果は使えません。周囲を直接確認してください。', 'No fresh result. Check your surroundings directly.', '', ''),
    dark: chair
      ? cue(90, '暗くて見落とすおそれ。段差や人に注意。', 'Low light. Watch for people and uneven surfaces.')
      : cue(90, '暗くて見落とすおそれ。ライトの確認は安全な場所で。', 'Low light. Check your lights when safely stopped.',
          '暗くて見えにくいかもしれません。', 'Low light. Hazards may be missed.'),
    ambiguous: chair
      ? cue(94, '信号を特定できません。歩行者の信号を直接確認。', 'Signal unclear. Check the signal for pedestrians.')
      : cue(94, '信号を特定できません。自分に向いた信号を直接確認。', 'Signal unclear. Check which light applies to you.',
          '信号を自分の目で確認してください。', 'Check which light applies to you.'),
    red: chair
      ? cue(100, '赤信号の可能性。歩行者の信号が赤なら横断を始めません。', 'Possible red light. Do not start crossing on a pedestrian red.',
          '赤信号かもしれません。歩行者の信号を確認。', 'Possible red. Check the pedestrian signal.')
      : cue(100, '赤信号の可能性。従う信号が赤の点灯なら停止位置を越えません。', 'Possible red light. If steady red applies, stop before the line.',
          '赤信号かもしれません。従う信号を確認。', 'Possible red. Check which light applies.'),
    yellow: chair
      ? cue(96, '黄信号の可能性。横断前に歩行者の信号を確認。', 'Possible yellow light. Check the pedestrian signal before crossing.',
          '黄信号かもしれません。歩行者の信号を確認。', 'Possible yellow. Check the pedestrian signal.')
      : cue(96, '黄信号の可能性。黄の点灯は原則停止。近すぎて安全に止まれない場合は例外です。',
          'Possible yellow. On steady yellow, stop unless already too close to stop safely.',
          '黄信号かもしれません。安全に止まれるか確認。', 'Possible yellow. Check if you can stop safely.'),
    green: chair
      ? cue(36, '青に見えても、歩行者の信号と曲がる車を確認。', 'Even on green, check the pedestrian signal and turning traffic.')
      : cue(36, '青に見えても、従う信号と前後左右を確認。', 'Even on green, check your signal and look all around.',
          '青信号でも、前後左右を確認。', 'Even on green, look all around.'),
    crowd: chair
      ? cue(88, '複数の人の可能性。通れる幅がなければ手前で待ちます。', 'Possible crowd. Wait back if space is tight.',
          '人が多いかもしれません。道幅を確認。', 'Possible crowd. Check the available space.')
      : cue(88, '複数の人の可能性。間をすり抜けず、余裕がなければ手前で待ちます。', 'Possible crowd. Avoid weaving through. Wait if space is tight.',
          '人が多いかもしれません。すり抜けに注意。', 'Possible crowd. Avoid weaving through.'),
    person: chair
      ? cue(83, '人がいるかもしれません。間隔と足元の段差を確認。', 'Someone may be ahead. Check clearance and uneven ground.')
      : cue(83, '人がいるかもしれません。歩道で歩行者を妨げるときは一時停止。', 'Possible person. On a sidewalk, stop if you would obstruct pedestrians.',
          '人がいるかもしれません。歩行者に注意。', 'Someone may be ahead. Watch for pedestrians.'),
    bicycle: chair
      ? cue(80, '自転車の可能性。急に向きを変えず、間隔と段差を確認。', 'Possible bicycle. Check clearance and uneven ground.',
          '自転車かもしれません。間隔を確認。', 'Possible bicycle. Check your clearance.')
      : cue(80, '自転車の可能性。人との間隔も確認し、狭ければ手前で待ちます。', 'Possible bicycle. Leave room for people and wait if space is tight.',
          '自転車かもしれません。間隔を確認。', 'Possible bicycle. Leave enough space.'),
    vehicle: chair
      ? cue(75, '車の可能性。横断前に左右と曲がる車を確認。', 'Possible vehicle. Look both ways for turning traffic before crossing.',
          '車かもしれません。横断前に左右を確認。', 'Possible vehicle. Look both ways before crossing.')
      : cue(75, '車の可能性。曲がる車の横に入らず、間隔を確認。', 'Possible vehicle. Stay clear of turning traffic.',
          '車かもしれません。巻き込みに注意。', 'Possible vehicle. Watch for turning traffic.'),
    sign: chair
      ? cue(25, '青い丸標識の可能性。歩行者の通行条件を直接確認。', 'Possible blue sign. Check the rules for pedestrians.',
          '標識と通れる幅を確認。', 'Check the sign and path width.')
      : scooter
        ? cue(25, '青い丸標識の可能性。歩道は車両の区分・走行モード・標識を確認。', 'Possible blue sign. Check scooter eligibility, mode and sidewalk signs.',
            '歩道に入る前に、車両の条件と標識を確認。', 'Check scooter rules and signs before a sidewalk.')
        : cue(25, '青い丸標識の可能性。自転車の通行条件を直接確認。', 'Possible blue sign. Check the cycling restrictions.',
            '自転車の通行条件を確認。', 'Check the cycling restrictions.'),
  };
}

function visible(item, width, height) {
  const box = item.bbox;
  if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite)) return false;
  const [x,y,w,h] = box;
  return w > 0 && h > 0 && x < width && y < height && x+w > 0 && y+h > 0;
}

function distinctPeople(people) {
  // The detector can return the same person from two crops. Avoid reporting
  // exact headcounts or mistaking an overlapping pair of boxes for a crowd.
  if (people.length < 2) return false;
  const [x,y,w,h] = people[0].bbox;
  return people.slice(1).some(({bbox:[a,b,c,d]}) => {
    const overlap = Math.max(0, Math.min(x+w,a+c)-Math.max(x,a)) *
      Math.max(0, Math.min(y+h,b+d)-Math.max(y,b));
    return overlap < 0.5 * Math.min(w*h,c*d);
  });
}

function choose(items, width, height) {
  const signals = items.filter(item => item?.kind === 'signal');
  const signal = signals[0];
  if (signal) {
    // Never choose between heads by size, colour, or distance from centre.
    if (signals.length !== 1 || signal.multipleHeads || signal.multipleColors ||
        (signal.signalContext !== undefined && signal.signalContext !== 'single') ||
        !visible(signal,width,height) ||
        !['red','yellow','green'].includes(signal.color)) return 'ambiguous';
    if (signal.color !== 'green') return signal.color;
  }
  const seen = items.filter(item => item && visible(item,width,height));
  const people = seen.filter(item => item.kind === 'person');
  if (distinctPeople(people)) return 'crowd';
  // A rider can produce both a bicycle and a person box.
  const bikes = seen.filter(item => item.kind === 'bicycle');
  if (people.length) {
    const [x,y,w,h] = people[0].bbox;
    const possibleRider = bikes.some(({bbox:[a,b,c,d]}) =>
      a < x+w && a+c > x && b < y+h && b+d > y);
    if (!possibleRider) return 'person';
  }
  if (bikes.length) return 'bicycle';
  if (seen.some(item => item.kind === 'vehicle')) return 'vehicle';
  if (signal) return 'green';
  if (seen.some(item => item.kind === 'sign' && item.cue === 'round-blue')) return 'sign';
  return 'idle';
}

export function createLiveRules({mode = 'bicycle', english = false} = {}) {
  const cues = messages(mode, english);
  const spoken = new Map();
  let previous, lastCapture, lastNow, lastSpeech;

  function reset() {
    previous = lastCapture = lastNow = lastSpeech = undefined;
    spoken.clear();
  }

  function output(key, say = '') {
    const {text,priority} = cues[key];
    return {key,text,say,priority};
  }

  function update(frame) {
    const {items,width,height,now,latency,dark} = frame ?? {};
    const capture = Number.isFinite(now) && Number.isFinite(latency) ? now - latency : NaN;
    if (!Number.isFinite(capture) || now < 0 || latency < 0 ||
        latency > MAX_AGE || (lastNow !== undefined && now <= lastNow) ||
        (lastCapture !== undefined && capture <= lastCapture) ||
        !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 ||
        !Array.isArray(items)) {
      previous = undefined;
      return output('stale');
    }
    lastCapture = capture;
    lastNow = now;
    const key = dark ? 'dark' : choose(items,width,height);
    if (key === 'idle') {
      previous = undefined;
      return output('idle');
    }
    if (previous?.key !== key || capture - previous.at > MAX_GAP) {
      previous = {key, first:capture, at:capture};
    }
    previous.at = capture;
    const {voice,priority} = cues[key];
    // Potential stop signals, ambiguity and darkness appear immediately.
    // Audio always needs fresh, consecutive observations of the same kind.
    if (capture - previous.first < CONFIRM_MS) return output(priority >= 90 ? key : 'pending');
    const group = key === 'crowd' ? 'person' : key;
    const sinceVoice = now - (lastSpeech?.at ?? -Infinity);
    const preempt = priority >= 94 && priority > (lastSpeech?.priority ?? 0);
    if (now - (spoken.get(group) ?? -Infinity) < REPEAT_GAP ||
        sinceVoice < (preempt ? 750 : VOICE_GAP)) return output(key);

    spoken.set(group,now);
    lastSpeech = {at:now,priority};
    return output(key,voice);
  }

  return {update,reset};
}
