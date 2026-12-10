# 開発者向け情報（datum-dof）

利用者向けの説明は [README.md](../README.md) にあります。仕様は [SPEC.md](../SPEC.md)。

## ファイル構成

```
index.html               画面（スタイルを含む）。日本語版の元
en/index.html            英語版の画面。tools/make-en.js で index.html と i18n/en.json から作る（手で直さない）
i18n/en.json             訳の辞書（日本語の文 → 英語の文）。HTML の文も JS の文もここに集める
version.js               版番号（self.VERSION）。sw.js が読み、キャッシュ名に使う。release workflow もここから読む
js/app.js                画面処理（章と手順、6自由度の表、公差記入枠、表示切替）。画面に出る文はすべて t() で囲む
js/i18n.js               t('日本語の文', 値…)。<html lang="en"> のときだけ i18n-en.js の辞書で置き換え、{0} に値を差し込む
js/i18n-en.js            英語の辞書（window.I18N_EN）。tools/make-en.js で作る（手で直さない）
js/steps.js              章・手順の説明文と、手順ごとの部品・データムの組（SETS）・公差域（ZONES）
js/dof.js                各データムが止める自由度の計算（constrain）と、公差域の自由度（zoneConstrain）。Node でも読める
js/models.js             部品の寸法・姿勢・接触点、データムターゲットの章の倒れる線と角度（tipOf）・がたつく角度（rockOf）・安定の判定（stability）、位置度の実際の軸の位置（actualAt）と判定（axisDeviation）、順番を変える章の高さ（probeHeight）
js/scene.js              three.js の3Dの図（部品・実用データム形体・公差域・矢印・寸法）
js/vendor/three.min.js   three.js から使う部品だけをまとめたもの（tools/vendor_three.mjs で作る）
sw.js                    オフライン用のキャッシュ処理（Service Worker）
manifest.webmanifest     アプリとして追加するための設定
en/manifest.webmanifest  英語版をアプリとして追加するための設定。tools/make-en.js が manifest.webmanifest と i18n/en.json から作る（手で直さない）
icons/                   アプリアイコン（icon.svg から tools/make_icons.py で作る）
og.png・og-en.png        SNS 共有用の画像（tools/make_og.py、英語版は --en で作る）
README.en.md             英語の README（README.md と同じ内容にする）
docs/screenshots/        README 用のスクリーンショット（tools/screenshots.py で撮る。英語版は en-*.png）
design/                  最初のデザイン案とアイコン案
tests/test.mjs           自由度の計算・説明文・寸法の整合と、英語版のテスト（Node）
tests/e2e.py             ブラウザでの全手順の確認（Playwright）
tools/make-en.js         英語版の en/index.html・en/manifest.webmanifest・js/i18n-en.js を作る。訳の無い文があると終了コード 1
tools/i18n-scan.js       JS の文字列から日本語を含むものを集める（テストが使う）
tools/check-en.js        日本語版と英語版を Playwright で開き、全手順の表示の一致と、英語版に日本語が残らないことを確かめる
scripts/check-leaks.py   秘密情報・個人情報の漏れの検査
```

## 座標と記号

- y が上向き。回転は x 軸まわりを u、y 軸まわりを v、z 軸まわりを w（ASME Y14.5 の記号）
- 寸法は mm。部品の姿勢は `{ p: [x, y, z], r: [u, v, w]（度） }` で、回転は x → y → z の順に掛ける（three.js の Euler の順序 `ZYX`）

## コードの根拠（規格・資料）

