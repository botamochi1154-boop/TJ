# マイアプリ置き場

個人用の小さなアプリを、1つの Cloudflare Workers サイト（静的ファイル。例外は `worker/` だけ＝牌譜ふりかえりが解析結果を読むための中継と、ホールデムの台）にまとめたリポジトリ。
`main` に push すると Cloudflare が自動で公開する。持ち主はスマホで使う。会話は日本語で。

公開URL: https://tj.botamochi-1154.workers.dev/ （各アプリは `/<フォルダ名>/`）

## アプリを追加・修正する手順

1. `public/<英小文字の名前>/` に `index.html` を置く（1アプリ1フォルダ）。
   新規なら `manifest.json` と、192px・512px の PNG アイコン（角丸・透過なし）も作る。書き方は `public/odds/` を参考に。
   React などの組み立てが要るプロジェクトは、ソースを `sources/<名前>/` に置き、`npm install && npx vite build` で `public/<名前>/` に出力する（例: `sources/poker-leak-trainer/`）。直すときはソース側を編集して組み立て直す。
   ホールデムは `sources/holdem/`（画面）と `worker/holdem/`（ルールと台）を編集し、`node sources/holdem/build.mjs` で組み立てる。
2. `node build.mjs` を必ず実行する。`sw.js` とアプリ一覧が作り直される。「注意」が出たら直す。
3. スマホの画面幅で、オフラインでも開けるか確認する。
4. 持ち主が zip を置いて「公開して」と言ったら、それが公開の了承。`main` に push する。
   言われていない変更は、内容を伝えて了承を得てから push する。
5. 公開URLを開いて表示を確認し、**そのアプリのURLを返す**。持ち主に URL を聞かない。

## 守ること

- オフラインで動くこと（みんなで通信して遊ぶホールデムだけは例外）。CDN のスクリプト・CSS・画像は使わず、フォルダ内に置く（Google Fonts だけは可）。
- 保存は `localStorage` か `IndexedDB`。全アプリが同じURLに同居するので、キー名の先頭にアプリ名を付け、`localStorage.clear()` は使わない。
- 既存アプリの保存キー・データ形式・フォルダ名は変えない（変えると記録が消える）。
- `sw.js` と `public/index.html` は自動生成。直すときは `template/` を編集する。
- 公開URLなので、パスワード・APIキー・個人の記録をファイルに書かない。
- `wrangler.jsonc` の `name` は Cloudflare のプロジェクト名と同じにする。
- `wrangler.jsonc` の `migrations` は一度公開したら書き換えない（ホールデムの台が壊れる）。
