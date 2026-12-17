export const intersectionActions = {
  stop: ['停止', 'Stop'],
  straight: ['直進', 'Go straight'],
  left: ['左折', 'Turn left'],
  right: ['右折', 'Turn right'],
};

const lessons = {
  stop: ['赤なら停止線の直前で止まります。', 'On red, stop immediately before the stop line.'],
  yellow: ['黄では停止が原則です。変わった時点で停止位置に近く、安全に止まれない場合は例外です。', 'On yellow, stop unless you were already too close to stop safely when it changed.'],
  straight: ['左折車の巻き込みに注意し、車道の左側を直進します。', 'Watch for vehicles turning left. Keep to the left side of the roadway.'],
  left: ['後方と左側を確認。手前からできるだけ左端に寄り、左端に沿って徐行します。', 'Check behind and to the left. Keep as far left as practicable before and during the turn. Turn slowly.'],
  right: ['二段階右折です。左端に寄り、交差点の端に沿って向こう側まで徐行。右を向き、次の対面信号と安全を確認します。', 'Turn right in two stages. Keep left and cross slowly along the edge. Face right, check the new signal and look for hazards.'],
  stay: ['青でも、交差点に入らず安全な位置で待つ練習です。', 'Practice waiting outside the intersection in a safe spot, even on green.'],
  caution: ['自分が従う信号と色を目視で確認。映像だけでは進行を判断できません。', 'Check which signal applies and its color. The image alone cannot tell you whether to proceed.'],
};

export function sidewalkAdvice(detections) {
  const kinds = new Set(detections.map(({ kind }) => kind));
  const guide = [];
  if (kinds.has('person')) {
    guide.push(['人の動きを確認。歩行者を優先し、通行を妨げるときは一時停止します。', 'Check how people are moving. Yield to pedestrians and stop if you would obstruct them.']);
  }
  if (kinds.has('bicycle')) {
    guide.push(['自転車との間隔を確認。安全にすれ違えないときは降りて押しましょう。', 'Leave room for bicycles. If you cannot pass safely, dismount and walk.']);
  }
  if (!guide.length) return ['見落としに注意。通行が認められた歩道では、原則として車道寄りを徐行します。', 'Watch for missed hazards. Where riding is allowed, generally ride slowly on the roadway side of the sidewalk.'];
  return [guide.map(x => x[0]).join(''), guide.map(x => x[1]).join(' ')];
}

export function intersectionGuide(detections, action) {
  const signals = detections.filter(({ kind }) => kind === 'signal');
  const signal = signals[0];
  if (signals.length !== 1 || signal.multipleHeads || signal.multipleColors ||
      (signal.signalContext && signal.signalContext !== 'single')) return lessons.caution;
  if (signal.color === 'red') return lessons.stop;
  if (signal.color === 'yellow') return lessons.yellow;
  if (signal.color !== 'green' || !Object.prototype.hasOwnProperty.call(intersectionActions, action)) return lessons.caution;
  if (action === 'stop') return lessons.stay;
  const lead = detections.some(d => d.kind === 'person')
    ? ['人の候補があります。横断する人を優先し、安全を確認。', 'Person detected. Yield to people crossing and check for hazards. ']
    : ['青でも、前後左右と横断者を確認。', 'Even on green, check all directions and look for people crossing. '];
  return lead.map((text, i) => text + lessons[action][i]);
}
