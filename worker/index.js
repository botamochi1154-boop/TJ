// 牌譜ふりかえり用: mjai の解析結果(JSON)を同じサイトから読めるように中継する。
// mjai 側がブラウザからの直接読み込みを許可していないため。他のURLはすべて静的ファイル。
export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/mahjong-review\/api\/report\/([0-9a-f]{8,32})$/);
    if (!m || req.method !== 'GET') return env.ASSETS.fetch(req);
    const r = await fetch(`https://mjai.ekyu.moe/report/${m[1]}.json`);
    if (!r.ok) return new Response('not found', { status: r.status });
    return new Response(r.body, { headers: { 'content-type': 'application/json', 'x-content-type-options': 'nosniff' } });
  },
};
