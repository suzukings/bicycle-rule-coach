# 配信前の確認

[日本語ガイド](app-guide.md) · [English](../en/release-readiness.md) · [プロジェクト概要](../../README.md)

## Web／PWAベータ

自転車、ナンバー付き電動キックボードのうち特定小型原動機付自転車、電動車椅子の3モードを、日本語と英語で利用できます。カメラや端末内の映像を使い、停車中に録画のプレビュー、保存、対応端末での容量を抑えた書き出し、検出候補の振り返りができます。交通ルールのシナリオとサンプル映像はカメラなしで試せます。走行中は画面を注視せず、信号や標識、交差点の安全は自分で確認してください。検出結果は自車に適用される信号や通行の可否を確定できません。 [警察庁の自転車交通ルール](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html)

カメラには HTTPS と利用者の許可が必要です。撮影した映像は端末内で扱います。物体検出モデルの初回取得にはネット接続が必要で、Webアプリをインストールしただけではオフライン検出は保証されません。録画形式、動画の書き出し、読み上げ、スマートフォンの補助ライトは端末とブラウザーに依存します。ネイティブの WebView ではカメラの許可、録画、動画ファイルの引き渡し、補助ライトを個別に実機確認します。 [WebKit のカメラとマイク対応](https://webkit.org/blog/11353/mediarecorder-api/) · [Android WebView の権限リクエスト](https://developer.android.com/reference/android/webkit/PermissionRequest)

## 配信判定に使う実機テスト

以下は配信判定用の合格条件です。iPhone SE のどの世代を対象にするかと、旧 Android の最低対応 OS は、実機結果と採用するネイティブ構成をもとに決めます。

| 項目 | 合格条件 |
| --- | --- |
| 保存と再生 | 対象最古と現行の各 OS で、30 秒と上限の 2 分の映像を撮影し、アプリ内のプレビューと端末に保存した動画を再生できる。容量を抑えた書き出しは、元の動画も引き続き保存できる。未対応端末には項目の利用可否が伝わる。 |
| 許可と中断 | カメラ拒否、画面ロック、バックグラウンド移行、空き容量不足から復帰できる。カメラの利用終了・中断時にカメラとライトを開放する。未対応ライトやモデル取得失敗時も教材とサンプルを開ける。 |
| 検出と案内 | 固定の動画で、昼夜、逆光、複数信号、車の左折、歩行者の横断・集団、対向自転車、標識の見えにくさを再現する。ケース別の見逃し・誤検出・判定保留を記録する。サンプル全件で検出だけを根拠に発進・通過を指示しない。 |
| 操作と音声 | 日英切替で表示と読み上げの言語が一致する。音声なしでも案内が分かり、VoiceOver／TalkBack で撮影、停止、再生、保存を操作できる。日本語の交通用語と英語の案内を人が聞いて確認する。 |
| 電池・発熱 | 画面輝度を固定し、対象最古の両 OS で 2 分の録画を繰り返し、ライトなし・ありそれぞれで合計 20 分の利用を各 3 回行う。電池減少、温度警告、録画中断を記録し、温度警告と録画中断が出ない構成を対応範囲とする。 |

## App Store／Google Play への配信

実機での検証、カメラ許可の説明文、OS 標準の保存と共有、録画データの削除、アクセシビリティを整え、署名済みの iOS／Android ビルドを用意します。Apple の審査では、最低限の機能要件 §4.2 に沿って端末上の録画・再生・保存と教材の体験を示します。2026年12月17日時点の要件は、Apple が Xcode 26 以降と iOS 26 SDK 以降、Google Play の新規一般スマートフォンアプリが target API 36 以上です。ビルドに使う SDK の要件と端末の最低対応 OS は別に設定します。所定の新規 Google Play 個人アカウントでは、12 人以上が連続 14 日間参加するクローズドテストが必要です。 [Apple の提出要件](https://developer.apple.com/jp/support/upcoming-requirements/) · [App Store 審査ガイドライン](https://developer.apple.com/jp/app-store/review/guidelines/) · [Google Play の対象 API 要件](https://support.google.com/googleplay/android-developer/answer/11926878?hl=ja) · [Google Play のテスト要件](https://support.google.com/googleplay/android-developer/answer/14151465?hl=ja)

プライバシーポリシーはアプリ内と両ストアに掲載し、保持・削除方法、映像の端末内処理、モデル取得に伴う通信、共有時の扱いを説明します。リリースビルドで通信と依存 SDK を確認して、Apple のアプリのプライバシー情報と Google Play のデータ セーフティを実装に合わせて申告します。 [Apple のプライバシー情報](https://developer.apple.com/app-store/app-privacy-details/) · [Google Play のデータ セーフティ](https://support.google.com/googleplay/android-developer/answer/10787469?hl=ja)

## 既存製品と権利

今回確認した範囲では、CycleCam と dashcam.bike に自転車の録画・再生機能があり、警察と JAF は交通ルール教材を公開しています。本プロジェクトでは、日英対応の3モードで、自分の映像を停車中に振り返り、信号・標識と交通ルールを合わせて参照できるようにします。プログラムは MIT で公開します。 [CycleCam](https://www.cyclecam.app/) · [dashcam.bike](https://dashcam.bike/) · [警視庁の自転車交通ルール](https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html) · [JAF の自転車交通ルール](https://jaf.or.jp/common/safety-drive/bicycle-safety/bicycle-rules) · [このプロジェクトのライセンス](../../LICENSE)

派生元 Signal Review の MIT 著作権表示とライセンスを維持します。TensorFlow.js と COCO-SSD のコードは Apache 2.0 です。同梱・再配布する場合はモデルの重み、デモ映像、ロゴ、アイコンの権利と表示条件を別途確認します。名称の完全一致や読みの類似を確認する J-PlatPat 検索は未完了で、この製品比較で第三者の商標・特許・その他の権利との重複がないことは確認できていません。 [Signal Review の MIT ライセンス](https://github.com/suzukings/signal-review/blob/main/LICENSE) · [TensorFlow.js のライセンス](https://github.com/tensorflow/tfjs/blob/master/LICENSE) · [COCO-SSD のパッケージ情報](https://github.com/tensorflow/tfjs-models/blob/master/coco-ssd/package.json) · [J-PlatPat 商標検索](https://www.j-platpat.inpit.go.jp/t0100)
