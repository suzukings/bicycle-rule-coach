import { reviewCandidates, scenarios as bicycleScenarios } from './scenarios.mjs';

const scooterRoadScenarios = [
  {
    kind: 'red', title: '車両用が赤', status: '赤', color: 'red',
    vehicleColor: 'red', pedestrianColor: 'green', caption: '車道を直進',
    applies: '対面する車両用信号',
    speech: 'この場面では、車両用の赤信号に従い、停止線の手前で止まります。',
    why: '対面する歩行者用信号に「歩行者・自転車専用」の表示がない車道の場面です。歩行者用が青でも、車両用の赤信号に従います。',
  },
  {
    kind: 'green', title: '車両用が青', status: '青', color: 'green',
    vehicleColor: 'green', pedestrianColor: 'red', caption: '車道を直進',
    applies: '対面する車両用信号',
    speech: '車両用の信号は青です。周囲を確認し、左折する車の横に入らないようにします。',
    why: '特定小型原動機付自転車は原則として車道の左側を通ります。信号が青でも、交差点で曲がる車や周囲の人に注意します。',
  },
  {
    kind: 'shared', title: '信号の専用表示', status: '赤', color: 'red',
    vehicleColor: 'green', pedestrianColor: 'red', caption: '歩行者・自転車専用の表示あり',
    applies: '表示のある歩行者用信号',
    speech: '歩行者・自転車専用の信号が赤です。停止位置の手前で止まります。',
    why: '車道を通行している特定小型原動機付自転車も、対面する歩行者用信号に「歩行者・自転車専用」の表示があるときはその信号に従います。',
  },
];

const scooterSidewalkScenarios = [
  {
    kind: 'pedestrian', title: '通行できる歩道', status: '歩行者優先', color: 'neutral',
    vehicleColor: 'green', pedestrianColor: 'green', caption: '特例の条件を満たす歩道の想定',
    applies: '歩道の通行条件と歩行者優先',
    speech: '許可された歩道では、歩行者の通行を妨げるときは一時停止します。',
    why: '通行できるのは、車体が特例の要件を満たし、標識等で通行が認められた歩道です。原則は車道寄りを通り、普通自転車通行指定部分があればそこを通ります。',
    question: '通行できる歩道で、歩行者を妨げそうなときはどうしますか？',
    options: ['歩行者の横の狭いすき間を通る', '一時停止し、歩行者の通行を妨げない'],
    correct: 1,
    occluded: {
      speech: '先の歩道が見えにくい場面です。手前で速度を落とし、歩行者の通行を確認します。',
      why: '映像に人が写っていなくても、車の陰や画面外に人がいることがあります。間隔を取れないときは手前で止まります。',
      options: ['映像に人が写らなければそのまま通る', '見えていない側を確認し、必要なら止まる'],
    },
  },
  {
    kind: 'sidewalk-red', title: '横断歩道の赤', status: '赤', color: 'red',
    vehicleColor: 'green', pedestrianColor: 'red', caption: '特例で横断歩道を渡る想定',
    applies: '対面する歩行者用信号',
    speech: 'この横断歩道では、歩行者用信号が赤なので横断を始めません。',
    why: '特例特定小型原動機付自転車で横断歩道を進む場面では、対面する歩行者用信号に従います。',
  },
];

const wheelchairScenarios = [
  {
    kind: 'wheelchair-green', title: '歩行者用が青', status: '青', color: 'green',
    vehicleColor: 'red', pedestrianColor: 'green', caption: '歩道から横断歩道へ',
    applies: '対面する歩行者用信号',
    speech: 'この場面では歩行者用が青です。曲がってくる車や横断する人を確認します。',
    why: '基準を満たす電動車いすの利用者は歩行者として扱われます。横断歩道では対面する歩行者用信号を見ます。',
  },
  {
    kind: 'wheelchair-red', title: '歩行者用が赤', status: '赤', color: 'red',
    vehicleColor: 'green', pedestrianColor: 'red', caption: '歩道から横断歩道へ',
    applies: '対面する歩行者用信号',
    speech: '車両用が青でも、歩行者用は赤です。横断を始めず、歩道で待ちます。',
    why: 'この場面で従うのは、対面する歩行者用の信号です。',
  },
  {
    kind: 'wheelchair-flashing', title: '歩行者用が青点滅', status: '青点滅', color: 'green',
    vehicleColor: 'red', pedestrianColor: 'green', pedestrianFlashing: true,
    caption: '横断を始める前', applies: '対面する歩行者用信号',
    speech: '歩行者用の青が点滅しています。まだ渡り始めていないときは、次の青まで待ちます。',
    why: '青点滅では新たに横断を始めません。すでに横断中なら速やかに横断を終えるか、引き返します。',
  },
];

