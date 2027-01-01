# ポストフロップ ディフェンス

フロップ以降でベットを受けた場面から始まる、FOLD / CALL / RAISE の練習アプリ（全39問）。

- 組み立て: `npm install && npx vite build` で `public/postflop-defense/` に出る。そのあとリポジトリの一番上で `node build.mjs`
- 問題データ: `src/data/spots.ts`（型は `src/data/types.ts`）。`id` は成績と結びつくので変えない
- 保存キー: `postflop-defense-v1`
- 数値はソルバーの計算結果。6人テーブル、100bb、レーキなし。プリフロップのレンジとベットサイズは仮定
- 計算していない数値で問題を足すときは `source: 'estimate'` を付ける。画面に「見積もり」と出る
- `notes.range` は「続ける: …／降りる: …」の形で書くと2段の表になる
