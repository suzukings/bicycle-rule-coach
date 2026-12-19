// Fixture sequences for a camera-free lesson. Inputs simulate observations, not recognition rates.
(function(root){
'use strict';
const cases=[
 ['approach','交差点に近づく','Approaching a junction','前方に信号や横断歩道が見え始めました。曲がる方向が決まる前に注意を促します。','Signals and crossing markings come into view before the direction is clear.'],
 ['side','信号のないT字路','Unsignalized T-junction','道路の両端が開き、正面の道が途切れています。左右の死角に注意します。','The street opens on both sides and ends ahead. Check both blind spots.'],
 ['hook','左折車の巻き込み','Left-turn conflict','右前の車が左に寄り、自転車の進路をふさぎそうです。','A vehicle ahead on your right moves left into your path.'],
 ['cross','対向右折車と直進自転車','Oncoming right turn','直進中、対向車が大きく映りながら進路に近づきます。','An approaching vehicle grows larger as it moves across your path.'],
 ['second','二段階右折の途中','Two-stage right turn','交差点の向こう側で停止して右に向きます。元の信号の判定は引き継ぎません。','After stopping across the junction, the view turns right. The previous light no longer applies.'],
 ['again','新しい正面の信号','The next signal','向きを変えた後の信号を改めて確認します。赤や横断中の人がいれば、停止の案内が優先です。','Check the signal in the new direction. A red light or people crossing take priority.'],
 ['exit','交差点を過ぎたら','Beyond the junction','横断歩道が見えなくなった後も、歩行者や後方からの自転車を直接確認します。','After passing the crossing, look out for pedestrians and bicycles behind you.'],
 ['walker','夕暮れの歩行者','Pedestrian at dusk','薄暗い道で歩行者を見落とすことがあります。見通せないときは手前で止まります。','A person in dim light can be easy to miss. Stop short when visibility is poor.'],
 ['cycle','脇道から来る自転車','Bicycle from the side','塀の陰から自転車が現れます。相手が止まると思い込まず、手前で待ちます。','A bicycle emerges from behind a wall. Wait back even if you expect the rider to stop.'],
 ['straight','直進の推定','Moving straight','左右の景色が外側に広がる動きを複数回確認します。','The image repeatedly expands outward on both sides.'],
 ['left','左折の推定','Turning left','前進に続いて、背景が右へ流れ、再び前進する動きに変わります。','After forward movement the background shifts to the right, then forward motion resumes.'],
 ['right','右折の推定','Turning right','背景の左向きの流れを確認します。進路を予知することはできません。','The background shifts to the left. Intended routes cannot be predicted.'],
 ['phone','ながらスマホへの注意','Keep your eyes off the phone','移動中に顔と両目の位置が続けて検出された想定です。静止テストや操作中には、この注意音声を出しません。','Simulated movement and repeated face landmarks. No screen reminders during the stationary test or interaction.']
];
const lessonOnly=new Set(['lane','restart','waitGreen','stopped','bus','door','hidden','crowded','yield','rain','firstLight','blind','pass','blockedView']);
const extra=[
 ['bothCar','前に歩行者、後ろに車','Pedestrian ahead, car behind','後ろの車を先に通そうと焦らず、歩行者の手前で止まる余裕をつくります。','Slow early and leave room to stop. Do not feel pressured to let a car pass.'],
 ['bothMoto','前に歩行者、後ろにバイク','Pedestrian ahead, motorcycle behind','バイクが横を通るかもしれません。急に進路を変えず、歩行者を優先します。','A motorcycle may pass. Avoid sudden changes and put the pedestrian first.'],
 ['urgentPed','歩行者が急に進路へ','Pedestrian steps into your path','近くに人が現れたら、後方の説明を省いて、短い言葉で前の危険を伝えます。','When a person appears close ahead, a short warning takes priority over the rear alert.'],
 ['backCar','後方から車','Car approaching from behind','内カメラに映る車が続けて大きくなった場合。映像を見て確認する必要はありません。','The image of a vehicle grows larger across several frames. Keep your eyes off the screen.'],
 ['backMoto','後方からバイク','Motorcycle approaching from behind','小さなバイクは車の陰に隠れます。通知だけに頼って進路を変えないでください。','A small motorcycle can hide behind a car. Never base a maneuver on an alert alone.'],
 ['pass','狭い道で後続車を待つ','Narrow street with traffic behind','自転車が止まっても、車が安全に通れるとは限りません。無理に路肩や歩道に入りません。','Stopping does not guarantee a safe pass. Never swerve onto a shoulder or sidewalk.'],
 ['restart','止まった後、再び動く前に','Before starting again','通知が消えても後方に車がいるかもしれません。自分の目で周囲を確かめます。','Traffic may still be behind you after an alert ends. Check for yourself.'],
 ['lane','自転車通行帯に停車車両','Blocked cycle lane','車を避けて急に膨らまず、車の陰と右後方に注意。見通せなければ手前で待ちます。','Do not swing out. Check the blind area and behind on the right. Wait if visibility is poor.'],
 ['hidden','車の陰から歩行者','Pedestrian behind a vehicle','車の陰にいる人はカメラにも映りません。飛び出しを想定して早めに減速します。','The camera cannot see through vehicles. Slow down before reaching a blind spot.'],
 ['door','駐車車両のドア','Opening door','車のドアが急に開くかもしれません。間隔を確保できなければ、後ろで待ちます。','A door may open suddenly. Wait behind the car if there is not enough room.'],
 ['bus','停留所からバスが発進','Bus pulling out','バスが発進の合図を出しました。追い越さず、乗り降りする人にも注意します。','A bus signals to leave. Wait and watch for people boarding or stepping off.'],
 ['waitGreen','青になっても人が横断中','People crossing on green','信号が変わっても横断歩道に人がいます。時間が経っても発進の合図は出しません。','There are still people crossing. Time passing is never permission to start.'],
 ['stopped','前の自転車が停止中','Bicycle stopped ahead','前の自転車が発進しない場面です。横をすり抜けず、前方に何があるか確かめます。','Wait behind the bicycle and check why it has stopped. Do not squeeze past.'],
 ['yield','横断歩道で待つ人','Pedestrian at a crosswalk','横断しようとする人がいます。横断歩道の手前で止まり、歩行者を優先します。','Someone is waiting to cross. Stop before the crosswalk and give way.'],
 ['edgePed','横から出てくる人','Pedestrian at the edge','店舗の出口や路地の近くでは、歩く人が急に方向を変えるかもしれません。','Watch for sudden changes of direction near entrances and side streets.'],
 ['crowded','通行できる歩道が混雑','Crowded shared sidewalk','歩道を通れる場合も歩行者が優先です。妨げになるときは一時停止し、混雑時は降りて押します。','Even when riding here is permitted, stop if you would obstruct pedestrians. Walk the bike in a crowd.'],
 ['blind','見通しの悪い交差点','Blind junction','塀や建物で横から来る人や車が見えません。止まれの標識がある場合は一時停止します。','Walls can conceal crossing traffic. Obey stop signs and check both ways.'],
 ['rain','雨でぬれた道路','Wet road','ぬれた路面では止まるまでの距離が延びることがあります。急なハンドル操作を避けます。','Stopping can take longer in rain. Avoid sudden steering.'],
 ['firstLight','夕暮れのライト点灯','Lights at dusk','早めの点灯で周囲に自分の存在を知らせます。暗くなる前に移動を終えましょう。','Use your light early to be seen. Plan to finish before dark.'],
 ['low','暗くて見えないとき','Too dark to assess','暗い間は信号や進路の判断を保留。ライトをつけても、見通せなければ乗り続けないでください。','Signal and direction estimates pause in the dark. Stop riding if visibility remains poor.'],
 ['blockedView','後方が見えないとき','Rear view unavailable','体や荷物で内カメラが遮られたり、同時使用できない場合があります。無音は安全の合図ではありません。','Your body, luggage or device may block the view. Silence never indicates safety.']
];
cases.push(...extra);
const kmp='https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/',kan='https://www.hrr.mlit.go.jp/kanazawa/douro/bicycle.co/document/shidou/gaitoushidou_full.pdf#page=';
function reference(id){
 const kanazawa=(n,ja,en)=>[ja,en,'国交省 金沢河川国道事務所掲載資料','MLIT Kanazawa Office',kan+n];
 const police=(ja,en,url='bicycle/rule.html')=>[ja,en,'警視庁の資料','Tokyo Metropolitan Police',kmp+url];
 if(['bothCar','bothMoto','pass','backCar','backMoto','blockedView'].includes(id))return ['前後の組み合わせと音声はミチミミの試案です。相手の速度や進路を決めつけず、自分の判断で周囲を確認します。','MichiMimi combines the hazards for training. Do not assume other traffic will slow down or pass.','警察庁　自転車の右側を通過するとき','National Police Agency','https://www.npa.go.jp/bureau/traffic/bicycle/202603.pdf'];
 if(['second','again','right'].includes(id))return kanazawa(17,'右折時は二段階で、新たに向いた方向の信号を確認します。元の青信号を引き継ぎません。','Turn in two stages. Recheck the signal you now face.');
 if(['hook','bus','hidden'].includes(id))return kanazawa(15,'大型車の死角と内輪差に注意。発進しようとするバスや左折する車の横に入らないようにします。','Stay out of blind spots beside a turning vehicle or a bus pulling out.');
 if(id==='lane'||id==='door')return police('停車車両を避ける前には、後ろから来る自動車にも注意します。ドアの開閉や停車の意図は検出できません。','Check behind before passing a stopped vehicle. Door movement and intent cannot be detected.','torikumi/kotsu_joho/bicycle.files/202503.pdf');
 if(id==='phone')return ['顔と両目の位置から視線はわかりません。画面は注視せず、安全な場所に止まってから使ってください。','Eye positions do not establish gaze. Use the device only after stopping somewhere safe.','JAF　自転車のながらスマホ実験','JAF cycling test','https://jaf.or.jp/common/safety-drive/car-learning/user-test/mobile-phone/cycling'];
 if(id==='rain')return ['ぬれた路面ではタイヤが滑ったり、停止距離が延びたりします。雨や制動距離は自動判定しません。','Wet surfaces can increase stopping distance. Rain and stopping distance are not detected.','パナソニック　自転車の安全上の注意','Bicycle safety manual','https://panasonic.jp/manualdl/p-db/CY/CY-SPE224.pdf#page=3'];
 if(['walker','edgePed','crowded','exit','restart','urgentPed'].includes(id))return kanazawa(22,'前方の人が進路を変えることも想定します。発進や進路変更の前に、自分で左右と後方を確認します。','Anticipate changes in direction. Look both ways and behind before moving or changing course.');
 if(['cross','straight','approach','left'].includes(id))return ['出会い頭と右左折時の事故に着目した例です。車の意図や曲がる方向は確定できません。','Examples focus on crossing and turning conflicts. The camera cannot know driver intent.','国交省　自転車の事故分析','MLIT cycling analysis','https://www.mlit.go.jp/road/ir/ir-council/bicycle-safe/pdf7/bicycle-safe7_shiryo2.pdf#page=6'];
 if(['firstLight','low'].includes(id))return police('暗くなる前に点灯して、相手からも見えやすくします。暗所の判定保留は確認版独自の仕様です。','Use lights to help others see you. Suspending detection is a feature of this preview.','torikumi/kotsu_joho/bicycle.files/202211.pdf');
 return police('自転車も信号や一時停止を守り、交差点では周囲を直接確認します。歩行者を優先し、進路がふさがっていれば待ちます。','Follow applicable signals and stop signs. Check for crossing traffic and give way to pedestrians.');
}
function modelCase(id){
 if(lessonOnly.has(id))return id;
 const S=root.MMSafety18,r=S.backTracker(),c=S.control();
 if(id==='low'){
  const test=S.lightGate();
  return test.read(true,0)==='warn'?'low':null;
 }
 let key;
 for(let i=0;i<3;i++){
  const t=1000+i*365,w=52+8*i,h=49+8*i,motor=id.endsWith('Moto')?'Moto':'Car';
  const rear=r.read([{kind:'vehicle',motor,bbox:[345-w/2,130,w,h],score:.85}],640,360,t);
  const near=id==='urgentPed',edge=id==='edgePed',ped=id.startsWith('both')||near||edge;
  const people=i>0&&ped?[{kind:'person',score:.92,bbox:near?[257,93,97,205]:edge?[77,113,65,122]:[270,110,70,113]}]:[];
  const answer=c.step(people,640,360,t,near||edge?'':rear);
  if(answer.id)key=answer.id;
 }
 return key;
}

function scenario(id,mode='bicycle'){
 if(extra.some(row=>row[0]===id))return modelCase(id);
 if(id==='phone'){
  const gate=new root.MMReminder19.Reminder();
  for(let t=0;t<=4200;t+=350){
   gate.speed(3.2,7,t);
   if(gate.see('eyes',t,true))return 'phone';
  }
  return null;
 }
 const J=root.MMJ18,advisor=J.guide(mode),events=[];
 let t=0;
 const lamp={kind:'signal',bbox:[275,32,54,23],color:'green'};
 const read=(m='straight',items=[],marks={zebra:true},noSpeak=false)=>{
  const key=advisor.step(J.observe(items,640,360,marks),t,m,{},noSpeak);
  t+=360;if(key)events.push(key);
 };
 const repeat=(n,...args)=>{for(let i=0;i<n;i++)read(...args)};
 if(id==='side')repeat(4,'straight',[],{tee:true});
 if(id==='approach')repeat(4,'straight',[lamp]);
 if(id==='hook'||id==='cross'){
  const near=id==='hook';
  for(let i=0;i<3;i++){
   const x=(.76-.078*i)*640,h=(near?.265:.127+i*.032)*360,foot=(near?.77:.48+.046*i)*360;
   read('straight',[{kind:'vehicle',bbox:[x-47,foot-h,94,h]}]);
  }
 }
 if(id==='second'||id==='again'){
  repeat(6,'straight',[lamp],{},true);
  repeat(2,'still',[],{},true);repeat(2,'right',[],{});
  if(id==='again')repeat(9,'still',[lamp],{});
 }
 if(id==='exit'){repeat(7,'straight',[],{zebra:true},true);repeat(4,'straight',[],{},true);repeat(3,'straight',[],{})}
 if(id==='walker'||id==='cycle'){
  const cycle=id==='cycle';
  repeat(4,'straight',[{kind:cycle?'bicycle':'person',bbox:[244,108,78,129]}],{zebra:true,opening:cycle});
 }
 if(id==='straight'){repeat(8,'straight',[],{zebra:true},true);repeat(3,'straight')}
 if(id==='left'||id==='right'){repeat(5,'straight',[],{zebra:true},true);repeat(3,id,[],{},true);read('straight',[],{})}
 return events.at(-1);
}
root.MMSamples18={cases,scenario,lessonOnly,reference};
})(globalThis);
