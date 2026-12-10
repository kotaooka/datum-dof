# CLAUDE.md

データム自由度ビューア（datum-dof）。データムが部品の6自由度をどう止めるか、位置度・面の輪郭度の公差域がどう決まるかを、three.js の3Dの図で学ぶ Web ツール。QC Workbench に載せている。機能は README.md、仕様は SPEC.md、ファイル構成は docs/development.md。

## 作業ルール
- 作業の進め方・確かめ方・Issue・コミットの規則は app-dev-workflow スキルに従う。ここにはこのリポジトリ固有のことだけを書く。
- 画面・README の色・字体・文言・配置は kotaooka/qc-workbench の `DESIGN.md` に従う（qc-workbench-new-tool スキル）。
- README は使う人向け、開発の手順は `docs/development.md`。

## push する前に（CI と同じ確認。すべて通るまで push しない）
```
node tests/test.mjs
python tests/e2e.py
python scripts/check-leaks.py .
```
- 画面の文・README を変えたら英語版も直す：`i18n/en.json` に訳を足して `node tools/make-en.js`、`node tools/check-en.js`（Playwright）を通し、`README.en.md` を `README.md` と同じ内容にする（docs/development.md の「英語版」）。`en/index.html`・`en/manifest.webmanifest`・`js/i18n-en.js` は生成物なので手で直さない。
- `tests/e2e.py` は Python 3.11 以上と Playwright（`pip install playwright` と `python -m playwright install chromium`）。Windows のコンソールでは `$env:PYTHONIOENCODING = "utf-8"` を先に設定すると日本語が化けない。
- push の前に、qc-workbench-new-tool スキルの「push の前の確認」（`references/verify.md`）を行う。このリポジトリでは版番号が `sw.js` ではなく `version.js` にある（`sw.js` が `importScripts` で読み、キャッシュ名に使う）。公開ファイルを変えたら `version.js` を上げ、新しい公開ファイルは `sw.js` の `ASSETS` に足す。
- 説明文・自由度の表・期待値を変えたときは、規格の照合（qc-workbench-new-tool の `references/standard-checker.md`）を別のエージェントに任せる。

## three.js
- `js/vendor/three.min.js` は `node tools/vendor_three.mjs` で作る（`js/scene.js` の `THREE.xxx` を数えて、使うものだけを esbuild でまとめる）。手で直さない。`scene.js` で新しい three.js の部品を使ったら作り直してコミットする。
- 版は `tools/vendor_three.mjs` の `THREE_VERSION`。上げたら `js/vendor/three.LICENSE.txt` も同じ版のものにする。

## コミット
- 作者・コミッタは `kotaooka <115392256+kotaooka@users.noreply.github.com>`。コミット前に次を実行する。
  ```
  git config user.name "kotaooka"
  git config user.email "115392256+kotaooka@users.noreply.github.com"
  ```

## リリース
- `version.js` の版番号を上げた PR を main にマージすると、`.github/workflows/release.yml` がタグと Release を作る。Claude はタグを作らない。
- GitHub Pages は main のルートを公開している。
