# シェアハウス精算（3人用）

3人のシェアハウスの立て替え・共同予算・精算を記録するアプリ。公開先は TJ の `/sharehouse/`。
画面・部品・計算は、家計簿アプリ WariNote（リポジトリ Dutch-man）のものをコピーして作った。元のアプリには手を入れていない。

## 仕組み

- 画面：Vite + React + Tailwind v4（`npm run build` で `../../public/sharehouse/` に出力）
- データ：Supabase プロジェクト **sharehouse**（東京）。WariNote とは別プロジェクト
  - テーブル・権限・関数は `supabase/schema.sql`（適用済み）
  - 読み取りは RLS で同じ家の3人だけ。書き込みはすべて DB の関数経由
  - 割り勘の端数・締め・最小送金の計算は DB 側が正。画面側（`src/lib/split.ts`）は同じ手順で、DB の結果と照合済み
- 3人で共有するため、このアプリだけはネットが必要（TJ の「スマホ内保存」ルールの例外として了承済み）
  - オフラインでは前回の内容を表示だけする（入力はつながってから）
  - `src/lib/config.ts` のキーは公開用（publishable）。秘密のキーは書かない
  - localStorage のキーはすべて `sharehouse-` で始まる

## 直すとき

```bash
cd sources/sharehouse
npm install
npm test          # 割り勘・残高・予算の計算テスト
npm run build     # 型チェック → public/sharehouse に出力
cd ../.. && node build.mjs
```

## 最初の1回だけ（Supabase の画面）

プロジェクト sharehouse の Authentication で：
- Sign In / Providers → Email → **Confirm email をオフ**（登録してすぐ使えるように）
- URL Configuration → Site URL を `https://tj.botamochi-1154.workers.dev/sharehouse/`、
  Redirect URLs に `https://tj.botamochi-1154.workers.dev/sharehouse/**` を追加（パスワード再設定のメール用）

## 元に戻す

公開前の状態はブランチ `backup/pre-sharehouse`。やめるときは Claude に「シェアハウスアプリを外して」と頼む
（`public/sharehouse/` と `sources/sharehouse/` を消して `node build.mjs`）。
Supabase のプロジェクト sharehouse は、ダッシュボードで一時停止・削除できる。
