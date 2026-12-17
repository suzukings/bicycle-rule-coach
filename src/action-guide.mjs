// SPDX-License-Identifier: MIT
// Cause and action belong to one observation. Voice starts with the action.
// No cues depend on route name, object IDs from a 3D scene, GPS or a timer.
import {toSpeechText} from './speech-text.mjs';

export function messages(mode, english) {
  const chair = mode === 'wheelchair', scooter = mode === 'scooter';
  const cue = (priority, why, reason, act, action, ja=act, en=action) => ({
    priority, text: english ? reason+'\n'+action : why+'\n'+act,
    voice: english ? en : toSpeechText(ja),
  });
  const quiet = (ja,en) => ({priority:0, text: english?en:ja, voice:''});
  const cues = {
    pending: quiet('候補を確認中。周囲を直接見てください。','Checking the image. Look around you.'),
    idle: quiet('見落としがあります。周囲を直接確認してください。','Hazards may be missed. Check directly.'),
    stale: quiet('解析が遅れています。周囲を直接確認してください。','Result expired. Check directly.'),
    dark: chair
      ? cue(90,'暗くて段差が見えません','Low light','速度を落とし、段差が見えなければ手前で待ってください。','Slow down. Stop short of any edge you cannot see.',
        '速度を落とし、段差の手前で止まれるように。')
      : cue(90,'暗くて見落とすおそれ','Low light','速度を落とし、安全な所に止まってライトを確認。','Slow down. Stop somewhere safe to check your lights.'),
    ambiguous: chair
      ? cue(94,'信号を特定できません','Unclear signal','横断を始めず、歩行者用の信号を直接確認。','Wait before crossing. Check the pedestrian signal.')
      : cue(94,'信号を特定できません','Unclear signal','速度を落とし、自分が従う信号を直接確認。','Slow down. Check which signal applies to you.'),
    red: chair
      ? cue(100,'赤信号の候補','Possible red light','歩行者用が赤なら横断を始めず、手前で待ってください。','If the pedestrian signal is red, wait before crossing.',
          '横断前に確認。歩行者用が赤信号なら、手前で待ってください。')
      : cue(100,'赤信号の候補','Possible red light','従う信号が赤の点灯なら、停止位置の手前で停止。','If steady red applies to you, stop before the line.',
          '従う信号を確認。赤信号の点灯なら、停止位置の手前で停止。'),
    yellow: chair
      ? cue(96,'黄信号の候補','Possible yellow light','横断前に歩行者用の信号と曲がる車を確認。','Check the pedestrian signal and turning traffic before crossing.',
          '横断前に歩行者用の信号を確認。黄信号の可能性があります。')
      : cue(96,'黄信号の候補','Possible yellow light','従う信号が黄の点灯なら原則停止。近すぎて安全に止まれない場合は例外です。','On steady yellow, stop unless already too close to stop safely.',
          '黄信号の点灯なら原則停止。近すぎて安全に止まれない場合は例外です。'),
    green: chair
      ? cue(36,'青に見える信号','Possible green light','歩行者用の信号と、左右から曲がる車を確認。','Check the pedestrian signal and turning traffic.')
      : cue(36,'青に見える信号','Possible green light','従う信号を確認。横断中の人がいれば手前で待ってください。','Check your signal. Wait for anyone still crossing.'),
    greenPeople: cue(92,'青の候補と人影','Possible green and people','横断する人がいれば、渡り終わるまで手前で待ってください。','Wait for anyone crossing to reach the other side.'),
    crossingLeft: cue(93,'左から人が横切る可能性','Movement from the left','速度を落とし、左から横切る人を先に通してください。','Slow down. Let anyone crossing from the left pass first.'),
    crossingRight: cue(93,'右から人が横切る可能性','Movement from the right','速度を落とし、右から横切る人を先に通してください。','Slow down. Let anyone crossing from the right pass first.'),
    larger: cue(92,'正面に人が大きく映っています','Person filling the view','速度を落とし、間隔が取れなければ手前で止まってください。','Slow down. Stop short if you cannot leave enough space.'),
    left: cue(66,'左寄りに人影','Person on the left','速度を落とし、左から人が出てこないか確認。','Slow down. Watch for people stepping out on the left.'),
    right: cue(66,'右寄りに人影','Person on the right','速度を落とし、右から人が出てこないか確認。','Slow down. Watch for people stepping out on the right.'),
    person: chair
      ? cue(81,'正面に人影','Person ahead','速度を落とし、足元の段差と両側の余裕を確認。','Slow down. Check both sides and the ground for uneven edges.')
      : scooter
        ? cue(81,'正面に人影','Person ahead','加速をやめて減速。歩道で人の通行を妨げるなら一時停止。','Ease off and slow down. Stop if blocking someone on a sidewalk.',
           '加速をやめて減速。歩道で人の通行を妨げるなら一時停止。')
        : cue(81,'正面に人影','Person ahead','速度を落とし、歩道で人の通行を妨げるなら一時停止。','Slow down. Stop if you would block someone on a sidewalk.'),
    groupSide: cue(70,'人が片側に集まっています','People on one side','速度を落とし、人の間から出てくる人がいないか確認。','Slow down. Watch for someone stepping out of the group.'),
    pair: chair
      ? cue(86,'前方に複数の人影','People ahead','速度を落とし、車いすの両側に余裕がなければ待ってください。','Slow down. Wait if there is little room on either side of your chair.')
      : scooter
        ? cue(86,'前方に複数の人影','People ahead','加速をやめ、追い越さずに後ろで間隔を取ってください。','Ease off. Stay behind the group and leave a gap.')
        : cue(86,'前方に複数の人影','People ahead','追い越さずに速度を落とし、人との間隔を広げてください。','Slow down and stay behind the group. Leave more space.'),
    spread: chair
      ? cue(91,'左右に人が広がっています','People on both sides','間を通らず、車いすの両側に余裕ができるまで待ってください。','Wait before the gap until both sides of your chair have room.',
        '手前で待ってください。車いすの両側に余裕が必要です。',
        'Wait back until there is room on both sides of your chair.')
      : scooter
        ? cue(91,'左右に人が広がっています','People on both sides','加速をやめて減速。間を通らず、手前で待ってください。','Ease off and slow down. Wait back instead of riding between people.')
        : cue(91,'左右に人が広がっています','People on both sides','人の間を通らず、手前で止まって道が空くのを待ってください。','Stop short of the group. Wait for a clear path.'),
    dense: chair
      ? cue(92,'前方が混み合っています','Dense group ahead','人混みに入る前に止まり、通れる幅ができるまで待ってください。','Stop before the crowd. Wait for a wider opening.')
      : scooter
        ? cue(92,'前方が混み合っています','Dense group ahead','加速をやめ、手前で安全に停止。人混みが解けるまで待ってください。','Ease off. Stop safely before the crowd and wait for it to clear.')
        : cue(92,'前方が混み合っています','Dense group ahead','手前で安全に停止。混雑が続くなら、降りて押し歩きを。','Stop safely before the crowd. If it stays busy, walk your bike.'),
    personBike: chair
      ? cue(91,'人と自転車の候補','Person and bicycle','手前で待ち、自転車とすれ違える幅と段差を確認。','Wait back. Check for uneven edges and room for the bicycle.')
      : cue(91,'人と自転車の候補','Person and bicycle','追い越さずに減速。自転車と人の間には入らないでください。','Slow down. Stay behind and do not pass between them.'),
    personVehicle: chair
      ? cue(88,'人と車の候補','Person and vehicle','横断前に待ち、人の陰から車が来ないか確認。','Pause before crossing. Check for cars beyond the people.')
      : cue(88,'人と車の候補','Person and vehicle','速度を落とし、車の陰から出てくる人を確認。','Slow down. Watch for people stepping out from behind the vehicle.'),
    bicycle: chair
      ? cue(80,'自転車の候補','Possible bicycle','急に向きを変えず、すれ違えなければ手前で待ってください。','Keep a steady course. Wait if there is too little room to pass.')
      : cue(80,'自転車の候補','Possible bicycle','速度を落とし、すれ違う幅が足りなければ手前で待ってください。','Slow down. Wait back if there is not enough room to pass.'),
    vehicle: chair
      ? cue(75,'車の候補','Possible vehicle','横断前に止まり、左右から曲がる車を確認。','Pause before crossing. Check both ways for turning vehicles.')
      : cue(75,'車の候補','Possible vehicle','速度を落とし、曲がる車の横に入らず後ろで待ってください。','Slow down. Stay behind turning vehicles, clear of their sides.'),
    sign: chair
      ? cue(25,'青い丸標識の候補','Possible blue sign','歩行者の通行条件と、通れる幅を直接確認。','Check pedestrian access and the width of the path.')
      : scooter
        ? cue(25,'青い丸標識の候補','Possible blue sign','歩道に入る前に車両の条件、走行モード、標識を確認。','Check scooter eligibility, mode and signs before using a sidewalk.')
        : cue(25,'青い丸標識の候補','Possible blue sign','歩道に入る前に、自転車の通行条件を直接確認。','Check whether cycling is allowed before using a sidewalk.'),
  };
  const short = {
    dark:chair?'速度を落とし、段差を確認。':'安全な所で止まり、ライトを確認。',
    red:chair?'歩行者用が赤信号なら、横断前に待ってください。':'従う信号が赤信号なら、手前で停止。',
    yellow:chair?'黄信号の可能性。歩行者用の信号を確認。':'黄信号なら、安全に止まれるときは停止。',
    green:'横断中の人がいれば、手前で待ってください。',
    greenPeople:'横断する人を、先に通してください。',
    crossingLeft:'減速して、左から横切る人を先に。',
    crossingRight:'減速して、右から横切る人を先に。',
    larger:'速度を落とし、近ければ手前で停止。',
    left:'減速して、左からの飛び出しを確認。',
    right:'減速して、右からの飛び出しを確認。',
    person:chair?'速度を落とし、段差と両側の余裕を確認。':scooter?'加速をやめ、歩行者と間隔を取ってください。':'速度を落とし、歩行者と間隔を取ってください。',
    groupSide:'速度を落とし、人の陰からの飛び出しを確認。',
    pair:chair?'速度を落とし、両側に余裕がなければ待ってください。':scooter?'加速をやめて、後ろで間隔を取ってください。':'追い越さずに、後ろで間隔を取ってください。',
    spread:chair?'手前で待ち、車いすの両側に余裕を。':scooter?'加速をやめて、手前で待ってください。':'間を通らず、手前で待ってください。',
    dense:chair?'人混みの手前で止まり、道が空くまで待ってください。':scooter?'加速をやめ、人混みの手前で安全に停止。':'安全に止まり、混雑時は降りて押し歩きを。',
    personBike:chair?'手前で待ち、自転車との間隔を確認。':'追い越さず、自転車と人の間には入らないでください。',
    personVehicle:chair?'横断前に、人の陰から来る車を確認。':'減速して、車の陰から出る人を確認。',
    bicycle:'減速して、すれ違えなければ手前で待ってください。',
    vehicle:chair?'横断前に、左右から曲がる車を確認。':'曲がる車の横に入らず、後ろで待ってください。',
    sign:scooter?'歩道に入る前に、走行モードと標識を確認。':chair?'通れる幅と標識を確認。':'歩道に入る前に、自転車の通行条件を確認。'
  };
  if (!english) for (const [key,words] of Object.entries(short)) cues[key].voice=toSpeechText(words);
  return cues;
}
