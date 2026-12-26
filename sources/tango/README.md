# 仏単292

`npm install` → `npm run dev` で起動、`npm run build` で `public/tango/` に出力。そのあとリポジトリ直下で `node build.mjs` を実行する。

- `src/logic/srs.ts` SM-2 の計算
- `src/logic/engine.ts` 今日の出題の組み立て・記録
- `src/logic/deck.ts` 単語データの読み込み（JSON / CSV）
- `src/logic/judge.ts` 入力の採点・違う文字の検出
- `src/logic/words.json` 最初から入っている292語
- 保存先は localStorage の `tango-srs-v1`
