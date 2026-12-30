# シェアハウス精算

シェアハウスや、いっしょに暮らすグループ（最大20人、1人で複数グループ可）の立て替え・毎月の固定費・共同予算・精算を記録するアプリ。公開先は TJ の `/sharehouse/`。
旅行の割り勘（WariNote）と違い、家賃や光熱費のような毎月の固定費と、誰かの立て替えをあとで返すことが多い「生活」向け。
画面・部品・計算は、家計簿アプリ WariNote（リポジトリ Dutch-man）のものをコピーして作った。元のアプリには手を入れていない。

## 仕組み

- 画面：Vite + React + Tailwind v4（`npm run build` で `../../public/sharehouse/` に出力）
- データ：Supabase プロジェクト **sharehouse**（東京）。WariNote とは別プロジェクト
  - テーブル・権限・関数は `supabase/schema.sql`（最初の形）と `supabase/migrations/`（その後の変更）。どちらも適用済み
  - 読み取りは RLS で同じ家の3人だけ。書き込みはすべて DB の関数経由
  - 割り勘の端数は DB 側が正。画面側（`src/lib/split.ts`）は同じ手順で、DB の結果と照合済み
  - 締めは、画面側で最小回数の送金案（15人までは厳密に最小）を作り、DB が「全員の差額が0になるか・回数が人数−1以下か」を検証して保存
  - 毎月の固定費は、誰かがアプリを開いたときに支払日を過ぎた分を DB 関数 `run_recurring` が記録（何度呼んでも二重にならない）。金額が毎月変わるものはホームに「入力待ち」で出る
  - 返金（メンバー間の直接の送金）は `expenses.kind = 'transfer'` として記録し、未精算の残高からすぐ差し引く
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

## アカウント（メールは使わない）

Supabase の標準メールはプロジェクトのチームメンバーにしか届かないので、確認メールや再設定メールには頼らない。
管理画面での設定は不要。

- 登録：Edge Function `account`（`supabase/functions/account/index.ts`、適用済み）が、公式の管理APIで確認済みのアカウントを作り、そのままログインする
- パスワードを忘れたとき：家のほかのメンバーが「設定 → メンバー → 再設定コード」で6桁のコード（30分・1回限り・5回間違えると無効）を出し、本人がログイン画面の「パスワードを忘れたとき」で決め直す
- 登録の連打よけ：1時間に20人まで

## 元に戻す

公開前の状態はブランチ `backup/pre-sharehouse`。やめるときは Claude に「シェアハウスアプリを外して」と頼む
（`public/sharehouse/` と `sources/sharehouse/` を消して `node build.mjs`）。
Supabase のプロジェクト sharehouse は、ダッシュボードで一時停止・削除できる。
