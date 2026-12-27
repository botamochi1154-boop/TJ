// 解析結果(mjai)を盤面データに変換し、簡易解説を付ける
(function(){
const base=t=>t.replace('r','');
const idx=t=>t.length===1?27+'ESWNPFC'.indexOf(t):'mps'.indexOf(t[1])*9+ +t[0]-1;
const JP=['東','南','西','北','白','發','中'];
const nm=i=>i>=27?JP[i-27]:(i%9+1)+['萬','筒','索'][i/9|0];
const tn=t=>nm(idx(base(t)))+(t.includes('r')?'(赤)':'');
const memo=new Map();
function suit(c,honor){const key=(honor?'h':'n')+c.join('');let r=memo.get(key);if(r)return r;
  const res=new Set(['0,0,0']);const i=c.findIndex(v=>v);
  if(i>=0){const opts=[[[0],[0,0,0]],[[0,0,0],[1,0,0]],[[0,0],[0,0,1]],[[0,0],[0,1,0]]];
    if(!honor)opts.push([[0,1,2],[1,0,0]],[[0,1],[0,1,0]],[[0,2],[0,1,0]]);
    for(const [ds,[m,t,p]] of opts){const l=c.slice();let ok=true;for(const d of ds){if(i+d>=l.length||!l[i+d]){ok=false;break}l[i+d]--}
      if(!ok)continue;for(const s of suit(l,honor)){const [a,b,q]=s.split(',').map(Number);if(p+q<=1)res.add([a+m,b+t,p+q].join(','))}}}
  r=[...res];memo.set(key,r);return r}
function shanten(h,melds){let acc=[[melds,0,0]];
  for(let s=0;s<4;s++){const part=suit(h.slice(s*9,s*9+(s<3?9:7)),s===3),seen=new Map();
    for(const [a,b,c] of acc)for(const p of part){const [x,y,z]=p.split(',').map(Number);
      const v=c+z<=1?[a+x,b+y,c+z]:[a+x,b+y+1,1];seen.set(v.join(),v)}acc=[...seen.values()]}
  let best=8;for(let [m,t,p] of acc){m=Math.min(m,4);t=Math.min(t,4-m);best=Math.min(best,8-2*m-t-p)}
  if(!melds){best=Math.min(best,6-h.filter(v=>v>=2).length+Math.max(0,7-h.filter(v=>v).length));
    const y=[0,8,9,17,18,26,27,28,29,30,31,32,33];best=Math.min(best,13-y.filter(i=>h[i]).length-(y.some(i=>h[i]>1)?1:0))}
  return best}
const count=ts=>{const h=Array(34).fill(0);for(const t of ts)h[idx(base(t))]++;return h};
function acts(x){const h=count(x.hand),mel=x.melds[0],n=mel.length,a=[];
  const won=[x.me,x.ai,...x.top].some(o=>o.t==='hora');
  if(x.from===0&&x.hand.length%3===2){if(won)a.push('ツモ');
    if(mel.every(m=>m.t==='ankan')&&!x.ri[0]&&x.sc[0]>=1000&&x.left>=4){
      for(let i=0;i<34;i++)if(h[i]){h[i]--;const ok=shanten(h,n)<=0;h[i]++;if(ok){a.push('リーチ');break}}}
    const pon=mel.filter(m=>m.t==='pon').map(m=>base(m.tiles[0]));
    if(x.left>0&&!x.ri[0]&&(h.includes(4)||x.hand.some(t=>pon.includes(base(t)))))a.push('カン')}
  else{const i=idx(base(x.tile));if(won)a.push('ロン');
    if(!x.ri[0]&&x.left>0){if(h[i]>=2)a.push('ポン');if(h[i]>=3)a.push('カン');
      if(x.from===3&&i<27){const k=i%9;if([[-2,-1],[-1,1],[1,2]].some(([p,q])=>k+p>=0&&k+q<=8&&h[i+p]&&h[i+q]))a.push('チー')}}
    a.push('鳴かない')}
  return a}
function convert(r,id){
  const me=r.player_id,L=r.mjai_log,ks=[];
  for(const e of L){if(e.type==='start_kyoku')ks.push([e]);else if(ks.length&&e.type!=='end_game')ks[ks.length-1].push(e)}
  const rel=a=>(a-me+4)%4,ord=x=>[0,1,2,3].map(q=>x[(me+q)%4]);
  const act=a=>{const o={t:a.type};if('pai' in a)o.p=a.pai;if('consumed' in a)o.c=a.consumed;if(a.tsumogiri)o.g=1;return o};
  const kyoku=r.review.kyokus.map((rv,k)=>{
    const ev=ks[k],s=ev[0];
    const st={river:[[],[],[],[]],melds:[[],[],[],[]],riichi:[0,0,0,0],dora:[s.dora_marker],scores:[...s.scores],left:70,hands:s.tehais.map(h=>[...h])};
    const snaps=[],safe=[0,1,2,3].map(()=>new Set());let pend=null;
    const rm=(a,p)=>{const i=st.hands[a].indexOf(p);if(i>=0)st.hands[a].splice(i,1)};
    for(const e of ev.slice(1)){const t=e.type,a=e.actor;
      if(t==='tsumo'){st.left--;st.hands[a].push(e.pai)}
      if(t==='dahai'||t==='kakan')rm(a,e.pai);
      if(['chi','pon','daiminkan','ankan'].includes(t))for(const c of e.consumed)rm(a,c);
      if(t==='dahai'){st.river[a].push({p:e.pai,r:pend===a?1:0,c:0});pend=null;safe[a].add(base(e.pai));
        for(let q=0;q<4;q++)if(st.riichi[q])safe[q].add(base(e.pai))}
      else if(t==='chi'||t==='pon'||t==='daiminkan'){st.river[e.target][st.river[e.target].length-1].c=1;st.melds[a].push({t,tiles:[...e.consumed,e.pai]})}
      else if(t==='ankan')st.melds[a].push({t,tiles:[...e.consumed]});
      else if(t==='kakan'){const m=st.melds[a].find(m=>m.t==='pon'&&base(m.tiles[0])===base(e.pai));if(m){m.t='kakan';m.tiles.push(e.pai)}}
      else if(t==='reach')pend=a;
      else if(t==='reach_accepted'){st.riichi[a]=1;st.scores[a]-=1000}
      else if(t==='dora')st.dora.push(e.dora_marker);
      snaps.push([e,JSON.parse(JSON.stringify(st)),safe.map(v=>[...v].sort())])}
    let i=0;const dec=rv.entries.map(en=>{
      let found=-1;
      for(let j=i;j<snaps.length;j++){const [e,sn]=snaps[j];if(sn.left!==en.tiles_left)continue;
        if(en.last_actor===me){if(e.actor===me&&['tsumo','chi','pon','reach','daiminkan','ankan','kakan'].includes(e.type)){found=j;break}}
        else if((e.type==='dahai'||e.type==='kakan')&&e.actor===en.last_actor&&e.pai===en.tile){found=j;break}}
      if(found<0)throw new Error('局面を再現できませんでした');
      i=found;const [,sn,sf]=snaps[found],d=en.details,ai=en.actual_index;
      const x={j:en.junme,left:en.tiles_left,sh:en.shanten,hand:en.state.tehai,tile:en.tile,from:rel(en.last_actor),
        riv:ord(sn.river),melds:ord(sn.melds),ri:ord(sn.riichi),sc:ord(sn.scores),dora:sn.dora,at:found+1,safe:ord(sf),hands:ord(sn.hands).slice(1),
        me:act(en.actual),ai:act(en.expected),eq:en.is_equal,pm:Math.round(d[ai].prob*1000)/1000,
        top:d.slice(0,3).map(z=>({...act(z.action),pr:Math.round(z.prob*1000)/1000}))};
      x.acts=acts(x);return x});
    return {name:{E:'東',S:'南',W:'西'}[s.bakaze]+s.kyoku+'局'+(s.honba?s.honba+'本場':''),oya:rel(s.oya),dec,
      start:{hands:ord(s.tehais),sc:ord(s.scores),dora:s.dora_marker},
      ev:ev.slice(1).map(e=>({t:e.type,a:'actor' in e?rel(e.actor):null,p:e.pai??null,c:e.consumed??null,to:'target' in e?rel(e.target):null,d:e.dora_marker??null,dl:'deltas' in e?ord(e.deltas):null}))}});
  const last=kyoku[kyoku.length-1],sc=[...last.start.sc];
  for(const e of last.ev){if(e.t==='reach_accepted')sc[e.a]-=1000;if(e.dl)e.dl.forEach((v,q)=>sc[q]+=v)}
  const rank=1+sc.filter(v=>v>sc[0]).length,now=new Date();
  const g={id,rating:Math.round(r.review.rating*1000)/10,match:r.review.total_matches,total:r.review.total_reviewed,kyoku,
    title:`${now.getMonth()+1}/${now.getDate()} 取り込み`,result:`${rank}着 ${sc[0].toLocaleString()}点`,auto:1};
  g.kyoku.forEach(k=>k.dec.forEach(x=>{if(!x.eq)explain(g,k,x)}));
  return g}

const WHO=['自分','下家','対面','上家'];
const DORA=t=>{const i=idx(base(t));return i<27?(i/9|0)*9+(i%9+1)%9:i<31?27+(i-26)%4:31+(i-30)%3};
function explain(g,k,x){
  const h=count(x.hand),n=x.melds[0].length;
  const seat=(4-k.oya)%4,round='東南西北'.indexOf(k.name[0]);
  const yaku=i=>i>=31||i===27+seat||i===27+round;
  const doras=x.dora.map(DORA);
  const vis=count([...x.riv.flat().filter(d=>!d.c).map(d=>d.p),...x.melds.flat().flatMap(m=>m.tiles),...x.dora]);
  const after=p=>{const l=h.slice();l[idx(base(p))]--;const s=shanten(l,n),u=[];
    for(let i=0;i<34;i++)if(l[i]+vis[i]<4){l[i]++;if(shanten(l,n)<s)u.push(i);l[i]--}return {s,u,l}};
  const out=[],tips=[];let tag='shape';
  const say=(t,w)=>{out.push(t);if(w)tips.push(w)};
  const list=a=>a.map(nm).join('・');
  const me=x.me,ai=x.ai;
  if(ai.t==='reach'){tag='riichi';say('テンパイしています。Mortalはここでリーチです。リーチすると役が付き、点も上がります。','鳴いていないテンパイは、まずリーチを考える')}
  else if(me.t==='reach'){tag='riichi';say('Mortalはここではリーチをしません。待ちを良くしたり、守れる状態を残したりする判断です。','リーチの前に、待ちの良さと点数状況を見る')}
  else if(['pon','chi','daiminkan'].includes(ai.t)){tag='call';
    const ts=[...(ai.c||[]),ai.p].map(t=>idx(base(t)));
    say(`Mortalは${tn(ai.p)}を${ai.t==='pon'?'ポン':ai.t==='chi'?'チー':'カン'}します。`,'鳴く前に「鳴いた後の役は何か」を決める');
    const all=[...x.hand,ai.p,...x.melds[0].flatMap(m=>m.tiles)].map(t=>idx(base(t)));
    const su=[0,1,2].map(s=>all.filter(i=>i<27&&(i/9|0)===s).length),hon=all.filter(i=>i>=27).length;
    const yk=[...new Set(all.filter(i=>yaku(i)&&all.filter(j=>j===i).length>=2))];
    if(yk.length)say(`役の候補は${list(yk)}です。3枚そろえば役になります。`);
    else if(Math.max(...su)+hon>=10)say(`手が${['萬子','筒子','索子'][su.indexOf(Math.max(...su))]}に偏っているので、一色の手を狙えます。`);
    else if(ts.every(i=>i<27&&i%9>0&&i%9<8))say('1・9・字牌を使わないタンヤオが役の候補です。')}
  else if(me.t!=='dahai'&&ai.t==='none'){tag='call';say('Mortalは鳴きません。鳴くと役がなくなったり、点が下がったり、守りにくくなったりするためと考えられます。','鳴いた後に役が残らないなら鳴かない')}
  else if(me.t==='dahai'&&ai.t==='dahai'){
    const a=after(ai.p),m=after(me.p),ai_=idx(base(ai.p)),mi=idx(base(me.p));
    const ris=[1,2,3].filter(q=>x.ri[q]);
    const safe=(t,q)=>x.safe[q].includes(base(t));
    if(ris.length){const good=ris.filter(q=>safe(ai.p,q)&&!safe(me.p,q));
      if(good.length){tag='def';say(`${good.map(q=>WHO[q]).join('と')}がリーチしています。${tn(ai.p)}は現物なので${good.map(q=>WHO[q]).join('と')}にロンされません。${tn(me.p)}は現物ではありません。`,'リーチが来たら、まず現物を手から探す')}
      else if(ris.every(q=>safe(ai.p,q)&&safe(me.p,q)))say('どちらもリーチ者には当たらない牌です。違いは自分の手の形です。','安全な牌が複数あれば、手が崩れないほうを切る');
      else say('リーチが来ている場面です。切る前に、相手の河に同じ牌があるか確かめてください。','リーチが来たら、まず現物を手から探す')}
    if(doras.includes(mi)&&!doras.includes(ai_)){if(tag==='shape')tag='dora';say(`${nm(mi)}はドラです。使える間は持っていると点が高くなります。`,'切る前にドラを確認する')}
    if(a.s<m.s)say(`${tn(me.p)}を切るとテンパイから一歩遠くなります。${tn(ai.p)}なら手が後退しません。`,'切る前に、対子や1つ飛びの形を崩していないか確かめる');
    else if(a.s>m.s)say(`${tn(ai.p)}を切ると一歩下がりますが、Mortalは目先の近さより、後の形や安全さを優先しています。`,'欲しい牌がほとんど思いつかないときは、一歩下がることも考える');
    if(ai_>=27&&h[ai_]===1){say(yaku(ai_)?`${nm(ai_)}は役牌ですが1枚だけで、あと2枚必要です。`:`${nm(ai_)}は役にならない1枚だけの字牌で、もう1枚来ないと使えません。`,'1枚だけの字牌と数牌で迷ったら、伸びる数牌を残す')}
    if(mi>=27&&h[mi]===2&&yaku(mi)){say(`${nm(mi)}の対子は、ポンすればすぐ役になる大事な2枚です。`,'役牌の対子は、基本的に崩さない')}
    if(ai_<27){const r=ai_%9,s=ai_-r,has=v=>v>=0&&v<9&&h[s+v]>0;
      const dup=(r===0&&has(1)&&has(3)&&!has(2))?[1,3,2]:(r===8&&has(7)&&has(5)&&!has(6))?[7,5,6]:null;
      if(dup&&h[ai_]===1)say(`「${nm(ai_)}と${nm(s+dup[0])}」も「${nm(s+dup[0])}と${nm(s+dup[1])}」も、待っているのは${nm(s+dup[2])}です。役目が重なる端の牌を切ります。`,'同じ牌を待つ形が二重なら、端を切る')}
    if(a.s===m.s){const only=a.u.filter(i=>!m.u.includes(i)&&i!==ai_),lost=m.u.filter(i=>!a.u.includes(i)&&i!==mi&&i!==ai_);
      if(only.length)say(`${tn(ai.p)}切りなら、${list(only)}が来ても手が進みます（${tn(me.p)}切りでは進みません）。`,'次にどの牌が来たら嬉しいかを言ってから切る');
      if(lost.length)say(`逆に、${list(lost)}は${tn(me.p)}切りのときだけ手が進みます。`);
      if(!only.length&&!lost.length&&!out.length)say(`手の進み方はどちらも同じです。違いは、後で使える形か、安全かという点です。`,'進み方が同じなら、安全な牌を手に残す')}
    // 残す牌と切る牌が、手の何とつながっているか
    if(mi!==ai_){say(`残したい${nm(mi)}は、${link(a.l,mi)}。`);say(`切る${nm(ai_)}は、${link(a.l,ai_)}。`)}
  }
  if(!out.length){tag='even';say('はっきりした理由を自動では説明できない局面です。Claudeのチャットで聞いてください。')}
  if(x.pm>=.3&&tag!=='def'){out.push('Mortalの評価の差は小さいので、気にしすぎなくて大丈夫です。')}
  if(!tips.length)tips.push('自分の切り方とMortalの切り方で、何が残るかを見比べる');
  x.tag=tag;x.c=out.join('');x.k=[...new Set(tips)].slice(0,3).join('|')}

// その牌(1枚)が、残りの手とどうつながるか
function link(l,i){const c=l.slice();if(c[i])c[i]--;const got=[];
  if(c[i])got.push(c[i]>1?'同じ牌が2枚以上あります':`もう1枚の${nm(i)}と対子です`);
  if(i<27){const r=i%9,at=d=>r+d>=0&&r+d<=8&&c[i+d]>0;
    for(const d of [-1,1])if(at(d)){const w=[Math.min(0,d)-1,Math.max(0,d)+1].filter(e=>r+e>=0&&r+e<=8).map(e=>nm(i+e));got.push(`${nm(i+d)}とくっついていて、${w.join('か')}で順子になります`)}
    for(const d of [-2,2])if(at(d))got.push(`${nm(i+d)}と1つ飛びで、${nm(i+d/2)}が来れば順子になります`)}
  if(got.length)return got.join('。また、');
  if(i>=27)return '1枚だけで、同じ牌が来ないと使えません';
  const r=i%9,near=[-2,-1,0,1,2].filter(d=>r+d>=0&&r+d<=8).map(d=>nm(i+d));
  return `今は仲間がいませんが、${near.join('・')}が来れば組になります`}

// 取り込んだ対局はこの端末の中(IndexedDB)に保存する
const open=()=>new Promise((ok,ng)=>{const q=indexedDB.open('mahjong-review',1);q.onupgradeneeded=()=>q.result.createObjectStore('games',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ng(q.error)});
const tx=async(mode,fn)=>{const db=await open();return new Promise((ok,ng)=>{const t=db.transaction('games',mode),q=fn(t.objectStore('games'));t.oncomplete=()=>{db.close();ok(q.result)};t.onerror=()=>{db.close();ng(t.error)}})};
const api={convert,shanten,all:()=>tx('readonly',s=>s.getAll()),put:g=>tx('readwrite',s=>s.put(g)),del:id=>tx('readwrite',s=>s.delete(id))};
if(typeof module!=='undefined')module.exports=api;else window.Importer=api;
})();
