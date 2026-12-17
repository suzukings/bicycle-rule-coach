const trafficGuide = 'https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=28';
const bicycleRules = 'https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html';
const scooterRules = 'https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html';
const wheelchairRules = 'https://www.npa.go.jp/koutsuu/kikaku12/ri_04riyousyaha.pdf#page=2';
const sidePassingRules = 'https://www.npa.go.jp/bureau/traffic/bicycle/202603.pdf';
const trafficAct = 'https://laws.e-gov.go.jp/law/335AC0000000105';

const riderCases = [
  {
    id: 'vehicle-approaching', group: 'vehicle', title: '対向車と狭い道ですれ違う',
    guide: '進行方向の左側を基本に減速します。十分な間隔を取れなければ、手前の安全な場所で待ちます。',
    confirmation: '車の進行方向、互いの進路と道路の幅を確認します。', source: bicycleRules,
  },
  {
    id: 'vehicle-turning', group: 'vehicle', title: '左折する車と進路が重なる',
    guide: '曲がる車の横に入らず、手前で待ちます。動きが落ち着いたら、従う信号と横断する人を確認します。',
    confirmation: '車の向きや合図、後輪の通り道、横断中の人を確認します。', source: trafficGuide,
  },
  {
    id: 'vehicle-parked-door', group: 'vehicle', title: '停車車両の横を通る',
    guide: 'ドアが開くことや車の陰から人が出ることを考えて減速します。前方・後方との間隔が取れないときは待ちます。',
    confirmation: '車が止まっているか、ドア付近、車の陰と後方の状況を確認します。',
    source: 'https://www.npa.go.jp/bureau/traffic/bicycle/portal/pdf/guide_elementary_high.pdf#page=8',
  },
  {
    id: 'vehicle-rear-pass', group: 'vehicle', title: '後ろから車が横を通る',
    guide: '後方を確認し、急な進路変更を避けます。追越しを除く側方通過で間隔が足りない場合、自動車等は間隔に応じた安全な速度、自転車・特定小型原付はできる限り道路の左側端に寄ります。',
    confirmation: '後方は前向きカメラの判定範囲外です。側方通過の義務は道路交通法18条3項・4項です。',
    source: sidePassingRules,
  },
  {
    id: 'person-crossing', group: 'person', title: '横断歩道を渡る人がいる',
    guide: '車道で横断歩道に近づくとき、渡る人がいないと明らかな場合を除いて、手前で止まれる速度にします。渡っている人や渡ろうとする人がいれば、停止線がある場合はその手前、なければ横断歩道の手前で一時停止します。',
    confirmation: '横断歩道、停止線、歩行者の動きと、車の陰を確認します。', source: trafficGuide,
  },
  {
    id: 'person-crossing-unsignalized', group: 'person', title: '信号のない横断歩道に近づく',
    guide: '渡る人がいないことが明らかな場合を除き、手前で止まれる速度にします。渡っている人・渡ろうとする人がいれば、停止線の手前（なければ横断歩道の手前）で一時停止して譲ります。',
    confirmation: '横断歩道の標示や標識、停止線、歩行者の動き、物陰を確認します。道路交通法38条1項。', source: trafficAct,
  },
  {
    id: 'person-crossing-unmarked', group: 'person', title: '横断歩道のない場所で人が渡る',
    guide: '横断歩道のない交差点やその直近では、渡っている人の通行を妨げないよう、必要なら手前で止まります。交差点から離れた場所でも、進路が重なりそうなら減速し、必要なら待ちます。',
    confirmation: '交差点との位置関係と横断歩道の有無、相手の動き、止まれる距離を確認します。交差点やその直近は道路交通法38条の2。', source: trafficAct,
  },
  {
    id: 'person-ahead', group: 'person', title: '通行できる共用路で前に人がいる',
    guide: '速度を落とし、歩行者を優先します。歩道で歩行者の通行を妨げるときは一時停止します。',
    confirmation: 'ここを通行できるか、歩行者が避けずに通れる幅を確保できるかを確認します。', source: trafficGuide,
  },
  {
    id: 'person-oncoming', group: 'person', title: '共用路で向かいから人が来る',
    guide: '減速し、安全な間隔を取れないときは手前で止まり、歩行者に道を譲ります。',
    confirmation: '道の通行条件と、相手の動き、曲がり角や植え込みで隠れる場所を確認します。', source: trafficGuide,
  },
  {
    id: 'person-group', group: 'person', title: '複数の人がいて通りにくい',
    guide: '通行できる歩道や共用路でも、人と間隔を取れなければ手前で止まって待ちます。混み合う歩道では、押して歩ける幅を確かめ、自転車を降りて押します。',
    confirmation: '人の動きと、誰かに避けてもらわず通れる幅を確認します。検出した人数だけで幅は分かりません。',
    source: 'https://www.npa.go.jp/bureau/traffic/bicycle/kids.html',
  },
  {
    id: 'bicycle-oncoming', group: 'bicycle', title: '通行できる歩道で自転車とすれ違う',
    guide: '歩行者に注意して減速し、間隔を取れるときは対向する自転車を右に見ながらよけます。幅が足りないときは手前で止まります。',
    confirmation: '相手が向かって来ることと、歩行者の通行を妨げずにすれ違える幅を確認します。',
    source: 'https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=26',
  },
  {
    id: 'wheelchair-clearance', group: 'shared', title: '車いすが通れる間隔を空ける',
    guide: '車いすで通行する人がいるときは、一時停止か徐行をして、相手の通行を妨げないようにします。',
    confirmation: '通れる幅、段差や傾斜、相手がそのまま動ける空間を現地で確認します。',
    source: 'https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=47',
  },
  {
    id: 'narrow-path', group: 'shared', title: '土手や狭い区間に入る',
    guide: '入口の通行条件を確認し、共用路では速度を落とします。狭い区間は一列で進み、余裕がなければ手前で待ちます。',
    confirmation: '標識、歩行者や対向車、狭い区間の先で安全に待てる場所を確認します。', source: bicycleRules,
  },
];

