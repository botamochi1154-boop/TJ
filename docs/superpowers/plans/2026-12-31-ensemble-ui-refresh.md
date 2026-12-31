# Ensemble UI 作り直し Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 承認済みの設計（文字4段階・角丸の箱にまとめた行・ホームと精算画面の整理）を、今の作りのまま入れる。

**Architecture:** 共通の `ListGroup` / `ListRow` を作り、ホームの「やること」と精算画面の折りたたみをそれで組み直す。文字の大きさ・太さは既存クラスの置き換えでそろえる。DB・ルート・保存キーは触らない。

**Tech Stack:** React 19 + Vite + Tailwind v4（sources/sharehouse）、Playwright（Chrome / WebKit）の撮影ハーネス `/home/claude/shots/shoot-i18n.mjs`。

**Spec:** `docs/superpowers/specs/2026-12-31-ensemble-ui-refresh-design.md`

## Global Constraints
- 文字：残高 28 / 見出し 18 / 本文 14 / 補足 12。太字は見出しと金額だけ（行タイトルは semibold）。
- 一覧は「角丸の箱にまとめた行」：左にアイコン or アバター・中央に2行・右に金額かボタン。
- 保存キー・データ形式・フォルダ名・ルート・DB は変えない。ヘッダーの JP¥/FR€ 切替は残す。
- 金額・日付は改行しない部品（`Money` / `nw()`）。
- 文言を足したら `i18n-fr.ts` に訳を入れ、`node scripts/check-i18n.mjs` が「訳がない」0件。
- 公開前に `node build.mjs`（「注意」0件）。

## Review Focus
1. 前の月の記録がないとき、残高カードに「精算する」を出さない（今月分だけなら出ない）。→ Task 3 のハーネス確認（default データ＝今月分のみでは出ない、LIVE=open＝11月分ありで出る）。
2. 「やること」が0件なら箱ごと出さない。→ Task 3（SETTLED データで「やること」見出しがない）。
3. 「この月はなし」は固定費から開いた新規入力だけ（編集・通常の新規には出ない）。→ Task 4（`#/new` に出ない、`#/new?rec=…&m=…` に出る）。
4. 削除・取り消しが0件なら折りたたみ行も出さない。→ Task 5（EMPTY データで行がない）。
5. iPhone（WebKit）で金額・日付が途中で改行されない。→ Task 6（WebKit 全画面で「数字の途中で改行」0件）。

---

### Task 1: 共通の行と箱

**Files:**
- Create: `sources/sharehouse/src/components/list.tsx`

**Interfaces:**
- Produces:
  - `ListGroup({ title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }): JSX.Element` — 見出し（`SectionTitle` と同じ見た目）＋角丸の箱、子どうしの間に区切り線。子が空なら何も出さない。
  - `ListRow({ leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; onClick?: () => void; className?: string }): JSX.Element` — 行。`onClick` があれば行全体がボタン（trailing にボタンがあるときは本文部分だけをボタンにする）。title 14px semibold、subtitle 12px muted、最小の高さ 56px、左右 16px。

- [ ] Step 1: `list.tsx` を実装し、`npx tsc --noEmit` が通る。
- [ ] Step 2: commit はほかのタスクとまとめず、この段階では行わない（公開は Task 6 で1回）。

### Task 2: 文字の大きさ・太さをそろえる

**Files:**
- Modify: `src/components/bits.tsx`（`SectionTitle` を 13px semibold muted に）、`src/components/rows.tsx`、`src/pages/home.tsx`、`src/pages/settle.tsx`、`src/pages/recurring.tsx`、`src/pages/budget.tsx`、`src/pages/expenses.tsx`

- [ ] Step 1: 行タイトル・カード見出しの `font-bold` を `font-semibold` に（金額・ページ見出し・残高は bold のまま）。`text-[13.5px]` は 14 か 13 に寄せる。
- [ ] Step 2: `grep -rn "text-\[1[56]px\]\|text-\[13.5px\]\|text-\[12.5px\]" src` の結果を見て、本文 14 / 補足 12 / 金額 15 のどれかに寄せる（ボタン内・入力欄は除く）。
- [ ] Step 3: `npx tsc --noEmit`、Chrome の ja ハーネスで「はみ出し」0件。

