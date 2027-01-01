// みんなのスマホで遊ぶホールデムの「台」。1つの台＝1つの Durable Object。
// 判定・配札・配当はすべてここで行い、スマホには本人に見せてよい内容だけを送る。
import { DurableObject } from 'cloudflare:workers';
import { engine } from './engine.js';

const E = engine(), KEEP = 3 * 864e5; // 使われない台は3日で消す
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const key = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const isGuest = g => typeof g === 'string' && /^[0-9a-f]{32}$/.test(g);

/** /holdem/api/ 以下の受付 */
export async function holdem(req, env) {
  const u = new URL(req.url), p = u.pathname.slice('/holdem/api/'.length);
  const stub = c => typeof c === 'string' && /^[A-Z0-9]{6}$/.test(c = c.toUpperCase()) ? env.HOLDEM.get(env.HOLDEM.idFromName(c)) : null;
  if (p === 'ws') {
    const s = stub(u.searchParams.get('room'));
    return s && req.headers.get('upgrade') === 'websocket' ? s.fetch(req) : json({ err: '不明な操作です' }, 400);
  }
  if (req.method !== 'POST' || !/^application\/json/.test(req.headers.get('content-type') || '')) return json({ err: 'ありません' }, 404);
  if (p === 'new') {
    for (let i = 0; i < 5; i++) {
      const code = Array.from({ length: 6 }, () => ABC[E.rnd(ABC.length)]).join('');
      if (await stub(code).create()) return json({ code });
    }
    return json({ err: 'いま作れません。もう一度押してください' }, 503);
  }
  const text = await req.text(); let b;
  try { b = text.length < 4096 ? JSON.parse(text) : null; } catch { }
  const s = b && typeof b === 'object' ? stub(b.room) : null;
  if (!s) return json({ err: 'その台は見つかりませんでした' }, 404);
  const r = p === 'do' ? await s.act(b) : p === 'hist' ? await s.hist() : { err: 'ありません' };
  return json(r, r.none ? 404 : 200);
}

