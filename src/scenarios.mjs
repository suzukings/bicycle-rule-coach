export const scenarios = [
  {
    kind: 'red', title: '赤信号', status: '赤', color: 'red',
    vehicleColor: 'red', pedestrianColor: 'green',
    caption: '車道を直進', applies: '対面する車両用信号',
    speech: '赤信号です。停止線の手前で止まります。',
    why: 'この場面では車道を直進します。歩行者用が青でも、従う車両用信号が赤なら停止線を越えません。',
  },
  {
    kind: 'yellow', title: '黄信号', status: '黄', color: 'yellow',
    vehicleColor: 'yellow', pedestrianColor: 'red',
    caption: '車道を直進', applies: '対面する車両用信号',
    speech: '黄信号です。原則、停止線の手前で止まります。',
    why: '黄に変わった時に停止位置に近く、安全に止まれない場合は例外です。この場面では手前で止まれる距離を想定しています。',
  },
  {
    kind: 'green', title: '青信号', status: '青', color: 'green',
    vehicleColor: 'green', pedestrianColor: 'red',
    caption: '車道を直進', applies: '対面する車両用信号',
    speech: '青になりました。左右と前後、横断する人を確認してから進みます。',
    why: '青は進むことができる合図です。信号が変わっても、周囲の安全を確認してから進みます。',
  },
  {
    kind: 'pedestrian', title: '歩行者の横断', status: '歩行者', color: 'neutral',
    vehicleColor: 'green', pedestrianColor: 'green',
    caption: '信号のない横断歩道', applies: '横断歩道の歩行者優先',
    speech: '横断歩道を渡る人がいます。手前で一時停止し、横断を妨げないようにします。',
    why: '横断中や横断しようとしている人がいたら、横断歩道の手前で一時停止して通行を妨げません。',
    question: 'この場面で、自転車はどうしますか？',
    options: ['歩行者が止まってくれると考え、そのまま進む', '横断歩道の手前で止まり、横断を確認する'],
    correct: 1,
    occluded: {
      speech: '視界が遮られています。横断歩道の手前で速度を落とし、渡る人がいないか確認します。',
      why: '車の向こう側は映像に写っていません。横断する人がいないことが明らかな場合を除き、手前で止まれる速度で近づきます。',
      options: ['人が写っていないので、そのまま通過する', '手前で止まれる速度まで落とし、見えない側を確認する'],
    },
  },
  {
    kind: 'turn', title: '車の左折', status: '左折車', color: 'neutral',
    vehicleColor: 'green', pedestrianColor: 'red',
    caption: '大型車と並ぶ交差点', applies: '交差点の安全確認',
    speech: '大型車が左折する場面です。車の横に入らず、左折が終わるまで距離を取ります。',
    why: '大型車の左側は運転者から見えにくい場所があります。方向指示器、車の動き、後輪の通り道を確認します。',
    question: 'この場面で、自転車はどうしますか？',
    options: ['手前で待ち、大型車が曲がりきってから周囲を確認する', '大型車と縁石の間を抜ける'],
    correct: 0,
    occluded: {
      speech: '前の車で交差点の見通しが悪くなっています。左側から追い抜かず、見えるところで周囲を確認します。',
      why: '奥の車の動きは映像から確認できません。見える範囲と安全な間隔を確保します。',
      options: ['手前で速度を落とし、進路が見えるまで待つ', '奥の車が写っていないので、左側から先に進む'],
    },
  },
  {
    kind: 'shared', title: '自転車専用の表示', status: '赤', color: 'red',
    vehicleColor: 'green', pedestrianColor: 'red',
    caption: '歩行者・自転車専用', applies: '「歩行者・自転車専用」の歩行者用信号',
    speech: '歩行者・自転車専用の信号は赤です。指定された停止位置を越えません。',
    why: '車両用が青でも、「歩行者・自転車専用」の表示がある場面では、対面する歩行者用信号に従います。',
  },
];

const labels = { red: '赤', yellow: '黄', green: '青', unknown: '色不明' };

export function reviewCandidates(items) {
  const kinds = new Set(items.map(({ kind }) => kind));
  const signals = items.filter(({ kind }) => kind === 'signal');
  const candidates = [];
  if (signals.length > 1) {
    candidates.push('複数の信号機候補');
  } else if (signals.length === 1) {
    candidates.push(`信号機候補（${labels[signals[0].color] || '色不明'}）`);
  }
  if (kinds.has('person')) candidates.push('人の候補');
  if (kinds.has('vehicle')) candidates.push('車両の候補');
  if (kinds.has('bicycle')) candidates.push('自転車の候補');
  const text = candidates.length ? `${candidates.join('、')}が写っている可能性があります。` :
    'このコマからは候補が得られませんでした。画面外や物陰に隠れているものは確認できません。';
  const prompts = [signals.length
    ? '自分が従う信号を確認します。赤なら停止位置の手前で止まり、青でも周囲の安全を確認します。'
    : '信号のある場所では、通る場所と向きに合う、自分が従う信号を確認します。'];
  if (!candidates.length) {
    prompts.push('見通しが悪いときは、手前で速度を落とし、必要なら止まって周りを確認します。');
  }
  if (kinds.has('person')) {
    prompts.push('横断歩道を渡る人や渡ろうとする人がいたら、停止線の手前で一時停止します。停止線がなければ横断歩道の手前で止まります。通行できる歩道でも、人の通行を妨げるときは一時停止します。');
  }
  if (kinds.has('vehicle')) {
    prompts.push('前の車が自分の進路を横切るときは、車の横に入らず、手前で待ちます。');
  }
  if (kinds.has('bicycle')) {
    prompts.push('前の自転車とは間隔を空けます。狭い場所ですれ違うときは速度を落とし、間隔が取れなければ止まって譲ります。');
  }
  return { text, prompts };
}

export function sampleTimes(duration) {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const count = Math.min(5, Math.max(1, Math.ceil(duration / 3)));
  return Array.from({ length: count }, (_, index) => (index + 0.5) * duration / count);
}