| 内容 | 場所 | よりどころ | 状態 |
|---|---|---|---|
| 6自由度の記号 x・y・z と u・v・w、3-2-1 の接触の点数 | `js/dof.js`・`js/steps.js` | ASME Y14.5-2018 の datum reference frame の章（自由度の図） | 箇条・図の番号は原文で未確認 |
| 平面・円筒の軸が止める自由度、データムの順番 | `js/dof.js` の `candidates` | JIS B 0022・ISO 5459・ASME Y14.5 の三平面データム系の説明 | 箇条の番号は原文で未確認 |
| 実用データム形体（外径は外接する最小の円筒、穴は内接する最大の円筒） | `js/steps.js`（円筒の軸・面と2つの穴の章） | JIS B 0022 の実用データム形体の定義 | 箇条の番号は原文で未確認 |
| 公差域の形と「関係なし」の向き | `js/steps.js` の `ZONES.relevant` | ISO 17450-1・ISO 5459 の不変クラス（円筒：軸の向きの並進と軸まわりの回転、押し出し面：その向きの並進）。輪郭度の面は円の一部で両端があるため、円弧の中心まわりの回転は関係するものとした（このツールの判断） | 不変クラスの表は原文で未確認 |
| 位置度の公差域（真位置にあり A に直角な直径 φ0.2 の円筒、RFS）、穴の軸の全体（まっすぐなら両端）が中にあれば合格（境界を含む ≦）、ずれは真位置からの最大の半径方向のずれの2倍（直径）で表す | `js/models.js` の `actualAt`・`axisDeviation`、`js/steps.js`（穴の位置度の章） | JIS B 0021・ISO 1101 の位置度、ASME Y14.5 の position の章。対象の形体は規格では導出した中心線（ISO）または内接する最大の円筒の軸（ASME の RFS）で、このツールでは「穴の軸」と簡単に書いている | 箇条・図の番号は原文で未確認 |
| データムターゲット（点を「×」、データムターゲット記入枠は丸を横線で分け、下半分にデータムの文字と番号）、第1・第2・第3データムの点の数 3・2・1 | `js/steps.js`（データムターゲットの章）・`js/scene.js` の `targetSim` | JIS B 0022 のデータムターゲット、ISO 5459、ASME Y14.5 の datum target | 箇条・図の番号は原文で未確認 |
| 点で支えた部品が倒れるかどうか（重心の真下が点を結んだ形の内側か）、点はできるだけ離して置く | `js/models.js` の `tipOf`・`rockOf` | 規格の規定ではなく、力のつり合いと治具の位置決めの実務の考え方（3-2-1 の位置決め） | ― |
| データムの無い輪郭度は形状公差、データム付きは姿勢・位置も規制 | `js/steps.js`（面の輪郭度の章） | JIS B 0021・ISO 1101 | 箇条の番号は原文で未確認 |
| 線の輪郭度の公差域（断面ごとの、直径 t の円の2本の包絡線の間）、断面どうしは独立 | `js/models.js` の `profileDev`、`js/steps.js`（線の輪郭度の章） | JIS B 0021:1998 の線の輪郭度、ISO 1660:2017、ISO 1101:2017 の 4.8（データムの無い輪郭度は形状だけ）。公差域の「関係なし」の向き（線の輪郭度：y・u・w、面の輪郭度：y）は上の不変クラスの考え方による | 箇条番号は原文で未確認 |
| 交差平面指示（∥ A）は ISO で必要、JIS B 0021:1998 には無い | `js/app.js` の `fcf`、`js/steps.js` | ISO 1101:2012 から、ISO 1660:2017 の規則 B（5.2.2）。JIS B 0021:1998 は最新版（2023年に確認） | 規則 B の本文は原文で未確認 |
| 外形線への指示線は線でなく面を指す、全周の輪郭度の CZ など、稜線を線の輪郭度の対象にできること | `js/steps.js`（線の輪郭度の章） | ISO 1101:2017 の6章・JIS B 0021 の7（指示線）、ISO 1101:2017 の全周、ISO 1660（面の上の指定した線）。稜線は隣の2つの面を面の輪郭度で規制するのが実務の考え方 | 稜線について JIS の規定は無い |
| 過剰拘束（同じ自由度を2つの形体で止める）と、2つ穴の位置決めでの丸ピンと削りピン | `js/models.js` の `pinFit`・`OVER`、`js/steps.js`（過剰拘束の章） | 規格の規定ではなく、治具の位置決めの実務の考え方（3-2-1 の位置決め、丸ピンと削りピン） | ― |

`tests/test.mjs` の公差域の期待値（関係しない自由度）は、上の不変クラスの説明から書いたもので、`ZONES.relevant` と同じ考えから来ている。原文で不変クラスを確かめたら、この表の状態を直す。

## 手順を足すとき

