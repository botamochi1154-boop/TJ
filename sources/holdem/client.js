/* ============================================================
   スマホの画面
   ============================================================ */
export function client(FACES, E) {
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const fmt = n => Number(n).toLocaleString('en-US');
  const mem = { get(k) { try { return localStorage.getItem('holdem:' + k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('holdem:' + k) : localStorage.setItem('holdem:' + k, v); } catch { } } };
  const put = (el, h) => { if (el._h === h) return false; el.innerHTML = h; el._h = h; return true; };
  const rid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');

  let st = null, v = null, prev = null, tab = 'hand', amt = 0, amtTurn = 0, proxy = 0, arm = 0, busy = 0, up = [false, false], upKey = '', due = 0, sheet = null, seenLog = -1, code = '', chimed = 0, spect = false;
  const me = () => st && st.me, mine = () => v && v.players.find(p => p.id === me()), host = () => !!me() && st.room.host === me();
  const fit = (n, max) => { const w = [...n].reduce((s, c) => s + (/[ -~｡-ﾟ]/.test(c) ? .6 : 1), 0), k = Math.min(1, max / w); return k < 1 ? `<span style="display:inline-block;white-space:nowrap;margin:0 -2em;transform:scaleX(${k.toFixed(2)})">${esc(n)}</span>` : esc(n); }; // 長い名前は幅を縮めて全部見せる
  const name = id => { const p = v.players.find(p => p.id === id); return p ? p.name : ''; };

  /* ---------- トランプの絵（4色：♠黒 ♥赤 ♦青 ♣緑） ---------- */
  const COL = { s: '#16191d', h: '#d3212c', d: '#175cc7', c: '#0f7a46' };
  $('#defs').innerHTML =
    '<symbol id="s-h" viewBox="0 0 100 100"><path d="M50 92C20 67 5 50 5 31 5 15 17 6 29 6c9 0 17 6 21 16C54 12 62 6 71 6c12 0 24 9 24 25 0 19-15 36-45 61z"/></symbol>' +
    '<symbol id="s-d" viewBox="0 0 100 100"><path d="M50 3Q64 28 87 50 64 72 50 97 36 72 13 50 36 28 50 3z"/></symbol>' +
    '<symbol id="s-s" viewBox="0 0 100 100"><path d="M50 4c10 20 45 37 45 60 0 15-11 22-21 22-9 0-17-5-20-12 1 10 5 17 12 22H34c7-5 11-12 12-22-3 7-11 12-20 12C16 86 5 79 5 64 5 41 40 24 50 4z"/></symbol>' +
    '<symbol id="s-c" viewBox="0 0 100 100"><path d="M50 4a22 22 0 0 1 19 33l-4 6a22 22 0 1 1-11 31c1 10 5 17 12 22H34c7-5 11-12 12-22a22 22 0 1 1-11-31l-4-6A22 22 0 0 1 50 4z"/></symbol>' +
    Object.keys(FACES).map(k => `<symbol id="f-${k}" viewBox="0 0 228 368"><image href="${FACES[k]}" width="228" height="368"/></symbol>`).join('');
  const PIP = { A: [[0, 0]], 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], 7: [[-1, -1], [1, -1], [0, -.5], [-1, 0], [1, 0], [-1, 1], [1, 1]], 8: [[-1, -1], [1, -1], [0, -.5], [-1, 0], [1, 0], [0, .5], [-1, 1], [1, 1]], 9: [[-1, -1], [1, -1], [-1, -.34], [1, -.34], [0, 0], [-1, .34], [1, .34], [-1, 1], [1, 1]], T: [[-1, -1], [1, -1], [0, -.67], [-1, -.34], [1, -.34], [-1, .34], [1, .34], [0, .67], [-1, 1], [1, 1]] };
  const JS = { s: 'スペード', h: 'ハート', d: 'ダイヤ', c: 'クラブ' };
  function card(c, big, cls) {
    const r = c[0], s = c[1], t = r === 'T' ? '10' : r, use = (x, y, w, f) => `<use href="#s-${s}" x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}"${f ? ` transform="rotate(180 ${x} ${y})"` : ''}/>`;
    let b;
    const face = 'JQK'.includes(r);
    if (face) b = `<use href="#f-${c}" x="${big ? 27 : 33}" y="${big ? 12 : 33}" width="${big ? 70 : 63}" height="${big ? 116 : 103}"/>`;
    else if (big) b = PIP[r].map(([x, y]) => use(61 + x * 21, 70 + y * 47, r === 'A' ? 62 : 24, y > 0)).join('');
    else b = use(62, 96, 66);
    const fs = big ? 31 : 48, rx = big ? 15 : 24;
    return `<svg viewBox="0 0 100 140" class="${cls || ''}" role="img" aria-label="${JS[s]}の${t}"><rect x=".7" y=".7" width="98.6" height="138.6" rx="8" fill="#fffdf6" stroke="#0003"/><g fill="${COL[s]}">${b}<text x="${rx}" y="${big ? 31 : 44}" font-size="${fs}" font-weight="800" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"${t === '10' ? ` textLength="${big ? 25 : 42}" lengthAdjust="spacingAndGlyphs"` : ''}>${t}</text>${big ? use(rx, 46, 22) : use(rx - 3, 64, 30)}</g></svg>`;
  }
  const BACK = '<svg viewBox="0 0 100 140" aria-hidden="true"><rect x=".7" y=".7" width="98.6" height="138.6" rx="8" fill="#fffdf6" stroke="#0003"/><rect x="7" y="7" width="86" height="126" rx="4" fill="#a32a26"/><path d="M7 28 50 7 93 28 50 49zM7 70 50 49 93 70 50 91zM7 112 50 91 93 112 50 133z" fill="none" stroke="#f3cfae" stroke-width="3"/><circle cx="50" cy="70" r="9" fill="#f3cfae"/></svg>';
  /* ---------- チップの絵 ---------- */
  const DEN = [1, 5, 25, 100, 500, 1000, 5000, 25000, 100000, 500000], CC = ['#e9e4d4', '#d8412f', '#1d8a55', '#23282e', '#7446b8', '#e08a1e', '#1f6fd1', '#b8346f', '#5b6770', '#8a5a2b'];
  function pile(n) {
    const out = []; let rest = n, t = DEN.length - 1; if (n <= 0) return ''; while (t && DEN[t] > n) t--;
    for (let i = t, end = Math.max(0, t - 3); i >= end; i--) { const q = Math.floor(rest / DEN[i]), k = i > end ? q - 1 : q; if (k > 0) { out.push([i, Math.min(k, 7)]); rest -= k * DEN[i]; } } // 大きいチップだけにせず、くずして積む
    if (!out.length) return '';
    return `<svg class="pile" viewBox="0 0 ${out.length * 28} 46" aria-hidden="true">` + out.map(([i, k], x) => { let s = ''; for (let j = 0; j < k; j++) { const y = 37 - j * 4.6; s += `<path d="M${x * 28 + 1} ${y}v4a13 5 0 0 0 26 0v-4z" fill="${CC[i]}" stroke="#0007" stroke-width=".7"/><path d="M${x * 28 + 6} ${y + 3.6}v4M${x * 28 + 14} ${y + 5}v4M${x * 28 + 22} ${y + 3.6}v4" stroke="#fff" stroke-width="2.6" opacity=".85"/><ellipse cx="${x * 28 + 14}" cy="${y}" rx="13" ry="5" fill="${CC[i]}" stroke="#fff9" stroke-width="1"/>`; } return s; }).join('') + '</svg>';
  }
  const sh = d => d >= 1000 ? d / 1000 + 'k' : d;
  const chip = i => `<svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="24" fill="${CC[i]}"/><circle cx="25" cy="25" r="20.5" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="8 13.47" opacity=".9"/><circle cx="25" cy="25" r="15.5" fill="#fffdf6"/><text x="25" y="30.5" font-size="15" font-weight="800" text-anchor="middle" fill="#14201b" font-family="Arial,sans-serif">${sh(DEN[i])}</text></svg>`;

  /* ---------- 音（素材なし。その場で合成） ---------- */
  let ac = null, snd = mem.get('snd') !== '0';
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { } lock(); };
  function tone(f, t, d, g, type) { const o = ac.createOscillator(), a = ac.createGain(), T = ac.currentTime + t; o.type = type || 'sine'; o.frequency.value = f; a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + .008); a.gain.exponentialRampToValueAtTime(.0001, T + d); o.connect(a).connect(ac.destination); o.start(T); o.stop(T + d + .02); }
  function hiss(t, d, f, g) { const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; a.gain.value = g; s.connect(q).connect(a).connect(ac.destination); s.start(ac.currentTime + t); }
  const SND = {
    card: () => hiss(0, .09, 2600, .5), deal: () => { for (let i = 0; i < 4; i++) hiss(i * .12, .08, 2400, .4); }, flip: () => hiss(0, .06, 3400, .5),
    chip: () => { for (let i = 0; i < 4; i++) { tone(3200 + Math.random() * 900, i * .05, .06, .1, 'triangle'); tone(5200, i * .05, .03, .05); } },
    check: () => { tone(170, 0, .07, .4); tone(150, .13, .07, .4); }, fold: () => hiss(0, .2, 900, .35),
    turn: () => { tone(660, 0, .25, .3); tone(990, .16, .45, .3); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .4, .2, 'triangle')),
  };
  const play = k => { if (snd && ac && ac.state === 'running') try { SND[k](); } catch { } };
  let wl = null;
  async function lock() { try { if (!wl && document.visibilityState === 'visible' && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch { } }

  /* ---------- QRコード（文字列 → SVG）。型番1〜10・誤り訂正L ---------- */
  function qr(text) {
    const data = [...new TextEncoder().encode(text)], EC = [, [7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2], [20, 2], [24, 2], [30, 2], [18, 4]], TOT = [, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
    let ver = 1; while (ver < 11 && TOT[ver] - EC[ver][0] * EC[ver][1] < data.length + (ver > 9 ? 3 : 2)) ver++;
    if (ver > 10) return '';
    const [el, nb] = EC[ver], cap = TOT[ver] - el * nb, bits = []; const add = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
    add(4, 4); add(data.length, ver > 9 ? 16 : 8); data.forEach(b => add(b, 8)); add(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 236; cw.length < cap; p ^= 253) cw.push(p);
    const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >> 7) * 285; z ^= (b >> i & 1) * a; } return z; };
    const gen = Array(el).fill(0); gen[el - 1] = 1; for (let i = 0, r = 1; i < el; i++) { for (let j = 0; j < el; j++) { gen[j] = mul(gen[j], r); if (j + 1 < el) gen[j] ^= gen[j + 1]; } r = mul(r, 2); }
    const sl = Math.floor(cap / nb), big = cap % nb, blk = []; for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, k += sl + (i >= nb - big ? 1 : 0)), e = Array(el).fill(0); for (const b of d) { const f = b ^ e.shift(); e.push(0); gen.forEach((g, j) => e[j] ^= mul(g, f)); } blk.push([d, e]); }
    const all = []; for (let i = 0; i <= sl; i++) blk.forEach(b => i < b[0].length && all.push(b[0][i])); for (let i = 0; i < el; i++) blk.forEach(b => all.push(b[1][i]));
    const N = ver * 4 + 17, M = Array.from({ length: N }, () => Array(N).fill(0)), F = Array.from({ length: N }, () => Array(N).fill(false)), set = (x, y, d) => { M[y][x] = d ? 1 : 0; F[y][x] = true; };
    for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = Math.max(Math.abs(x), Math.abs(y)), X = cx + x, Y = cy + y; if (X >= 0 && X < N && Y >= 0 && Y < N) set(X, Y, q !== 2 && q !== 4); }
    const al = ver === 1 ? [] : ver < 7 ? [6, ver * 4 + 10] : [6, [22, 24, 26, 28][ver - 7], ver * 4 + 10];
    al.forEach((y, i) => al.forEach((x, j) => { const L = al.length - 1; if (!(i === 0 && j === 0 || i === 0 && j === L || i === L && j === 0)) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) set(x + a, y + b, Math.max(Math.abs(a), Math.abs(b)) !== 1); }));
    const fmtBits = m => { const d = 1 << 3 | m; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const b = (d << 10 | r) ^ 0x5412, g = i => b >> i & 1; for (let i = 0; i < 6; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, g(i)); set(8, N - 8, 1); };
    fmtBits(0);
    if (ver > 6) { let r = ver; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1F25; const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const a = N - 11 + i % 3, c = Math.floor(i / 3); set(a, c, b >> i & 1); set(c, a, b >> i & 1); } }
    let k = 0; for (let R = N - 1; R >= 1; R -= 2) { if (R === 6) R = 5; for (let t = 0; t < N; t++) for (let j = 0; j < 2; j++) { const x = R - j, y = (R + 1 & 2) === 0 ? N - 1 - t : t; if (!F[y][x] && k < all.length * 8) { M[y][x] = all[k >> 3] >> 7 - (k & 7) & 1; k++; } } }
    const MF = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const flip = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!F[y][x] && MF[m](x, y) === 0) M[y][x] ^= 1; };
    const bad = () => { let s = 0, dark = 0; for (let o = 0; o < 2; o++) for (let a = 0; a < N; a++) { let run = 0, c = -1, line = ''; for (let b = 0; b < N; b++) { const d = o ? M[b][a] : M[a][b]; line += d; if (d === c) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { c = d; run = 1; } if (!o) { dark += d; if (a && b && d === M[a - 1][b] && d === M[a][b - 1] && d === M[a - 1][b - 1]) s += 3; } } for (let i = -1; (i = line.indexOf('1011101', i + 1)) >= 0;) if (line.slice(Math.max(0, i - 4), i) === '0000' || line.slice(i + 7, i + 11) === '0000') s += 40; } return s + Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10; };
    let bm = 0, bs = 1e9; for (let m = 0; m < 8; m++) { flip(m); fmtBits(m); const s = bad(); if (s < bs) { bs = s; bm = m; } flip(m); } flip(bm); fmtBits(bm);
    let p = ''; M.forEach((r, y) => r.forEach((d, x) => { if (d) p += `M${x + 2} ${y + 2}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${N + 4} ${N + 4}" shape-rendering="crispEdges" role="img" aria-label="参加用QRコード"><path fill="#fff" d="M0 0h${N + 4}v${N + 4}H0z"/><path d="${p}"/></svg>`;
  }

  /* ---------- 通信 ---------- */
  const guest = mem.get('guest') || rid(); mem.set('guest', guest);
  let token = '', ws = null, lastRx = 0, tries = 0, rt = 0;
  async function post(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }); return await r.json(); }
    catch { return { err: '送れませんでした。もう一度押してください', net: 1 }; } finally { clearTimeout(t); }
  }
  function connect() { // つなぎっぱなしの通信（WebSocket）。切れたら自動でつなぎ直す
    clearTimeout(rt); drop(); lastRx = Date.now();
    const s = ws = new WebSocket(new URL('api/ws?room=' + code, location.href).href.replace(/^http/, 'ws').replace(/#.*/, ''));
    s.onopen = () => s.send(JSON.stringify({ token, guest }));
    s.onmessage = e => { lastRx = Date.now(); if (e.data === 'pong') return; tries = 0; $('#net').hidden = true; got(JSON.parse(e.data)); };
    s.onclose = () => { if (s !== ws) return; if (++tries > 1) $('#net').hidden = false; rt = setTimeout(connect, Math.min(400 * 2 ** tries, 5000)); };
  }
  function drop() { const s = ws; ws = null; if (s) { s.onclose = s.onmessage = s.onopen = null; try { s.close(); } catch { } } }
  setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 10000);
  setInterval(() => { if (ws && Date.now() - lastRx > 25000) connect(); }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; lock(); if (code && Date.now() - lastRx > 6000) connect(); });
  addEventListener('online', () => { if (code) connect(); });
  function got(m) {
    if (m.t === 'none') { drop(); clearTimeout(rt); mem.set('room', null); code = ''; st = v = null; try { history.replaceState(null, '', location.pathname); } catch { } toast('その台は見つかりませんでした'); return home(); }
    if (m.t === 'tok') { token = m.token; mem.set('tok:' + code, token); mem.set('room', code); closeSheet(); return connect(); }
    if (m.t === 'bye') { token = ''; mem.set('tok:' + code, null); toast(m.why || '席をはなれました'); closeSheet(); return connect(); }
    if (st && m.rev < st.rev) return;
    due = m.due == null ? 0 : Date.now() + m.due; update(m);
  }
  async function send(m) {
    wake();
    const r = await post('api/do', { room: code, token, guest, m });
    if (r.token) { token = r.token; mem.set('tok:' + code, token); mem.set('room', code); connect(); }
    if (r.err && r.err !== 'もう進んでいます') toast(r.err);
    return r;
  }

  /* ---------- 画面の更新 ---------- */
  function update(m) {
    prev = v; st = m; v = m.v; const first = !prev;
    if (amtTurn !== v.turn) { amt = 0; arm = 0; amtTurn = v.turn; if (proxy && proxy !== v.turn) proxy = 0; }
    busy = busy === v.turn ? busy : 0;
    if (seenLog < 0) seenLog = v.log.length ? v.log[v.log.length - 1].n : 0;
    const fresh = v.log.filter(l => l.n > seenLog); if (fresh.length) seenLog = fresh[fresh.length - 1].n;
    const key = v.hand + ':' + (v.me && v.me.cards.join());
    if (key !== upKey) { const was = upKey; upKey = key; up = [false, false]; if (v.me && v.me.cards.length && was) newDeal = true; }
    const ks = new Set(fresh.map(l => l.kind));
    if (ks.has('hand')) play('deal'); else if (ks.has('win')) play('win'); else if (ks.has('street')) play('card');
    if (['raise', 'call', 'allin', 'blind'].some(k => ks.has(k))) play('chip'); else if (ks.has('check')) play('check'); else if (ks.has('fold')) play('fold');
    const my = v.toAct && v.toAct === me();
    if (my && chimed !== v.turn) { chimed = v.turn; tab = 'hand'; if (!first) closeSheet(); setTimeout(() => play('turn'), 250); try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch { } document.title = '● あなたの番'; }
    if (!my) document.title = 'ホールデム';
    render(first);
  }
  let newDeal = false;
  function render(first) {
    if (!v) return;
    const inGame = me() ? v.phase !== 'lobby' : spect;
    if (!inGame) { $('#game').hidden = true; lobby(); return; }
    $('#home').hidden = true; $('#game').hidden = false;
    const t = !me() || tab === 'table';
    document.body.classList.toggle('vt', t); document.body.classList.toggle('idle', v.phase !== 'bet'); document.body.classList.toggle('myturn', !!(v.toAct && v.toAct === me()));
    $('#vhand').hidden = t; $('#vtable').hidden = !t;
    head(t); turns(); if (t) table(first); else hand(); feed(); foot(t); req();
    if (sheet && !($('#sheet').contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName))) drawSheet();
  }
  function head(t) {
    put($('#top'), `<button data-a="menu" aria-label="メニュー"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><span class="t">${v.hand ? `第${v.hand}回　` : ''}${fmt(v.sb)}/${fmt(v.bb)}</span>` +
      (host() ? `<button data-a="undo" aria-label="1つ戻す" ${v.canUndo ? '' : 'disabled style="opacity:.3"'}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5 3.5 9.5 8 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3"/></svg></button>` : '') +
      (me() ? `<div id="tabs"><button data-a="tab" data-t="hand" class="${t ? '' : 'on'}">手札</button><button data-a="tab" data-t="table" class="${t ? 'on' : ''}">台</button></div>` : '<button data-a="leave" style="padding:0 10px;font-size:14px">席へ</button>'));
  }
  const NX = { flop: 'フロップ', turn: 'ターン', river: 'リバー', showdown: '勝負' };
  function turns() {
    const nx = v.phase === 'bet' ? ['フロップ', , , 'ターン', 'リバー', '勝負'][v.board.length] : '';
    const h = v.phase === 'bet' ? v.order.map((id, i) => `<b class="${i ? '' : 'now'}">${esc(name(id))}</b>`).join('<i>›</i>') + `<i>›</i><b class="end">${nx}</b>` : v.phase === 'wait' ? `<i>つぎ</i><b>${NX[v.next]}</b>` : '<i>つぎ</i><b>次の回</b>';
    if (put($('#turns'), h)) $('#turns').scrollLeft = 0;
  }
  function slots(el) {
    const five = v.result && v.result.show ? [...new Set(Object.keys(v.result.win).flatMap(id => v.result.hands[id].five))] : null;
    if (el.children.length !== 5) el.innerHTML = '<div class="slot"></div>'.repeat(5);
    [...el.children].forEach((s, i) => { const c = v.board[i]; if (put(s, c ? card(c) : '') && c) s.firstChild.style.animationDelay = (prev && prev.board.length < i && i < 3 ? i * .13 : 0) + 's'; s.classList.toggle('win', !!(five && c && five.includes(c))); s.classList.toggle('dim', !!(five && c && !five.includes(c))); });
  }
  const potTxt = () => v.pots.length > 1 ? `<small>${v.pots.map((x, i) => (i ? 'サイド' : 'メイン') + ' ' + fmt(x)).join('　')}</small>` : '';
  function hand() {
    slots($('#board')); const p = mine(), cs = v.me.cards, list = v.reveal || (v.phase === 'over' && v.result.show);
    put($('#pot'), v.pot ? `${pile(v.pot)}<span>${fmt(v.pot)}</span>${potTxt()}` : '');
    $('#mine').hidden = list; $('#list').hidden = !list;
    if (list) return put($('#list'), rows());
    document.querySelectorAll('.hc').forEach((b, i) => {
      const c = cs[i]; b.style.visibility = c ? '' : 'hidden'; if (!c) return;
      if (put(b, `<div class="in3"><div class="f">${BACK}</div><div class="f">${card(c, true)}</div></div>`) && newDeal) { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
      b.classList.toggle('fold', p.folded); b.setAttribute('aria-label', `手札${i + 1}枚目を${up[i] ? '隠す' : 'めくる'}`);
      b.classList.toggle('up', up[i]);
    }); newDeal = false;
    const both = cs.length === 2 && up[0] && up[1], e = both ? E.best(cs.concat(v.board)) : null, s = fmt(p.chips);
    put($('#info'), `<div class="be">${p.folded ? 'おりた' : p.allin ? 'オールイン' : p.out ? '休み' : !p.dealt ? '次の回から' : p.bet ? '賭け ' + fmt(p.bet) : ''}</div>${pile(p.chips)}<div class="ch l${Math.min(9, s.length)}">${s}</div><div class="hn">${e ? e.name + (e.sub ? `<br><small>${e.sub}</small>` : '') : cs.length && !p.folded && !up[0] && !up[1] ? '<small style="color:var(--soft)">タップでめくる</small>' : ''}</div>`);
  }
  function rows() {
    const r = v.phase === 'over' ? v.result : null, al = v.players.filter(p => p.cards);
    if (r) al.sort((a, b) => (r.win[b.id] || 0) - (r.win[a.id] || 0) || r.hands[b.id].score - r.hands[a.id].score);
    return al.map(p => `<div class="li ${r && r.win[p.id] ? 'w' : ''}"><div class="cardimg">${card(p.cards[0])}</div><div class="cardimg">${card(p.cards[1])}</div><div class="n">${esc(p.name)}${r ? `<small>${r.hands[p.id].name}${r.hands[p.id].sub ? '（' + r.hands[p.id].sub + '）' : ''}</small>` : v.board.length >= 3 ? `<small>${E.best(p.cards.concat(v.board)).name}</small>` : ''}</div>${r && r.win[p.id] ? `<div class="a">+${fmt(r.win[p.id])}</div>` : ''}</div>`).join('');
  }
  function feed() {
    let h = '';
    if (v.phase === 'over') { const r = v.result, w = Object.keys(r.win); h = `<span>${r.show && w.length > 1 && r.pots.length === 1 ? '引き分け　' : ''}${w.map(id => esc(name(id)) + ' +' + fmt(r.win[id])).join('　')}</span>`; }
    else { const l = [...v.log].reverse().find(l => l.kind && l.kind !== 'hand' && l.kind !== 'win'); if (l && l.hand === v.hand) h = `<span data-n="${l.n}" class="${l.kind}">${l.pid ? esc(name(l.pid)) + '　' : ''}${esc(l.text.replace(/\d{4,}/g, fmt))}</span>`; }
    const f = $('#feed'); f.hidden = v.phase === 'over' && v.result.show && $('#vtable').hidden || proxy === v.turn; // 勝負の一覧に同じ内容が出るので
    if (put(f, h) && f.firstChild) { f.firstChild.style.fontSize = ''; const k = f.clientWidth / (f.firstChild.offsetWidth + 24); if (k < 1) f.firstChild.style.fontSize = Math.max(12, 19 * k) + 'px'; }
  }

  /* ---------- 台 ---------- */
  const LAY = [[], [0], [-.195, .195], [-.54, 0, .54], [-.73, -.195, .195, .73], [-.73, -.195, 0, .195, .73], [-.73, -.54, -.195, .195, .54, .73], [-.73, -.54, -.195, 0, .195, .54, .73]];
  function table(first) {
    const el = $('#vtable'), W = el.clientWidth, H = el.clientHeight, land = W > H * 1.25, u = Math.max(.8, Math.min(land ? W / 560 : W / 320, land ? H / 250 : H / 350, 3));
    el.style.setProperty('--u', u); el.classList.toggle('land', land);
    let ps = v.players.slice(); if (v.button >= 0 && !ps.some(p => p.seat === v.button)) ps.push({ ghost: 1, seat: v.button, id: 'g' });
    ps.sort((a, b) => a.seat - b.seat); const i0 = Math.max(0, ps.findIndex(p => p.id === me())); ps = ps.slice(i0).concat(ps.slice(0, i0));
    const n = ps.length, pos = ps.map((p, i) => {
      if (land) { const a = Math.PI / 2 + i * 2 * Math.PI / n; return [W / 2 + Math.cos(a) * (W / 2 - 52 * u), H / 2 + Math.sin(a) * (H / 2 - 25 * u), Math.sin(a) > .3]; }
      if (!i) return [W / 2, H * .935, true]; const y = LAY[n - 1][i - 1]; if (y === 0) return [W / 2, Math.max(H * .065, 23 * u), false];
      return [y < 0 ? 46 * u : W - 46 * u, H * Math.abs(y), false];
    });
    $('#tboard').style.top = (land ? 45 : 39.5) + '%'; $('#tpot').style.top = (land ? 45 : v.reveal && n > 6 ? 63.5 : 55) + '%'; $('#tpot').style.left = land ? W / 2 + 150 * u + 'px' : '50%'; slots($('#tboard'));
    const old = {}; if (prev && !first) { old.pot = $('#tpot').getBoundingClientRect(); for (const s of $('#seats').children) old[s.dataset.p] = s.getBoundingClientRect(); }
    put($('#tpot'), v.pot ? `${v.reveal && n > 6 && !land ? '' : pile(v.pot)}<span>${fmt(v.pot)}</span>${potTxt()}` : '');
    const r = v.phase === 'over' ? v.result : null, on = st.room.on;
    put($('#seats'), ps.map((p, i) => {
      const s = `left:${pos[i][0]}px;top:${pos[i][1]}px`, D = p.seat === v.button ? '<div class="dd" title="ディーラー">D</div>' : '';
      if (p.ghost) return `<div class="seat ghost" data-p="g" style="${s}">${D}<div class="n">空席</div></div>`;
      const win = r && r.win[p.id], off = !on.includes(p.id);
      const tag = win ? `+${fmt(win)}` : p.bet ? pile(p.bet) + fmt(p.bet) + (p.allin ? ' <span style="color:#ff9d8f">ALL IN</span>' : '') : p.allin ? '<span style="color:#ff9d8f">オールイン</span>' : p.folded ? 'おりた' : p.out ? '休み' : off ? '切断中' : v.phase === 'bet' && p.last === 'チェック' ? 'チェック' : r && p.cards && !win ? '' : '';
      const hands = p.cards ? `<div class="hands open ${pos[i][0] > W * .6 ? 'lf' : ''}">${p.cards.map(c => card(c)).join('')}</div>` : p.dealt && !p.folded && v.phase !== 'over' ? `<div class="hands">${BACK + BACK}</div>` : '';
      return `<div class="seat ${pos[i][2] ? 'up' : ''} ${v.toAct === p.id ? 'now' : ''} ${win ? 'win' : ''} ${p.folded || !p.dealt && v.hand || p.out ? 'off' : ''}" data-p="${p.id}" style="${s}">${hands}${D}<div class="n">${fit(p.name, 6)}</div><div class="c">${fmt(p.chips)}</div>${tag ? `<div class="tag">${tag}</div>` : ''}</div>`;
    }).join(''));
    if (!prev || first) return;
    const at = id => { const x = $(`#seats [data-p="${id}"]`); return x && x.getBoundingClientRect(); }, pot = $('#tpot').getBoundingClientRect(), mid = { left: pot.left, top: pot.top, width: pot.width || 1, height: pot.height || 1 };
    if (v.hand !== prev.hand) { let k = 0; for (let c = 0; c < 2; c++) for (const p of ps) if (p.dealt) fly(BACK, 26 * u, mid, at(p.id), k++ * 55); }
    for (const p of v.players) { const q = prev.players.find(x => x.id === p.id); if (!q) continue; if (v.hand === prev.hand && p.bet > q.bet) fly(pile(p.bet - q.bet), 34 * u, at(p.id), mid, 0, .45); if (prev.phase === 'bet' && v.phase !== 'bet' && q.bet) fly(pile(q.bet), 34 * u, old[p.id] || at(p.id), mid, 120); }
    if (r && prev.phase !== 'over') for (const id in r.win) fly(pile(r.win[id]), 50 * u, mid, at(id), 500);
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function fly(h, w, a, b, wait, part) {
    if (calm || !a || !b || !h) return;
    const d = document.createElement('div'), c = r => [r.left + r.width / 2 - w / 2, r.top + r.height / 2 - w / 2], A = c(a), B = c(b), k = part || 1; d.className = 'fly'; d.style.width = w + 'px'; d.innerHTML = h; d.firstChild.style.width = '100%'; d.firstChild.style.height = 'auto'; document.body.append(d);
    d.animate([{ transform: `translate(${A[0]}px,${A[1]}px)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${A[0] + (B[0] - A[0]) * k}px,${A[1] + (B[1] - A[1]) * k}px)`, opacity: part ? 0 : 1 }], { duration: 420, delay: wait, easing: 'ease-out', fill: 'backwards' }).onfinish = () => d.remove();
  }

  /* ---------- 下の操作ボタン ---------- */
  function foot(t) {
    const L = v.legal, a = $('#act'), my = L && (L.pid === me() || proxy === v.turn && host());
    if (my && (!t || proxy)) {
      let b = 0; while (b + 1 < DEN.length && DEN[b + 1] <= Math.max(1, v.bb / 2)) b++; b = Math.min(b, DEN.length - 4);
      const w = L.open ? 'ベット' : 'レイズ', ok = L.canRaise && amt >= L.minTo, all = ok && amt === L.maxTo, dis = busy === v.turn;
      a.style.height = t || proxy === v.turn ? 'auto' : '';
      return put(a, (proxy === v.turn && L.pid !== me() ? `<div class="say"><small>${esc(name(L.pid))} の代わり</small><button class="btn line mini" data-a="proxy" style="min-height:36px">やめる</button></div>` : '') +
        `<div class="chips">${[0, 1, 2, 3].map(i => `<button data-a="chip" data-d="${DEN[b + i]}" ${L.canRaise && amt < L.maxTo ? '' : 'disabled'} aria-label="${DEN[b + i]}を足す">${chip(b + i)}</button>`).join('')}<button class="tx" data-a="min" ${L.canRaise ? '' : 'disabled'}>最小</button><button class="tx" data-a="clr" ${amt ? '' : 'disabled'}>消す</button></div>` +
        `<div class="row"><button class="btn line" data-a="do" data-k="fold" ${dis ? 'disabled' : ''}>フォールド</button><button class="btn" data-a="do" data-k="${L.canCheck ? 'check' : 'call'}" ${dis ? 'disabled' : ''}>${L.canCheck ? 'チェック' : 'コール ' + fmt(L.toCall)}</button></div>` +
        `<div class="row"><button class="btn ${arm ? 'red' : 'line'}" data-a="do" data-k="allin" ${L.canAllin && !dis ? '' : 'disabled'}>${arm ? 'もう一度押すと全部' : 'オールイン'}</button><button class="btn gold" data-a="do" data-k="raise" ${ok && !dis ? '' : 'disabled'}>${!L.canRaise ? 'レイズできません' : ok ? (all ? 'オールイン ' : w + ' ') + fmt(amt) : `${w}は${fmt(L.minTo)}から${amt ? `<small>いま ${fmt(amt)}</small>` : ''}`}</button></div>`);
    }
    a.style.height = '';
    let h = '';
    if (v.phase === 'bet') {
      if (L.pid === me()) h = '<div class="row"><button class="btn gold" data-a="tab" data-t="hand">あなたの番です</button></div>';
      else h = `<div class="say"><span>${esc(name(v.toAct))} の番</span>${host() ? '<button class="btn line mini" data-a="proxy">代わりに操作</button>' : ''}</div>`;
    } else {
      const go = v.phase === 'wait' ? NX[v.next] + 'へ' : '次の回へ', champ = v.phase === 'over' && v.players.filter(p => p.chips).length === 1 && v.players.length > 1;
      const more = host() ? '<button class="btn line mini" data-a="open" data-s="chips">チップを追加</button>' : '';
      if (champ) h += `<div class="say">優勝 ${esc(v.players.find(p => p.chips).name)}${more}</div>`;
      else if (v.bust.length) h += `<div class="say" style="font-size:17px"><span><small>チップなし</small>　${esc(v.bust.map(name).join('、'))}</span>${more}</div>`;
      if (host()) h += `<div class="row"><button class="btn line" data-a="auto" style="flex:.55" aria-pressed="${v.auto}">自動 ${v.auto ? 'オン' : 'オフ'}</button><button class="btn" data-a="next" ${v.canNext ? '' : 'disabled'}>${go} <span class="cd"></span></button></div>`;
      else if (!h) h = `<div class="say"><small>${go} <span class="cd"></span></small></div>`;
      const p = mine(); if (!t && p && (v.reveal || v.phase === 'over' && v.result.show)) h = `<div class="say"><small>あなた</small>${pile(p.chips)}<span style="font-size:34px;line-height:1">${fmt(p.chips)}</span></div>` + h;
    }
    put(a, h); tick();
    for (const s of a.querySelectorAll('.pile')) s.style.height = '30px';
  }
  function tick() { const c = $('.cd'); if (c) c.textContent = due ? Math.max(0, Math.ceil((due - Date.now()) / 1000)) || '' : ''; }
  setInterval(tick, 250);

  /* ---------- 入口・席えらび ---------- */
  let wantQR = true;
  const url = () => (location.origin + location.pathname) + '#' + code;
  function home() {
    $('#game').hidden = true; $('#home').hidden = false; const last = mem.get('room');
    put($('#home'), `<div class="fan">${['As', 'Kh', 'Qd', 'Jc'].map((c, i) => card(c, true).replace('<svg', `<svg style="transform:rotate(${(i - 1.5) * 15}deg)"`)).join('')}</div><h1>ホールデム</h1><p class="note" style="text-align:center">スマホだけで、2〜8人</p>` +
      `<button class="btn gold" data-a="new" style="min-height:60px;font-size:21px">台を作る</button>` + (last ? `<button class="btn line" data-a="back" data-c="${esc(last)}">前の台にもどる</button>` : '') +
      `<div class="row"><input class="in" id="code" placeholder="台の番号" maxlength="6" autocapitalize="characters" autocomplete="off" aria-label="台の番号"><button class="btn" data-a="go" style="flex:.5">入る</button></div><button class="btn line" data-a="open" data-s="help">遊び方と役</button>`);
  }
  function ringMap() {
    const pt = [[50, 91], [13, 74], [9, 44], [22, 13], [50, 7], [78, 13], [91, 44], [87, 74]];
    return `<div class="ringt"><div class="oval"></div>${pt.map(([x, y], i) => { const p = v.players.find(p => p.seat === i); return `<button data-a="seat" data-i="${i}" class="${p ? 'used' : ''}" style="left:${x}%;top:${y}%">${p ? fit(p.name, 5.3) + (p.id === me() ? '<small>あなた</small>' : !me() ? '<small>ここに戻る</small>' : '') : me() ? '<small>空き</small>' : '座る'}</button>`; }).join('')}</div>`;
  }
  function lobby() {
    $('#home').hidden = false; req(); const f = document.activeElement, keep = f && f.id === 'nm', val = $('#nm') ? $('#nm').value : mem.get('name') || '';
    let h;
    if (me()) {
      const H = host(), n = v.players.length;
      h = `<div class="qr">${qr(url())}</div><p style="text-align:center;margin:0;font-weight:800;font-size:18px">読み取ると参加できます<br><span class="note">台の番号 ${esc(code)}</span></p><button class="btn line" data-a="share">リンクを送る</button>` + ringMap() +
        (H ? `<button class="it" data-a="open" data-s="setup"><span>はじめのチップ</span><em>${fmt(v.start)}</em></button><button class="it" data-a="open" data-s="setup"><span>ブラインド</span><em>${fmt(v.sb)}/${fmt(v.bb)}</em></button><button class="btn gold start" data-a="next" ${n > 1 ? '' : 'disabled'}>${n > 1 ? n + '人ではじめる' : 'あと1人でできます'}</button>` : `<p style="text-align:center;font-weight:800;margin:0">${esc(name(st.room.host))} がはじめるのを待っています</p>`) +
        `<div class="row"><button class="btn line" data-a="open" data-s="help">遊び方と役</button><button class="btn line" data-a="menu">メニュー</button></div>`;
    } else h = `<h1>席を選ぶ</h1><input class="in" id="nm" placeholder="あなたの名前" maxlength="8" autocomplete="nickname" aria-label="あなたの名前">` + ringMap() + `<button class="btn line" data-a="spect">座らずに台だけ見る</button><button class="btn line" data-a="open" data-s="help">遊び方と役</button>`;
    if (put($('#home'), h)) { const i = $('#nm'); if (i) { i.value = val; if (keep) i.focus(); } }
    if (sheet && !($('#sheet').contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName))) drawSheet();
  }
  function req() { const r = st && me() && st.room.reqs[0], el = $('#req'); el.hidden = !r; if (r) put(el, `<div>${esc(name(r.pid))} の席に、別のスマホでもどろうとしています</div><div class="row"><button class="btn line" data-a="apv" data-r="${r.id}">ことわる</button><button class="btn gold" data-a="apv" data-r="${r.id}" data-ok="1">本人なので許可</button></div>`); }

  /* ---------- 下から出る紙（メニュー・チップ・記録・遊び方） ---------- */
  const hd = (t, back) => `<div class="hd">${back ? `<button class="x" data-a="open" data-s="${back}" aria-label="もどる">‹</button>` : ''}<h2>${t}</h2><button class="x" data-a="close" aria-label="閉じる">×</button></div>`;
  const net = p => { const d = p.chips - p.bought; return `<small class="${d > 0 ? 'plus' : d < 0 ? 'minus' : ''}">${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d))}</small>`; };
  const RK = [['ロイヤルフラッシュ', 'AsKsQsJsTs', 5], ['ストレートフラッシュ', '9h8h7h6h5h', 5], ['フォーカード', 'QsQhQdQc4s', 4], ['フルハウス', 'KsKhKd8c8h', 5], ['フラッシュ', 'AdJd8d6d2d', 5], ['ストレート', '9s8h7d6c5s', 5], ['スリーカード', '7s7h7dKcTs', 3], ['ツーペア', 'JsJh4d4cAs', 4], ['ワンペア', 'ThTc9dKs3s', 2], ['ハイカード', 'AhQd9s6c3h', 1]];
  const num = (id, l, val) => `<label class="lab">${l}<input class="in" id="${id}" inputmode="numeric" pattern="[0-9]*" maxlength="8" value="${val}" autocomplete="off"></label>`;
  const SHEETS = {
    menu: () => hd('メニュー') + item('QRで招待', 'invite') + item('チップ', 'chips') + item('記録', 'hist') + item('遊び方と役', 'help') + (host() ? item('進行の操作', 'ops') : '') +
      `<button class="it" data-a="snd"><span>音</span><div class="sw ${snd ? 'on' : ''}"></div></button>` +
      (me() ? `<button class="it" data-a="out" data-p="${me()}"><span>休む</span><div class="sw ${mine().out ? 'on' : ''}"></div></button>` + (!host() && st.room.hostOff ? '<button class="btn" data-a="behost">親を引きつぐ</button>' : '') + '<button class="it" data-a="leave"><span>席を立つ</span></button>' : ''),
    invite: () => hd('QRで招待', 'menu') + `<div class="qr">${qr(url())}</div><p style="text-align:center;margin:0;font-weight:800">台の番号 ${esc(code)}</p><button class="btn" data-a="share">リンクを送る</button>`,
    chips: () => hd('チップ', 'menu') + v.players.map(p => `<div class="it"><span>${esc(p.name)}</span>${net(p)}<em>${fmt(p.chips)}</em></div>`).join('') + `<p class="note">右が持ちチップ、その左が増減です。</p>` +
      (E.between({ phase: v.phase }) ? `<div class="row">${host() ? '<button class="btn" data-a="open" data-s="add">追加</button>' : ''}<button class="btn" data-a="open" data-s="give">渡す</button>${host() ? '<button class="btn" data-a="open" data-s="setup">ブラインド</button>' : ''}</div>` : '<p class="note">追加、受け渡し、ブラインドの変更は回の合間にできます。</p>'),
    add: () => hd('チップを追加', 'chips') + '<h3>だれに</h3>' + sel('a') + num('n1', '追加する額', v.start) + '<button class="btn gold" data-a="addgo">追加する</button>',
    give: () => hd('チップを渡す', 'chips') + (host() ? '<h3>だれから</h3>' + sel('a') : '') + '<h3>だれへ</h3>' + sel('b') + num('n1', '渡す額', v.bb * 10) + '<button class="btn gold" data-a="givego">渡す</button>',
    setup: () => hd(v.phase === 'lobby' ? 'はじめの設定' : 'ブラインド', v.phase === 'lobby' ? '' : 'chips') + (v.phase === 'lobby' ? num('n3', 'はじめのチップ', v.start) : '') + `<div class="row">${num('n1', 'SB', v.sb)}${num('n2', 'BB', v.bb)}</div><button class="btn gold" data-a="setgo">決める</button>`,
    hist: () => hd('記録', 'menu') + (histo ? histo.length ? `<div class="scroll"><table><tr><th>回</th>${v.players.map(p => `<th>${esc(p.name)}</th>`).join('')}<th>勝ち</th></tr>${[...histo].reverse().slice(0, 100).map(h => `<tr><td>${h.n}</td>${v.players.map(p => { const r = h.rows.find(r => r.id === p.id); return r ? `<td><b>${fmt(r.chips)}</b><br><span class="${r.d > 0 ? 'plus' : r.d < 0 ? 'minus' : ''}">${r.d > 0 ? '+' : r.d < 0 ? '−' : ''}${fmt(Math.abs(r.d))}</span></td>` : '<td>–</td>'; }).join('')}<td>${h.win.map(w => esc(w.name) + (w.hand ? ' ' + w.hand : '')).join('<br>')}</td></tr>`).join('')}</table></div>` : '<p class="note">まだありません。</p>' : '<p class="note">読み込んでいます…</p>'),
    ops: () => hd('進行の操作', 'menu') + `<button class="it" data-a="auto"><span>自動で進める</span><div class="sw ${v.auto ? 'on' : ''}"></div></button><button class="it" data-a="undo" ${v.canUndo ? '' : 'disabled style="opacity:.4"'}><span>1つ戻す</span></button>` + (v.phase === 'bet' && v.toAct !== me() ? `<button class="it" data-a="proxy"><span>${esc(name(v.toAct))} の代わりに操作</span></button>` : '') + '<h3>プレイヤー</h3>' + v.players.map(p => `<button class="it" data-a="open" data-s="pl" data-p="${p.id}"><span>${esc(p.name)}</span><small>${p.out ? '休み' : st.room.on.includes(p.id) ? '' : '切断中'} ›</small></button>`).join(''),
    pl: () => { const p = v.players.find(p => p.id === sheet.p); if (!p) return SHEETS.ops(); return hd(esc(p.name), 'ops') + `<button class="it" data-a="out" data-p="${p.id}"><span>休み</span><div class="sw ${p.out ? 'on' : ''}"></div></button>` + (p.id !== me() ? `<button class="it" data-a="mkhost" data-p="${p.id}"><span>親をまかせる</span></button>` : '') + `<button class="it" data-a="kick" data-p="${p.id}"><span>${sheet.sure ? 'もう一度押すと席を外します' : '席を外す'}</span></button><p class="note">席を外すと、その人のチップも台からなくなります。</p>`; },
    help: () => hd('遊び方と役', st ? 'menu' : '') + `<ol><li>手札は2枚。場に出る5枚と合わせた7枚から、いちばん強い5枚を作ります。</li><li>SBとBBの2人が、先に決まった額を出します。</li><li>番が来たら、フォールド（おりる）、コール（同じ額を出す）、レイズ（上げる）から選びます。だれも賭けていなければチェック（出さずに回す）もできます。</li><li>場の札は3枚、1枚、1枚の順に開き、そのたびに賭けます。</li><li>最後に残った人で手札を見せ合い、強い人がポットを取ります。引き分けは山分けです。</li></ol><h3>役の強さ（上ほど強い）</h3>` + RK.map(([n, c, k]) => `<div class="rk"><b>${n}</b><div>${c.match(/../g).map((x, i) => card(x, false, i < k ? '' : 'dm')).join('')}</div></div>`).join('') + `<p class="note">ストレートは A-2-3-4-5 も入ります。チップはゲーム内の点数です。</p>`,
  };
  const item = (t, s) => `<button class="it" data-a="open" data-s="${s}"><span>${t}</span><small>›</small></button>`;
  const sel = k => `<div class="sel">${v.players.map(p => `<button class="btn ${sheet[k] === p.id ? 'gold' : 'line'}" data-a="sel" data-k="${k}" data-p="${p.id}" aria-pressed="${sheet[k] === p.id}">${esc(p.name)}</button>`).join('')}</div>`;
  let histo = null;
  function open(s, p) { const top = !sheet || sheet.s !== s; sheet = { s, p }; histo = null; $('#veil').hidden = false; $('#sheet')._h = null; drawSheet(); if (top) $('#sheet').scrollTop = 0; if (s === 'hist') post('api/hist', { room: code, token, guest }).then(r => { histo = r.hist || []; if (sheet && sheet.s === 'hist') drawSheet(); }); }
  function drawSheet() { const vals = [...$('#sheet').querySelectorAll('input')].map(i => [i.id, i.value]), h = (SHEETS[sheet.s] || SHEETS.menu)(); if (put($('#sheet'), h)) for (const [id, x] of vals) { const e = document.getElementById(id); if (e && $('#sheet').contains(e)) e.value = x; } }
  function closeSheet() { sheet = null; $('#veil').hidden = true; put($('#sheet'), ''); }
  let tt = 0; function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2600); }
  const val = id => { const s = ($('#' + id) || {}).value || ''; const n = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[,，\s]/g, ''); return /^\d+$/.test(n) ? +n : NaN; };

  /* ---------- タップの処理 ---------- */
  const join = c => { code = c.toUpperCase(); token = mem.get('tok:' + code) || ''; spect = false; st = v = prev = null; seenLog = -1; upKey = ''; try { history.replaceState(null, '', '#' + code); } catch { } put($('#home'), '<h1 style="margin:auto">開いています…</h1>'); connect(); };
  const A = {
    async new(el) { el.disabled = true; const r = await post('api/new', {}); if (r.code) join(r.code); else { el.disabled = false; toast(r.err); } },
    back: el => join(el.dataset.c), go() { const c = $('#code').value.trim(); if (/^[A-Za-z0-9]{6}$/.test(c)) join(c); else toast('番号は6文字です'); },
    async seat(el) {
      const i = +el.dataset.i, p = v.players.find(p => p.seat === i);
      if (p) { if (me()) return; const r = await send({ op: 'claim', pid: p.id }); if (!r.err && !r.token) toast('ほかの人のスマホに確認を出しました'); return; }
      if (me()) return;
      const n = $('#nm').value.trim(); if (!n) { $('#nm').focus(); return toast('先に名前を入れてください'); }
      el.disabled = true; const r = await send({ op: 'join', name: n, seat: i }); el.disabled = false; if (!r.err) mem.set('name', n);
    },
    spect() { spect = true; prev = null; render(true); }, tab(el) { tab = el.dataset.t; prev = null; render(true); },
    flip(el) { const i = +el.dataset.i; if (!v.me || !v.me.cards[i]) return; play('flip'); up[i] = !up[i]; hand(); },
    chip(el) { const L = v.legal; play('chip'); amt = Math.min(L.maxTo, amt + +el.dataset.d); arm = 0; foot(document.body.classList.contains('vt')); },
    min() { play('chip'); amt = v.legal.minTo; arm = 0; foot(document.body.classList.contains('vt')); }, clr() { amt = 0; arm = 0; foot(document.body.classList.contains('vt')); },
    async do(el) {
      const k = el.dataset.k, turn = v.turn; if (busy === turn) return;
      if (k === 'allin' && !arm) { arm = 1; foot(document.body.classList.contains('vt')); return setTimeout(() => { if (arm && v.turn === turn) { arm = 0; foot(document.body.classList.contains('vt')); } }, 3000); }
      busy = turn; el.disabled = true; const r = await send({ op: 'act', type: k, to: k === 'raise' ? amt : undefined, turn, for: proxy === turn ? v.toAct : undefined });
      if (r.err) { busy = 0; if (v) foot(document.body.classList.contains('vt')); }
    },
    next() { send({ op: 'next', turn: v.turn }); }, undo() { send({ op: 'undo', turn: v.turn }); closeSheet(); }, auto() { send({ op: 'auto', on: !v.auto }); },
    proxy() { proxy = proxy === v.turn ? 0 : v.turn; closeSheet(); render(); },
    menu: () => open('menu'), open: el => open(el.dataset.s, el.dataset.p), close: closeSheet,
    snd() { snd = !snd; mem.set('snd', snd ? '1' : '0'); drawSheet(); if (snd) play('chip'); },
    sel(el) { sheet[el.dataset.k] = el.dataset.p; drawSheet(); },
    async addgo() { if (!sheet.a) return toast('人を選んでください'); const r = await send({ op: 'add', pid: sheet.a, amt: val('n1') }); if (!r.err) open('chips'); },
    async givego() { const from = host() ? sheet.a : me(); if (!from || !sheet.b) return toast('人を選んでください'); const r = await send({ op: 'give', from, to: sheet.b, amt: val('n1') }); if (!r.err) open('chips'); },
    async setgo() { const sb = val('n1'), bb = val('n2'), c = $('#n3') ? val('n3') : 0; let r = { err: null }; if (sb !== v.sb || bb !== v.bb) r = await send({ op: 'blinds', sb, bb }); if (!r.err && $('#n3') && c !== v.start) r = await send({ op: 'start', chips: c }); if (!r.err) closeSheet(); },
    out(el) { const p = v.players.find(p => p.id === el.dataset.p); send({ op: 'out', pid: p.id, on: !p.out }); },
    kick(el) { if (!sheet.sure) { sheet.sure = 1; return drawSheet(); } send({ op: 'kick', pid: el.dataset.p }).then(r => { if (!r.err) open('ops'); else { sheet.sure = 0; drawSheet(); } }); },
    mkhost(el) { send({ op: 'host', pid: el.dataset.p }); closeSheet(); }, behost() { send({ op: 'host', pid: me() }); closeSheet(); },
    async leave(el) { if (!me()) { spect = false; return render(); } if (!el._sure) { el._sure = 1; el.querySelector('span').textContent = 'もう一度押すと席を立ちます'; return; } const r = await send({ op: 'leave' }); if (!r.err) closeSheet(); },
    apv(el) { send({ op: 'approve', req: el.dataset.r, ok: !!el.dataset.ok }); },
    async share() { const u = url(); try { if (navigator.share) return await navigator.share({ title: 'ホールデム', text: 'ここから参加してください', url: u }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(u); toast('リンクをコピーしました'); } catch { toast(u); } },
  };
  document.addEventListener('click', e => {
    wake(); const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    if (el.id === 'veil' && e.target !== el) return;
    const f = A[el.dataset.a]; if (f) f.call(el, el);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  let rz = 0; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (v && !$('#vtable').hidden) { prev = null; table(true); } }, 80); }).observe($('#stage'));
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (/^[A-Za-z0-9]{6}$/.test(h) && h.toUpperCase() !== code) join(h); });

  /* ---------- はじまり ---------- */
  const h = location.hash.slice(1); if (/^[A-Za-z0-9]{6}$/.test(h)) join(h); else home();
}