const wheelchairGuides = {
  'vehicle-approaching': [
    '歩道など歩行者が通る場所を使います。狭い場所で車と動きが重なりそうなら、手前の安全な場所で待ちます。',
    '歩行者が通る場所、車の進路、待てる場所を確認します。',
  ],
  'vehicle-turning': [
    '横断前に歩行者用信号と、右左折する車を確認します。車と進路が重なりそうなときは手前で待ちます。',
    '歩行者用信号、曲がる車の動き、横断先の段差を確認します。',
  ],
  'vehicle-parked-door': [
    '停車車両のドアが開く範囲や車の陰に注意します。通れる幅が確認できなければ、手前で待つか通れる経路を選びます。',
    '停車車両、ドア付近、坂や段差、通路の幅を確認します。',
  ],
  'vehicle-rear-pass': [
    '後ろから車が来る可能性がある場所では、自分が使える歩道や安全に待てる場所を確認します。急な進路変更を避けます。',
    '後方は前向きカメラの判定範囲外です。周囲を直接確認します。',
  ],
  'person-crossing': [
    '横断前に歩行者用信号と、自分や前の人が通れる位置を確認します。人が多いところでは間隔を空けて進みます。',
    '段差、横断先の幅、前の人の動きと右左折する車を確認します。',
  ],
  'person-crossing-unsignalized': [
    '渡る前に左右と曲がってくる車を確認します。近づく車がいるときは、止まったことを確認できるまで手前で待ちます。',
    '信号の有無、車や自転車の動き、横断先の段差を現地で確認します。',
  ],
  'person-crossing-unmarked': [
    '近くに横断歩道があればそこを使います。なければ見通しのよい場所で左右を確認し、車が近いときは待ちます。',
    '近くの横断歩道、車の動き、横断先の段差と幅を現地で確認します。',
  ],
  'person-ahead': [
    '前を歩く人の動きに合わせて減速します。通れる幅が確保できるまでは間隔を空けて待ちます。',
    '前の人との間隔、地面の状態、通路の幅を確認します。',
  ],
  'person-oncoming': [
    '対向する人には速度を落として譲り合います。無理に寄る必要があるときは、幅が広いところで待ちます。',
    '相手の動き、足元や車輪の近くの段差、待てる場所を確認します。',
  ],
  'person-group': [
    '減速して人との間隔を取ります。車いすで通れる幅が確認できないときは、手前で待つか、幅のある経路を選びます。',
    '人の動き、必要な幅、段差や傾斜を現地で確認します。検出した人数だけで幅は分かりません。',
  ],
  'bicycle-oncoming': [
    '対向する自転車と間隔を取れる場所で譲り合います。幅が足りないときは、急に進路を変えずに手前で待ちます。',
    '自転車が向かって来るか、間隔や段差、手前に待てる場所があるかを確認します。',
  ],
  'wheelchair-clearance': [
    '通れる幅や曲がれる空間が十分にあるか確認します。段差や傾きが見えにくいときは、手前で止まって別の経路も確認します。',
    '車いすの寸法と地面の状態を現地で確認します。映像だけでは通過できるか判断できません。',
  ],
  'narrow-path': [
    '入口で通路の幅や傾きを確認します。すれ違える場所が見つからないときは、手前で待つか別の経路を選びます。',
    '道の幅、段差、傾斜と、戻ったり待ったりできる空間があるかを確認します。',
  ],
};

