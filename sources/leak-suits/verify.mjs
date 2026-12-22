// 全問のカード重複・ポット・役・勝率の整合性を検証する: npm run verify
import { RANKS, ORDER, DECK, QS, cards, replay, score, handName, standing, combos, rangeEq, riverFacts } from './src/core.js';
let bad=0;const er=(q,m)=>{bad++;console.log('NG',q.id,m)};
// evaluator tests
const T=[['As Ks Qs Js Ts 2d 3c','AハイストレートフラッシュX'],['Ah 2d 3c 4s 5h Kd Kc','5ハイストレート'],['Kc Kd Ks 2h 2d 2c 9s','Kと2のフルハウス'],['Ad Ac 9h 9s 4h 7c Kd','Aと9のツーペア'],['2h 2d 2c 2s Kd Kc Ks','2のフォーカード'],['Ah Kh 9h 5h 2h As Ac','Aハイフラッシュ']];
T.forEach(([c,n])=>{const r=handName(c.split(' '));if(r!==n.replace('X',''))console.log('EVAL?',c,r)});
const ids=new Set;
for(const q of QS){ if(ids.has(q.id))er(q,'dup id');ids.add(q.id);
 const g=replay(q),all=[...cards(q.cards),...g.board];
 if(new Set(all).size!==all.length||all.some(c=>!DECK.includes(c)))er(q,'cards');
 const put=ORDER.reduce((s,p)=>s+100-g.st[p].stack,0);if(Math.abs(put-g.pot)>.01)er(q,'pot');
 if(ORDER.some(p=>g.st[p].stack<0)||!g.st[q.hero].live)er(q,'stack/live');
 for(const k of[q.ans,q.alt])if(k&&!q.opts.some(o=>o[0]===k))er(q,'opt');
 for(const f of['why','nsd','trap','title'])if(!q[f])er(q,f);
 g.log.slice(1).forEach(r=>r.acts.forEach(a=>{if(a.pct&&![.33,.5,.75].some(x=>Math.abs(x-a.pct)<.01))er(q,'pct '+a.pct)}));
 let s=q.id+' pot '+g.pot+' call '+g.toCall+' need '+(g.need*100).toFixed(1)+' live '+ORDER.filter(p=>g.st[p].live);
 if(g.board.length==5){const st=standing(cards(q.cards),g.board);s+=' | '+handName(all)+' lose '+st.lose+' tie '+st.tie}
 if(q.leak==3){const e=rangeEq(q,g.board),f=riverFacts(q,g.board);
  if((e.eq>g.need)!==(q.ans=='call'))er(q,'EQ mismatch');
  if(e.bluffWin<e.bluff-.01)er(q,'bluff wins');
  const vb=combos(q.val,all).filter(x=>score([...x.c,...g.board])<score(all)).map(x=>x.t);
  s+=' eq '+(e.eq*100).toFixed(1)+' v'+e.value+' (win '+e.valueWin+' '+[...new Set(vb)]+') b'+e.bluff+' '+JSON.stringify(f);
  }
 console.log(s);if(g.frames.at(-1).pot!==g.pot)er(q,"frame");}
console.log(QS.length,'questions',bad,'errors');
if (bad) process.exit(1);