export const mobilityProfiles = {
  bicycle: {
    label: '自転車', title: '自転車のルール',
    summary: '原則は車道の左側です。通行場所に応じて、従う信号や歩行者の優先を確認します。',
    source: 'https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html',
    scenarios: bicycleScenarios,
  },
  scooter: {
    label: '電動キックボード', title: '電動キックボード（特定小型原付）',
    summary: '特定小型原動機付自転車に該当する機種の学習用です。ナンバーだけでは車両区分を判断できないため、メーカーや型式で確認してください。',
    source: 'https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html',
    modelSource: 'https://www.mlit.go.jp/jidosha/jidosha_fr7_000058.html',
    scenarios: [],
    contexts: {
      road: {
        label: '車道の例',
        summary: '特定小型原動機付自転車は原則として車道の左側を通ります。運転できるのは16歳以上です。',
        scenarios: scooterRoadScenarios,
      },
      eligibleSidewalk: {
        label: '通行できる歩道の例',
        summary: '特例の要件を満たし、標識等で認められた歩道の学習例です。車体が構造上6km/hを超えない設定で、緑の最高速度表示灯が点滅することなどを確認します。',
        scenarios: scooterSidewalkScenarios,
      },
    },
  },
  wheelchair: {
    label: '電動車いす', title: '電動車いす（歩行者として通行）',
    summary: '基準に適合する電動車いすの利用者は歩行者です。歩道と横断歩道で、段差や通れる幅、歩行者用信号を確認します。',
    source: 'https://www.npa.go.jp/bureau/traffic/anzen/e_wheelchair.html',
    signalSource: 'https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=94',
    scenarios: wheelchairScenarios,
  },
};

export function getProfileStatus(profileKey, mode) {
  if (!Object.prototype.hasOwnProperty.call(mobilityProfiles, profileKey)) {
    return { label: '未選択', title: '利用する乗り物を確認', summary: '乗り物の区分を確認してください。', scenarios: [], mode: null, modeConfirmed: false };
  }
  const profile = mobilityProfiles[profileKey];
  if (!profile.contexts) return { ...profile, mode: null, modeConfirmed: true };
  if (!Object.prototype.hasOwnProperty.call(profile.contexts, mode)) {
    return { ...profile, mode: null, modeConfirmed: false };
  }
  const context = profile.contexts[mode];
  return { ...profile, context, scenarios: context.scenarios, mode, modeConfirmed: true };
}

export function profileReviewPrompts(profileKey, mode, items = []) {
  const { text, prompts: bicyclePrompts } = reviewCandidates(items);
  if (profileKey === 'bicycle') return { text, prompts: bicyclePrompts };
  const kinds = new Set(items.map(({ kind }) => kind));
  const profile = getProfileStatus(profileKey, mode);
  if (!profile.modeConfirmed) {
    return { text, prompts: ['車体の区分と通っていた場所を確認してください。通行の可否や、従う信号は要確認です。'] };
  }
  if (profileKey === 'wheelchair') {
    return {
      text,
      prompts: [
        '歩行者用信号がある横断歩道では、その信号を確認します。赤や青の点滅なら横断を始めず、青でも左右と曲がってくる車を確かめます。',
        '歩道では段差、傾斜、すれ違える幅を確認します。映像だけではその場所を通過できるか分かりません。',
        ...(kinds.has('person') || kinds.has('bicycle') || kinds.has('vehicle')
          ? ['人や車と進路が重なりそうなときは、手前で待って間隔を空けます。'] : []),
      ],
    };
  }
  if (mode === 'eligibleSidewalk') {
    return {
      text,
      prompts: [
        '歩道の通行には、特例の車体要件と標識等による許可が必要です。車体側で6km/hを超えない設定と緑の表示灯の点滅を確認します。',
        '歩行者を優先し、通行を妨げるときは一時停止します。特例で横断歩道を進むときは、対面する歩行者用信号を確認します。',
      ],
    };
  }
  return {
    text,
    prompts: [
      '原則は車道の左側を通ります。対面する歩行者用信号に「歩行者・自転車専用」の表示があるときは、その信号を確認します。その他の車道の場面では車両用信号を確認します。',
      ...(kinds.has('vehicle') || kinds.has('bicycle') || kinds.has('person')
        ? ['前の車が進路を横切るときや、安全な間隔を取れないときは、手前で待ちます。']
        : ['見通しが悪いときは速度を落とし、見えていない側を確認します。']),
    ],
  };
}
