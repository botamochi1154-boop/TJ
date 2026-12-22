// 計算エンジン（ポット・役判定・勝率）と問題データ。直したら npm run verify で検証する
const RANKS = '23456789TJQKA', SUITS = 'shdc', SYM = {s:'♠', h:'♥', d:'♦', c:'♣'};
const ORDER = ['UTG','HJ','CO','BTN','SB','BB'];
const LEAKS = {
  1:{name:'コールドコール過多', short:'コールドコール', fix:'SBやHJからの安易なコールをやめ、3ベットかフォールドで考える。コールしていいのは、IPで値段の安いスーテッドコネクターなどの例外だけ。'},
  2:{name:'スクイーズと4ベットサイズ', short:'4ベット判断', fix:'前の2人のレンジの狭さを先に見る。打つと決めたら、安い4ベットではなく16〜18bbを入れる。'},
  3:{name:'リバーのブラフチェック', short:'リバー判断', fix:'バリューに勝てるか、完成ボードか、外れたフラッシュのスートを持っているか。この順で確かめてから決める。'},
  4:{name:'赤線（NSD）の攻撃性', short:'赤線の攻撃', fix:'相手が弱さを見せた瞬間を見逃さない。ただし、見せ合いで勝てる手はブラフに変えない。'},
};
const MODES = {
  A:{name:'プリフロップ矯正', sub:'Call撲滅ドリル', leaks:[1,2], text:'3ベットかフォールドか。境界線のハンドと、コールしていい例外を見分ける。'},
  B:{name:'リバー・ブラフチェック道場', sub:'3ステップ思考', leaks:[3], text:'完成ボードか、滑ったボードか。必要勝率と照らしてCall / Foldを決める。'},
  C:{name:'赤線防衛・攻撃ドリル', sub:'NSDの下げ止め', leaks:[4], text:'主導権のある場面で Check / 33% / 75% を選び、ストーリーを打ち切る。'},
};
const cards = s => s ? s.split(' ') : [];
const snap = p => [33,50,75].find(x=>Math.abs(x-p*100)<=1) ?? Math.round(p*100); // 0.1bb丸めの誤差を吸収
const r1 = x => Math.round(x*10)/10;

/* アクション列からポット・スタック・各席の状態を計算する。
   書式: "BTN r2.5, BB c" r=レイズ総額 b=ベット c=コール x=チェック f=フォールド */
function replay(q){
  const st = {}; ORDER.forEach(p => st[p] = {stack:100, bet:0, live:true, acted:false});
  let pot = 0; const put = (p,to) => {const d = r1(to-st[p].bet); st[p].stack = r1(st[p].stack-d); st[p].bet = to; pot = r1(pot+d)};
  put('SB',.5); put('BB',1);
  const log = [], frames = []; let last = -1, cur = 1;
  /* アニメーション用に、1アクションごとの盤面を記録する */
  const shot = (row,text,o={}) => frames.push({row, text, pot, board:streets.slice(0,row+1).flatMap(s=>s[2]), st:Object.fromEntries(ORDER.map(p=>[p,{...st[p]}])), ...o});
  const parse = s => s ? s.split(', ').map(a => {const [p,x] = a.split(' '); return {p, k:x[0], n:+x.slice(1)||0}}) : [];
  const skip = to => {const out = []; for(let i=(last+1)%6; ORDER[i]!==to; i=(i+1)%6) if(st[ORDER[i]].live){st[ORDER[i]].live = false; out.push(ORDER[i])}
    if(out.length) shot(0,out.join('・')+' はフォールド')};
  const streets = [['プリフロップ',q.pre,[]]];
  if(q.flop) streets.push(['フロップ',q.fa,cards(q.flop)]);
  if(q.turn) streets.push(['ターン',q.ta,[q.turn]]);
  if(q.river) streets.push(['リバー',q.ra,[q.river]]);
  shot(0,'');
  streets.forEach(([name,acts,cs],i) => {
    const gather = Object.fromEntries(ORDER.map(p=>[p,st[p].bet]));
    if(i){ ORDER.forEach(p => {if(st[p].bet<cur) st[p].live=false; st[p].bet=0}); cur = 0 }
    const row = {name, cards:cs, start:i?pot:1.5, acts:[]};
    if(i) shot(i,name+'が開く',{gather,street:true});
    parse(acts).forEach(a => {
      if(!i){ skip(a.p); last = ORDER.indexOf(a.p) }
      const before = pot; let label, amt = null, pct = null;
      if(a.k==='f'){st[a.p].live=false; label='フォールド'}
      else if(a.k==='x') label = 'チェック';
      else if(a.k==='c'){amt=cur; put(a.p,cur); label='コール'}
      else if(a.k==='b'){amt=a.n; pct=a.n/before; put(a.p,a.n); cur=a.n; label='ベット'}
      else {const n=row.acts.filter(x=>x.k==='r').length; amt=a.n; put(a.p,a.n); cur=a.n; label=n?(n+2)+'ベット':'オープン'}
      row.acts.push({...a,label,amt,pct});
      shot(i,`${a.p} が${label}${amt?' '+amt+'bb':''}${pct?`（${snap(pct)}%）`:''}`,{actor:a.p});
    });
    log.push(row);
  });
  if(!q.flop) skip(q.hero);
  shot(streets.length-1,'あなたの番',{actor:q.hero});
  const toCall = r1(cur-st[q.hero].bet), end = log[log.length-1];
  return {st, pot, cur, frames, toCall, log, streetPot:end.start, need: toCall>0 ? toCall/(pot+toCall) : null,
    board:[...cards(q.flop), ...cards(q.turn), ...cards(q.river)], lastPct:(end.acts[end.acts.length-1]||{}).pct};
}

/* heroが合計sizeまで入れたとき、相手oppが続けるのに必要な勝率 */
function priceFor(g,hero,size,opp){
  const pot = g.pot+size-g.st[hero].bet, pay = size-g.st[opp].bet;
  return pay/(pot+pay);
}

