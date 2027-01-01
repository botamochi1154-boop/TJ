/* ============================================================
   ルールのエンジン（サーバーとスマホの両方で同じものを使う）
   ============================================================ */
export function engine() {
  const RANKS = '23456789TJQKA', SUITS = 'shdc', SEATS = 8;
  const CAT = ['ハイカード', 'ワンペア', 'ツーペア', 'スリーカード', 'ストレート', 'フラッシュ', 'フルハウス', 'フォーカード', 'ストレートフラッシュ', 'ロイヤルフラッシュ'];

  /* ---------- 乱数と山札 ---------- */
  function rnd(n) { // 0..n-1 をかたよりなく選ぶ
    const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
    do { globalThis.crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  const newDeck = () => { const d = []; for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; };

  /* ---------- 役の判定 ---------- */
  const rv = c => RANKS.indexOf(c[0]) + 2;
  const show = v => ({ 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[v] || String(v));
  function eval5(cs) { // 5枚以下の強さ。数が大きいほど強い
    const v = cs.map(rv).sort((a, b) => b - a), cnt = {};
    v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
    const g = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a), c = g.map(x => cnt[x]);
    const full = cs.length === 5, fl = full && cs.every(x => x[1] === cs[0][1]);
    let st = 0;
    if (full && g.length === 5) {
      if (v[0] - v[4] === 4) st = v[0];
      else if (v.join() === '14,5,4,3,2') st = 5; // A-2-3-4-5 は5が頭
    }
    let cat, k = g;
    if (st && fl) { cat = st === 14 ? 9 : 8; k = [st]; }
    else if (c[0] === 4) cat = 7;
    else if (c[0] === 3 && c[1] === 2) cat = 6;
    else if (fl) cat = 5;
    else if (st) { cat = 4; k = [st]; }
    else if (c[0] === 3) cat = 3;
    else if (c[0] === 2 && c[1] === 2) cat = 2;
    else if (c[0] === 2) cat = 1;
    else cat = 0;
    let s = cat;
    for (let i = 0; i < 5; i++) s = s * 15 + (k[i] || 0);
    return { score: s, cat, k };
  }
  function best(cards) { // 2〜7枚から最強の5枚を選ぶ
    let top = null;
    const pick = (i, cur) => {
      if (cur.length === Math.min(5, cards.length)) {
        const e = eval5(cur);
        if (!top || e.score > top.score) top = { ...e, five: cur.slice() };
        return;
      }
      for (let j = i; j < cards.length; j++) { cur.push(cards[j]); pick(j + 1, cur); cur.pop(); }
    };
    pick(0, []);
    const k = top.k.map(show);
    top.name = CAT[top.cat];
    top.sub = top.cat === 9 ? '' : top.cat === 2 || top.cat === 6 ? k[0] + 'と' + k[1] : k[0] + ([4, 5, 8, 0].includes(top.cat) ? 'が最高' : '');
    return top;
  }

  /* ---------- ゲームの状態 ---------- */
  const newGame = () => ({
    phase: 'lobby', hand: 0, turn: 1, sb: 5, bb: 10, start: 1000, auto: true, hold: false, hu: false,
    players: [], button: -1, sbSeat: -1, bbSeat: -1, board: [], deck: [], cur: 0, minR: 0, toAct: null,
    next: null, reveal: false, result: null, log: [], logN: 0, hist: [],
  });
  const P = (S, id) => S.players.find(p => p.id === id);
  const between = S => S.phase === 'lobby' || S.phase === 'over';
  const active = S => S.players.filter(p => p.chips > 0 && !p.out);
  const alive = S => S.players.filter(p => p.dealt && !p.folded);
  const able = S => alive(S).filter(p => !p.allin);
  const ring = (S, seat) => S.players.slice().sort((a, b) => ((a.seat - seat - 1 + SEATS) % SEATS) - ((b.seat - seat - 1 + SEATS) % SEATS));
  const after = (S, seat, list) => ring(S, seat).find(p => list.includes(p));
  const before = (S, seat, list) => ring(S, seat - 1).reverse().find(p => list.includes(p));
  const inside = (x, a, b) => { const d = (x - a + SEATS) % SEATS; return d > 0 && d < (b - a + SEATS) % SEATS; };
  const say = (S, pid, text, kind) => { S.log.push({ n: ++S.logN, hand: S.hand, pid, text, kind: kind || '' }); if (S.log.length > 60) S.log.shift(); };

  function addPlayer(S, id, name, seat) {
    S.players.push({ id, name, seat, chips: S.start, bought: S.start, cards: [], bet: 0, total: 0, folded: false, dealt: false, allin: false, acted: false, level: 0, out: false, skip: false, last: '' });
    S.players.sort((a, b) => a.seat - b.seat);
    say(S, id, '席についた');
  }

  /* ---------- 1回の始まり：ディーラーとブラインドの移動 ----------
     BBは必ず1人ずつ進む。SBは前回のBBの席、ディーラーは前回のSBの席（デッドボタン方式）。
     抜けた人の席に当たったときは、その回のSBはなし、ディーラーの印は空席に置く。
     2人のときはディーラーがSB。 */
  function seatBlinds(S) {
    const act = active(S);
    let wait = [];
    if (S.bbSeat < 0) {
      const b = act[rnd(act.length)];
      S.button = b.seat;
      S.sbSeat = act.length === 2 ? b.seat : after(S, b.seat, act).seat;
      S.bbSeat = after(S, S.sbSeat, act).seat;
    } else {
      const bb = after(S, S.bbSeat, act).seat;
      const simple = () => { S.sbSeat = before(S, bb, act).seat; S.button = act.length === 2 ? S.sbSeat : before(S, S.sbSeat, act).seat; };
      if (act.length === 2) simple();
      else {
        let sb = S.bbSeat, bt = S.sbSeat;
        if (S.hu || bt === bb || bt === sb) bt = before(S, sb, act).seat;
        wait = act.filter(p => inside(p.seat, bt, sb)); // ディーラーとSBの間に入った人は1回待つ
        if (act.length - wait.length < 3 || bt === bb) { wait = []; simple(); }
        else { S.sbSeat = sb; S.button = bt; }
      }
      S.bbSeat = bb;
    }
    S.hu = act.length === 2;
    return act.filter(p => !wait.includes(p));
  }
  function pay(p, n) {
    n = Math.min(n, p.chips);
    p.chips -= n; p.bet += n; p.total += n;
    if (!p.chips) p.allin = true;
    return n;
  }
  function startHand(S) {
    if (active(S).length < 2) return 'チップのある人が2人必要です';
    for (const p of S.players) {
      Object.assign(p, { cards: [], bet: 0, total: 0, folded: false, dealt: false, allin: false, acted: false, level: 0, last: '', from: p.chips });
      if (!p.chips) p.skip = true;
    }
    S.hand++; S.board = []; S.result = null; S.reveal = false; S.hold = false; S.next = null;
    const inn = seatBlinds(S);
    inn.forEach(p => p.dealt = true);
    S.deck = shuffle(newDeck());
    const order = ring(S, S.button).filter(p => p.dealt);
    for (let i = 0; i < 2; i++) for (const p of order) p.cards.push(S.deck.pop());
    S.phase = 'bet'; S.cur = S.bb; S.minR = S.bb; S.turn++;
    const s = S.players.find(p => p.dealt && p.seat === S.sbSeat), b = S.players.find(p => p.dealt && p.seat === S.bbSeat);
    say(S, null, `第${S.hand}回`, 'hand');
    if (s) { const n = pay(s, S.sb); s.last = 'SB'; say(S, s.id, `SB ${n}`, 'blind'); }
    { const n = pay(b, S.bb); b.last = 'BB'; say(S, b.id, `BB ${n}`, 'blind'); }
    settle(S, S.bbSeat);
    return null;
  }

  /* ---------- 番の計算 ---------- */
  function target(S, p) { // そろえるべき額。動ける相手がいなければ、相手が出した額まででよい
    const o = alive(S).filter(x => x !== p);
    return o.some(x => !x.allin) ? S.cur : Math.min(S.cur, Math.max(0, ...o.map(x => x.bet)));
  }
  const needs = (S, p) => able(S).length > 1 ? !p.acted || p.bet < S.cur : p.bet < target(S, p);
  function settle(S, seat) {
    const al = alive(S);
    if (al.length === 1) return finish(S);
    const need = able(S).filter(p => needs(S, p));
    if (!need.length) return closeStreet(S);
    S.toAct = after(S, seat, need).id;
  }
  function legal(S) {
    if (S.phase !== 'bet') return null;
    const p = P(S, S.toAct), toCall = Math.max(0, Math.min(target(S, p) - p.bet, p.chips)), max = p.bet + p.chips;
    // 最低レイズ額に満たないオールインは、すでに動いた人のレイズの権利を復活させない
    // それ以上受けられる相手がいないときのレイズは意味がないので出さない
    const canRaise = alive(S).some(x => x !== p && !x.allin && x.bet + x.chips > S.cur) && max > S.cur && (!p.acted || S.cur - p.level >= S.minR);
    return { pid: p.id, toCall, canCheck: toCall === 0, canRaise, open: S.cur === 0, bet: p.bet, minTo: Math.min(S.cur + S.minR, max), maxTo: max, canAllin: canRaise || (toCall > 0 && p.chips <= toCall) };
  }
  function act(S, type, to) {
    const L = legal(S), p = P(S, S.toAct);
    if (type === 'allin') {
      if (!L.canAllin) return 'いまはオールインできません';
      if (p.chips <= L.toCall) type = 'call'; else { type = 'raise'; to = L.maxTo; }
    }
    if (type === 'fold') { p.folded = true; p.last = 'フォールド'; }
    else if (type === 'check') { if (!L.canCheck) return 'チェックできません'; p.last = 'チェック'; }
    else if (type === 'call') {
      if (L.canCheck) return 'コールする額がありません';
      const n = pay(p, L.toCall); p.last = (p.allin ? 'オールイン ' : 'コール ') + n;
    } else if (type === 'raise') {
      if (!L.canRaise) return 'いまはレイズできません';
      if (!Number.isSafeInteger(to) || to > L.maxTo || to < L.minTo) return `レイズは${L.minTo}から`;
      S.minR = Math.max(S.minR, to - S.cur); S.cur = to;
      pay(p, to - p.bet);
      p.last = (p.allin ? 'オールイン ' : L.open ? 'ベット ' : 'レイズ ') + to;
    } else return '不明な操作です';
    p.acted = true; p.level = S.cur; S.turn++;
    say(S, p.id, p.last, p.allin ? 'allin' : type);
    settle(S, p.seat);
    return null;
  }

  /* ---------- 賭けの締め切り・サイドポット ---------- */
  function refund(S) { // だれも受けなかった分は本人に戻す
    const d = S.players.filter(p => p.dealt).sort((a, b) => b.bet - a.bet), x = d[0].bet - (d[1] ? d[1].bet : 0);
    if (x > 0) { const p = d[0]; p.bet -= x; p.total -= x; p.chips += x; p.allin = false; if (p.bet > 0 && alive(S).length > 1) say(S, p.id, `${x} 戻し`, 'back'); }
  }
  function pots(S) {
    const all = S.players.filter(p => p.total > 0), al = alive(S), lv = [...new Set(al.map(p => p.total))].filter(x => x > 0).sort((a, b) => a - b), out = [];
    let low = 0;
    for (const t of lv) {
      out.push({ amt: all.reduce((s, p) => s + Math.min(p.total, t) - Math.min(p.total, low), 0), who: al.filter(p => p.total >= t).map(p => p.id) });
      low = t;
    }
    const extra = all.reduce((s, p) => s + Math.max(0, p.total - low), 0);
    if (extra) { if (out.length) out[out.length - 1].amt += extra; else out.push({ amt: extra, who: al.map(p => p.id) }); }
    return out;
  }
  function closeStreet(S) {
    refund(S);
    for (const p of S.players) { p.bet = 0; p.acted = false; p.level = 0; }
    S.cur = 0; S.minR = S.bb; S.toAct = null; S.phase = 'wait';
    S.next = ['flop', 0, 0, 'turn', 'river', 'showdown'][S.board.length];
    if (able(S).length < 2) S.reveal = true; // もう賭けがないので手札を開けて進める
  }
  function advance(S) {
    if (S.phase !== 'wait') return '進められません';
    S.turn++; S.hold = false;
    if (S.next === 'showdown') return finish(S), null;
    const n = S.next === 'flop' ? 3 : 1;
    S.deck.pop(); // 1枚捨てる
    for (let i = 0; i < n; i++) S.board.push(S.deck.pop());
    for (const p of S.players) if (p.dealt && !p.folded && !p.allin) p.last = '';
    say(S, null, { flop: 'フロップ', turn: 'ターン', river: 'リバー' }[S.next], 'street');
    if (able(S).length < 2) S.next = ['', '', '', 'turn', 'river', 'showdown'][S.board.length];
    else { S.phase = 'bet'; S.next = null; settle(S, S.button); }
    return null;
  }
  function finish(S) {
    refund(S);
    const al = alive(S), ps = pots(S), hands = {}, win = {}, show = al.length > 1;
    if (show) { S.reveal = true; for (const p of al) hands[p.id] = best(p.cards.concat(S.board)); }
    const res = ps.map(pt => {
      const top = show ? Math.max(...pt.who.map(id => hands[id].score)) : 0;
      const w = ring(S, S.button).filter(p => pt.who.includes(p.id) && (!show || hands[p.id].score === top));
      const q = Math.floor(pt.amt / w.length), r = pt.amt % w.length; // 端数はディーラーの左どなりから1ずつ
      return { amt: pt.amt, who: pt.who, win: w.map((p, i) => { const n = q + (i < r ? 1 : 0); win[p.id] = (win[p.id] || 0) + n; return { id: p.id, amt: n }; }) };
    });
    for (const id in win) { P(S, id).chips += win[id]; say(S, id, `${win[id]} 獲得` + (show ? `（${hands[id].name}）` : ''), 'win'); }
    S.result = { show, pots: res, win, hands: Object.fromEntries(Object.entries(hands).map(([k, h]) => [k, { name: h.name, sub: h.sub, five: h.five, score: h.score }])) };
    for (const p of S.players) { p.bet = 0; p.total = 0; }
    S.hist.push({ n: S.hand, board: S.board.slice(), win: Object.keys(win).map(id => ({ name: P(S, id).name, amt: win[id], hand: show ? hands[id].name : '' })), rows: S.players.filter(p => p.dealt).map(p => ({ id: p.id, name: p.name, d: p.chips - p.from, chips: p.chips })) });
    if (S.hist.length > 300) S.hist.shift();
    S.cur = 0; S.toAct = null; S.next = null; S.phase = 'over'; S.deck = [];
  }

  /* ---------- 自動で進めるまでの時間（ミリ秒）。null は手動 ---------- */
  function delay(S) {
    if (!S.auto || S.hold) return null;
    if (S.phase === 'wait') return S.reveal ? 3000 : 2200;
    if (S.phase !== 'over' || active(S).length < 2 || S.players.some(p => !p.chips && !p.skip && !p.out)) return null;
    return S.result.show ? 9000 : 5000;
  }

  /* ---------- 操作の受付。who = {pid, host} ---------- */
  const newTable = () => ({ S: newGame(), undo: [] });
  const amtOK = n => Number.isSafeInteger(n) && n > 0 && n <= 1e7;
  function apply(T, who, m) {
    const S = T.S, host = !!who.host, me = who.pid, snap = JSON.stringify({ ...S, log: [], hist: S.hist.length ? S.hist[S.hist.length - 1].n : 0 });
    const keep = e => { if (e == null) { T.undo.push(snap); if (T.undo.length > 40) T.undo.shift(); } return e; };
    const noHost = '親だけができます', noMid = '回の合間にだけできます';
    if (!m || typeof m !== 'object') return '不明な操作です';
    switch (m.op) {
      case 'act':
        if (S.phase !== 'bet') return 'いまは賭けの時間ではありません';
        if (m.turn !== S.turn) return 'もう進んでいます';
        if (me !== S.toAct && !(host && m.for === S.toAct)) return 'あなたの番ではありません';
        return keep(act(S, m.type, m.to));
      case 'next':
        if (!host) return noHost;
        if (m.turn !== S.turn) return 'もう進んでいます';
        return S.phase === 'wait' ? advance(S) : between(S) ? keep(startHand(S)) : 'まだ賭けの途中です';
      case 'undo': {
        if (!host) return noHost;
        if (m.turn !== S.turn) return 'もう進んでいます';
        if (!T.undo.length) return '戻せる操作がありません';
        const O = JSON.parse(T.undo.pop());
        const last = O.hist; O.hist = S.hist.filter(h => h.n <= last);
        // 途中で席についた人、名前、自動の設定はいまのものを残す
        for (const p of S.players) { const o = P(O, p.id); if (o) { o.name = p.name; o.out = p.out; } else O.players.push({ ...p, cards: [], dealt: false }); }
        O.players.sort((a, b) => a.seat - b.seat);
        if (O.board.length < S.board.length || O.hand < S.hand) shuffle(O.deck); // 見えた場札は切り直す
        O.auto = S.auto; O.hold = O.phase !== 'bet'; O.turn = S.turn + 1; O.log = S.log; O.logN = S.logN;
        T.S = O; say(O, me, '1つ戻した', 'sys');
        return null;
      }
      case 'auto': if (!host) return noHost; S.auto = !!m.on; S.hold = false; return null;
      case 'out': {
        const p = P(S, m.pid); if (!p || (!host && m.pid !== me)) return 'できません';
        p.out = !!m.on; say(S, p.id, p.out ? '休み' : 'もどった', 'sys'); return null;
      }
      case 'blinds':
        if (!host) return noHost; if (!between(S)) return noMid;
        if (!amtOK(m.sb) || !amtOK(m.bb) || m.sb > m.bb) return 'SBはBB以下の整数にしてください';
        S.sb = m.sb; S.bb = m.bb; say(S, null, `ブラインド ${m.sb}/${m.bb}`, 'sys'); return keep(null);
      case 'start':
        if (!host) return noHost; if (S.phase !== 'lobby') return 'はじめる前だけ変えられます';
        if (!amtOK(m.chips)) return '1以上の整数にしてください';
        S.start = m.chips; for (const p of S.players) p.chips = p.bought = m.chips; return null;
      case 'add': {
        if (!host) return noHost; if (!between(S)) return noMid;
        const p = P(S, m.pid); if (!p || !amtOK(m.amt)) return '1以上の整数にしてください';
        p.chips += m.amt; p.bought += m.amt; p.skip = false; S.turn++; say(S, p.id, `チップ追加 ${m.amt}`, 'sys'); return keep(null);
      }
      case 'give': {
        if (!between(S)) return noMid; if (!host && m.from !== me) return noHost;
        const a = P(S, m.from), b = P(S, m.to); if (!a || !b || a === b) return '相手を選んでください';
        if (!amtOK(m.amt) || m.amt > a.chips) return `渡せるのは${a.chips}まで`;
        a.chips -= m.amt; a.bought -= m.amt; b.chips += m.amt; b.bought += m.amt; b.skip = false; S.turn++;
        say(S, a.id, `${b.name}へ ${m.amt} 渡した`, 'sys'); return keep(null);
      }
      case 'kick': {
        if (!host) return noHost; if (!between(S)) return noMid;
        const p = P(S, m.pid); if (!p) return 'いません';
        say(S, null, `${p.name}が席を立った`, 'sys'); S.players = S.players.filter(x => x !== p); T.undo = []; return null;
      }
      case 'rename': {
        const p = P(S, m.pid), n = cleanName(m.name); if (!p || (!host && m.pid !== me) || !n) return 'できません';
        p.name = n; return null;
      }
    }
    return '不明な操作です';
  }
  const cleanName = s => [...String(s == null ? '' : s).replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\ufeff]/g, '').trim()].slice(0, 8).join('');

  /* ---------- 1台のスマホに送る内容。ほかの人の手札は、公開するまで入れない ---------- */
  function view(T, pid) {
    const S = T.S, me = P(S, pid), tot = S.players.reduce((s, p) => s + p.total, 0), ps = S.phase === 'wait' ? pots(S) : [];
    let order = [];
    if (S.phase === 'bet') { const need = able(S).filter(p => needs(S, p)); order = ring(S, P(S, S.toAct).seat - 1).filter(p => need.includes(p)).map(p => p.id); }
    return {
      phase: S.phase, next: S.next, hand: S.hand, turn: S.turn, sb: S.sb, bb: S.bb, start: S.start, auto: S.auto, hold: S.hold,
      button: S.hand ? S.button : -1, sbSeat: S.sbSeat, bbSeat: S.bbSeat, board: S.board, pot: tot, pots: ps.map(p => p.amt), cur: S.cur,
      toAct: S.toAct, order, legal: legal(S), result: S.result, log: S.log.slice(-12), rounds: S.hist.length, reveal: S.reveal,
      canUndo: T.undo.length > 0, canNext: S.phase === 'wait' || (between(S) && active(S).length > 1), bust: S.players.filter(p => !p.chips && !p.skip && !p.out && between(S)).map(p => p.id),
      players: S.players.map(p => ({ id: p.id, name: p.name, seat: p.seat, chips: p.chips, bet: p.bet, dealt: p.dealt, folded: p.folded, allin: p.allin, out: p.out, last: p.last, bought: p.bought, cards: S.reveal && p.dealt && !p.folded ? p.cards : null })),
      me: me ? { id: me.id, cards: me.dealt ? me.cards : [] } : null,
    };
  }
  return { RANKS, SUITS, SEATS, CAT, rnd, shuffle, newDeck, best, eval5, newTable, newGame, addPlayer, startHand, advance, act, legal, pots, active, between, delay, apply, view, cleanName, rv, show, P };
}