1. `js/steps.js` の `CHAPTERS` に手順を足す（`model`・`set`・`k`、公差域の章は `zone`）
2. 新しい部品なら `js/models.js` に寸法・姿勢（`poses[k]`）・実用データム形体（`sims`）を足し、`js/scene.js` の `partGeometry` に形を足す
3. `tests/test.mjs` と `tests/e2e.py` の期待値を、規格・教科書の説明から足す（自分で計算した値を期待値にしない）
4. 説明文・章の名前など画面の文を足したら、`i18n/en.json` に英語の訳を足し、`node tools/make-en.js` を実行する（下の「英語版」）
5. `version.js` を上げる

## テスト

```
node tests/test.mjs     # 不一致があれば終了コード 1
python tests/e2e.py     # Python 3.11 以上、pip install playwright と python -m playwright install chromium
```

- `tests/test.mjs`：各章の止まる自由度（3-2-1、4-1-1、順番の入れ替え、公差域、データムターゲット点）、データムターゲットの章の倒れる・がたつく角度、順番を変える章の高さ（H cos 4° + D sin 4°）、位置度の例の合否と実際の軸の両端の位置、説明文の倍率・数と図の値の一致
- `tests/e2e.py`：全手順の6自由度の表、前へ／次へ、高さの表示、データムターゲットの章の倒れる・がたつく動き、位置度の判定と図（穴の位置・両端の点・ずれの表示）、図の動きで止まった向きに動かないこと、図が自分で動き続けることと「止める／動かす」、スマホ幅、表示切替、オフライン、WebGL が無いときの表示。ヘッドレスの Chromium では SwiftShader で WebGL を描く

## 英語版

- 英語版は `en/`（`https://kotaooka.github.io/datum-dof/en/`）。日本語版の `index.html` と `js/` が元で、英語版の `en/index.html` は生成する。訳は `i18n/en.json` の1つの辞書に集める（キーは画面に出る日本語の文そのもの。`{0}` などの差し込みと HTML のタグは訳でも同じにする）
- `js/steps.js` の章の名前・題・説明文は日本語のまま書き、`js/app.js` が表示するときに `t()` で訳す。`js/scene.js` の図のラベルも `t()` で囲む
- 見た目と言葉づかいの規則は kotaooka/qc-workbench の `DESIGN.md` 6 章（用語は 6.6、規格の書き方は 6.8 の datum-dof の行：`JIS B 0022`・`JIS B 0021` は ISO を並べない）
- 手順：
  1. 日本語版の文を変えたら、`i18n/en.json` に訳を足して `node tools/make-en.js`
  2. `node tests/test.mjs`（英語版のテストを含む）と `node tools/check-en.js`（Playwright。`NODE_PATH` に playwright のある node_modules を指定）
  3. 見た目か文を変えたら、`python tools/screenshots.py FONT_DIR`（日本語版と英語版の両方を撮る）と `python tools/make_og.py --en`
  4. `README.md` を変えたら `README.en.md` も同じ内容にする

## ツールの使い方

### `tools/vendor_three.mjs`

```
node tools/vendor_three.mjs
```

- 一時フォルダに three.js と esbuild を入れ、`js/scene.js` で使っている `THREE.xxx` だけを 1 ファイルにまとめて `js/vendor/three.min.js` に書く。版はファイルの先頭の定数

### `tools/screenshots.py`

```
pip install playwright && python -m playwright install chromium
npm pack @fontsource/biz-udpgothic @fontsource/ibm-plex-mono  → 展開した 2 つのフォルダを 1 つのフォルダ（FONT_DIR）に置く
python tools/screenshots.py FONT_DIR
```

- 画面と同じ字体で撮るため、Google Fonts への要求を FONT_DIR のフォントで返し、読み込めたことを確かめてから撮る
- ファイルの先頭（サーバー・字体の差し替え）は QC Workbench の全ツールで共通（qc-workbench-new-tool の `references/images.md`）

### `tools/make_og.py`

- SNS 共有用の画像 og.png（1200×630）を作る。Pillow と BIZ UDPゴシックの TTF（Windows に入っていれば指定不要）

```
python tools/make_og.py [TTF のフォルダ]        # og.png
python tools/make_og.py --en [TTF のフォルダ]   # og-en.png
```

### `tools/make_icons.py`

- `icons/icon.svg` から 192・512・マスカブル 512・apple-touch-icon の PNG を作る（Playwright）

## 公開

- GitHub Pages は main ブランチのルートを公開している
- `version.js` を上げた PR を main にマージすると、`.github/workflows/release.yml` がタグと Release を作る