### Task 3: ホーム

**Files:**
- Modify: `src/pages/home.tsx`、`src/pages/recurring.tsx`

**Interfaces:**
- Consumes: Task 1 の `ListGroup` / `ListRow`
- Produces: `recurring.tsx` の `PendingInputCard` を `PendingInputRows({ items, emphasize }): JSX.Element[]`（グループごとに1つの `ListRow`、trailing は「入力」ボタンだけ）に置き換え。

- [ ] Step 1: ハーネスに確認を足す（Task 6 の CHECK 機能を先に作る）：`home` で、LIVE=open のとき残高カード内に「精算する」ボタンがある／「から未精算」の文字がない。default データのとき「精算する」ボタンがない。SETTLED のとき「やること」の見出しがない。
- [ ] Step 2: 実行して失敗を確認（今は別カードに出ている）。
- [ ] Step 3: `MyBalance` に `settle?: boolean` を足し、true なら金額の右（狭ければ下）に `size="sm"` の「精算する」（`navigate("/settle")`）。別カードの `TodoCard` と `settleSuggest` のカードを削除。
- [ ] Step 4: 「やること」を `ListGroup` 1つにまとめる。支払いの行は leading=アバター、title=「{name}から受け取る」/「{name}に払う」、subtitle=`Money dual`、trailing=「受け取った」/「払った」（先頭だけ primary）。相手が「払った」にしたときは subtitle の後ろに「払ったと連絡あり」の小さな札。
- [ ] Step 5: 「返済を記録」「固定費」を横並びの小さなボタン2つ（高さ 44px、2列、狭い画面でも2列）。
- [ ] Step 6: はじめての人向け（`GettingStarted`）の extra も同じ `ListGroup` の行で出す。
- [ ] Step 7: Step 1 の確認が通る。

### Task 4: 入力画面の「この月はなし」

**Files:**
- Modify: `src/pages/expense-form.tsx`

- [ ] Step 1: ハーネスに確認を足す：`#/new?rec=<R2>&m=<今月-01>` に「この月はなし」ボタンがある、`#/new` にはない。
- [ ] Step 2: 失敗を確認。
- [ ] Step 3: `rec && recMonth && !existing` のとき、保存バーの上に ghost の「この月はなし」。押すと `call("skip_recurring", { p_id: rec.id, p_month: recMonth })` → `toast.success(t("{title}（{month}分）はなしにしました"), { run: unskip })` → `navigate("/")`。オフラインでは押せない。
- [ ] Step 4: 確認が通る。

### Task 5: 精算画面

**Files:**
- Modify: `src/pages/settle.tsx`

- [ ] Step 1: ハーネスに確認を足す：default データの `settle` で「パン屋」が見えない／「削除・取り消し」の行（件数つき）がある。押すと「パン屋」が見える。EMPTY データでその行がない。精算回が0件のとき「まだありません」がない。
- [ ] Step 2: 失敗を確認。
- [ ] Step 3: 「これまでの精算」は0件なら見出しごと出さない。削除・取り消しは最後に `ListRow`（title「削除・取り消し」、trailing「{n}件 ›」）1行。押すと今の一覧を開く（開いた状態は画面内の state だけ）。
- [ ] Step 4: 確認が通る。

### Task 6: 確認と公開

**Files:**
- Modify: `/home/claude/shots/shoot-i18n.mjs`（CHECK：撮影名ごとの確認関数。失敗は `errors` に入れる）

- [ ] Step 1: `npm test`、`npx tsc --noEmit`、`node scripts/check-i18n.mjs`（訳がない 0件）。
- [ ] Step 2: Chrome（AXE=1）と WebKit で ja / fr、default・LIVE=open・LIVE=closed・SOLO・EMPTY・SETTLED を撮影。「はみ出し」「数字の途中で改行」「日本語が残っている」0件、axe 0件。
- [ ] Step 3: 320px の画像を見て、文字の段階と行の形が設計どおりか目で確認。
- [ ] Step 4: `node build.mjs` → commit → `git push origin HEAD:main` → 公開版の js ハッシュ一致 → `live-check.mjs` で errors 0。
