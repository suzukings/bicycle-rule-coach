# 3D講習の編集と再生成

[資料一覧](README.md) · [English](../en/BUILD.md)

## どこを編集するか

| やりたいこと | 開くもの | 注意点 |
|---|---|---|
| 建物、カメラ、人物の動きを変更 | [Blenderファイル](../../training/Bicycle_Rule_Coach_3D.blend) | Blender 4.3.2で再読込。スクリプト実行や外部テクスチャは不要 |
| 元の配色や影で映像を再生成 | [制作コード](../../training/source/) | scene.py と districts.py の形状・軌道を変更。レンダラーは同じ座標を使う別実装 |
| 日本語の音声、日英字幕を修正 | [voice.py](../../training/source/voice.py) | 発音用の文字列と字幕を別々に確認。出力する cues.json をプレイヤーにも反映 |
| 検知を比較 | [判定試験](DETECTION.md) | 画角、配置、時刻、遮蔽が変わる場合は正解枠を作り直す |

Blenderでの編集はそのファイルに保存されます。制作コードへの逆変換機能はありません。Blenderから直接書き出す場合はライティングと質感が変わります。MP4では独自のレイトレーサーで形状を描画し、音声と字幕を後から合成しました。

## タイムライン

1メートルを1単位とし、X軸は右、Y軸は進行方向、Z軸は上です。場面の間はカットでつなぎます。道路の間を瞬間移動するモデルなので、境目の中間補間やモーションブラーを避けてください。

| 場面 | 開始秒 | Blenderの開始フレーム |
|---|---:|---:|
| 川の土手 | 0 | 1 |
| 信号交差点 | 9 | 181 |
| 駅前の商店街 | 24 | 481 |
| 街道沿いの歩道 | 33 | 661 |
| 共用緑道 | 41 | 821 |
| 住宅街の共用道 | 48 | 961 |

3Dは20fps、1〜1,140フレーム。57秒からの3秒間は最終映像を静止させたエンドカードです。モデルには268メッシュ、621,942三角形、221の可動トラックがあります。実在の場所を測量したデータではありません。

## Linuxでの手順

Python 3、NumPy、Pillow、SciPy、pyopenjtalk-plus、Blender 4.3.2、Embree 4の開発ファイル、OpenMP対応のg++、libx264とAACが使えるFFmpeg、Noto Sans CJK、DejaVu Sansが必要です。制作時に日本語辞書の初回取得が必要な環境があります。配布する動画には合成音声だけを含めています。

```sh
cd training/source
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
bash build.sh
```

build フォルダ内の新しい動画と3Dを確認し、配布版との差分を比較します。コミット済み配布ファイルは自動更新しません。章構成を変える場合は、プレイヤー、音声、字幕、テスト、正解枠も確認します。ライブラリやCPUの違いで再生成した動画のバイト列は変わり得ます。

## 音声と権利

プログラムにはルートの [MIT License](../../LICENSE) を適用します。3Dデータと動画には制作者名を表示しています。再配布の条件は権利者に確認してください。音声合成には MMDAgent Project Team の HTS Voice “Mei” を使用し、発話速度、タイミング、音量を調整しました。© 2009–2013 Nagoya Institute of Technology、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。[ライセンス](../../training/HTS-Voice-Mei-LICENSE.txt)。協賛・監修を意味しません。他の実写資料は[各出典](../../ride-footage.html)を参照してください。

## 採点用の正解枠を再生成する

初期版のオブジェクト順に対応した補助コードです。実行時の検知からは呼び出しません。3D生成後に training/source で次を実行します。

```sh
g++ -std=c++17 -O3 -fopenmp ids.cpp -lembree4 -o ids
python3 references.py
```

build/refs.txt の候補を描画と比較し、対象漏れを目視で確認します。メッシュ順を変更した場合は targets.py のID対応も修正してください。参照枠は自動で上書きしません。