export function encounterCases(profileKey) {
  if (profileKey === 'wheelchair') {
    return riderCases.map((card) => {
      const [guide, confirmation] = wheelchairGuides[card.id];
      return { ...card, guide, confirmation, source: wheelchairRules };
    });
  }
  if (profileKey === 'scooter') {
    return riderCases.map((card) => {
      if (card.id === 'person-group') {
        return {
          ...card,
          guide: '特例で通行できる歩道でも、歩行者の通行を妨げるときは一時停止します。間隔が取れるまで手前で待ちます。',
          source: scooterRules,
        };
      }
      return card.source === bicycleRules ? { ...card, source: scooterRules } : card;
    });
  }
  return profileKey === 'bicycle' ? riderCases : [];
}

const suggestions = new Map([
  ['vehicle', ['vehicle-approaching', 'vehicle-turning', 'vehicle-parked-door']],
  ['person', ['person-crossing', 'person-crossing-unsignalized', 'person-crossing-unmarked', 'person-ahead', 'person-oncoming']],
  ['bicycle', ['bicycle-oncoming']],
]);

export function encounterEvidence(detections, frameWidth) {
  const groups = new Map();
  const widthKnown = Number.isFinite(frameWidth) && frameWidth > 0;
  for (const detection of Array.isArray(detections) ? detections : []) {
    const kind = detection?.kind;
    if (!suggestions.has(kind)) continue;
    let group = groups.get(kind);
    if (!group) {
      group = { kind, count: 0, centerCount: 0, unlocatedCount: 0 };
      groups.set(kind, group);
    }
    group.count += 1;
    const box = detection.bbox;
    if (!widthKnown || !Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite)) {
      group.unlocatedCount += 1;
      continue;
    }
    const [x, y, width, height] = box;
    if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > frameWidth * (1 + Number.EPSILON * 4)) {
      group.unlocatedCount += 1;
      continue;
    }
    const center = x + width / 2;
    if (center >= frameWidth / 3 && center <= (2 * frameWidth) / 3) group.centerCount += 1;
  }

  const observed = [...groups.values()];
  observed.sort((left, right) => Number(right.centerCount > 0) - Number(left.centerCount > 0));
  const unknown = [
    '接近や進行方向、右左折、ドアが開くか、横断する意図は、検出候補だけでは分かりません。',
    '後方、画面外、物陰は確認できません。候補の画面上の位置から、実際の距離や通過できる幅は分かりません。',
    '信号機と横断歩道の有無、交差点かどうかは現地で確認してください。',
  ];
  if (!observed.length) unknown.unshift('このコマで車両、人、自転車の候補は見つかりませんでした。');
  if (observed.some(({ unlocatedCount }) => unlocatedCount)) {
    unknown.unshift('画面上の位置を確認できない候補があります。');
  }
  const recommendedCaseIds = observed.flatMap(({ kind, count }) => (
    kind === 'person' && count >= 2 ? ['person-group', ...suggestions.get(kind)] : suggestions.get(kind)
  ));
  return { groups: observed, recommendedCaseIds, unknown };
}

export function focusedSampleTimes(position, duration) {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return [];
  const margin = Math.min(0.05, duration / 4);
  if (margin <= 0 || duration - margin >= duration) return [];
  const center = Math.max(0, Math.min(duration, position));
  const times = [-0.6, 0, 0.6].map((offset) =>
    Math.max(margin, Math.min(duration - margin, center + offset)));
  return [...new Set(times)];
}
