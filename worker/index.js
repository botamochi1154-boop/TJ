// 牌譜ふりかえり用: mjai の解析結果(JSON)を同じサイトから読めるように中継する。
// mjai 側がブラウザからの直接読み込みを許可していないため。
// ホールデム用: /holdem/api/ をみんなの台（Durable Object）につなぐ。他のURLはすべて静的ファイル。
import { holdem, HoldemRoom } from './holdem/room.js';
export { HoldemRoom };

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/holdem/api/')) return holdem(req, env);
    const m = path.match(/^\/mahjong-review\/api\/report\/([0-9a-f]{8,32})$/);
    if (!m || req.method !== 'GET') return env.ASSETS.fetch(req);
    const r = await fetch(`https://mjai.ekyu.moe/report/${m[1]}.json`);
    if (!r.ok) return new Response('not found', { status: r.status });
    return new Response(r.body, { headers: { 'content-type': 'application/json', 'x-content-type-options': 'nosniff' } });
  },
};
