import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import htm from 'htm';
import './style.css';
import { RANKS, SYM, ORDER, cards, snap, r1, replay, priceFor, handName, standing, combos, rangeEq, riverFacts, QS } from './core.js';

const html = htm.bind(React.createElement);
const KEY = 'leak-suits.v1', byId = Object.fromEntries(QS.map(q=>[q.id,q]));
const GOAL_N = 10, GOAL_OK = 8;                       // スート獲得の条件：直近10問で8問正解
const SPEED = {normal:['標準',460],fast:['速い',230],off:['なし',0]};
/* 4つの弱点＝4つのスート */
const SUIT = {1:{m:'♠',name:'コール',long:'コールしすぎ',text:'3ベットかフォールドか。迷ってコールする癖を直す。'},2:{m:'♥',name:'4ベット',long:'4ベットの判断',text:'前の2人のレンジを、先に読む。'},
  3:{m:'♦',name:'リバー',long:'リバーの降りどき',text:'完成ボードか、滑ったボードか。'},4:{m:'♣',name:'攻め',long:'攻めのベット',text:'相手の弱さを見て、打ち切る。'}};
const LS = [1,2,3,4];
/* 解答後の見出し（|で改行） */
const HEAD = {
A1:'SBからは|攻めるか、|降りるか。',A2:'スーテッドは|免罪符に|ならない。',A3:'席が悪いと|76sは|ただの札。',A4:'UTGには|KQでも|足りない。',A5:'後ろに|まだ4人。|降りどき。',A6:'入るなら|主導権ごと|取りに行く。',A7:'コールは、|BBへの|招待状。',A8:'K6sの|コールは、|負けの入口。',A9:'これが|コールの|例外。',A10:'見に行く|くらいなら|打つ。',A11:'安いなら|付き合う|価値がある。',A12:'同じ手でも|値段が|高すぎる。',A13:'Aだけでは|席に|着けない。',A14:'BTNでも|UTGには|敬意を。',A15:'76sは|打つほうが|強い。',
D1:'AQoを|捨てられる|人が勝つ。',D2:'強い手ほど|きちんと|大きく。',D3:'打つなら|17bb。|安売りしない。',D4:'AKoは|打てる手の|下限。',D5:'2人の前では|JJも|小さい。',D6:'降りない|相手に|ブラフは無し。',D7:'2人まとめて|降ろしに|行く。',D8:'挟まれた|2人を|絞り出す。',
B1:'見た目は|ツーペア、|中身は9。',B2:'ドローは|もう|完成した。',B3:'外れたのは|相手の|ほう。',B4:'A♠が|相手の|ブラフを消す。',B5:'A♠がない。|だから|受けられる。',B6:'安くても|負けは|負け。',B7:'完成ボードで|こちらも|完成。',B8:'3は残り|2枚だけ。|怖がらない。',B9:'一度|止まった|相手は弱い。',B10:'9か4、|1枚あれば|負ける。',B11:'勝てる|バリューが|ちゃんとある。',B12:'弱く見せた。|だから|打ってきた。',
C1:'弱さを|見せたのは|相手。',C2:'外れても|レンジは|こちらが上。',C3:'怖いカードは|相手にも|怖い。',C4:'ペアだらけの|ボードは|こちらの味方。',C5:'待つより|自分から|取りに行く。',C6:'小さく打って|小さく|もらう。',C7:'勝てる手を|ブラフに|しない。',C8:'諦めるのも|作戦の|うち。',C9:'3発目まで|話を|通す。',C10:'Aが落ちた。|主導権を|取り返す。',C11:'Aハイで|もう十分|戦える。',C12:'Aがなくても|Aの顔で|打つ。'};
const EMPTY = {stats:{}, review:[], recent:{}, hist:{}, won:{}, seen:{}, days:{}, log:{}, showNeed:true, force:false, speed:'normal', daily:10, len:10, vpip:null, pfr:null};
const load = () => {let s; try{s = {...EMPTY, ...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{s = {...EMPTY}}
  s.hist = {...s.recent, ...s.hist}; s.won = {...s.won}; LS.forEach(l=>{if(okOf(s,l)>=GOAL_OK) s.won[l] ??= day()}); return s};
const save = s => {try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
/* 途中のセット。アプリを閉じても続きから再開できる */
const RUN = KEY+'.run';
const loadRun = () => {try{const r = JSON.parse(localStorage.getItem(RUN)||'null'); return r&&!r.done&&Array.isArray(r.ids)&&r.ids.length&&r.ids.every(i=>byId[i])&&Array.isArray(r.answers)&&r.ids[r.i] ? r : null}catch{return null}};
const saveRun = r => {try{r&&!r.done ? localStorage.setItem(RUN,JSON.stringify(r)) : localStorage.removeItem(RUN)}catch{}};
/* 記録の引き継ぎコード */
const toCode = s => 'LS1.'+btoa(JSON.stringify(s));
const fromCode = c => {try{const o = JSON.parse(atob(c.trim().replace(/^LS1\./,''))), n = {...EMPTY}; if(!o||typeof o.days!=='object'||typeof o.recent!=='object') return null;
  for(const k in EMPTY){const v = o[k], e = EMPTY[k]; if(v==null) continue; if(e===null?typeof v==='number':typeof v===typeof e&&Array.isArray(v)===Array.isArray(e)) n[k] = v}
  n.review = n.review.filter(i=>byId[i]); if(!SPEED[n.speed]) n.speed = 'normal'; return n}catch{return null}};
const shuffle = a => {a=[...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]} return a};
const pc = x => (x*100).toFixed(1)+'%', bb = x => r1(x)+'bb', sum = a => a.reduce((x,y)=>x+y,0);
const date = (back=0) => {const d = new Date(); d.setDate(d.getDate()-back); return d}, day = back => {const d = date(back); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
const WD = '日月火水木金土';
const verdict = (q,a) => a===q.ans?'best':a===q.alt?'ok':'ng';
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const rec = (s,l) => s.recent[l]||[], okOf = (s,l) => sum(rec(s,l));
const weakest = s => [...LS].sort((a,b)=>(!!s.won[a]-!!s.won[b]) || (okOf(s,a)-okOf(s,b)));
const wonN = s => LS.filter(l=>s.won[l]).length;
/* その日のチップ。1=正解 0=不正解 null=正誤の記録がない古い分 */
const chipsOf = (s,k) => {const l = s.log[k]||[]; return [...Array(Math.max(0,(s.days[k]||0)-l.length)).fill(null), ...l]};
const chipCls = v => v==null?'old':v?'win':'lose';
const OFF = [0,5,1,7,2,4,3,6,1,4];
/* まだ解いた回数の少ない問題から出す */
const drawQ = (s,ls,n) => shuffle(QS.filter(q=>ls.includes(q.leak))).sort((a,b)=>(s.seen[a.id]||0)-(s.seen[b.id]||0)).slice(0,n).map(q=>q.id);
const mix = (s,n) => {const w = weakest(s), c = [0,0,0,0]; for(let i=0;i<n;i++) c[i%4]++; return shuffle(w.flatMap((l,i)=>drawQ(s,[l],c[i])))};

/* ---------- 部品 ---------- */
const SIZE = {hand:'hc', board:'bc', lg:'w-[62px] h-[86px] text-[32px]', md:'w-[45px] h-[61px] text-[23px]', sm:'w-[31px] h-[42px] text-[15px]'};
const R10 = c => c[0]==='T'?'10':c[0];
const Card = ({c,size='md',cls='',delay=0}) => html`<span class=${`card ${c[1]} ${SIZE[size]} ${cls}`} style=${{animationDelay:delay+'ms'}} role="img" aria-label=${SYM[c[1]]+R10(c)}><span>${R10(c)}</span><i>${SYM[c[1]]}</i></span>`;
const BigCard = ({c,w,h,rot,cls='',style={},delay=0}) => html`<div class=${cls} style=${{...style,animationDelay:delay+'ms'}}><div class=${`card big ${c[1]}`} style=${{width:w,height:h,transform:`rotate(${rot}deg)`,fontSize:w*.44}}><span>${R10(c)}</span><i style=${{fontSize:'1.15em'}}>${SYM[c[1]]}</i></div></div>`;
const Txt = ({c}) => html`<b class=${`ts ${c[1]} whitespace-nowrap`}>${R10(c)}${SYM[c[1]]}</b>`;
const Btn = ({main=true,class:c='',...p}) => html`<button ...${p} class=${`tap min-h-[60px] px-5 rounded-[14px] ${main?'bg-ink text-bg d text-[19px]':'bg-transparent font-bold shadow-[inset_0_0_0_2px_currentColor]'} ${c}`}/>`;
const Switch = ({id,on,set,label}) => html`<button id=${id} role="switch" aria-checked=${on} onClick=${()=>set(!on)} class="flex items-center justify-between gap-3 w-full min-h-[58px] bg-transparent p-0 text-left"><span>${label}</span>
  <span class=${`w-[58px] h-8 rounded-full p-1 flex-none ${on?'bg-ok':'bg-line'}`}><span class=${`block w-6 h-6 rounded-full bg-ink transition-transform ${on?'translate-x-[26px]':''}`}></span></span></button>`;
const Seg = ({id,label,opts,v,set}) => html`<div class="flex items-center justify-between gap-2 min-h-[58px]"><span>${label}</span><div class="flex gap-1">${opts.map(([k,l,sub])=>html`<button key=${k} id=${id+'-'+k} aria-pressed=${v===k} onClick=${()=>set(k)} class=${`min-h-[46px] min-w-[54px] px-2 rounded-[10px] font-bold leading-tight ${v===k?'bg-ink text-bg':'bg-transparent text-mute'}`}>${l}${sub&&html`<span class="block text-[13px] font-medium">${sub}</span>`}</button>`)}</div></div>`;
const Close = () => html`<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2 16 16M16 2 2 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/></svg>`;
const Back = () => html`<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3 5.5 10l7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>`;
const Head = ({t,cls}) => html`<h1 class=${`d ${cls}`}>${t.split('|').map((x,i)=>html`<span key=${i} class="block whitespace-nowrap">${x}</span>`)}</h1>`;

/* ---------- テーブル ---------- */
/* 席：0=自分（下）から時計回り。[席x,y, チップx,y]（%） */
const POS = [[50,84,50,56],[11,73,20,56],[11,24,29,29],[50,10,50,27],[89,24,71,29],[89,73,80,56]];
function Table({q,fr,out,onTap}){
  const h = ORDER.indexOf(q.hero), hc = cards(q.cards);
  return html`<div class="oval relative w-full flex-1 min-h-[266px] max-h-[490px]" onClick=${onTap}>
    ${POS.map(([x,y,cx,cy],i) => {
      if(!i&&q.flop){cx=22; cy=89} // ボードがある問題では、自分のチップを手札の横に置く
      const p = ORDER[(h+i)%6], s = fr.st[p], v = {'--x':cx+'%','--y':cy+'%','--sx':x+'%','--sy':y+'%'}, bet = i===0&&out?.bet ? out.bet : s.bet;
      return html`<div key=${p}>
        ${i>0 && html`<div class=${`at seat w-[68px] rounded-lg py-1 text-center leading-[1.2] ${s.live?'bg-bg':'bg-[#0c3b2c] text-[#a4c4b6]'} ${fr.actor===p?'now':''}`} style=${{'--x':x+'%','--y':y+'%'}}>
          <div class="font-black text-[16px]">${p}</div><div class="text-[13px]">${s.live?bb(s.stack):'降りた'}</div>
          <span class=${`backs absolute -top-3 -right-2 flex ${s.live?'':'out'}`}><i class="back"></i><i class="back -ml-2.5 rotate-12"></i></span></div>`}
        ${fr.gather?.[p]>0 && html`<div key=${'g'+fr.row} class="at chip gather" style=${v}>${bb(fr.gather[p])}</div>`}
        ${bet>0 && html`<div key=${fr.row+'-'+bet} class="at chip" style=${v}>${bb(bet)}</div>`}
      </div>`})}
    <div class="absolute inset-x-0 bottom-1.5 text-center pointer-events-none">
      <div key=${out?.fold?'m':'d'} class=${`flex gap-1 justify-center ${out?.fold?'muck':''}`}>${hc.map((c,i)=>html`<${Card} key=${c} c=${c} size="hand" cls=${out?.fold?'':'deal'} delay=${i*90}/>`)}</div>
      <div class=${`mt-1 inline-block relative rounded-lg text-[14px] font-bold px-2.5 leading-6 whitespace-nowrap ${out?'bg-gold text-bg':'bg-ink text-bg'}`}>${out?'最善は '+out.label:`${q.hero} あなた ${bb(fr.st[q.hero].stack)}`}</div></div>
    <div class=${`absolute inset-x-0 flex flex-col items-center pointer-events-none ${q.flop?'top-[33%]':'top-[36%]'}`}>
      ${q.flop ? html`<div class="flex gap-1 boardrow">${fr.board.map((c,i)=>html`<${Card} key=${c} c=${c} size="board" cls="flip" delay=${i<3?i*80:0}/>`)}</div>` : ''}
      <div class=${`font-bold ${q.flop?'text-[15px] leading-[22px]':'text-[17px]'}`}>ポット <b key=${fr.pot} class=${`pop font-black ${q.flop?'text-[17px]':'text-[27px]'}`}>${bb(fr.pot)}</b></div>
    </div></div>`;
}
/* 4ストリートの流れ。押すとその場面に戻る */
const brief = r => {const a = [...r.acts].reverse().find(a=>'rb'.includes(a.k)); return !r.acts.length ? '−' : !a ? 'チェック' : `${a.p} ${a.pct?snap(a.pct)+'%':r1(a.amt)+'bb'}`};
function Streets({q,g,fr,f,last,jump,again}){
  const row = g.log[fr.row], many = g.log.length>1;
  return html`<div class="px-3">
    ${many&&html`<div class="grid" style=${{gridTemplateColumns:`repeat(${g.log.length},minmax(0,1fr))`}}>${g.log.map((r,i)=>{const on = i===fr.row;
      return html`<button key=${i} id=${'street-'+i} aria-pressed=${on} onClick=${()=>jump(i)} class=${`min-h-[46px] px-0 leading-tight bg-transparent ${on?'text-ink':'text-mute'}`} style=${{borderTop:`3px solid ${on?'#f0c860':'#2a3d35'}`}}>
        <span class="block text-[13px]">${r.name}</span><b class="block text-[13px] whitespace-nowrap">${i<=fr.row?brief(r):'…'}</b></button>`})}</div>`}
    <div class="flex items-center gap-2 min-h-11"><p class="flex-1 text-[14px] leading-snug">${row.cards.length>0&&row.cards.map(c=>html`<span key=${c} class="mr-1.5"><${Txt} c=${c}/></span>`)}
      ${f<last ? fr.text : html`${row.acts.map((a,j)=>html`<span key=${j}>${j?' → ':''}<b class=${a.p===q.hero?'text-gold':''}>${a.p}</b> ${a.label}${a.amt?' '+r1(a.amt):''}</span>`)}${fr.row===g.log.length-1?html`${row.acts.length?' → ':''}<b class="text-gold whitespace-nowrap">あなたの番</b>`:''}`}</p>
      <button id="replay" onClick=${again} class="min-h-11 pl-3 pr-0 bg-transparent text-mute text-[14px] font-bold whitespace-nowrap">${f<last?'スキップ':'もう一度見る'}</button></div></div>`;
}
/* 状況を一文にする */
function situation(q,g){
  const end = g.log[g.log.length-1], a = end.acts[end.acts.length-1], me = `あなたは${q.hero}。`;
  if(!q.flop){ let n = 0; return end.acts.map(x=>{const who = x.p===q.hero?'あなた':x.p; return x.k==='c'?`${who}がコール。`:n++===0?`${who}が2.5bbで開いた。`:`${who}が${r1(x.amt)}bbに3ベット。`}).join('')+me }
  if(a) return a.k==='b' ? `${end.name}で${a.p}が${snap(a.pct)}%ベット。${me}` : `${end.name}、${a.p}がチェック。${me}`;
  const prev = g.log[g.log.length-2], opp = ORDER.find(p=>p!==q.hero&&g.st[p].live), chk = prev.acts.find(x=>x.p===opp&&x.k==='x');
  return chk ? `${opp}は${prev.name}をチェック。${end.name}はあなたから。` : `${end.name}で${Txt2(end.cards[0])}。あなたから動く。`;
}
const Txt2 = c => R10(c)+SYM[c[1]];
/* ---------- 解説の図 ---------- */
const Bar = ({label,v,tone='bg-ok',text}) => html`<div class="mt-2"><div class="flex justify-between gap-3 text-[14px]"><span>${label}</span><b class="whitespace-nowrap">${text}</b></div><div class="h-6 rounded bg-line/50 mt-1 overflow-hidden"><div class=${`grow h-full rounded ${tone}`} style=${{width:Math.min(100,v*100)+'%'}}></div></div></div>`;
/* コールを100回したときの勝ち負けを点で並べる */
function Hundred({eq,need}){
  const w = Math.round(eq*100), n = Math.round(need*100);
  return html`<div><p class="text-[17px] font-black leading-snug">この場面で100回コールすると <b class=${w>=n?'text-ok':'text-ng'}>${w}勝${100-w}敗</b>。必要なのは <b class="text-gold">${n}勝</b>。</p>
    <div class="grid grid-cols-20 gap-1 mt-2" role="img" aria-label=${`100回中${w}勝。必要${n}勝`}>${Array.from({length:100},(_,i)=>html`<i key=${i} class=${`dot aspect-square rounded-full ${i<w?'bg-ink':'bg-line'}`} style=${{animationDelay:i*7+'ms',boxShadow:i===n-1?'0 0 0 2px var(--color-panel),0 0 0 4px var(--color-gold)':'none'}}></i>`)}</div>
    <p class="text-[14px] text-mute mt-1.5">塗った丸が勝ち。金の輪まで届けば、コールで利益が出ます。</p></div>`;
}
function Figure({q,g}){
  if(q.leak===3) return html`<${Hundred} eq=${rangeEq(q,g.board).eq} need=${g.need}/>`;
  if(q.leak===4) return html`<div><p class="text-[17px] font-black leading-snug">ブラフの元が取れるフォールド率</p><${Bar} label="33%ベット" v=${.33/1.33} tone="bg-ink" text="25%"/><${Bar} label="75%ベット" v=${.75/1.75} tone="bg-ink" text="43%"/></div>`;
  const sizes = q.opts.filter(o=>['small','raise'].includes(o[0])).map(o=>parseFloat(o[2]));
  if(q.leak===2){
    const opp = q.pre.startsWith('UTG r2.5, HJ')?'HJ':q.pre.slice(0,q.pre.indexOf(' '));
    return html`<div><p class="text-[17px] font-black leading-snug">あなたが打ったとき、${opp}が続けるのに必要な勝率</p>${sizes.map((s,i)=>{const e = priceFor(g,q.hero,s,opp); return html`<${Bar} key=${s} label=${`${s}bb（${i?'適正':'安い'}）`} v=${e} tone=${i?'bg-ok':'bg-ng'} text=${pc(e)}/>`})}<p class="text-[14px] text-mute mt-1.5">安いサイズほど、相手は楽に続行できます。</p></div>`;
  }
  if(g.st.BB.live && g.st.BB.bet===1 && q.hero!=='BB'){
    const c = priceFor(g,q.hero,g.cur,'BB'), r = priceFor(g,q.hero,sizes[0],'BB');
    return html`<div><p class="text-[17px] font-black leading-snug">BBがポットに参加するのに必要な勝率</p><${Bar} label="あなたがコール" v=${c} tone="bg-ng" text=${pc(c)}/><${Bar} label=${`あなたが${sizes[0]}bbに3ベット`} v=${r} text=${pc(r)}/><p class="text-[14px] text-mute mt-1.5">コールすると、BBはほぼ何でも参加できます。</p></div>`;
  }
  return html`<div><p class="text-[17px] font-black leading-snug">このコールに必要な勝率</p><${Bar} label=${`${bb(g.toCall)}払って${bb(g.pot)}を狙う`} v=${g.need} tone=${q.ans==='call'?'bg-ok':'bg-ng'} text=${pc(g.need)}/></div>`;
}

const STEPS = [['value','相手のバリューベットの一部に勝てる？','勝てないなら「ブラフにしか勝てない手」。フォールド寄り'],
  ['done','フラッシュかストレートの完成ボード？','完成ならフォールド寄り、滑ったならコール寄り'],
  ['block','外れたフラッシュのスートを持っている？','持っていると相手のブラフが減る。フォールド寄り']];

const JA = {Fold:'降りる',Call:'コール','3Bet':'3ベット','4Bet':'4ベット',Check:'チェック','Bet 33%':'33%ベット','Bet 75%':'75%ベット'};
const nameOf = (q,k) => JA[q.opts.find(o=>o[0]===k)[1]];
const subOf = (q,g,k) => k==='b33'?bb(g.pot*.33):k==='b75'?bb(g.pot*.75):q.leak===3&&k==='call'?bb(g.toCall):q.opts.find(o=>o[0]===k)[2];
const optLabel = (q,g,k) => [nameOf(q,k),subOf(q,g,k)].filter(Boolean).join(' ').replace('あと','');
const outcome = (q,g) => {const k = q.ans, label = optLabel(q,g,k);
  return {label, fold:k==='fold', bet:k==='call'?g.cur:k==='b33'?r1(g.pot*.33):k==='b75'?r1(g.pot*.75):k==='raise'||k==='small'?parseFloat(subOf(q,g,k)):0}};
const hintOf = (q,g) => q.leak===4?'その手は、見せ合いで勝てる？ 勝てない？':q.leak===2?(q.id==='D7'||q.id==='D8'?'コールした人は、強い手を持っていそう？':'前の2人は、どれくらい狭いレンジ？'):g.toCall>5?`このコールに必要な勝率は${pc(g.need)}。見合う？`:'コールしたら、BBはいくらで参加できる？';
const clsOf = s => {const [a,b] = cards(s); return a[0]===b[0]?a[0]+b[0]:a[0]+b[0]+(a[1]===b[1]?'s':'o')};
/* この場面の結末ごとに、赤線・青線のどちらが何bb動くか */
function Ends({q,g}){
  const inv = r1(100-g.st[q.hero].stack), win = r1(g.pot-inv), sg = x => x===0?'0':(x>0?'+':'−')+Math.abs(r1(x));
  const rows = q.leak===3 ? [['ここで降りる','red',-inv],['コールして勝つ','blue',win],['コールして負ける','blue',-(inv+g.toCall)]]
    : q.leak===4 ? [['打って相手が降りる','red',win],['見せ合って勝つ','blue',win],['見せ合って負ける','blue',-inv]]
    : [['ここで降りる','red',-inv],['レイズで全員降ろす','red',win],['コール後に降りる','red',-(inv+g.toCall)]];
  return html`<div><div class="flex items-center justify-between gap-3"><b class="text-[20px] font-black">赤線・青線への影響</b><button id="open-lines" onClick=${()=>openLines(true)} class="min-h-11 bg-transparent p-0 text-[15px] underline underline-offset-4">赤線・青線とは？</button></div>
    ${rows.map(([t,c,v])=>html`<div key=${t} class="flex items-center gap-3 py-1.5 text-[15px]"><i class=${`w-6 h-1 rounded flex-none ${c==='red'?'bg-red':'bg-blue'}`}></i><span class="flex-1">${t}</span><span class=${c==='red'?'text-red':'text-blue'}>${c==='red'?'赤線':'青線'}</span><b class="w-[62px] text-right">${sg(v)}bb</b></div>`)}
    <p class="mt-1.5">${q.nsd}</p></div>`;
}

/* 3ステップ：1問ずつ、親指の届く位置で答える */
function StepSheet({v,set,close,force,setForce}){
  const [i,setI] = useState(Math.max(0,STEPS.findIndex(s=>v[s[0]]==null))), [k,t,hint] = STEPS[i];
  const ans = b => {set({...v,[k]:b}); i<2 ? setI(i+1) : close()};
  return html`<div class="fixed inset-0 z-20 bg-[#000a]" onClick=${close}><section role="dialog" aria-label="3ステップ思考チェック" onClick=${e=>e.stopPropagation()} class="up absolute inset-x-0 bottom-0 mx-auto max-w-[480px] bg-panel rounded-t-3xl px-4 pt-3" style=${{paddingBottom:'max(14px,env(safe-area-inset-bottom))'}}>
    <div class="flex items-center gap-2">${STEPS.map((s,j)=>html`<button key=${j} aria-label=${`ステップ${j+1}`} onClick=${()=>setI(j)} class="flex-1 min-h-9 bg-transparent p-0"><i class=${`block h-1.5 rounded ${j===i?'bg-gold':v[s[0]]!=null?'bg-ink':'bg-line'}`}></i></button>`)}<button id="steps-close" onClick=${close} class="min-h-11 pl-3 bg-transparent text-mute text-[15px]">閉じる</button></div>
    <div key=${k} class="stepin min-h-[104px]"><h2 class="text-[21px] leading-snug font-black">${i+1}. ${t}</h2><p class="text-mute text-[15px] mt-1">${hint}</p></div>
    <div class="grid grid-cols-2 gap-2 mt-3">${[[true,'はい'],[false,'いいえ']].map(([b,l])=>html`<button key=${l} id=${'step-'+(b?'y':'n')} aria-pressed=${v[k]===b} onClick=${()=>ans(b)} class=${`opt min-h-[60px] rounded-xl font-black text-[18px] ${v[k]===b?'bg-gold text-bg':'bg-ink text-bg'}`}>${l}</button>`)}</div>
    <${Switch} id="sw-force" on=${force} set=${setForce} label="毎回必ず答えてから選択する"/></section></div>`;
}

/* ---------- 赤線・青線の図解 ---------- */
let openLines = () => {};
/* 例：BTNオープンにBBでコール、33%と75%のベットを受けてリバー。ポット22.7bb、自分の投入11.1bb */
const ENDS = [
  {k:'fold', t:'自分が降りる', sub:'相手の17bbベットに', c:'red', v:-11.1, say:'カードを見せずに終わったので赤線。それまで入れた11.1bbを失う。'},
  {k:'steal', t:'相手が降りる', sub:'自分の17bbベットに', c:'red', v:11.6, say:'カードを見せずに勝ったので赤線。ポット22.7bbから自分の11.1bbを引いた11.6bbが利益。'},
  {k:'win', t:'コールして勝つ', sub:'見せ合い', c:'blue', v:28.6, say:'カードを見せ合ったので青線。相手のベット17bbも取れて28.6bbの利益。'},
  {k:'lose', t:'コールして負ける', sub:'見せ合い', c:'blue', v:-28.1, say:'カードを見せ合ったので青線。11.1bbに、コールの17bbを足した28.1bbを失う。'},
];
const plus = v => (v>0?'+':v<0?'−':'')+Math.abs(r1(v)).toFixed(1);
function LineGraph({seq}){
  const W = 340, H = 180, pts = {red:[0],blue:[0],sum:[0]};
  seq.forEach(e=>{const l = a => a[a.length-1]; pts.red.push(l(pts.red)+(e.c==='red'?e.v:0)); pts.blue.push(l(pts.blue)+(e.c==='blue'?e.v:0)); pts.sum.push(l(pts.sum)+e.v)});
  const m = Math.max(35,...Object.values(pts).flat().map(Math.abs))*1.12, n = Math.max(6,seq.length), X = i => 6+i*(W-12)/n, Y = v => H/2-v/m*(H/2);
  return html`<svg viewBox=${`0 0 ${W} ${H}`} class="w-full block" role="img" aria-label=${`赤線${plus(pts.red.at(-1))}、青線${plus(pts.blue.at(-1))}、合計${plus(pts.sum.at(-1))}bb`}>
    <line x1="0" x2=${W} y1=${H/2} y2=${H/2} stroke="#5a5f68"/>
    ${[['sum','#f3efe4',2,'5 5'],['blue','#6ea8ff',4],['red','#ff6b62',4]].map(([k,c,w,d])=>{const a = pts[k], i = a.length-1, p = a.slice(0,-1).map((v,j)=>`${X(j)},${Y(v)}`).join(' ');
      return html`<g key=${k} fill="none" stroke=${c} strokeWidth=${w} strokeLinecap="round" strokeLinejoin="round">${i>1&&html`<polyline points=${p} strokeDasharray=${d}/>`}
        ${i>0&&html`<line key=${i} class=${d?'':'draw'} pathLength=${d?undefined:1} strokeDasharray=${d} x1=${X(i-1)} y1=${Y(a[i-1])} x2=${X(i)} y2=${Y(a[i])}/>`}<circle cx=${X(i)} cy=${Y(a[i])} r=${w} fill=${c} stroke="none"/></g>`})}</svg>`;
}
const SHAPES = [ // [名前, 赤, 青, 合計, 説明]
  ['よくある勝ち方','M4 40 34 44 64 47 96 52','M4 40 34 30 64 22 96 10','M4 40 34 35 64 31 96 23','赤はゆるく下がり、青がそれ以上に上がる。赤が下がっていても問題ない。'],
  ['降りすぎ','M4 40 34 52 64 62 96 74','M4 40 34 32 64 26 96 18','M4 40 34 44 64 48 96 53','赤の下がりが急で、青の利益を食いつぶす。コールしてから降りる、打つべき場面で打たないのが主な原因。'],
  ['打ちすぎ','M4 40 34 30 64 22 96 14','M4 40 34 52 64 60 96 74','M4 40 34 42 64 43 96 48','赤は上がるが、ブラフがコールされて青が大きく沈む。赤線だけを追うとこうなる。'],
];
function Lines({close}){
  const [seq,setSeq] = useState([ENDS[0]]), last = seq[seq.length-1], tot = c => sum(seq.filter(e=>!c||e.c===c).map(e=>e.v));
  useEffect(()=>{const h = e => e.key==='Escape'&&close(); addEventListener('keydown',h); document.body.style.overflow='hidden'; return ()=>{removeEventListener('keydown',h); document.body.style.overflow=''}},[]);
  const R = ({children}) => html`<b class="text-red">${children}</b>`, B = ({children}) => html`<b class="text-blue">${children}</b>`;
  return html`<div role="dialog" aria-modal="true" aria-label="赤線・青線のしくみ" class="fixed inset-0 z-30 bg-bg overflow-y-auto overscroll-contain"><div class="max-w-[480px] mx-auto px-4 pb-12">
    <div class="sticky top-0 z-10 bg-bg flex justify-end"><button id="lines-close" onClick=${close} class="min-h-12 px-3 -mr-3 bg-transparent font-bold">閉じる</button></div>
    <h1 class="d text-[32px] leading-tight">赤線・青線のしくみ</h1>
    <p class="mt-3 text-[17px]">ハンドの終わり方は2つしかありません。<b>誰かが降りて終わる</b>か、<b>カードを見せ合って終わる</b>か。その損益を分けて足していったグラフが、赤線と青線です。</p>
    <div class="grid grid-cols-2 gap-5 mt-5"><div class="rounded-none p-0"><i class="block h-1 w-10 rounded bg-red mb-2"></i><b class="text-red text-[18px]">赤線</b><p class="text-[15px] leading-snug mt-1">見せ合いなしの損益。降りた、降ろした、の合計。NSDとも呼ぶ。</p></div>
      <div class="rounded-none p-0"><i class="block h-1 w-10 rounded bg-blue mb-2"></i><b class="text-blue text-[18px]">青線</b><p class="text-[15px] leading-snug mt-1">見せ合った損益。強い手で勝った、負けた、の合計。SDとも呼ぶ。</p></div></div>
    <p class="mt-3">2本を足したものが、実際の収支です。</p>

    <h2 class="text-[22px] font-black mt-9">線を動かしてみる</h2>
    <p class="mt-1">リバーでポットは22.7bb。あなたはここまでに11.1bbを入れています。どう終わりますか？</p>
    <div class="bg-panel rounded-2xl p-3 mt-3"><${LineGraph} seq=${seq}/>
      <div class="grid grid-cols-3 text-center mt-1 leading-tight"><span class="text-red text-[14px]">赤線<b class="block text-[20px]">${plus(tot('red'))}</b></span><span class="text-blue text-[14px]">青線<b class="block text-[20px]">${plus(tot('blue'))}</b></span><span class="text-[14px]">合計（点線）<b class="block text-[20px]">${plus(tot())}</b></span></div></div>
    <p class="mt-3 min-h-[76px]" aria-live="polite">${last?html`<b class=${last.c==='red'?'text-red':'text-blue'}>${last.c==='red'?'赤線':'青線'} ${plus(last.v)}bb</b>　${last.say}`:'下から結末を選んでください。'}</p>
    <div class="grid grid-cols-2 gap-2">${ENDS.map(e=>html`<button key=${e.k} id=${'end-'+e.k} onClick=${()=>setSeq([...seq,e].slice(-20))} class="opt min-h-[64px] rounded-xl key font-black leading-tight px-1">${e.t}<span class="block text-[13px] font-medium">${e.sub}</span></button>`)}</div>
    <button id="lines-reset" onClick=${()=>setSeq([])} class="min-h-12 p-0 bg-transparent underline underline-offset-4">最初からやり直す</button>

    <h2 class="text-[22px] font-black mt-7">なぜ赤線は下がりやすい？</h2>
    <p class="mt-1">降りるたびに、それまで入れた分が${html`<${R}>赤線<//>`}から引かれるからです。何もしなくても、BBで1bb、SBで0.5bbは必ず入れます。両方いつも降りると、6ハンドで1.5bb、100ハンドで25bb下がります。</p>
    <p class="mt-3">だから、赤線がゆるく下がるのは普通です。直したいのは、<b>入れてから降りる</b>ことで余計に下がっている分です。</p>

    <h2 class="text-[22px] font-black mt-9">形で弱点を読む</h2>
    ${SHAPES.map(([n,rd,bl,g,t])=>html`<div key=${n} class="grid grid-cols-[112px_minmax(0,1fr)] gap-4 items-center py-3.5 border-0 border-b border-solid border-line"><svg viewBox="0 0 100 80" class="w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M0 40H100" stroke="#5a5f68"/><path d=${g} stroke="#f3efe4" strokeWidth="2" strokeDasharray="4 4"/><path d=${bl} stroke="#6ea8ff" strokeWidth="3.5"/><path d=${rd} stroke="#ff6b62" strokeWidth="3.5"/></svg><div><b class="text-[17px]">${n}</b><p class="text-[15px] leading-snug mt-0.5">${t}</p></div></div>`)}
    <p class="text-[14px] text-mute mt-2">点線は合計。形を示すための模式図です。</p>

    <h2 class="text-[22px] font-black mt-9">4つのリークと線の関係</h2>
    ${[['コールドコール過多','red','2.5bbでコールし、フロップで降りる。そのたびに赤線が2.5bb下がる。'],['スクイーズと4ベットサイズ','red','17bbの4ベットを打って降ろされると、1回で赤線が17bb下がる。'],['リバーのブラフチェック','blue','勝てないコールは青線を大きく下げる。逆に、勝てる手で降りると赤線が下がる。'],['赤線の攻撃性','red','相手が弱いときに打って降ろせば、負けるはずのポットが赤線のプラスに変わる。']].map(([n,c,t])=>html`<div key=${n} class="flex gap-3 py-3 border-0 border-b border-solid border-line"><i class=${`w-1 rounded flex-none ${c==='red'?'bg-red':'bg-blue'}`}></i><div><b>${n}</b><p class="text-[15px] leading-snug">${t}</p></div></div>`)}
    <p class="mt-5 text-[17px]"><b>目的は赤線を上げることではなく、合計を上げること。</b>打つべき場面で打ち、勝てる手は見せ合いで${html`<${B}>青線<//>`}に入れます。</p>
    <${Btn} main=${true} id="lines-done" class="w-full mt-6 min-h-14 text-[18px]" onClick=${close}>わかった<//>
  </div></div>`;
}

/* ---------- フィードバック ---------- */
/* 解答直後の小さな図（詳しい版は「くわしく」の Figure） */
const Line = ({label,v,tone}) => html`<div class="grid grid-cols-[108px_minmax(0,1fr)_52px] items-center gap-2 h-[26px] text-[14px]"><span class="whitespace-nowrap">${label}</span><span class="h-4 rounded-sm bg-line/50 overflow-hidden"><i class=${`grow block h-full rounded-sm ${tone}`} style=${{width:Math.min(100,v*100)+'%'}}></i></span><b class="text-right">${pc(v)}</b></div>`;
function Mini({q,g}){
  const T = ({children}) => html`<p class="text-[15px] font-black leading-snug mb-1">${children}</p>`;
  if(q.leak===3){const w = Math.round(rangeEq(q,g.board).eq*100), n = Math.round(g.need*100);
    return html`<div><${T}>100回コールすると <span class=${w>=n?'text-ok':'text-ng'}>${w}勝${100-w}敗</span>。必要なのは <span class="text-gold">${n}勝</span><//><div class="grid gap-[3px] mt-1.5" style=${{gridTemplateColumns:'repeat(25,minmax(0,1fr))'}} role="img" aria-label=${`100回中${w}勝。必要${n}勝`}>${Array.from({length:100},(_,i)=>html`<i key=${i} class=${`dot aspect-square rounded-full ${i<w?'bg-ink':'bg-line'}`} style=${{animationDelay:300+i*6+'ms',boxShadow:i===n-1?'0 0 0 1.5px var(--color-panel),0 0 0 3.5px var(--color-gold)':'none'}}></i>`)}</div></div>`}
  if(q.leak===4) return html`<div><${T}>ブラフの元が取れるフォールド率<//><${Line} label="33%ベット" v=${.33/1.33} tone="bg-ink"/><${Line} label="75%ベット" v=${.75/1.75} tone="bg-ink"/></div>`;
  const z = q.opts.filter(o=>['small','raise'].includes(o[0])).map(o=>parseFloat(o[2]));
  if(q.leak===2){const o = q.pre.startsWith('UTG r2.5, HJ')?'HJ':q.pre.slice(0,q.pre.indexOf(' ')); return html`<div><${T}>${o}が続けるのに必要な勝率<//>${z.map((s,i)=>html`<${Line} key=${s} label=${`${s}bb（${i?'適正':'安い'}）`} v=${priceFor(g,q.hero,s,o)} tone=${i?'bg-ok':'bg-ng'}/>`)}</div>`}
  if(g.st.BB.live&&g.st.BB.bet===1&&q.hero!=='BB') return html`<div><${T}>BBが参加するのに必要な勝率<//><${Line} label="コールなら" v=${priceFor(g,q.hero,g.cur,'BB')} tone="bg-ng"/><${Line} label="3ベットなら" v=${priceFor(g,q.hero,z[0],'BB')} tone="bg-ok"/></div>`;
  return html`<div><${T}>${bb(g.toCall)}払って${bb(g.pot)}を狙う<//><${Line} label="必要な勝率" v=${g.need} tone=${q.ans==='call'?'bg-ok':'bg-ng'}/></div>`;
}

function Feedback({q,g,a,run,store,next,detail,first}){
  const v = verdict(q,a), good = v!=='ng', today = store.days[day()]||0, chips = chipsOf(store,day()).slice(-5), l = q.leak, left = GOAL_OK-okOf(store,l), got = store.won[l]&&run.got===l;
  const again = run.ids.indexOf(q.id,run.i+1), lastQ = run.i+1>=run.ids.length;
  const note = got?`${SUIT[l].m} を獲得しました`:!good&&again>0?`${again-run.i===1?'次に':(again-run.i)+'問後に'}もう一度出ます`:store.won[l]?`${SUIT[l].m} 獲得済み`:left>0?`${SUIT[l].m} あと${left}問正解で獲得`:'';
  return html`<section class=${`fixed inset-0 z-20 overflow-y-auto overscroll-contain up ${good?'bg-bg':'paper'}`} aria-live="polite"><div class="max-w-[480px] mx-auto min-h-full flex flex-col">
    <div class=${`px-4 pt-3.5 overflow-hidden flex justify-between gap-3 ${good?'bg-ok text-bg':''}`}>
      <div class="pb-3"><p class="text-[14px] font-bold leading-snug">${good?(v==='best'?'正解':'正解圏内'):'あなた'} ${optLabel(q,g,a)}${v!=='best'?html`<span class=${`whitespace-nowrap ${good?'':'text-ok'}`}>　最善 ${optLabel(q,g,q.ans)}</span>`:''}</p>
        <h1 class="d text-[clamp(22px,6.5vw,28px)] leading-[1.28] mt-1">${HEAD[q.id].split('|').map((x,i)=>html`<span key=${i} class="inline-block">${x}</span>`)}</h1>
        <p class="text-[14px] font-bold leading-snug mt-1">${today}枚目${note&&'　'+note}</p></div>
      <div class="w-[72px] flex flex-col-reverse gap-0.5 flex-none" aria-hidden="true">${chips.map((c,i)=>{const top = i===chips.length-1, o = OFF[(today-chips.length+i+10)%10]*.6; return html`<i key=${i} class=${`disc h-[15px] flex-none !rounded-[4px] ${top?(good?'gold drop':'lose slip'):(c?'deep':'lose')+(good?' thud':'')}`} style=${{marginLeft:o,marginRight:5-o}}></i>`})}</div></div>
    <div class=${`flex-1 px-4 pt-3 pb-2 flex flex-col gap-3 ${good?'':'rule'}`}>
      <div class="flex items-center gap-2.5"><span class="flex gap-0.5 flex-none">${cards(q.cards).map(c=>html`<${Card} key=${c} c=${c} size="sm"/>`)}</span>${g.board.length>0?html`<span class="flex gap-0.5">${g.board.map(c=>html`<${Card} key=${c} c=${c} size="sm"/>`)}</span>`:html`<span class="text-[15px] font-bold leading-snug">${q.title}</span>`}</div>
      <${Mini} q=${q} g=${g}/>
      <p class="text-[clamp(15px,2.25dvh,18px)] leading-[1.6]">${q.why}</p>
      <p class="rule pt-2.5 text-[clamp(15px,2.15dvh,17px)] leading-[1.5]"><b class="mr-2">思考の罠</b>${q.trap}</p>
    </div>
    <div class="sticky bottom-0 px-4 pt-1.5 grid grid-cols-[104px_minmax(0,1fr)] gap-2" style=${{background:good?'#0c1512':'#f3efe4',paddingBottom:'max(12px,env(safe-area-inset-bottom))'}}>
      <${Btn} main=${false} class="!min-h-[54px]" id="detail" onClick=${detail}>くわしく<//><${Btn} class="!min-h-[54px]" id="next" onClick=${next}>${lastQ?'結果を見る':(today+1)+'枚目へ'}<//></div></div></section>`;
}

/* ---------- ハンド分析 ---------- */
function RangeGrid({q,g}){
  const [f,setF] = useState('value'), dead = [...cards(q.cards),...g.board], R = 'AKQJT98765432';
  const {cell,n} = useMemo(()=>{const seen = new Set(), cell = {}, n = {value:0,bluff:0}; [['value',q.val],['bluff',q.blf]].forEach(([k,t])=>combos(t,dead).forEach(({c,w})=>{const id = [...c].sort().join(''); if(seen.has(id)) return; seen.add(id);
    const [a,b] = [...c].sort((x,y)=>RANKS.indexOf(y[0])-RANKS.indexOf(x[0])), h = a[0]===b[0]?a[0]+b[0]:a[0]+b[0]+(a[1]===b[1]?'s':'o'); (cell[h] ??= {value:0,bluff:0})[k] += w; n[k] += w})); return {cell,n}},[q.id]);
  const me = clsOf(q.cards);
  return html`<section><h2 class="text-[20px] font-black">相手の想定レンジ</h2><div class="grid grid-cols-2 gap-1.5 mt-2" role="group" aria-label="表示する手">${[['value','バリュー','bg-ok text-bg'],['bluff','ブラフ','bg-gold text-bg']].map(([k,t,c])=>html`<button key=${k} id=${'range-'+k} aria-pressed=${f===k} onClick=${()=>setF(k)} class=${`min-h-[46px] rounded-[10px] font-bold ${f===k?c:'bg-panel'}`}>${t} ${r1(n[k])}コンボ</button>`)}</div>
    <div class="grid gap-0.5 mt-2.5 -mx-2" style=${{gridTemplateColumns:'repeat(13,minmax(0,1fr))'}} role="img" aria-label=${`相手の${f==='value'?'バリュー':'ブラフ'}のレンジ表`}>${[...R].flatMap((a,i)=>[...R].map((b,j)=>{const h = i===j?a+b:i<j?a+b+'s':b+a+'o', w = cell[h]?.[f]||0;
      return html`<span key=${h} class=${`h-[25px] leading-[25px] rounded-[3px] text-center text-[11px] font-bold tracking-tighter ${w?(f==='value'?'bg-ok text-bg':'bg-gold text-bg'):'bg-panel text-[#8ea398]'}`} style=${h===me?{boxShadow:'0 0 0 2px #0c1512,0 0 0 4px #f3efe4'}:null}>${h}</span>`}))}</div>
    <p class="text-[13px] text-mute mt-2">右上がスーテッド、左下がオフスート。白い枠があなたの手。一部のスートだけを含むマスもあります。</p></section>`;
}
const ansText = (q,g=replay(q)) => optLabel(q,g,q.ans)+(q.alt?`か${nameOf(q,q.alt)}`:'');
function Rows({title,items}){return items.length>0&&html`<section><h2 class="text-[20px] font-black mb-1.5">${title}</h2>${items.map(({k,l,r,hot})=>html`<div key=${k} class="rule flex justify-between items-center gap-3 py-2.5"><span>${l}</span><b class=${`text-right flex-none ${hot?'text-gold':''}`}>${r}</b></div>`)}</section>`}
function Analysis({q,g,steps,back,next,nextLabel}){
  const h = clsOf(q.cards), full = g.board.length===5, st = useMemo(()=>full?standing(cards(q.cards),g.board):null,[q.id]), e = q.leak===3?rangeEq(q,g.board):null, facts = e&&riverFacts(q,g.board), ev = e&&e.eq*(g.pot+g.toCall)-g.toCall;
  const pre = !q.flop, sameHand = pre?QS.filter(x=>x!==q&&!x.flop&&clsOf(x.cards)===h):[], sameSpot = pre?QS.filter(x=>x.hero===q.hero&&x.pre===q.pre):q.leak===4?QS.filter(x=>x!==q&&x.leak===4&&replay(x).log.length===g.log.length).slice(0,4):[];
  useEffect(()=>{document.getElementById('ana').scrollTop=0},[]);
  return html`<section id="ana" role="dialog" aria-label="ハンド分析" class="fixed inset-0 z-30 bg-bg overflow-y-auto overscroll-contain up"><div class="max-w-[480px] mx-auto px-5">
    <header class="flex items-center justify-between pt-2 -ml-3"><button id="ana-back" aria-label="戻る" onClick=${back} class="w-12 h-12 grid place-items-center bg-transparent p-0"><${Back}/></button><span class="text-[15px] font-bold">${q.title}</span></header>
    <div class="flex items-center gap-4 pt-3"><div class="flex flex-none">${cards(q.cards).map((c,i)=>html`<${BigCard} key=${c} c=${c} w=${70} h=${98} rot=${i?5:-6} style=${{marginLeft:i?-16:0}}/>`)}</div><${Head} t=${HEAD[q.id]} cls="text-[23px] leading-[1.25]"/></div>
    ${g.board.length>0&&html`<div class="flex gap-1 mt-5">${g.board.map(c=>html`<${Card} key=${c} c=${c}/>`)}</div>`}
    <div class="grid gap-8 pt-7 pb-6">
      <section><h2 class="text-[20px] font-black mb-1">数字で見る</h2><${Figure} q=${q} g=${g}/>${full&&html`<p class="mt-3">あなたの役は${handName([...cards(q.cards),...g.board])}。相手が持ちうる${st.n}通りのうち、負けるのは${st.lose}通り。${e?`コールの期待値は約${ev>=0?'+':'−'}${Math.abs(ev).toFixed(1)}bb。`:''}</p>`}</section>
      ${e&&html`<${RangeGrid} q=${q} g=${g}/>`}
      ${facts&&html`<${Rows} title="3ステップの答え" items=${STEPS.map(([k,t])=>({k,l:t,r:(facts[k]?'はい':'いいえ')+(steps[k]==null?'':steps[k]===facts[k]?' ○':' ×')}))}/>`}
      <${Rows} title=${`同じ${h}でも、相手で変わる`} items=${sameHand.map(x=>({k:x.id,l:x.title,r:ansText(x)}))}/>
      ${pre?html`<${Rows} title="同じ場面の境界線" items=${sameSpot.length>1?sameSpot.map(x=>({k:x.id,l:clsOf(x.cards),r:ansText(x),hot:x===q})):[]}/>`
        :html`<${Rows} title="打つ手と、打たない手" items=${sameSpot.map(x=>({k:x.id,l:html`<span class="flex items-center gap-2 flex-wrap"><span class="flex gap-0.5">${cards(x.cards).map(c=>html`<${Card} key=${c} c=${c} size="sm"/>`)}</span><span class="text-[14px]">${replay(x).board.map(c=>html`<span key=${c} class="mr-1"><${Txt} c=${c}/></span>`)}</span></span>`,r:nameOf(x,x.ans)}))}/>`}
      <${Ends} q=${q} g=${g}/>
    </div>
    <div class="sticky bottom-0 bg-bg pt-2" style=${{paddingBottom:'max(16px,env(safe-area-inset-bottom))'}}><${Btn} id="ana-next" class="w-full" onClick=${next}>${nextLabel}<//></div></div></section>`;
}

/* ---------- 出題 ---------- */
function Quiz({run,setRun,store,setStore,exit}){
  const q = byId[run.ids[run.i]], g = useMemo(()=>replay(q),[q.id]), a = run.answers[run.i], last = g.frames.length-1;
  const ms = reduced()?0:SPEED[store.speed][1], [f,setF] = useState(a||!ms?last:0), [play,setPlay] = useState(!a&&!!ms), [sheet,setSheet] = useState(false), [fb,setFb] = useState(!!a), [ana,setAna] = useState(false), [hint,setHint] = useState(false);
  const L3 = q.leak===3, steps = run.steps||{}, nStep = STEPS.filter(s=>steps[s[0]]!=null).length, locked = L3&&store.force&&nStep<3, first = run.ids.indexOf(q.id)===run.i, today = store.days[day()]||0;
  useEffect(()=>{ if(!play) return; if(f>=last){setPlay(false); return}
    const t = setTimeout(()=>setF(f+1), ms*(g.frames[f].text===''||g.frames[f].street?1.3:1)); return ()=>clearTimeout(t)},[f,play]);
  useEffect(()=>{ if(L3&&store.force&&!a&&f===last&&!play&&nStep===0) setSheet(true)},[f,play]);
  useEffect(()=>{ if(!a||fb) return; const t = setTimeout(()=>setFb(true), ms?1000:0); return ()=>clearTimeout(t)},[a]); // 先にテーブルで最善手を見せる
  const end = () => {setPlay(false); setF(last)}, jump = i => {setPlay(false); setF(g.frames.findLastIndex(x=>x.row===i))};
  const again = () => {if((f<last&&play)||!ms) return end(); setF(0); setPlay(true)};
  const answer = k => {
    if(a||locked) return; end(); setSheet(false);
    const ok = verdict(q,k)!=='ng'?1:0, l = q.leak, s = store.stats[l]||{n:0,ok:0}, t = day(), n = {...store, seen:{...store.seen,[q.id]:(store.seen[q.id]||0)+1}, days:{...store.days,[t]:(store.days[t]||0)+1}, log:{...store.log,[t]:[...(store.log[t]||[]),ok]}};
    let got = run.got, ids = run.ids, gains = run.gains||[];
    if(!ok) n.review = [q.id,...n.review.filter(x=>x!==q.id)]; else if(run.mode==='R'||!first) n.review = n.review.filter(x=>x!==q.id);
    if(first){ // 同じセットで出し直した手は、スートの進み具合に数えない
      n.stats = {...n.stats,[l]:{n:s.n+1,ok:s.ok+ok}}; n.hist = {...n.hist,[l]:[...(n.hist[l]||[]),ok].slice(-20)}; n.recent = {...n.recent,[l]:n.hist[l].slice(-GOAL_N)};
      got = null; if(!n.won[l]&&okOf(n,l)>=GOAL_OK){n.won = {...n.won,[l]:t}; got = l; gains = [...gains,l]}
      if(!ok){ids = [...ids]; ids.splice(Math.min(run.i+3,ids.length),0,q.id)}
    }
    setStore(n); setRun({...run, ids, got, gains, answers:[...run.answers,k]});
  };
  const next = () => run.i+1<run.ids.length ? setRun({...run,i:run.i+1,steps:{},got:null}) : setRun({...run,done:true});
  useEffect(()=>{const h = e => {if(e.metaKey||e.ctrlKey||e.altKey||sheet||document.getElementById('lines-close')) return;
    if(!a&&q.opts[+e.key-1]) answer(q.opts[+e.key-1][0]); else if(a&&fb&&e.key==='Enter'&&e.target.tagName!=='BUTTON') next()};
    addEventListener('keydown',h); return ()=>removeEventListener('keydown',h)});
  const v = a&&verdict(q,a);
  return html`<div class="app flex flex-col h-dvh min-h-[596px]">
    <header class="flex items-center gap-2 pl-1 pr-4 pt-1"><button id="quit" aria-label="練習をやめる" onClick=${exit} class="w-11 h-11 grid place-items-center bg-transparent p-0"><${Close}/></button>
      <div class="flex-1 flex gap-[3px]" role="img" aria-label=${`${run.ids.length}問中${run.i+1}問目`}>${run.ids.map((id,i)=>{const x = run.answers[i]; return html`<i key=${i} class=${`h-[7px] flex-1 rounded-sm ${x?verdict(byId[id],x)==='ng'?'bg-[#6f8379]':'bg-ok':i===run.i?'bg-ink':'bg-line'}`}></i>`})}</div><b class="text-[15px] whitespace-nowrap pl-1">${a?today:today+1}枚目</b></header>
    <h1 class="px-4 pb-2 text-[17px] font-black leading-[1.45] min-h-[57px] flex flex-wrap content-center">${situation(q,g).split('。').filter(Boolean).map((t,i)=>html`<span key=${i} class="whitespace-nowrap">${t}。</span>`)}</h1>
    <div class="flex-1 flex flex-col justify-center px-2.5 min-h-0"><${Table} q=${q} fr=${g.frames[f]} out=${a?outcome(q,g):null} onTap=${()=>play&&end()}/></div>
    <div class="pt-1.5"><${Streets} ...${{q,g,f,last,jump,again}} fr=${g.frames[f]}/></div>
    <footer class="px-3 pt-1" style=${{paddingBottom:'max(10px,env(safe-area-inset-bottom))'}}>
      ${a ? html`<button id="show-fb" onClick=${()=>setFb(true)} class=${`d w-full h-[117px] bg-transparent text-[34px] ${v==='ng'?'text-ng':'text-ok'}`}><span class="pop">${{best:'正解。',ok:'正解圏内。',ng:'惜しい。'}[v]}</span></button>` : html`
      <div class="grid gap-2" style=${{gridTemplateColumns:`repeat(${q.opts.length},minmax(0,1fr))`}}>${q.opts.map(([k])=>html`<button key=${k} id=${'opt-'+k} disabled=${locked} onClick=${()=>answer(k)} class="key h-[62px] px-0.5 leading-tight"><span class=${`block d ${q.opts.length>3||q.leak===4?'text-[15px]':'text-[19px]'}`}>${nameOf(q,k)}</span><span class="block text-[14px] font-bold mt-0.5">${subOf(q,g,k)||{fold:'Fold',check:'Check'}[k]}</span></button>`)}</div>
      ${L3 ? html`<div class="grid grid-cols-2 gap-2 mt-[11px]"><button id="sw-need" role="switch" aria-checked=${store.showNeed} onClick=${()=>setStore({...store,showNeed:!store.showNeed})} class="min-h-11 bg-transparent text-[15px]">${store.showNeed?html`必要勝率 <b class="text-gold text-[18px]">${pc(g.need)}</b>`:html`<b>必要勝率を見る</b>`}</button>
        <button id="open-steps" onClick=${()=>{end();setSheet(true)}} class=${`min-h-11 rounded-[10px] text-[15px] font-bold ${locked?'bg-gold text-bg':'bg-transparent'}`}>3ステップ ${nStep}/3</button></div>`
        : html`<button id="hint" aria-expanded=${hint} onClick=${()=>setHint(!hint)} class="w-full h-11 mt-[11px] bg-transparent text-[15px] font-bold leading-snug px-0">${hint?hintOf(q,g):'ヒントを1つもらう'}</button>`}`}</footer>
    ${sheet&&!a&&html`<${StepSheet} v=${steps} set=${s=>setRun({...run,steps:s})} close=${()=>setSheet(false)} force=${store.force} setForce=${v=>setStore({...store,force:v})}/>`}
    ${a&&fb&&html`<${Feedback} ...${{q,g,a,run,store,next,first}} detail=${()=>setAna(true)}/>`}
    ${a&&ana&&html`<${Analysis} ...${{q,g,steps,next}} back=${()=>setAna(false)} nextLabel=${run.i+1<run.ids.length?`${today+1}枚目へ`:'結果を見る'}/>`}
  </div>`;
}

/* ---------- 結果 ---------- */
function Result({run,start,exit,store}){
  const res = run.ids.map((id,i)=>({id,i,q:byId[id],ok:verdict(byId[id],run.answers[i])!=='ng'})), one = res.filter(x=>run.ids.indexOf(x.id)===x.i), ok = one.filter(x=>x.ok).length, need = Math.ceil(one.length*.8);
  const wrong = one.filter(x=>!x.ok), saved = wrong.filter(w=>res.some(x=>x.id===w.id&&x.i>w.i&&x.ok)).length, gains = run.gains||[], today = store.days[day()]||0;
  const t = LS.map(l=>({l,a:one.filter(x=>x.q.leak===l)})).filter(x=>x.a.length);
  return html`<div class="app"><header class="bg-felt px-5 pt-8 overflow-hidden flex justify-between gap-3 min-h-[250px]">
      <div class="pb-6"><${Head} t=${gains.length?`${gains.map(l=>SUIT[l].m).join('')} を|獲得。`:ok>=need?'きれいに|積めた。':'次は|もっと高く。'} cls=${`text-[38px] leading-[1.2] ${gains.length?'text-gold':''}`}/><p class="mt-4"><span class="d text-[30px]">${ok}</span> / ${one.length}問 正解</p><p class="text-[15px] leading-snug">${ok>=need?`合格ライン${need}問を超えました。`:`合格ライン${need}問まで、あと${need-ok}問。`}${saved?html`<br/>間違えた手のうち${saved}問は、その場で取り返しました。`:''}</p></div>
      <div class="w-[118px] flex-none flex flex-col-reverse gap-0.5" aria-hidden="true">${res.slice(0,14).map((x,i)=>html`<i key=${i} class=${`disc land flex-1 max-h-[22px] ${x.ok?'win':'lose'}`} style=${{animationDelay:i*60+'ms',marginLeft:OFF[i%10],marginRight:8-OFF[i%10]}}></i>`)}</div></header>
    <main class="px-5 pt-6 pb-8 grid gap-7"><section>${t.map(({l,a})=>{const k = a.filter(x=>x.ok).length; return html`<div key=${l} class="flex items-center gap-3 py-2.5 rule"><span class=${`text-[26px] leading-none ${store.won[l]?'text-gold':''}`}>${SUIT[l].m}</span><b class="flex-1">${SUIT[l].long}</b><span class="text-mute text-[15px]">${Math.round(k/a.length*100)}%</span><span class="d text-[20px] w-[62px] text-right">${k}/${a.length}</span></div>`})}</section>
      <div class="grid gap-2.5"><p>今日は${today}枚。${today>=store.daily?'今日の山は完成です。':`今日の山まで、あと${store.daily-today}枚。`}</p>${store.review.length>0&&html`<${Btn} id="retry" onClick=${()=>start('R',shuffle(store.review).slice(0,10))}>間違えた手を解き直す<//>`}<${Btn} id="more" main=${!store.review.length} onClick=${()=>start('D')}>もう${store.len}枚積む<//><${Btn} id="home" main=${false} onClick=${exit}>ホームに戻る<//></div></main></div>`;
}

/* ---------- ホーム ---------- */
function Home({store,start,paused,resume}){
  const today = store.days[day()]||0, left = Math.max(0,store.daily-today), n = left?Math.min(left,10):store.len, ids = useMemo(()=>mix(store,n),[]), at = paused?Math.min(paused.i+(paused.answers[paused.i]?1:0),paused.ids.length-1):0, q = byId[paused?paused.ids[at]:ids[0]], chips = chipsOf(store,day()).slice(0,store.daily);
  let streak = 0; for(let i=today?0:1; store.days[day(i)]; i++) streak++;
  const d = date(), [a,b] = cards(q.cards);
  return html`<div class="pb-[72px]">
    <header class="relative bg-felt overflow-hidden" style=${{height:'clamp(388px,calc(100dvh - 268px),530px)'}}>
      <div class="flex justify-between px-5 pt-5 text-[15px] font-bold"><span>${d.getMonth()+1}月${d.getDate()}日 ${WD[d.getDay()]}曜</span>${streak>1&&html`<span class="text-gold">${streak}日連続</span>`}</div>
      <${Head} t=${left?`今日の山、|あと${left}枚。`:'今日の山、|完成。'} cls="px-5 pt-2 text-[clamp(38px,12vw,48px)] leading-[1.14]"/>
      <p class="px-5 pt-3 text-[15px] leading-snug w-[210px]">${left?'1問解くたびに、チップが1枚積まれる。':today>store.daily?`${today-store.daily}枚、多く積んだ。`:'いい一日。'}</p>
      <div class="absolute right-5 w-[146px] bottom-[42px] flex flex-col-reverse gap-[3px]" style=${{top:170,gap:store.daily>10?1:3}} role="img" aria-label=${`今日は${store.daily}枚中${today}枚`}>${Array.from({length:store.daily},(_,i)=>i<chips.length?html`<i key=${i} class=${`disc land flex-1 max-h-[27px] ${chipCls(chips[i])}`} style=${{animationDelay:Math.min(i,12)*55+'ms',marginLeft:OFF[i%10],marginRight:8-OFF[i%10]}}></i>`:html`<i key=${i} class="block flex-1 max-h-[27px] rounded-[6px] mx-1" style=${{border:'1.5px dashed #5f9581'}}></i>`)}</div>
      <div class="absolute left-5 bottom-0 flex" aria-hidden="true"><${BigCard} c=${a} w=${104} h=${170} rot=${-8} cls="lean" style=${{marginBottom:-8}}/><${BigCard} c=${b} w=${104} h=${170} rot=${6} cls="lean" delay=${80} style=${{marginLeft:-46,marginBottom:-8}}/></div>
    </header>
    <div class="px-5 -mt-9 relative"><button id="start-D" onClick=${()=>paused?resume():start('D',ids)} class="key w-full h-[70px] px-5 flex items-center justify-between gap-3"><span class="d text-[22px] whitespace-nowrap">${paused?'つづきから':today?'つづける':'はじめる'}</span><b class="text-[15px] text-right leading-tight" style=${{textWrap:'balance'}}>${paused?`このセット、残り${paused.ids.length-at}問`:`次は ${q.title}`}</b></button></div>
    <section class="px-5 pt-6"><div class="flex justify-between items-baseline gap-2"><h2 class="text-[17px] font-black">4つのスートを揃える</h2><span class="text-[14px] text-mute">10問中8問正解で獲得</span></div>
      <div class="grid grid-cols-4 gap-2 mt-1.5">${LS.map(l=>html`<button key=${l} id=${'suit-'+l} aria-label=${`${SUIT[l].long}を練習`} onClick=${()=>start(l)} class=${`tap text-left bg-transparent p-0 leading-tight min-h-[84px] ${store.won[l]?'text-gold':''}`}><span class="block text-[38px] leading-[1.15]">${SUIT[l].m}</span><b class="block text-[14px]">${SUIT[l].name}</b><span class=${`text-[14px] ${store.won[l]?'':'text-mute'}`}>${store.won[l]?'獲得':`${okOf(store,l)} / 8`}</span></button>`)}</div></section></div>`;
}

/* ---------- 練習を選ぶ ---------- */
function Practice({store,setStore,start}){
  const w = weakest(store)[0], left = GOAL_OK-okOf(store,w), done = store.won[w];
  const row = (k,m,t,s,r,f,c='') => html`<button key=${k} id=${'go-'+k} onClick=${f} class="tap rule w-full grid grid-cols-[50px_minmax(0,1fr)_auto] items-center min-h-[64px] py-1.5 bg-transparent px-0 text-left"><span class=${`text-[34px] leading-none ${c}`} aria-hidden="true">${m}</span><span class="leading-snug"><b class="block text-[18px]">${t}</b><span class="block text-[14px] text-mute">${s}</span></span><b class=${`text-[15px] ${c}`}>${r}</b></button>`;
  return html`<div class="pb-[74px]"><h1 class="d px-5 pt-5 pb-3 text-[31px] leading-tight">どこを鍛える？</h1>
    <section class="relative bg-felt overflow-hidden px-5 pt-4 pb-5"><div aria-hidden="true" class="absolute -right-9 -top-12 text-[310px] leading-none text-[#0b3829]">${SUIT[w].m}</div><div class="relative">
      <b class="text-gold text-[15px]">${done?'もう一度みがく':'いまの弱点'}</b><h2 class="d text-[29px] leading-tight mt-1">${SUIT[w].long}</h2><p class="mt-1.5 max-w-[280px] leading-snug">${SUIT[w].text}</p>
      <div class="flex items-center gap-[5px] mt-3.5"><span class="flex gap-[5px]" aria-hidden="true">${Array.from({length:8},(_,i)=>html`<i key=${i} class=${`w-[18px] h-[7px] rounded-sm ${i<okOf(store,w)?'bg-ok':'bg-[#0a2f23]'}`}></i>`)}</span><b class="text-[15px] ml-2">${done?'獲得済み':`あと${left}問正解で獲得`}</b></div>
      <button id="go-weak" onClick=${()=>start(w)} class="key d w-full h-[56px] mt-4 text-[19px]">${store.len}枚、積みに行く</button></div></section>
    <div class="px-5 py-0.5"><${Seg} id="len" label="1回の長さ" opts=${[[5,'5問','約2分'],[10,'10問','約5分'],[20,'20問','約10分']]} v=${store.len} set=${v=>setStore({...store,len:v})}/></div>
    <div class="px-5">${LS.filter(l=>l!==w).map(l=>row(l,SUIT[l].m,SUIT[l].long,SUIT[l].text,store.won[l]?'獲得':`${okOf(store,l)} / 8`,()=>start(l),store.won[l]?'text-gold':''))}
      ${store.review.length>0&&row('review','↺','間違えた手をもう一度','正解すると、ここから消えます',`${store.review.length}枚`,()=>start('R',shuffle(store.review).slice(0,store.len)))}</div></div>`;
}

/* ---------- 成績 ---------- */
function Progress({store,start}){
  const [sel,setSel] = useState(6), week = o => Array.from({length:7},(_,i)=>chipsOf(store,day(6-i+o))), now = week(0), N = sum(now.map(d=>d.length)), P = sum(week(7).map(d=>d.length)), flat = now.flat().filter(v=>v!=null), max = Math.max(8,...now.map(d=>d.length)), diff = N-P, w = weakest(store)[0];
  const dd = now[sel], known = dd.filter(v=>v!=null), name = sel===6?'今日':WD[date(6-sel).getDay()]+'曜';
  return html`<div class="pb-[92px]"><section class="bg-felt pt-7">
      <${Head} t=${!N?'最初の1枚を|積もう。':!P?`この7日で|${N}枚。`:diff>0?`先週より、|${diff}枚高い。`:diff===0?'先週と|同じ高さ。':`先週まで、|あと${-diff}枚。`} cls="px-5 text-[36px] leading-[1.2]"/>
      <div class="px-5 mt-3 flex gap-7 text-[15px] leading-snug"><span>積んだ枚数<b class="d block text-[24px]">${N}枚</b></span><span>正答率<b class="d block text-[24px]">${flat.length?Math.round(sum(flat)/flat.length*100)+'%':'−'}</b></span><span>前の7日<b class="d block text-[24px]">${P}枚</b></span></div>
      <div class="px-4 mt-4 grid grid-cols-7 gap-2 h-[226px]">${now.map((d,i)=>html`<button key=${i} id=${'day-'+i} aria-pressed=${sel===i} aria-label=${`${WD[date(6-i).getDay()]}曜 ${d.length}枚`} onClick=${()=>setSel(i)} class="bg-transparent p-0 flex flex-col justify-end h-full"><b class="text-center mb-1">${d.length||''}</b><span class="flex flex-col-reverse gap-0.5" style=${{height:d.length/max*158,gap:max>16?1:2}}>${d.map((v,j)=>html`<i key=${j} class=${`disc land flex-1 max-h-[18px] !rounded-[4px] ${chipCls(v)}`} style=${{animationDelay:j*25+'ms'}}></i>`)}</span><b class=${`text-center h-9 leading-9 mt-1.5 text-[15px] ${sel===i?'bg-ink text-bg':''}`}>${WD[date(6-i).getDay()]}</b></button>`)}</div></section>
    <p class="px-5 pt-3">${dd.length?html`<b>${name}は${dd.length}枚。</b>${known.length?`${known.length}問中${sum(known)}問正解。`:''}`:html`<b>${name}は、まだ0枚。</b>`}<span class="text-[14px] text-mute"> 灰色は間違えた手。${now.flat().includes(null)?'暗い緑は、正誤を記録する前の分。':''}</span></p>
    <section class="px-5 pt-7"><h2 class="text-[21px] font-black">スートごとの伸び</h2><p class="text-[14px] text-mute">直近10問の正解数。白い輪は、その前の10問。</p>
      <div class="mt-2">${LS.map(l=>{const h = store.hist[l]||[], c = sum(h.slice(-10)), pv = h.length>10?h.slice(0,-10):null, p = pv?sum(pv)/pv.length*10:null, g = store.won[l]; return html`<div key=${l} class="rule grid grid-cols-[104px_minmax(0,1fr)_34px] items-center h-[54px]"><span class="font-bold text-[15px] whitespace-nowrap"><span class=${`text-[21px] mr-1.5 ${g?'text-gold':''}`}>${SUIT[l].m}</span>${SUIT[l].name}</span>
        <span class="relative h-full mx-2.5" role="img" aria-label=${`${c}問正解`}><i class="absolute left-0 right-0 top-1/2 h-px bg-line"></i><i class="absolute top-0 bottom-0 left-[80%]" style=${{borderLeft:'2px dashed #f0c860'}}></i>${p!=null&&html`<i class="absolute h-1 -mt-0.5 top-1/2" style=${{left:Math.min(p,c)*10+'%',width:Math.abs(c-p)*10+'%',background:g?'#f0c860':c>=p?'#43b98a':'#6f8379'}}></i><i class="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] top-1/2 rounded-full bg-bg" style=${{left:p*10+'%',border:'2.5px solid #c5cfc9'}}></i>`}<i class=${`absolute w-[18px] h-[18px] -ml-[9px] -mt-[9px] top-1/2 rounded-full ${g?'bg-gold':'bg-ok'}`} style=${{left:c*10+'%'}}></i></span><span class="d text-[20px] text-right">${c}</span></div>`})}</div><p class="text-gold text-[14px] text-right mt-1.5">点線の8問でスート獲得</p></section>
    <div class="px-5 pt-5"><button id="go-weak" onClick=${()=>start(w)} class="key d w-full h-[60px] text-[18px]">${SUIT[w].m} ${SUIT[w].long}を練習</button></div></div>`;
}

/* ---------- 自分 ---------- */
const RANK = [['10','テン'],['J','ジャック'],['Q','クイーン'],['K','キング'],['A','エース']];
/* 絵札の上半分。J=帽子と羽根、Q=冠と長い髪、K=冠とひげ */
const Court = ({r}) => html`<svg viewBox="0 0 130 118" width="130" height="118" aria-hidden="true"><path d="M0 118V104L34 84H92L130 106V118Z" fill="#0f4a37"/><path d="M44 80H84L72 118H54Z" fill="#e3b341"/><path d="M0 106 34 86 48 118H0Z" fill="#17694e"/>
  <path d=${r==='Q'?'M36 34C16 50 20 92 30 106L58 96V34Z':'M36 34C22 48 24 78 38 90L58 84V34Z'} fill=${r==='Q'?'#8c2f28':'#17211d'}/><path d="M48 34H86V50L95 63L87 67V77C87 85 80 88 72 88L66 96L50 86Z" fill="#e7b48f"/><path d="M48 34H58V62C58 74 54 80 50 86L44 82Z" fill=${r==='Q'?'#8c2f28':'#17211d'}/>
  ${r==='K'&&html`<path d="M54 66C60 74 74 72 88 70L90 82C86 98 72 106 60 100C52 94 50 80 54 66Z" fill="#17211d"/>`}<path d="M68 53H82" stroke="#17211d" strokeWidth=${r==='Q'?2.5:4}/><path d="M75 58H81" stroke="#17211d" strokeWidth="4.5" strokeLinecap="round"/>${r==='Q'?html`<path d="M78 76H87" stroke="#c8372d" strokeWidth="4" strokeLinecap="round"/>`:r==='J'?html`<path d="M76 77C80 78 83 76 87 74" fill="none" stroke="#17211d" strokeWidth="3" strokeLinecap="round"/>`:''}
  ${r==='J'?html`<path d="M32 36L36 14C52 4 78 4 92 16L90 36Z" fill="#17694e"/><path d="M40 20C22 16 10 4 6 0C6 18 18 30 36 30Z" fill="#c8372d"/>`:html`<path d=${r==='K'?'M30 36V6L46 20L62 2L78 20L94 6V36Z':'M32 36L36 12L50 24L62 8L74 24L90 12L92 36Z'} fill="#e3b341"/><path d="M62 18l5 7-5 7-5-7Z" fill="#c8372d"/>`}<path d="M30 30H94V39H30Z" fill=${r==='J'?'#e3b341':'#c08a1e'}/></svg>`;
function MyCard({n,s}){
  const r = RANK[n][0], col = s==='♥'||s==='♦'?'#2360bd':'#22252b', c = s==='♥'?'#c8372d':col, pip = html`<div class="text-center leading-none" style=${{color:c}}><div class="d text-[31px]">${r}</div><div class="text-[27px]">${s}</div></div>`;
  return html`<div class="turn relative w-[172px] h-[258px] flex-none rounded-[13px] bg-[#f8f5ec] overflow-hidden" style=${{transform:'rotate(6deg)'}} role="img" aria-label=${`あなたの札、${s}の${r}`}><div class="absolute left-2 top-2">${pip}</div><div class="absolute right-2 bottom-2 rotate-180">${pip}</div>
    ${n===4?html`<div class="absolute inset-0 grid place-items-center text-[130px] leading-none" style=${{color:c}}>${s}</div>`:n===0?html`<div class="absolute inset-x-[49px] inset-y-[50px] grid grid-cols-2 content-between justify-items-center text-[29px] leading-none" style=${{color:c}}>${Array.from({length:10},(_,i)=>html`<span key=${i} class=${i>5?'rotate-180':''}>${s}</span>`)}</div>`
    :html`<div class="absolute left-[21px] top-[11px]"><${Court} r=${r}/></div><div class="absolute left-[21px] top-[129px] rotate-180"><${Court} r=${r}/></div>`}</div>`;
}
function Transfer({store,setStore}){
  const [open,setOpen] = useState(false), [code,setCode] = useState(''), [msg,setMsg] = useState('');
  const copy = async () => {try{await navigator.clipboard.writeText(toCode(store)); setMsg('コピーしました。移したい先のアプリで貼り付けてください。')}catch{setCode(toCode(store)); setMsg('下の欄に出しました。長押しして全部コピーしてください。')}};
  const read = () => {const n = fromCode(code); if(!n) return setMsg('読み込めませんでした。コードを最初から最後まで貼り付けてください。'); setStore(n); setCode(''); setMsg('記録を引き継ぎました。')};
  return html`<div class="rule"><button id="transfer" aria-expanded=${open} onClick=${()=>setOpen(!open)} class="w-full min-h-[68px] py-2 bg-transparent px-0 text-left leading-snug"><b class="block text-[17px]">記録を引き継ぐ</b><span class="text-[14px] text-mute">別の端末や別のページに、成績とスートを移す</span></button>
    ${open&&html`<div class="pb-4 grid gap-2.5"><${Btn} id="code-copy" class="!min-h-[52px] !text-[17px]" onClick=${copy}>引き継ぎコードをコピー<//>
      <label htmlFor="code-in" class="text-[15px]">移した先では、コードをここに貼り付けます。いまの記録は置き換わります。</label><textarea id="code-in" rows="3" value=${code} onChange=${e=>setCode(e.target.value)} autoComplete="off" spellCheck="false" class="w-full rounded-[10px] bg-panel text-ink p-3 text-[16px] border border-solid border-line"></textarea>
      <${Btn} id="code-read" main=${false} class="!min-h-[52px]" disabled=${!code.trim()} onClick=${read}>読み込む<//></div>`}${open&&msg&&html`<p role="status" class="pb-4 font-bold text-gold">${msg}</p>`}</div>`;
}
function Me({store,setStore}){
  const [edit,setEdit] = useState(false), [ask,setAsk] = useState(false), n = wonN(store), s = SUIT[LS.filter(l=>store.won[l]).sort((a,b)=>new Date(store.won[b])-new Date(store.won[a]))[0]||weakest(store).at(-1)].m, set = o => setStore({...store,...o});
  const has = store.vpip!=null&&store.pfr!=null, gap = has?r1(store.vpip-store.pfr):null, x = v => Math.max(0,Math.min(12,v))/12*100+'%', hit = gap>=4&&gap<=6;
  const step = (k,d) => {const o = {...store,[k]:r1(store[k]+d)}; if(o.pfr>=0&&o.vpip<=100&&o.pfr<=o.vpip) setStore(o)};
  const link = (id,t,sub,f) => html`<button id=${id} onClick=${f} class="rule w-full min-h-[68px] py-2 bg-transparent px-0 text-left leading-snug"><b class="block text-[17px]">${t}</b><span class="text-[14px] text-mute">${sub}</span></button>`;
  return html`<div class="pb-[92px]"><section class="bg-felt px-5 pt-7 pb-5 overflow-hidden"><${Head} t=${`いまのあなたは、|${RANK[n][1]}。`} cls="text-[clamp(28px,8.6vw,35px)] leading-[1.25]"/>
      <div class="flex justify-between gap-3 mt-3"><p class="pt-4 leading-snug">${n<4?html`あと1スートで<br/>${RANK[n+1][1]}に昇格。`:html`4つのスートが<br/>すべて揃った。`}</p><div class="pr-3 pb-4"><${MyCard} n=${n} s=${s}/></div></div>
      <ol class="list-none grid grid-cols-5 gap-1.5 text-center mt-2">${RANK.map(([r],i)=>html`<li key=${r} class=${i===n?'text-gold':i<n?'':'text-[#a4c4b6]'} style=${{borderTop:`5px solid ${i<=n?'#f0c860':'#2a6b53'}`}}><span class="d text-[21px] leading-[1.7]">${r}</span><span class="block text-[13px] leading-none">${i}スート</span></li>`)}</ol></section>
    <section class="px-5 pt-6"><h2 class="text-[21px] font-black">実戦でのゴール</h2><p>VPIPとPFRの差を4〜6%へ。${!has?'自分の数字を入れると、いまの位置がわかります。':hit?'いま、目標の範囲です。':gap>6?`あと${r1(gap-6)}%縮める。`:'いまは目標より狭め。コールの例外まで捨てていないか確認を。'}</p>
      <div class="relative h-[70px] mt-2" role="img" aria-label=${has?`いまの差は${gap}%、目標は4から6%`:'目標は4から6%'}><i class="absolute inset-x-0 top-[30px] h-2.5 rounded-sm bg-line"></i><i class="absolute top-[30px] h-2.5 bg-ok" style=${{left:x(4),width:'16.7%'}}></i><span class="absolute top-[46px] text-[14px] font-bold text-ok" style=${{left:x(4)}}>4〜6%</span>${has&&html`<span class="absolute d text-[18px] leading-tight -translate-x-1/2 transition-[left] duration-500" style=${{left:`clamp(20px,${x(gap)},calc(100% - 20px))`}}>${gap}%</span><i class="absolute top-6 w-[5px] h-[22px] -ml-0.5 rounded-sm bg-ink transition-[left] duration-500" style=${{left:x(gap)}}></i>`}</div>
      ${edit&&html`<div class="grid gap-2 pb-1">${[['vpip','VPIP'],['pfr','PFR']].map(([k,l])=>html`<div key=${k} class="flex items-center gap-2"><b class="w-14">${l}</b><button id=${k+'-down'} aria-label=${l+'を下げる'} onClick=${()=>step(k,-.5)} class="tap w-14 h-12 rounded-[10px] bg-panel text-[22px] font-bold">−</button><span class="d flex-1 text-center text-[21px]">${store[k]}%</span><button id=${k+'-up'} aria-label=${l+'を上げる'} onClick=${()=>step(k,.5)} class="tap w-14 h-12 rounded-[10px] bg-panel text-[22px] font-bold">＋</button></div>`)}</div>`}
      <button id="edit-gap" onClick=${()=>{if(!has) set({vpip:22,pfr:18}); setEdit(!edit)}} class="min-h-12 p-0 bg-transparent font-bold underline underline-offset-[5px]">${edit?'完了':has?`VPIP ${store.vpip}%、PFR ${store.pfr}%を更新`:'VPIPとPFRを入れる'}</button></section>
    <section class="px-5 pt-5"><h2 class="text-[21px] font-black mb-1">練習のしかた</h2>
      <div class="rule"><${Seg} id="daily" label="1日の枚数" opts=${[[10,'10'],[20,'20'],[30,'30']]} v=${store.daily} set=${v=>set({daily:v})}/></div><div class="rule"><${Seg} id="speed" label="再生の速さ" opts=${Object.entries(SPEED).map(([k,v])=>[k,v[0]])} v=${store.speed} set=${v=>set({speed:v})}/></div>
      <div class="rule"><${Switch} id="sw-force-home" on=${store.force} set=${v=>set({force:v})} label="リバーは3ステップを必須に"/></div>
      ${link('open-lines-me','赤線・青線のしくみ','1ハンドの結末を選んで、線を動かしてみる',()=>openLines(true))}
      <${Transfer} store=${store} setStore=${setStore}/>
      <div class="rule pt-3 text-[14px] text-mute"><b class="text-ink text-[16px] block">解答の前提</b>100bb持ちのオンラインキャッシュゲーム（レーキあり）、オープン2.5bb。ポット、必要勝率、役は計算値です。最善手は一般的な戦略と想定レンジに基づく目安で、ソルバーの出力ではありません。成績はこの端末のブラウザに保存されます。</div>
      ${ask?html`<p class="mt-4">成績、スート、復習リストをすべて消しますか？</p><div class="grid grid-cols-2 gap-2 mt-2"><${Btn} main=${false} id="reset-yes" onClick=${()=>{set({stats:{},review:[],recent:{},hist:{},won:{},seen:{},days:{},log:{}}); setAsk(false)}}>消す<//><${Btn} id="reset-no" onClick=${()=>setAsk(false)}>やめる<//></div>`:html`<button id="reset" onClick=${()=>setAsk(true)} class="min-h-12 mt-1 p-0 bg-transparent text-mute text-[15px] underline underline-offset-4">成績をリセット</button>`}</section></div>`;
}

const TABS = [['home','ホーム'],['practice','練習'],['progress','成績'],['me','自分']];
function App(){
  const [lines,setLines] = useState(false); openLines = setLines;
  const [store,setS] = useState(load), [run,setR] = useState(null), [paused,setPaused] = useState(loadRun), [tab,setTab] = useState('home');
  const setStore = s => {setS(s); save(s)};
  const setRun = r => {setR(r); saveRun(r); setPaused(r&&!r.done?r:null)};
  useEffect(()=>{scrollTo(0,0)},[run?.done,!run,tab,run?.i]);
  const start = (mode,ids) => setRun({mode,ids:ids||(mode==='D'?mix(store,store.len):shuffle(drawQ(store,[mode],store.len))),i:0,answers:[],steps:{},t:Date.now()});
  const exit = () => {if(run.done) setRun(null); else setR(null); setTab('home')}, resume = () => setR(paused); // 途中でやめたセットは残しておく
  const View = {home:Home,practice:Practice,progress:Progress,me:Me}[tab];
  const view = run ? run.done ? html`<${Result} key=${run.t} ...${{run,start,exit,store}}/>` : html`<${Quiz} key=${run.t+'-'+run.i} ...${{run,setRun,store,setStore,exit}}/>`
    : html`<div class="app"><${View} ...${{store,setStore,start,paused,resume}}/><nav aria-label="メイン" class="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-10 bg-bg grid grid-cols-4" style=${{borderTop:'1px solid #2a3d35',paddingBottom:'env(safe-area-inset-bottom)'}}>${TABS.map(([k,l])=>html`<button key=${k} id=${'tab-'+k} aria-current=${tab===k?'page':undefined} onClick=${()=>setTab(k)} class=${`h-[62px] bg-transparent p-0 text-[15px] font-bold ${tab===k?'':'text-mute'}`} style=${{borderTop:`3px solid ${tab===k?'#f3efe4':'transparent'}`,marginTop:-1}}>${l}</button>`)}</nav></div>`;
  return html`<${React.Fragment}>${view}${lines&&html`<${Lines} close=${()=>setLines(false)}/>`}<//>`;
}
createRoot(document.getElementById('root')).render(html`<${App}/>`);
