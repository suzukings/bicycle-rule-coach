const sources = {
  rules: 'https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html',
  okayama: 'https://www.pref.okayama.jp/uploaded/life/1030660_9969453_misc.pdf#page=1',
  mizue: 'https://www.sonpo.or.jp/about/useful/kousaten/2025/08/0801.html',
  expressway: 'https://www.driveplaza.com/safetydrive/base/ride_double.html',
};

export const demoUseCases = [
  {
    id: 'ordinary-road',
    url: sources.rules,
    ja: ['一般道で信号や車を見返す', '同じコマに写る複数の灯器と車・人の候補を確認します。', '自転車は原則として車道の左側です。交差点では、進む向きと通る場所に適用される信号を確認します。'],
    en: ['Review a signal and traffic on an ordinary road', 'Inspect the separate signal heads and the people and vehicles visible in a frame.', 'In Japan, cyclists generally keep to the left side of the roadway. At a junction, check which signal applies to your direction and position.'],
  },
  {
    id: 'daiku',
    url: sources.okayama,
    ja: ['岡山市・大供交差点の事例', '岡山県警の自転車関係人身事故の資料では、左折車との衝突が多い地点として紹介されています。', 'デモでは左折車の前後を見て、車の横に入り込まず待つ場面を考えます。'],
    en: ['Daiku intersection, Okayama', 'Okayama Prefectural Police highlight collisions involving cyclists and left-turning vehicles here.', 'Use the example to consider when to wait behind a turning vehicle.'],
  },
  {
    id: 'mizue',
    url: sources.mizue,
    ja: ['東京都・瑞江駅西通り高速下交差点の事例', '日本損害保険協会の2025年版は、人身事故20件と報告しています。自転車以外も含む件数です。', '高架下で見通しが変わるとき、右折車や横断する人をどこで確認するかを考えます。'],
    en: ['Mizue Station West Street underpass junction, Tokyo', 'The General Insurance Association of Japan’s 2025 edition reports 20 injury crashes involving all modes.', 'Consider where to check right-turning vehicles and people crossing as visibility changes under the overpass.'],
  },
  {
    id: 'expressway',
    url: sources.expressway,
    ja: ['高速道路・自動車専用道路の入口を避ける', '自転車、特定小型原付、歩行者扱いの電動車いすは、高速道路や自動車専用道路に入れません。', '入口の手前で表示を確認し、入らず一般道へ。青い丸形の候補枠だけでは、標識の意味や通行条件は分かりません。'],
    en: ['Stay out of expressways and motor-vehicle-only roads', 'Bicycles, specified small motorized bicycles, and powered wheelchairs treated as pedestrians are not permitted on these roads.', 'Check the entrance signs before proceeding and use a permitted ordinary route. A candidate box alone cannot identify the restriction.'],
  },
  {
    id: 'clip',
    ja: ['停車後に録画を見直し、容量を減らす', '元の動画を再生し、気になる時刻の前後で信号・標識・人・車の候補を見ます。', '対応するブラウザでは端末内で圧縮し、元の動画と小さい版を比較してから保存します。'],
    en: ['Review a recording while stopped, then save a smaller copy', 'Play the original clip and inspect candidates in frames around a selected moment.', 'On supported browsers, compress the clip on the device, compare both versions, and save the one you need.'],
  },
];

export function mountUseCases(root, english = false) {
  if (!root) return;
  const panel = document.createElement('section');
  panel.className = 'panel strip use-cases';
  const title = document.createElement('h3');
  title.textContent = english ? 'Ways to use the demo' : 'デモの使い方';
  const note = document.createElement('p');
  note.className = 'sub';
  note.textContent = english
    ? 'Named junctions are learning references. The detection demo runs on separate staged example frames.'
    : '実在の交差点は資料で学ぶ例です。検知デモは別に作成したサンプル映像を使います。';
  panel.append(title, note);
  for (const item of demoUseCases) {
    const [heading, situation, action] = english ? item.en : item.ja;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = heading;
    const description = document.createElement('p');
    description.textContent = situation;
    const next = document.createElement('p');
    next.textContent = action;
    details.append(summary, description, next);
    if (item.url) {
      const source = document.createElement('a');
      source.href = item.url;
      source.textContent = english ? 'Source in Japanese' : '参照資料';
      details.append(source);
    }
    panel.append(details);
  }
  root.replaceChildren(panel);
}
