# マイアプリ

スマホのホーム画面に追加して、オフラインでも使える自分用アプリ集。

公開URL: https://tj.botamochi-1154.workers.dev/

- アプリの追加・修正は、Claude に「TJ リポジトリに入れて」と頼む（手順は `CLAUDE.md`）
- `main` に push すると Cloudflare が自動で公開する

## 最初の1回だけ：Cloudflare とつなぐ

1. Cloudflare の **Workers & Pages** → **Create application** → **GitHub** → このリポジトリを選ぶ
2. Project name は `tj`、Build command は空、Deploy command は `npx wrangler deploy` のまま **Save and Deploy**
