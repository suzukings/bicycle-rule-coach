# ミチミミ ｜ MichiMimi

**自転車・電動キックボード・電動車いすの交通サポートアプリ**  
パーソナルモビリティ交通サポート　0.5.6 r24　2026-12-19

[日本語デモ](https://suzukings.github.io/bicycle-rule-coach/live.html?lang=ja) · [English demo](https://suzukings.github.io/bicycle-rule-coach/live.html?lang=en) · [安全上の注意](safety.html#ja) · [Privacy](privacy.html#en)

> **現段階は公開プロトタイプです。実走時の安全性、事故防止効果、旧端末の電池消費は未検証です。** 安全な場所に停まってお試しください。走行中は画面を見たり操作したりしないでください。アプリに頼りすぎず、いつもご自身の目で周囲を確かめ、安全運転を心がけてください。

## はじめての方へ

安全な場所に停止して[端末診断](https://suzukings.github.io/bicycle-rule-coach/device-check.html?lang=ja)を開きます。利用条件を確認後、「カメラなしで3D体験へ」を選びます。録画テストは任意です。

[信号のある交差点を試す](https://suzukings.github.io/bicycle-rule-coach/live.html?lang=ja&mode=bicycle&scene=crossing&pace=1#demo)を開き、「3Dデモを開始」を押します。赤で自動停止します。左右を見たら「正面」か ↑ で戻ります。青になっても音声案内中や再確認中は「待機」です。「進む」に変わったら周囲と信号を確認し、ボタンかスペースで再開してください。この操作は仮想の街の中だけで使えます。

## 青信号。隣の車が左折しそうなとき、どうする？

車の左脇に入らずに待つ判断や、横断後に車道へ急に出ず後方を確認する動作を、出かける前に練習します。[交差点の練習](https://suzukings.github.io/bicycle-rule-coach/street-056.html?lang=ja&mode=bicycle&help=junction)は設問と音声の教材です。車の意図、後方の状況、自分に適用される信号、安全に発進できるかを前方カメラで決めることはできません。

| 入口 | 試せること |
| --- | --- |
| [はじめに](live.html?lang=ja) | [事故の起きやすい場面・60秒](MichiMimi_Intro_056.mp4)、[操作・40秒](MichiMimi_Howto_056.mp4)。日英字幕とピアノ。ナレーションなし |
| [3D体験](live.html?lang=ja#demo) | 乗り物3種類と6つの街。3D描画をカメラと共通の検出処理で解析。検知スイッチと「見比べる」で同じコマを確認 |
| [自分の動画](live.html?lang=ja#trial) | 実写8場面、端末内の動画を0.25秒刻みで点検。前方カメラは停車確認後にのみ試す |
| [ヘルプ](live.html?lang=ja#help) | 交差点・標識・音声・自治体資料、乗り物別の違い |
| [録画の動作確認](device-check.html?lang=ja&step=real) | 停車中の外カメラだけで確認。30秒の試験後に3分間の循環試験へ進めます。10分・30分の利用には、それぞれ同じ時間の試験が必要です。 |

3分の測定から表示する長時間の容量は推計です。30秒ごとに区切り、先頭と直近4本のみを一時保持します。全編の保存、写真への書き出し、内外同時録画には対応していません。公開デモの技術結果はこのブラウザ内だけに保存します。

3Dは最初のみ自動で前進します。正面でスペースは停止・前進。左右キーで視点変更。上キーまたは横を向いたままスペースで正面に戻ります。次のシーンは停止から始めます。0.5倍、0.75倍、等速に対応。駅前と住宅街は、歩幅と手足の動きを一緒に調整しました。速度変更でアプリの案内音声やカメラ入力は変わりません。音声付きの従来の講習映像は等速で開始します。

3D・ビデオ・カメラはYOLOX系を共通で使います。別画面の実写検証と固定視点の実験ではNanoDetとYOLOX Nanoを組み合わせ、候補の照合と確認を行います。掲載した映像には見逃しや誤検出もあります。検出時間はその端末での1回の処理時間です。事故防止率や認識率を示しません。

初回表示や静的教材の取得には通信が必要です。録画ファイルやカメラの解析は端末内で行います。端末のオフライン保存状況を3D画面で確認してください。動画と外部の資料は別途読み込みが必要です。ローカルではこのリポジトリのルートで `python3 -m http.server 8000 --bind 127.0.0.1` を実行し、[ブラウザで開く](http://127.0.0.1:8000/live.html?lang=ja)。他の端末からカメラを試すにはHTTPSを使います。

## 参考資料と利用条件

- [警察庁の事故・違反の発生状況](https://www.npa.go.jp/bureau/traffic/bicycle/portal/accident.html) / [自転車のルール](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html)。中央区・港区・品川区・目黒区・渋谷区の資料はヘルプに掲載。各機関による監修や公認はありません。
- 本プロジェクトの独自コードは[MIT](LICENSE)。著作権表示と許諾文を残し、自由に改良・再配布していただけます。より安全な移動につながる改善を歓迎します。
- 学習済みモデル、音声、実写素材、外部ライブラリにはそれぞれの利用条件があります。[出典・ライセンス](NOTICE-056.txt)を確認してください。映像は4K Japan Walk、cycyclistの公開作品を短縮・縮小・消音し、一部マスク、枠や説明を追加したものです。CC BY 3.0。
- 無保証です。法令上認められる範囲で、利用に伴う事故、損害等への責任を負いません。

## English

[Check this device](https://suzukings.github.io/bicycle-rule-coach/device-check.html?lang=en), review the terms, then choose **Try 3D without a camera**. Recording tests are optional. [Try the intersection](https://suzukings.github.io/bicycle-rule-coach/live.html?lang=en&mode=bicycle&scene=crossing&pace=1#demo). After looking around, tap **Center** or press ↑. The demo stops at red. Wait for the voice prompt and signal check to finish. When **Wait** changes to **Move**, check the surroundings and press Space or tap **Move**.

Rear recording is for stationary testing. A three-minute pass gives storage estimates only for longer runs. Ten and thirty minutes each require a separate test. Only the first and four most recent clips are held temporarily. There is no export. Test summaries stay in this browser.

MichiMimi is a public prototype for practising road awareness in Japan before using a bicycle, e-scooter or powered wheelchair. Try the interactive 3D demo without a camera. Pause and compare a frame with the actual detection overlay, or review a recorded ride locally. The intersection quiz is a teaching example. A front camera cannot infer a driver's intention, check behind you or tell you it is safe to go.

**Use only when safely stopped.** Do not operate or watch a screen in motion. Field safety, crash prevention and battery use on older devices have not been verified. There may be missed or incorrect detections. Initial loading requires network access. The application processes camera images and selected local recordings on the device.

The original code is available under the [MIT license](LICENSE). Keep the copyright and permission notice when modifying or sharing it. See [separate notices](NOTICE-056.txt) for media, model and third-party terms. No warranty or endorsement. To the extent permitted by law, contributors accept no liability for loss or harm arising from use.

## Earlier releases and project materials

<details><summary>旧版の開発記録と技術資料 / Historical notes</summary>

# 自転車・電動キックボード・電動車いすの交通サポートアプリ

**交通ルールを学び、違反や事故の予防につなげるための試作アプリです。** 3Dデモと停車中の前方カメラテストで、映像から人、自転車、車両、信号などの候補を探し、状況に応じた行動を音声で伝えます。日本語・英語対応。

> **試作版。実運用・実走テストは行っていません。** ソフトウェアやサンプル映像での確認に限られ、正確性、安全性、予防効果は保証しません。公道の走行判断に使用せず、安全な場所に停止してお試しください。走行中の操作や画面の注視はしないでください。

[3D体験とカメラ](live.html?lang=ja) · [録画と振り返り](index.html#capture) · [利用上の注意と免責](safety.html#ja) · [プライバシー](privacy.html#ja)

### どう知らせるか

- **赤に見える信号**　「従う信号が赤の点灯なら、停止位置の手前で停止」。複数の信号があるときは対象を決めつけません。
- **横断者や対向自転車の可能性**　歩行者への注意や、すれ違う間隔の確認を促します。カメラだけでは進路の交差や優先関係は特定できません。
- **暗い、遅れている、判断がつかない**　古い検出結果で音声を出しません。音がないときにも危険はあり得ます。青信号でも発進は指示しません。

### 免責

誤検出、見落とし、音声の遅延・中断、利用不能などにより生じた事故、けが、物損、交通違反、反則金、データ消失その他の損害について、開発者・提供者は法令により負う責任を除き責任を負いません。この免責は、故意・重大な過失による損害、消費者契約法が適用される場合の損害賠償責任その他法令上免除・制限できない責任には適用しません。必ず[詳細](safety.html#ja)をご確認ください。

## Bicycle Rule Coach · Traffic support for bicycles, e-scooters and powered wheelchairs

Bicycle Rule Coach helps people explore Japanese road rules through interactive scenes and a stationary rear-camera test. Both analyze pixels locally and give short, situation-specific prompts in Japanese or English.

**Experimental. No operational use or real-world riding tests.** Software checks and sample videos do not establish safety or effectiveness. Try it while safely stopped. Do not use it for decisions on public roads, operate the screen while moving, or treat silence or a green light as permission to proceed.

No accuracy or safety warranty is provided. The developers and providers disclaim liability for accidents, injuries, penalties, property or data loss and other harm from using the app, missed detections or interrupted guidance, except where liability applies by law. This exclusion does not apply to intentional misconduct, gross negligence, liability under Japan’s Consumer Contract Act where applicable, or any liability that cannot lawfully be excluded or limited.

[Start the 3D simulation](live.html?lang=en) · [Safety and liability](safety.html#en) · [Privacy](privacy.html#en)

### 3Dシミュレーション / Interactive simulator · v0.5.1-r2

[体験の手順](docs/ja/SIMULATOR.md) · [How to use the demo](docs/en/SIMULATOR.md)

WebGLが起動できない場合は、同じ立体データをCPUで描く軽量3Dに切り替わります。Chrome for TestingとWebKitで確認しました。Safari・Android実機、Edgeでの動作は未確認です。

If WebGL cannot start, Lite 3D renders the same models on the CPU. Tested with Chrome for Testing and WebKit. Device testing on iPhone and Android, Safari and Edge testing remain open.

6つの架空の場所を3種類の視点で体験できます。3Dマップの描画を解析し、直近の検出コマで枠を表示・非表示にできます。場所ごとに移動経路は固定です。

Try six virtual streets from three viewpoints. The app analyses the rendered pixels. Compare the same frame with and without detection boxes. Travel follows a short fixed route at each location.

### v0.5.1-r2

- 最初のシーンは自動で進み、次のシーンで停止します。スペースで前進・停止、左右キーで視点変更。上部の選択欄からシーンを変更できます。
- Start moves automatically. The next scene waits for Space or Move. Use the arrows to look left and right. The street selector stays available.
- カメラは停車確認が必要です。5秒後に映像を隠し、音声で案内します。走行中は見たり操作したりしないでください。
- A five-second alignment preview precedes voice-first testing. Stay parked and keep your eyes off the phone while moving.
- [新旧の測定結果と限界](docs/ja/DETECTION.md) · [Results and limitations](docs/en/DETECTION.md) · [Runtime and licenses](runtime/README.md)

### 試し方 / Trying the prototype

下記のローカル起動手順で開き、「3Dデモを開始」を選びます。ヘルプから「軽量3D映像で試す」を選べます。ライブ解析と録画は別のモードです。初回の検出モデル取得には通信が必要です。音声は同じ種類の候補が連続した場合に絞ります。解析に1秒を超えたコマは棄却します。表示時間は1コマの解析時間で、音声が聞こえるまでの遅延は含みません。

Serve the project over HTTPS or use the local server below. Select **Start 3D simulation**. The earlier clip is under **Help**. Recording is separate. Speech requires repeated observations. Frames taking more than one second to process are discarded. Displayed time measures frame processing only. No end-to-end latency is guaranteed.

[日本語の資料一式](docs/ja/README.md)　·　[English documentation](docs/en/README.md)

![An approaching cyclist on the riverside path / 川沿いで対向自転車に出会う](training/poster.jpg)

## 3D自転車講習　v0.3

日本の架空の街を、自転車の目線でたどる60秒の教材です。土手、交差点、駅前商店街、街道沿いの歩道、緑道、住宅街の細い道を収録しました。日本語音声と日英字幕で、どこを確認し、いつ待つかを考えます。

動画の解説は事前に制作しました。講習プレイヤーでは一時停止したコマを別途解析し、検出枠と処理時間を表示します。安全な場所に停止して使ってください。赤信号や自転車を見落とす場合があります。進行可否、通行許可、違反を判定する機能はありません。

## 3D cycling lesson　v0.3

Ride through six fictional Japanese streets in a one-minute lesson with Japanese narration and bilingual captions. Pause a frame in the player to run image analysis and inspect candidate boxes and processing time. The prerecorded lesson is separate from the predictions. Use only while stopped. The detector can miss red lights and bicycles. It cannot authorize travel or establish a legal violation.

| 日本語 | English |
|---|---|
| [引き継ぎ・実行手順](docs/ja/HANDOFF.md) | [Handover and local setup](docs/en/HANDOFF.md) |
| [立ち上げと判断基準](docs/ja/PROJECT.md) | [Pilot design and decision criteria](docs/en/PROJECT.md) |
| [初回会議の資料](docs/ja/Bicycle_Rule_Coach_Kickoff_JA.pdf) | [Kickoff brief](docs/en/Bicycle_Rule_Coach_Kickoff_EN.pdf) |
| [プロジェクト管理表](docs/ja/Bicycle_Rule_Coach_Project_Plan_JA.xlsx) | [Project planning workbook](docs/en/Bicycle_Rule_Coach_Project_Plan_EN.xlsx) |
| [実測結果](docs/ja/DETECTION.md) | [Detection benchmark](docs/en/DETECTION.md) |
| [アプリガイド](docs/ja/app-guide.md) | [Application guide](docs/en/app-guide.md) |

[60秒の本編 / Full MP4](training/Bicycle_Rule_Coach_3D.mp4) · [軽量版 / Mobile](training/Bicycle_Rule_Coach_3D_Mobile.mp4) · [3Dモデル / Blender](training/Bicycle_Rule_Coach_3D.blend) · [制作コード / Build source](training/source/)

## ローカル起動 / Local preview

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[カメラと音声](http://127.0.0.1:8000/live.html?lang=ja) · [Camera and voice](http://127.0.0.1:8000/live.html?lang=en) · [3D講習](http://127.0.0.1:8000/training/index.html?lang=ja) · [English](http://127.0.0.1:8000/training/index.html?lang=en)

Run `node --test` from the repository root. All engine and prompt assets are bundled. Install or update the hosted app online. Read [program licensing](LICENSE), [voice credits](training/HTS-Voice-Mei-LICENSE.txt) and [footage credits](ride-footage.html) before redistributing.

ウェブ版の初回保存と更新には配信サイトへの接続が必要です。再配布の際はコード、音声、映像素材それぞれの利用条件を確認してください。


</details>
