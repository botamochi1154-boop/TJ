# 弱点矯正ポーカートレーナー（leak-suits）

6-Max・100bb の4つの弱点を鍛えるトレーナー。公開先は `/leak-suits/`。

- `src/core.js` 計算エンジンと全47問のデータ
- `src/main.js` 画面（React + htm）、`src/style.css` 見た目（Tailwind v4）
- 直したら `npm install && npm run build`、続けてリポジトリ直下で `node build.mjs`
- `npm run build` は、最初に全問の整合性（カード重複・ポット・役・勝率）を検証する
- 保存キーは `leak-suits.v1` と `leak-suits.v1.run`。名前と形式は変えない
- 最善手は一般的な戦略と想定レンジに基づく目安で、ソルバーの出力ではない