/* 役判定：大きいほど強い数値を返す */
function score(cs){
  const cnt = Array(13).fill(0), su = {s:[],h:[],d:[],c:[]};
  cs.forEach(c => {const r = RANKS.indexOf(c[0]); cnt[r]++; su[c[1]].push(r)});
  const straight = rs => {const s = new Set(rs); if(s.has(12)) s.add(-1); for(let h=12;h>=3;h--) if([0,1,2,3,4].every(i=>s.has(h-i))) return h; return -1};
  const val = (cat,ks) => {let v = cat; for(let i=0;i<5;i++) v = v*14+((ks[i]??-1)+1); return v};
  const fl = Object.values(su).find(a => a.length>=5), all = cnt.map((n,i)=>n?i:-1).filter(i=>i>=0).reverse();
  if(fl){const h = straight(fl); if(h>=0) return val(8,[h])}
  const of = n => all.filter(i => cnt[i]===n), q4 = of(4), t = of(3), p = of(2), not = (...x) => all.filter(i=>!x.includes(i));
  if(q4.length) return val(7,[q4[0],not(q4[0])[0]]);
  if(t.length && (t[1]!=null || p.length)) return val(6,[t[0],Math.max(t[1]??-1,p[0]??-1)]);
  if(fl) return val(5,[...fl].sort((a,b)=>b-a).slice(0,5));
  const h = straight(all); if(h>=0) return val(4,[h]);
  if(t.length) return val(3,[t[0],...not(t[0]).slice(0,2)]);
  if(p.length>1) return val(2,[p[0],p[1],not(p[0],p[1])[0]]);
  if(p.length) return val(1,[p[0],...not(p[0]).slice(0,3)]);
  return val(0,all.slice(0,5));
}
function handName(cs){
  const v = score(cs), cat = Math.floor(v/14**5), k = i => RANKS[Math.floor(v/14**(4-i))%14-1];
  return [`${k(0)}ハイ`,`${k(0)}のワンペア`,`${k(0)}と${k(1)}のツーペア`,`${k(0)}のスリーカード`,`${k(0)}ハイストレート`,`${k(0)}ハイフラッシュ`,`${k(0)}と${k(1)}のフルハウス`,`${k(0)}のフォーカード`,`${k(0)}ハイストレートフラッシュ`][cat];
}
const DECK = [...RANKS].flatMap(r => [...SUITS].map(s => r+s));
/* 相手の全コンボのうち、自分に勝つ／引き分ける手の数 */
function standing(hero,board){
  const dead = new Set([...hero,...board]), d = DECK.filter(c=>!dead.has(c)), me = score([...hero,...board]); let lose=0, tie=0, n=0;
  for(let i=0;i<d.length;i++) for(let j=i+1;j<d.length;j++){n++; const v = score([d[i],d[j],...board]); if(v>me) lose++; else if(v===me) tie++}
  return {lose,tie,n};
}
/* "AKs, 77, JTo:0.5, AhKh" → コンボ配列 */
function combos(txt,dead){
  const out = [];
  txt.split(', ').forEach(t => {
    const [h,w] = t.split(':'), wt = w?+w:1; let cs = [];
    if(h.length===4) cs = [[h.slice(0,2),h.slice(2)]];
    else for(const a of SUITS) for(const b of SUITS){
      if(h[0]===h[1]){ if(SUITS.indexOf(a)<SUITS.indexOf(b)) cs.push([h[0]+a,h[1]+b]) }
      else if((h[2]==='s')===(a===b)) cs.push([h[0]+a,h[1]+b]);
    }
    cs.filter(c=>!c.some(x=>dead.includes(x))).forEach(c=>out.push({c,w:wt,t}));
  });
  return out;
}
function rangeEq(q,board){
  const hero = cards(q.cards), dead = [...hero,...board], me = score(dead);
  const seen = new Set(); // 同じコンボは先に書いた方だけ数える（バリュー優先）
  const uniq = txt => combos(txt,dead).filter(({c}) => {const k = [...c].sort().join(''); return !seen.has(k) && seen.add(k)});
  const run = txt => uniq(txt).reduce((a,{c,w}) => {const v = score([...c,...board]); a.n+=w; a.win += v<me?w:v===me?w/2:0; return a},{n:0,win:0});
  const v = run(q.val), b = run(q.blf);
  return {value:v.n, valueWin:v.win, bluff:b.n, bluffWin:b.win, eq:(v.win+b.win)/(v.n+b.n)};
}
/* リバー用チェックリストの正解をボードから計算 */
function riverFacts(q,board){
  const hero = cards(q.cards), n = (cs,s) => cs.filter(c=>c[1]===s).length;
  const flush = [...SUITS].some(s=>n(board,s)>=3);
  const rs = new Set(board.map(c=>RANKS.indexOf(c[0]))); if(rs.has(12)) rs.add(-1);
  let four = false; for(let h=3;h<=12;h++) if([0,1,2,3,4].filter(i=>rs.has(h-i)).length>=4) four = true;
  const fs = [...SUITS].find(s=>n(board.slice(0,3),s)===2);
  const missed = !flush && fs;
  const e = rangeEq(q,board);
  return {value: e.valueWin>0, done: flush||four, block: !!(missed && hero.some(c=>c[1]===fs)), missed, flush, four};
}

/* ---------- 問題データ ---------- */
const P3 = (call,size) => [['fold','Fold',''],['call','Call',call],['raise','3Bet',size]];
const P4 = [['fold','Fold',''],['call','Call','7.5bb'],['small','4Bet','13bb'],['raise','4Bet','17bb']];
const CF = [['fold','Fold',''],['call','Call','']], BET = [['check','Check',''],['b33','Bet 33%',''],['b75','Bet 75%','']];
const BTNBB = 'BTN r2.5, BB c', F33 = 'BB x, BTN b1.8, BB c', TXX = 'BB x, BTN x', T75 = 'BB x, BTN b6.8, BB c', T50 = 'BB x, BTN b4.6, BB c';