export class HoldemRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // 生存確認は台を起こさずに返す
    ctx.blockConcurrencyWhile(async () => { this.R = await ctx.storage.get('room') || null; });
  }
  async create() {
    if (this.R) return false;
    this.R = { T: E.newTable(), tok: {}, by: {}, host: null, reqs: [], rev: 0, seq: 0, due: 0, tturn: 0 };
    await this.save(); return true;
  }
  async save() { await this.ctx.storage.put('room', this.R); await this.ctx.storage.setAlarm(this.R.due || Date.now() + KEEP); }

  /* ---------- つながっているスマホ ---------- */
  conns() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && w.deserializeAttachment()).map(w => ({ w, ...w.deserializeAttachment() })); }
  online(pid) { return this.conns().some(c => c.pid === pid); }
  write(w, o) { try { w.send(JSON.stringify(o)); } catch { } }
  fetch() {
    if (this.ctx.getWebSockets().length >= 30) return new Response('busy', { status: 429 });
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b);
    return new Response(null, { status: 101, webSocket: a });
  }
  async webSocketMessage(w, msg) { // 最初の1通で名乗る。操作は act() だけで受け付ける
    if (w.deserializeAttachment() || typeof msg !== 'string' || msg.length > 500) return;
    let m; try { m = JSON.parse(msg); } catch { return; }
    if (!m || !isGuest(m.guest)) return;
    if (!this.R) { this.write(w, { t: 'none' }); return w.close(1000); }
    const pid = this.who(m.token);
    if (m.token && !pid) { this.write(w, { t: 'bye', why: '席は別のスマホに移っています' }); return w.close(1000); }
    for (const c of this.conns()) if (c.guest === m.guest) this.cut(c.w);
    w.serializeAttachment({ pid, guest: m.guest });
    await this.changed();
  }
  async webSocketClose(w) { const had = w.deserializeAttachment(); try { w.close(); } catch { } if (had && this.R) await this.changed(); }
  webSocketError(w) { return this.webSocketClose(w); }
  cut(w, why) { if (why) this.write(w, { t: 'bye', why }); w.serializeAttachment(null); try { w.close(1000); } catch { } }

  /* ---------- 全員に今の状態を送る。自動で次へ進める予約もここで行う ---------- */
  async changed() {
    const R = this.R, S = R.T.S, cs = this.conns(), d = cs.length ? E.delay(S) : null;
    if (d == null) R.due = R.tturn = 0;
    else if (R.tturn !== S.turn) { R.tturn = S.turn; R.due = Date.now() + d; }
    R.rev++;
    await this.save();
    const on = S.players.filter(p => cs.some(c => c.pid === p.id)).map(p => p.id), due = R.due ? Math.max(0, R.due - Date.now()) : null;
    for (const c of cs) this.write(c.w, { t: 's', rev: R.rev, me: c.pid, v: E.view(R.T, c.pid), due, room: { host: R.host, on, hostOff: !!R.host && !on.includes(R.host), reqs: c.pid ? R.reqs.filter(q => q.pid !== c.pid).map(q => ({ id: q.id, pid: q.pid })) : [] } });
  }
  async alarm() {
    const R = this.R; if (!R) return;
    if (R.due) { const turn = R.tturn; R.due = R.tturn = 0; E.apply(R.T, { host: true }, { op: 'next', turn }); return this.changed(); }
    if (this.conns().length) return this.save();
    this.R = null; await this.ctx.storage.deleteAll();
  }

  /* ---------- 席の鍵 ---------- */
  who(token) { return typeof token === 'string' && token ? Object.keys(this.R.tok).find(id => this.R.tok[id] === token) || null : null; }
  give(pid, guest) { // 新しい鍵を作る。前のスマホの鍵は使えなくなる
    const R = this.R, token = key(); R.tok[pid] = token;
    for (const g in R.by) if (R.by[g] === pid) delete R.by[g];
    R.by[guest] = pid;
    for (const c of this.conns()) if (c.pid === pid && c.guest !== guest) this.cut(c.w, '別のスマホに席を移しました');
    return token;
  }
  leave(pid) {
    const R = this.R; delete R.tok[pid]; R.reqs = R.reqs.filter(q => q.pid !== pid);
    for (const g in R.by) if (R.by[g] === pid) delete R.by[g];
    for (const c of this.conns()) if (c.pid === pid) this.cut(c.w, '席をはなれました');
    if (R.host === pid) { const ps = R.T.S.players, p = ps.find(p => this.online(p.id)) || ps[0]; R.host = p ? p.id : null; }
  }
  hist() { return this.R ? { hist: this.R.T.S.hist.slice(-100) } : { err: 'その台は見つかりませんでした', none: 1 }; }

  /* ---------- 操作の受付 ---------- */
  async act(b) {
    const R = this.R; if (!R) return { err: 'その台は見つかりませんでした', none: 1 };
    const r = this.step(R, b); if (!r.err && !r.same) await this.changed(); delete r.same; return r;
  }
  step(R, b) {
    const S = R.T.S, m = b.m, pid = this.who(b.token), guest = isGuest(b.guest) ? b.guest : null;
    if (!m || typeof m !== 'object' || !guest) return { err: '不明な操作です' };
    if (m.op === 'join') {
      if (R.by[guest] && R.tok[R.by[guest]]) return { token: R.tok[R.by[guest]], same: 1 }; // 連打しても席は1つ
      const n = E.cleanName(m.name);
      if (!n) return { err: '名前を入れてください' };
      if (!Number.isInteger(m.seat) || m.seat < 0 || m.seat >= E.SEATS) return { err: '席を選んでください' };
      if (S.players.some(p => p.seat === m.seat)) return { err: 'その席はうまりました' };
      if (S.players.some(p => p.name === n)) return { err: '同じ名前の人がいます' };
      const id = 'p' + ++R.seq; E.addPlayer(S, id, n, m.seat); if (!R.host) R.host = id;
      return { token: this.give(id, guest) };
    }
    if (m.op === 'claim') { // 別のスマホで同じ席に戻る。のぞき見を防ぐため、ほかの人の許可が要る
      const p = E.P(S, m.pid); if (!p || pid) return { err: 'できません' };
      if (S.players.length === 1) return { token: this.give(p.id, guest) };
      if (!R.reqs.some(q => q.guest === guest && q.pid === p.id)) { R.reqs = R.reqs.filter(q => q.guest !== guest).slice(-7); R.reqs.push({ id: key(6), pid: p.id, guest }); }
      return {};
    }
    if (!pid) return { err: '席についてください' };
    if (m.op === 'approve') {
      const q = R.reqs.find(q => q.id === m.req); if (!q) return { same: 1 };
      if (q.pid === pid) return { err: 'ほかの人が許可してください' };
      R.reqs = R.reqs.filter(x => x !== q && !(m.ok && x.pid === q.pid));
      if (m.ok) { const token = this.give(q.pid, q.guest); for (const c of this.conns()) if (c.guest === q.guest) this.write(c.w, { t: 'tok', token }); }
      return {};
    }
    if (m.op === 'host') {
      if (!E.P(S, m.pid)) return { err: 'できません' };
      if (pid !== R.host && !(m.pid === pid && !this.online(R.host))) return { err: '親だけができます' };
      R.host = m.pid; return {};
    }
    const out = m.op === 'leave', err = E.apply(R.T, { pid, host: out || pid === R.host }, out ? { op: 'kick', pid } : m);
    if (err) return { err };
    if (out || m.op === 'kick') this.leave(out ? pid : m.pid);
    return {};
  }
}