const QS = [
/* ===== リーク1：コールドコール ===== */
{id:'A1',leak:1,title:'SB vs BTNオープン',hero:'SB',cards:'Kd Qc',pre:'BTN r2.5',opts:P3('あと2bb','11bb'),ans:'raise',
 why:'KQoはBTNの広いレンジに十分強く、AK・KK・QQをブロックします。SBからのコールは、BBに1.5bbで6bbを取りに行く好条件を渡したうえ、フロップ以降ずっとOOPです。',
 nsd:'3ベットなら、その場で4bbを取れる回数が増えて赤線が上がる。',trap:'「3ベットするほど強くないからコール」と、一番損な中間の選択に逃げている。'},
{id:'A2',leak:1,title:'SB vs BTNオープン',hero:'SB',cards:'Kh 6h',pre:'BTN r2.5',opts:P3('あと2bb','11bb'),ans:'fold',
 why:'SBはOOPで、レーキもかかり、BBも残っています。K6sはKがヒットしてもキッカーで負けやすく、3ベットのブラフ枠はK9s以上やA5s前後が優先です。',
 nsd:'毎回0.5bbの損で済ませる。フロップで降りて2.5bbを失う回数を減らす。',trap:'「スーテッドだから」とフラッシュの完成率を高く見積もっている（フロップで完成するのは約0.8%）。'},
{id:'A3',leak:1,title:'SB vs COオープン',hero:'SB',cards:'7s 6s',pre:'CO r2.5',opts:P3('あと2bb','11bb'),ans:'fold',
 why:'76sが利益を出すにはポジションと良いオッズが必要です。SBではどちらも欠け、COのレンジはBTNより強いのでフォールドも取りにくくなります。',
 nsd:'OOPのマルチウェイで降り続ける形は、赤線が落ちる典型例。',trap:'BTNなら続行できるハンドを、同じ感覚でSBでもプレイしている。'},
{id:'A4',leak:1,title:'SB vs UTGオープン',hero:'SB',cards:'Kc Qh',pre:'UTG r2.5',opts:P3('あと2bb','11bb'),ans:'fold',
 why:'UTGのレンジにはAK・AQ・KK・QQが濃く、KQoはヒットしても支配されがちです。コールはOOPで主導権もなく、3ベットしても強い手だけに続行されます。',
 nsd:'0.5bbの小さな赤線の損で、トップペア同士の大きな負けを避ける。',trap:'BTN相手の「KQoは3ベット」を、UTG相手にもそのまま当てはめている。'},
{id:'A5',leak:1,title:'HJ vs UTGオープン',hero:'HJ',cards:'Kd Qs',pre:'UTG r2.5',opts:P3('2.5bb','7.5bb'),ans:'fold',
 why:'UTGのタイトなレンジに支配されやすく、後ろにはまだ4人残っています。コールは3ベットで追い出されるか、マルチウェイに引き込まれるかのどちらかになりがちです。',
 nsd:'追加投資ゼロ。コール後に降ろされる2.5bbの損をなくす。',trap:'絵札2枚の見た目で判断し、UTGのレンジの狭さと後ろの4人を忘れている。'},
{id:'A6',leak:1,title:'HJ vs UTGオープン',hero:'HJ',cards:'As Qd',pre:'UTG r2.5',opts:P3('2.5bb','7.5bb'),ans:'raise',alt:'fold',
 why:'AQoはAA・QQ・AKをブロックするため、3ベットに回せる下限付近の手です。相手がかなりタイトならフォールドも正解圏。後ろに4人残すコールだけは避けます。',
 nsd:'3ベットでヘッズアップに絞り、フロップの主導権も持てる。',trap:'「AQoは強いが3ベットは怖い」とコールして、BTNやBBまで呼び込んでいる。'},
{id:'A7',leak:1,title:'BTN vs COオープン',hero:'BTN',cards:'Kh Qd',pre:'CO r2.5',opts:P3('2.5bb','8bb'),ans:'raise',
 why:'COの広めのレンジにはKJs・QJs・KTsなど、KQoが支配する手も残ります。IPの3ベットならブラインドを追い出し、ブロッカーも活きます。理論上コールが混ざることはありますが、VPIPとPFRの差を縮めるなら3ベットに固定します。',
 nsd:'プリフロップで4bbを取るルートと、フロップの小さなCベットで取るルートが増える。',trap:'「ポジションがあるからコールで十分」と、BBに安いオッズを渡している。'},
{id:'A8',leak:1,title:'BTN vs COオープン',hero:'BTN',cards:'Kc 6c',pre:'CO r2.5',opts:P3('2.5bb','8bb'),ans:'fold',alt:'raise',
 why:'基本はフォールドです。Kブロッカーを使う低頻度の3ベットブラフなら許容範囲ですが、コールするとキッカー負けのトップペアを量産します。',
 nsd:'降りればコストはゼロ。打つなら3ベットで赤線を取りに行く。',trap:'「BTNでスーテッドならコール」と、支配されるKxを例外扱いしている。'},
{id:'A9',leak:1,title:'BTN vs COオープン',hero:'BTN',cards:'7d 6d',pre:'CO r2.5',opts:P3('2.5bb','8bb'),ans:'call',alt:'raise',
 why:'これはコールしていい例外です。IPで支配されにくく、強いドローを引きやすく、当たれば大きなポットを取れます。3ベットに混ぜても構いません。',
 nsd:'コールしたら、フロップで外れてもターンのフロートやセミブラフで取り返す。',trap:'「コールは全部悪い」と極端に振れて、IPのスーテッドコネクターまで捨てている。'},
{id:'A10',leak:1,title:'BTN vs COオープン',hero:'BTN',cards:'Ac Th',pre:'CO r2.5',opts:P3('2.5bb','8bb'),ans:'raise',alt:'fold',
 why:'ATは3ベットかフォールドの境界線です。COが広くて降りるなら3ベット、タイトならフォールド。コールするとAJ・AQ・AKに支配されたまま、BBまで参加してきます。',
 nsd:'Aブロッカーが相手の4ベットレンジを減らし、3ベットが通りやすくなる。',trap:'「Aがあるから見に行く」と、Aがヒットしたときほど負ける形を作っている。'},
{id:'A11',leak:1,title:'BTNオープン → BBが安い3ベット',hero:'BTN',cards:'8h 7h',pre:'BTN r2.5, BB r8',opts:[['fold','Fold',''],['call','Call','あと5.5bb'],['raise','4Bet','20bb']],ans:'call',
 why:'あと5.5bbで11bbのポットに参加でき、必要勝率は33.3%です。IPで残りも92bbあり、87sは相手のオーバーペアから大きく取れます。安い3ベットへのIPスーテッドコネクターは、代表的なコールの例外です。',
 nsd:'ここで毎回降りると、相手の小さい3ベットがそのまま利益になる。',trap:'「3ベットされたら弱い手は全部フォールド」と、サイズを確認せずに降りている。'},
{id:'A12',leak:1,title:'BTNオープン → SBが大きい3ベット',hero:'BTN',cards:'7c 6c',pre:'BTN r2.5, SB r13',opts:[['fold','Fold',''],['call','Call','あと10.5bb'],['raise','4Bet','28bb']],ans:'fold',
 why:'10.5bbを払って16.5bbを取りに行くので、必要勝率は38.9%。安い3ベットの33.3%から大きく上がり、残りスタックとの比率も小さくなるため、76sの当たったときの利益では補えません。',
 nsd:'2.5bbの損で止める。大きいサイズに付き合わない。',trap:'「IPのスーテッドコネクターはコールOK」とだけ覚えて、値段を見ていない。'},

{id:'A13',leak:1,title:'HJ vs UTGオープン',hero:'HJ',cards:'Ah Td',pre:'UTG r2.5',opts:P3('2.5bb','7.5bb'),ans:'fold',
 why:'AToはUTGのAJ・AQ・AKに支配され、Aがヒットしても大きく負けやすい手です。後ろに4人残っているので、コールしても安く見られる保証はありません。',
 nsd:'ここは0bbで降りるだけ。フロップで降りる2.5bbの損を積み重ねない。',trap:'「エースがあるから参加できる」と、キッカーと相手の位置を見ていない。'},
{id:'A14',leak:1,title:'BTN vs UTGオープン',hero:'BTN',cards:'Kd Qh',pre:'UTG r2.5',opts:P3('2.5bb','8bb'),ans:'fold',alt:'raise',
 why:'BTNでも、相手がUTGならKQoはAK・AQ・KK・QQに支配される場面が増えます。基本はフォールド。UTGが広めに開く相手なら、低頻度の3ベットは許容です。',
 nsd:'CO相手の3ベットと、UTG相手のフォールド。相手の位置で線を引く。',trap:'「BTNだから大丈夫」と、ポジションだけで参加を決めている。'},
{id:'A15',leak:1,title:'SB vs BTNオープン',hero:'SB',cards:'7c 6c',pre:'BTN r2.5',opts:P3('あと2bb','11bb'),ans:'raise',alt:'fold',
 why:'BTNの広いレンジが相手なら、76sは3ベットのブラフに混ぜられます。コールされても強いドローを作れる手です。降りる相手でなければフォールドも正解圏。コールだけは外します。',
 nsd:'3ベットが通れば4bb。コールでは、この赤線の取り分が消える。',trap:'「スーテッドコネクターはコールする手」と決めつけ、OOPでも同じ扱いをしている。'},

/* ===== リーク2：コールド4ベット・スクイーズ ===== */
{id:'D1',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'Ah Qc',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'fold',
 why:'UTGのオープンに3ベットするHJのレンジは、QQ以上とAKが中心です。AQoはその大半に負けているか支配されています。4ベットを打っても、降りるのは元々勝っていた手だけです。',
 nsd:'ここでのフォールドは0bb。打って捕まる17bbの損と比べれば、赤線を守っている。',trap:'AQo単体の強さだけで見て、前の2人のレンジの狭さを見落としている。'},
{id:'D2',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'Kh Ks',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'raise',
 why:'KKは当然バリューの4ベットです。13bbだとHJは5.5bbで24.5bbを狙え、必要勝率は18.3%しかありません。17bbなら25.0%まで上がり、UTGも33.7%必要になります。',
 nsd:'適切なサイズなら、UTGの便乗コールを防いでヘッズアップに絞れる。',trap:'「降りてほしくないから安く」と、2人にオッズを渡してマルチウェイを招いている。'},
{id:'D3',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'As Ks',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'raise',
 why:'AKsはAAとKKのコンボを半分に減らし、コールされても勝率を保てます。3ベット額7.5bbの約2.3倍にあたる17bbなら、IPから無理なく圧力をかけられます。',
 nsd:'QQ以下やAQsを降ろせば、11.5bbがそのまま赤線に入る。',trap:'ハンド選択は正しいのに、13bbのほぼ最小レイズで全員に続行の理由を与えている。'},
{id:'D4',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'Ad Kc',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'raise',alt:'fold',
 why:'AKoはブロッカーが強く、コールド4ベットの下限付近です。HJが極端にタイト（QQ以上とAKのみ）ならフォールドも許容。コールは後ろの2人とUTGに再レイズの余地を残します。',
 nsd:'AKoとAQoの間に線を引くことが、4ベットで捕まる損を止める近道。',trap:'AKoとAQoを「似た強さ」とひとまとめにしている。AQoはAKに支配される側。'},
{id:'D5',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'Jh Jc',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'fold',alt:'call',
 why:'4ベットすると、続行してくるのはQQ以上とAKばかりで、下のペアは降ります。コールはIPなら一部混ざりますが、UTGがまだ残るため基本はフォールドです。',
 nsd:'JJを4ベットしてブラフに変える損をなくす。',trap:'「JJは4番目に強いペアだから」と、参加している全員のレンジを平均的に見ている。'},
{id:'D6',leak:2,title:'UTGオープン＋HJの3ベット',hero:'BTN',cards:'Ac 5c',pre:'UTG r2.5, HJ r7.5',opts:P4,ans:'fold',alt:'raise',
 why:'タイトな2人が相手なら基本はフォールドです。ブラフを混ぜるならA5sは有力候補で、AAとAKを減らし、コールされてもストレートとフラッシュの目が残ります。その場合も17bbを打ちます。',
 nsd:'打つなら、HJがオープンレイザーに広く3ベットする相手だと確認してから。',trap:'「ブロッカーがあるから打てる」と、相手がそもそも降りるレンジかを確認していない。'},
{id:'D7',leak:2,title:'COオープン＋BTNコール（スクイーズ）',hero:'SB',cards:'Ad Qs',pre:'CO r2.5, BTN c',opts:[['fold','Fold',''],['call','Call','あと2bb'],['small','3Bet','8bb'],['raise','3Bet','13bb']],ans:'raise',
 why:'同じAQoでも、COは広く、BTNはコールだけなのでAAやKKを持ちにくい状況です。オープンの4倍にコーラー1人分を足した約13bbで打ちます。8bbだとCOは5.5bbで14bbを狙え、必要勝率は28.2%。13bbなら35.6%まで上がります。',
 nsd:'2人とも降りれば6.5bb。スクイーズは赤線を増やす主要ルート。',trap:'「2人もいるから様子見のコール」で、BBまで含めた4人のポットをOOPで作っている。'},
{id:'D8',leak:2,title:'HJオープン＋COコール（スクイーズ）',hero:'BTN',cards:'As Ts',pre:'HJ r2.5, CO c',opts:[['fold','Fold',''],['call','Call','2.5bb'],['small','3Bet','7bb'],['raise','3Bet','12bb']],ans:'raise',alt:'call',
 why:'ATsはAのブロッカーと、コールされた後の伸びしろを両方持つスクイーズ候補です。コーラーのCOは強い手を3ベットしているはずなので、上のレンジが抜けています。IPなのでコールも許容です。',
 nsd:'2人とも降りれば6.5bb。12bbなら、HJは簡単には続けられない。',trap:'打つ判断は良くても、7bbで2人に安い値段を渡し、3人のポットにしている。'},

/* ===== リーク3：リバーのブラフキャッチ ===== */
{id:'B1',leak:3,title:'リバーでAが重なり75%ベット',hero:'BB',cards:'Ks 9s',pre:BTNBB,flop:'Ad 9h 4h',fa:F33,turn:'7c',ta:T50,river:'Ah',ra:'BB x, BTN b13.7',opts:CF,ans:'fold',
 val:'AKs, AKo, AQs, AQo, AJs, AJo:0.5, A9s, A7s, A5s:0.5, 99, 77, 44, KhQh, KhJh, KhTh, QhJh, QhTh, JhTh, Th8h, 8h7h, 8h6h, 7h6h, 6h5h',blf:'JTs:0.5, T8s, 86s, 65s, KQo:0.25, QJs:0.25',
 why:'ツーペアでもAは共通カードなので、実質は「9のペア」です。Aのトリップス、フラッシュ、フルハウスのすべてに負け、勝てるのは完全なブラフだけです。',
 nsd:'ここで13.7bbを払わないことが、青線（SD）の大きな漏れを止める。',trap:'「ツーペアになった」と喜び、相手のAxもまとめて強くなったことを見落としている。'},
{id:'B2',leak:3,title:'トップペアで75%ベットに直面',hero:'BB',cards:'Kc Qc',pre:BTNBB,flop:'Qs 7d 2d',fa:F33,turn:'Tc',ta:T75,river:'3d',ra:'BB x, BTN b17',opts:CF,ans:'fold',
 val:'AdJd, AdTd, Ad9d, Ad8d, Ad6d, Ad5d, Ad4d, AdKd, KdJd, KdTd, Kd9d, JdTd, Jd9d, Jd8d, Td9d, Td8d, 9d8d, 8d6d, 6d5d, 5d4d, AA, QQ, TT, 77, 22, AQs, AQo, QTs',blf:'KJs, J9s, AKo:0.25, AJo:0.25, 98s:0.5',
 why:'トップペアが勝てるバリューベットはほぼなく、最大のドローだったダイヤが完成しました。残るブラフはKJやJ9などのストレートドロー崩れだけで、必要な30%に届きません。',
 nsd:'22.7bbのポットは惜しくても、期待値がマイナスの17bbを足さない。',trap:'「ターンまで勝っていたはず」と、過去の強さでリバーのコールを決めている。'},
{id:'B3',leak:3,title:'トップペアで75%ベットに直面',hero:'BB',cards:'Kc Qc',pre:BTNBB,flop:'Qs 7d 2d',fa:F33,turn:'Tc',ta:T75,river:'3s',ra:'BB x, BTN b17',opts:CF,ans:'call',
 val:'AA, KK, QQ, TT, 77, 22, AQs, AQo, QTs',blf:'AdKd, AdJd, Ad9d:0.5, Ad8d:0.5, Ad6d:0.5, Ad5d:0.5, Ad4d:0.5, KdJd, Kd9d, Jd9d, Jd8d, 9d8d, 8d6d:0.5, 6d5d:0.5, KJs:0.5, J9s:0.5, AKo:0.25, AJo:0.25, 98s:0.5',
 why:'リバーが3♦ならフォールドですが、3♠なのでダイヤは滑り、相手のブラフ候補がそのまま残りました。自分がダイヤを持っていないので、外れたフラッシュドローを1つも減らしていません。',
 nsd:'ここで降りすぎると、相手の3発目のブラフが自動的に儲かる。',trap:'ボードの変化を見ず、「3発打つ人は強い」の一言で降りている。'},
{id:'B4',leak:3,title:'セカンドペアで75%ベットに直面',hero:'BB',cards:'As Th',pre:BTNBB,flop:'Ks Td 4s',fa:F33,turn:'2c',ta:T75,river:'7h',ra:'BB x, BTN b17',opts:CF,ans:'fold',
 val:'AA, KK, TT, 44, 22, AKs, AKo, KQs, KQo, KTs, KJs:0.5',blf:'AsQs, AsJs, As9s, As8s, As6s, As5s, As3s, QsJs, Qs9s, Js9s, 9s8s, 8s6s, 6s5s, QJo:0.5, QJs:0.5, Q9s:0.25, J9s:0.25',
 why:'ボードは滑っていますが、A♠が相手の外れたナッツフラッシュドローを丸ごと消しています。相手のブラフが減った分だけ、勝率が必要な30%をわずかに下回ります。際どい場面ほど、ブロッカーで決めます。',
 nsd:'ブラフキャッチは役の強さだけでなく、ブロッカーで候補を選ぶ。',trap:'「A♠はいいブロッカー」と思い込んでいる。フラッシュが外れた後は、コールに不利なカード。'},
{id:'B5',leak:3,title:'セカンドペアで75%ベットに直面',hero:'BB',cards:'Ac Th',pre:BTNBB,flop:'Ks Td 4s',fa:F33,turn:'2c',ta:T75,river:'7h',ra:'BB x, BTN b17',opts:CF,ans:'call',
 val:'AA, KK, TT, 44, 22, AKs, AKo, KQs, KQo, KTs, KJs:0.5',blf:'AsQs, AsJs, As9s, As8s, As6s, As5s, As3s, QsJs, Qs9s, Js9s, 9s8s, 8s6s, 6s5s, QJo:0.5, QJs:0.5, Q9s:0.25, J9s:0.25',
 why:'同じ役でもA♠T♥ならフォールド寄りですが、こちらはA♠を持たないので、相手のA♠xのブラフがすべて残ります。AはAA・AKのバリューも減らしてくれます。ただし余裕は小さいので、ブラフの少ない相手にはフォールドに寄せます。',
 nsd:'同じセカンドペアでも、降りる手と受ける手を分ければ降りすぎを防げる。',trap:'セカンドペアという役の名前だけで判断し、キッカーのスートを見ていない。'},
{id:'B6',leak:3,title:'トップペアで50%ベットに直面',hero:'BB',cards:'As Jc',pre:BTNBB,flop:'Jh 6h 3c',fa:F33,turn:'2s',ta:T75,river:'3h',ra:'BB x, BTN b11.4',opts:CF,ans:'fold',
 val:'AhKh, AhQh, AhTh, Ah9h, Ah8h, Ah7h, Ah5h, Ah4h, KhQh, KhTh, Kh9h, QhTh, Qh9h, Th9h, Th8h, 9h8h, 8h7h, 7h5h, 5h4h, AA, KK, QQ, JJ, 66, 22, A3s, 54s',blf:'KQs:0.5, T9s:0.5, 98s:0.5, 87s:0.5, AKo:0.25, KTs:0.25',
 why:'3が重なって役はツーペアになりましたが、QQ以上のオーバーペアには負けたままです。フラッシュも3のトリップスも完成し、必要勝率が25%でも足りません。',
 nsd:'「安いから」と払う11.4bbは、積み重なると青線を大きく削る。',trap:'必要勝率25%だけを見て、相手のレンジにブラフが何%あるかを数えていない。'},
{id:'B7',leak:3,title:'小さいフラッシュで75%ベットに直面',hero:'BB',cards:'8c 7c',pre:BTNBB,flop:'Kd 9c 5c',fa:F33,turn:'2s',ta:T75,river:'Jc',ra:'BB x, BTN b17',opts:CF,ans:'call',
 val:'KK, JJ, 99, 55, 22, KJs, KJo, K9s, AKs:0.5, AKo:0.5, QTs, AcKc, AcQc, AcTc, Ac6c, Ac4c, Ac3c, KcQc, KcTc, QcTc, Tc6c:0.5, 6c4c',blf:'QTo:0.25, T8s:0.5, 76s:0.5, AQo:0.25',
 why:'完成ボードですが、8♣7♣で作ったこのフラッシュはセット、ツーペア、ストレートに勝てます。「ブラフにしか勝てない手」ではなく、バリューの一部にも勝つ手なのでコールです。レイズは上のフラッシュにしかコールされにくいので不要です。',
 nsd:'勝っているショーダウンをきちんと取り、青線を伸ばす。',trap:'「完成ボードは降りる」と丸暗記し、ステップ1のバリュー比較を飛ばしている。'},
{id:'B8',leak:3,title:'リバーでボードがペアに',hero:'BB',cards:'Jc Tc',pre:BTNBB,flop:'Ts 7s 3d',fa:F33,turn:'5h',ta:T50,river:'3c',ra:'BB x, BTN b9.2',opts:CF,ans:'call',
 val:'AA, KK, QQ, JJ, TT, 77, 55, ATs, ATo, KTs, KTo:0.5, A3s, 64s:0.5',blf:'AsKs, AsQs, AsJs, As9s:0.5, As8s:0.5, KsQs, KsJs, QsJs, Qs9s, Js9s, 9s8s, 8s6s, J9s:0.5, 98s, 86s:0.5, AKo:0.25, AQo:0.25, KQo:0.25',
 why:'リバーの3は相手のレンジをほとんど強くしません。スペードと98のストレートドローが両方外れ、ブラフ候補が豊富です。50%ベットなら必要勝率は25%で足ります。',
 nsd:'小さめのベットに降りすぎないことが、赤線と青線の両方を守る。',trap:'「ボードがペア＝危険」と反応し、相手が3を持つコンボ数の少なさを確認していない。'},
{id:'B9',leak:3,title:'3ベットポットのリバー50%ベット',hero:'BTN',cards:'Td Th',pre:'BTN r2.5, SB r11, BTN c',flop:'Jd 6s 2s',fa:'SB b7.6, BTN c',turn:'9h',ta:'SB x, BTN x',river:'4c',ra:'SB b19',opts:CF,ans:'call',
 val:'AA:0.5, KK:0.5, QQ:0.5, AJs, KJs, QJs:0.5, JJ:0.25, 99',blf:'AsKs, AsQs, AsTs, As5s, As4s:0.5, KsQs, KsTs, QsTs, AKo:0.25, AQo:0.25, KQs:0.5, KQo:0.25',
 why:'SBはターンで一度チェックしており、最強クラスの手は減っています。スペードは外れ、AKやKQの高いカードも残っています。TTはスペードをブロックしていません。',
 nsd:'3ベットポットは1回の降りすぎの損が大きい。受ける手をきちんと残す。',trap:'「3ベットした側だからAAかKK」と、ターンのチェックという情報を捨てている。'},
{id:'B10',leak:3,title:'トップペアで75%ベットに直面',hero:'BB',cards:'Ac 8c',pre:BTNBB,flop:'8d 7c 2h',fa:F33,turn:'6s',ta:T50,river:'5d',ra:'BB x, BTN b13.7',opts:CF,ans:'fold',
 val:'A9s, K9s, Q9s, J9s, T9s, T9o:0.5, 98s, 97s, 96s, J9o:0.25, A4s, 54s, 64s, 44, 99, 88:0.5, 77:0.5',blf:'KQs:0.5, KJs:0.5, QJs:0.5, JTs:0.5, KQo:0.25, KJo:0.25, AKo:0.25, QTs:0.5',
 why:'5-6-7-8が並び、相手は9か4を1枚持つだけでストレートです。フラッシュが見えなくても、これは完成ボードです。トップペア・トップキッカーでもブラフにしか勝てません。',
 nsd:'フロップで強かった手を手放せれば、13.7bbが残る。',trap:'フラッシュだけを警戒して、4枚並びのストレートを完成ボードとして数えていない。'},
{id:'B11',leak:3,title:'トップペアで50%ベットに直面',hero:'BB',cards:'Kc Jh',pre:BTNBB,flop:'Kd 8s 4c',fa:F33,turn:'8d',ta:TXX,river:'3h',ra:'BB x, BTN b4.6',opts:CF,ans:'call',
 val:'AKs:0.5, AKo:0.5, KQs:0.5, KQo:0.5, KTs, KTo:0.5, K9s:0.5, A8s, 98s, 87s, 44:0.25',blf:'QJs:0.5, QTs:0.5, JTs:0.5, T9s:0.5, A5s:0.5, A2s:0.5, QJo:0.25, 76s:0.5, 65s:0.5',
 why:'BTNはターンをチェックしたので、強い8xやAKは減っています。KJはKTやK9の薄いバリューにも勝てるため、「ブラフにしか勝てない手」ではありません。',
 nsd:'勝っている手で降りないことも、赤線の下げ止まりにつながる。',trap:'8が重なったのを見て「ペアボードだから降りる」と反射的に決めている。'},
{id:'B12',leak:3,title:'チェックで回した後、BBが75%ベット',hero:'BTN',cards:'Qc Jd',pre:BTNBB,flop:'Qs 8d 4c',fa:F33,turn:'2s',ta:TXX,river:'8h',ra:'BB b6.8',opts:CF,ans:'call',
 val:'A8s, K8s, Q8s, J8s, T8s, 98s, 87s, 86s, KQo:0.5, QTs:0.5, Q9s:0.5, 22:0.5, 44:0.5',blf:'JTs, J9s, T9s, 76s, 65s:0.5, KJs:0.5, KTs:0.5, A5s:0.5, A3s:0.5, JTo:0.25, T9o:0.25',
 why:'8xは怖いですが、ボードに8が2枚出ているので残りは2枚だけです。こちらがターンをチェックして弱く見せた分、JTやT9などの外れたドローがブラフに回ります。QTやQ9の薄いバリューにも勝てます。',
 nsd:'自分が弱く見せた後のベットに毎回降りると、相手のブラフが止まらなくなる。',trap:'相手の8xだけを思い浮かべ、残りのコンボ数とブラフの量を数えていない。'},

/* ===== リーク4：赤線 ===== */
{id:'C1',leak:4,title:'ターンで相手がチェックした後のリバー',hero:'BB',cards:'7d 6d',pre:BTNBB,flop:'Ks 8d 4c',fa:F33,turn:'Qh',ta:TXX,river:'2s',ra:'',opts:BET,ans:'b75',alt:'b33',
 why:'BTNはターンで強いKやセットをベットするはずなので、レンジの上が抜けています。7ハイは見せ合いで勝てません。75%なら8や99〜JJにも圧力をかけられます。33%は主にAハイを降ろす次善の選択です。',
 nsd:'チェックすれば、ほぼ確実に9.1bbを失う。この1回が赤線の差になる。',trap:'「コールしたのに外れたから終わり」と、相手の弱さのサインを読んでいない。'},
{id:'C2',leak:4,title:'3ベットポット・乾いたフロップ',hero:'BTN',cards:'Ac Ks',pre:'CO r2.5, BTN r8, CO c',flop:'Qh 7d 2c',fa:'CO x',opts:BET,ans:'b33',
 why:'QQ・KK・AA・AQを多く持つのは3ベットした側です。乾いたボードでは、レンジ全体で小さく打てます。33%なら約25%のフォールドで元が取れ、66〜TTやAJにも難しい判断を迫れます。',
 nsd:'「3ベット→チェック→降ろされる」の流れを、最初の一手で断つ。',trap:'「AKが外れたからチェック」と自分の手だけを見て、レンジ全体の優位を使っていない。'},
{id:'C3',leak:4,title:'3ベットポット・ターンでフラッシュ完成',hero:'SB',cards:'Ah Qc',pre:'BTN r2.5, SB r11, BTN c',flop:'Th 6h 2c',fa:'SB b7.6, BTN c',turn:'Kh',ta:'',opts:BET,ans:'b75',alt:'b33',
 why:'K♥は3ベットした側に有利なカードです。A♥で相手のナッツフラッシュを消し、自分にはナッツフラッシュドローとJのガットショットがあります。75%で88〜JJやTxに圧力をかけ、コールされても伸びる手です。',
 nsd:'怖いカードを味方にして、23bb超のポットをショーダウンなしで取る。',trap:'フラッシュ完成を「自分にとって怖いカード」としか見ていない。相手にとっても怖い。'},
{id:'C4',leak:4,title:'リバーでボードがダブルペア',hero:'BB',cards:'6s 5s',pre:BTNBB,flop:'Kc 7s 4d',fa:F33,turn:'4h',ta:TXX,river:'7d',ra:'',opts:BET,ans:'b75',
 why:'7や4を多く持つのはBB側です。BTNはターンのチェックで、強いKやフルハウスを減らしています。フロップでコールした7xや4xのストーリーがつながり、Aハイや88〜QQは75%に耐えにくくなります。',
 nsd:'自分の6-5はボードと同じ役。チェックしても、良くて引き分けにしかならない。',trap:'「ボードがペアだらけで怖い」と、フルハウスを持てるのがどちらかを考えていない。'},
{id:'C5',leak:4,title:'リバーでフラッシュが完成',hero:'BB',cards:'Kd Td',pre:BTNBB,flop:'Jd 8d 3s',fa:F33,turn:'5c',ta:TXX,river:'2d',ra:'',opts:BET,ans:'b75',
 why:'2番目に強いKハイフラッシュです。ターンでチェックした相手は、リバーもチェックで回しやすいので、自分から打って取ります。Jxや99〜TT、小さいフラッシュからの75%のコールが狙いです。',
 nsd:'ここで強い手を打つからこそ、同じサイズのブラフが通る。',trap:'「チェックレイズで大きく取る」と待って、チェックで回されて0bbで終わる。'},
{id:'C6',leak:4,title:'ミドルペアで迎えたリバー',hero:'BB',cards:'9s 8s',pre:BTNBB,flop:'Qs 9d 4c',fa:F33,turn:'2h',ta:TXX,river:'6c',ra:'',opts:BET,ans:'b33',alt:'check',
 why:'BTNのターンチェックでQxは減り、9のペアは勝っていることが多い状況です。33%なら4x・6x・22〜88・Aハイの一部がコールします。75%では弱い手が降りて、強い手だけが残ります。',
 nsd:'小さいベットは薄いバリューを取りつつ、相手のブラフの機会も奪う。',trap:'「打つなら大きく」と、サイズの目的（誰にコールされたいか）を決めずに打っている。'},
{id:'C7',leak:4,title:'リバーでチェックが回ってきた',hero:'BTN',cards:'Ac 7c',pre:BTNBB,flop:'Js 7d 2c',fa:F33,turn:'4h',ta:TXX,river:'Qd',ra:'BB x',opts:BET,ans:'check',
 why:'7のペアは、相手の外れた手やAハイ、小さなペアにそのまま勝てます。Q♦で相手のJxやQxにはさらに負けやすくなり、ベットしても弱い手はほとんどコールしません。',
 nsd:'打つべきでない場面もある。ここは青線で取る手を残すのが正解。',trap:'「赤線を上げたい」が先に立ち、勝てる手をブラフに変えている。'},
{id:'C8',leak:4,title:'リバーで3発目を打つか',hero:'BTN',cards:'6s 5s',pre:BTNBB,flop:'Ks 9s 4d',fa:F33,turn:'2h',ta:T75,river:'Jc',ra:'BB x',opts:BET,ans:'check',
 why:'6♠5♠は、相手が降りるはずの「外れたスペード」を自分で減らしています。残るのはKxなどコールする手の割合が高いレンジです。3発目は、相手の降りる手を残すハンドに任せます。',
 nsd:'全部の外れた手を打つとブラフ過多。諦める手を決めれば、残りのブラフが通る。',trap:'「見せたら負けるから打つしかない」と、相手の降りる手を自分が持っていることに気づいていない。'},
{id:'C9',leak:4,title:'リバーで3発目を打つか',hero:'BTN',cards:'Qd Th',pre:BTNBB,flop:'Ks 9s 4d',fa:F33,turn:'2h',ta:T75,river:'5c',ra:'BB x',opts:BET,ans:'b75',
 why:'スペードを持たないので、相手の外れたフラッシュドローが丸ごと残ります。Qハイではショーダウンで勝てる見込みが薄く、QでKQ、TでKTも減らせます。フロップから強いKxの打ち方で一貫しており、75%が自然なサイズです。',
 nsd:'75%ベットは、相手が約43%降りれば利益が出る。',trap:'フロップとターンで打ったのに、リバーで急に怖くなってストーリーを途中で切っている。'},
{id:'C10',leak:4,title:'3ベット後、チェック→チェックで来たA',hero:'SB',cards:'Kc Qc',pre:'BTN r2.5, SB r11, BTN c',flop:'9h 6d 5c',fa:'SB x, BTN x',turn:'As',ta:'',opts:BET,ans:'b75',alt:'b33',
 why:'9-6-5では慎重にチェックする場面がありますが、ターンのAは3ベットした側のレンジに強く当たります。BTNはフロップでチェックしており、77・88・TT・JJや9xはAに耐えにくい手です。',
 nsd:'フロップのチェックは諦めではない。ここで打てば23bbを取り返せる。',trap:'一度チェックした時点で主導権を捨てたと思い込み、ターンも続けてチェックしている。'},
{id:'C11',leak:4,title:'Aハイでチェックが回ってきたリバー',hero:'BTN',cards:'Ac Td',pre:BTNBB,flop:'Kh 8s 4c',fa:F33,turn:'2d',ta:TXX,river:'3h',ra:'BB x',opts:BET,ans:'check',
 why:'ATはBBの外れたドローやQハイ、Jハイにそのまま勝てます。33%では8xや4xはほとんど降りず、降りるのは元々勝っていた手ばかりです。',
 nsd:'ここは青線で取る場面。赤線を狙うのは、見せ合いで勝てない手のとき。',trap:'「チェックされたら必ず打つ」と、勝てるAハイまでブラフにしている。'},
{id:'C12',leak:4,title:'3ベットポット・Aハイの乾いたフロップ',hero:'BTN',cards:'Qh Jh',pre:'CO r2.5, BTN r8, CO c',flop:'Ac 7d 3s',fa:'CO x',opts:BET,ans:'b33',
 why:'AA・AK・AQを多く持つのは3ベットした側です。乾いたAハイなら、何も当たっていないQJでも33%で打てます。COの88〜TTやKQは、小さなベットでも続けにくくなります。',
 nsd:'5.8bbで17.5bbを取りに行く。4回に1回降りれば元が取れる。',trap:'「Aを持っていないから打てない」と、相手もAを多くは持っていないことを忘れている。'},
];

export { RANKS, SUITS, SYM, ORDER, MODES, cards, snap, r1, replay, priceFor, score, handName, DECK, standing, combos, rangeEq, riverFacts, QS, LEAKS };
