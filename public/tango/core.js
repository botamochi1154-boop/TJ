// 学習の仕組み（画面に依存しない部分）
(function(){
const KEY='tango-v1';
const IV=[1,3,7,16,35,70,140];   // 正解するたびに次の出題までの日数が延びる
const MASTER=6;                  // 35日あけた出題に正解したら「覚えた」
const W={};WORDS.forEach(w=>W[w[0]]={fr:w[0],jp:w[1],g:w[2],conj:w[3],verb:!!w[3]});
const DAYS=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche','janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
// 訳が近い語のまとまり。日本語→フランス語では、見分ける札を出す
const GROUPS=[['travail','boulot'],['an','année'],['rue','route','chemin'],['chambre','salle','pièce'],['endroit','lieu','place'],['faute','erreur'],['savoir','connaître'],['mère','maman'],['père','papa'],['homme','mec'],['type','genre'],['voir','regarder'],['entendre','écouter'],['porter','mettre'],['femme','fille'],['plan','carte'],['femme','madame'],['homme','monsieur']];
const TAG={travail:'ふつうの言い方',boulot:'くだけた言い方',an:'年を数えるとき',année:'期間としての一年',rue:'町の中の通り',route:'町と町を結ぶ道',chemin:'小道・道筋',chambre:'寝る部屋',salle:'使いみちのある部屋・広間',pièce:'間取りの一部屋、またはコイン',endroit:'具体的な地点',lieu:'改まった言い方',place:'広場や座る席',faute:'人の落ち度',erreur:'間違い全般',savoir:'知識・身につけた技',connaître:'人や場所',mère:'ふつうの言い方',maman:'呼びかけの言い方',père:'ふつうの言い方',papa:'呼びかけの言い方',homme:'ふつうの言い方',mec:'くだけた言い方',voir:'見える・会う',regarder:'意識して見る',entendre:'自然と耳に入る',écouter:'意識して聞く',porter:'身につけている・運ぶ',mettre:'入れる・着る動作',occuper:'場所や時間を占める',type:'型・タイプ',genre:'種類・分類'};
const syn=a=>[...new Set(GROUPS.filter(g=>g.includes(a)).flat())].filter(x=>x!==a);

const now=()=>Date.now()+(C.shift||0)*864e5;
const day=()=>{const d=new Date(now());return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const fresh=()=>({v:1,c:{},intro:{},log:{},ses:null,set:{new:10,goal:50,auto:1},bk:0});
let D=fresh();
const load=()=>{let raw=null;try{raw=localStorage.getItem(KEY);if(raw){const x=JSON.parse(raw);if(x&&x.c)D={...fresh(),...x,set:{...fresh().set,...x.set}}}}catch(e){try{localStorage.setItem(KEY+'-broken',raw)}catch(_){}}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));C.saveOk=true}catch(e){C.saveOk=false}};

const card=(w,d)=>D.c[w+'|'+d];
const get=(w,d)=>D.c[w+'|'+d]||(D.c[w+'|'+d]={b:0,due:0,l:0});
const today=()=>D.log[day()]||(D.log[day()]={q:0,ok:0,extra:0});
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

// 新しい単語の順番：名詞2語に動詞1語。似た訳の語は同じ日に出さない
const order=(()=>{const h=s=>[...s].reduce((a,c)=>(a*131+c.charCodeAt(0))%1000003,7);const n=WORDS.filter(w=>!w[3]).map(w=>w[0]),v=WORDS.filter(w=>w[3]).map(w=>w[0]);
 // 基本の語を先に、曜日・月は分散させる
 const spread=a=>a.map((w,i)=>[i+(h(w)%40),w]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);const N=spread(n),V=spread(v),o=[];while(N.length||V.length){o.push(...N.splice(0,2),...V.splice(0,1))}return o})();
const pickNew=k=>{const out=[];for(const w of order){if(out.length>=k)break;if(D.intro[w]!==undefined)continue;const s=syn(w);if(out.some(x=>s.includes(x))||s.some(x=>D.intro[x]===day()))continue;out.push(w)}
 for(const w of order){if(out.length>=k)break;if(D.intro[w]===undefined&&!out.includes(w))out.push(w)}return out};

const dueList=()=>Object.keys(D.c).filter(k=>D.c[k].due<=day()&&D.intro[k.split('|')[0]]!==day()).sort((a,b)=>D.c[a].due-D.c[b].due);
// 同じ単語が近くに並ばないようにする
const spaced=items=>{const rest=[...items],out=[];while(rest.length){const near=out.slice(-3).map(x=>x.w);let i=rest.findIndex(x=>!near.includes(x.w));out.push(rest.splice(i<0?0:i,1)[0])}return out};

// 今日の分を組み立てる
function build(extra){
 const due=dueList().slice(0,150);
 let q=shuf(due).map(k=>{const[w,d]=k.split('|');return{w,d}});
 const introducedToday=Object.values(D.intro).filter(x=>x===day()).length;
 const k=extra?0:due.length>100?0:Math.max(0,D.set.new-introducedToday);
 const nw=pickNew(k);
 q=spaced(q);
 // 新しい単語は5語ずつ：見る→仏→日→日→仏→思い出す
 const blocks=[];for(let i=0;i<nw.length;i+=4){const g=nw.slice(i,i+4),b=[];g.forEach(w=>b.push({w,d:'fj',t:'intro'},{w,d:'fj',t:'choice'}));shuf(g).forEach(w=>b.push({w,d:'jf'}));shuf(g).forEach(w=>b.push({w,d:'fj',p:1,t:'recall'}));shuf(g).forEach(w=>b.push({w,d:'jf',p:1}));blocks.push(b)}
 // 復習の合間に新しい単語をはさむ
 const out=[],step=Math.max(1,Math.ceil(q.length/(blocks.length+1)));
 while(q.length||blocks.length){out.push(...q.splice(0,step));if(blocks.length)out.push(...blocks.shift())}
 // 目標の数に足りなければ、苦手な語で埋める（間隔は進めない）
 const count=()=>out.filter(x=>x.t!=='intro').length,need=extra?20:Math.max(0,D.set.goal-today().q);
 if(count()<need){const used=new Set(out.map(x=>x.w+'|'+x.d));
  const pool=Object.keys(D.c).filter(k=>!used.has(k)).sort((a,b)=>D.c[a].b-D.c[b].b||D.c[b].l-D.c[a].l||D.c[a].due-D.c[b].due);
  const add=shuf(pool.slice(0,(need-count())*1.5|0)).slice(0,need-count()).map(k=>{const[w,d]=k.split('|');return{w,d,p:1}});
  out.push(...spaced(add))}
 // それでも足りなければ、今日の単語をもう一度
 let guard=0;while(count()<need&&nw.length&&guard++<200){const w=nw[guard%nw.length];out.push({w,d:guard%2?'fj':'jf',p:1})}
 return out;
}
const start=extra=>{D.ses={day:day(),q:build(extra),i:0,ok:0,n:0,miss:[],extra:!!extra};save();return D.ses};
const session=()=>D.ses&&D.ses.day===day()&&D.ses.i<D.ses.q.length?D.ses:null;

// 出題の形：覚えるほど難しくする
function typeOf(x){if(x.t)return x.t;const c=card(x.w,x.d),b=c?c.b:0;
 if(x.d==='fj')return b<1?'choice':'recall';return b<3?'tiles':'type'}

function introduce(w){if(D.intro[w]===undefined){D.intro[w]=day();get(w,'fj').due=day()+1;get(w,'jf').due=day()+1;save()}}
// result: 1=正解, .5=惜しい（アクセント・性）, 0=不正解
function answer(result){
 const s=D.ses,x=s.q[s.i],c=get(x.w,x.d),t=today();
 t.q++;if(result===1)t.ok++;
 if(!x.re){s.n++;if(result===1)s.ok++}
 if(result===1){
  if(x.re>1)s.q.splice(Math.min(s.i+9,s.q.length),0,{...x,re:x.re-1});   // 当日もう一度
  else if(!x.p&&!x.re&&c.due<=day()){c.due=day()+IV[Math.min(c.b,IV.length-1)];c.b=Math.min(c.b+1,IV.length)}
  else if(!x.p&&!x.re&&c.b===0){c.b=1;c.due=day()+1}   // 覚えたての1回目
 }else{
  if(result===0){c.l++;c.b=Math.min(c.b,1)}
  c.due=day()+1;if(!s.miss.includes(x.w))s.miss.push(x.w);
  const again={...x,re:2,p:1};delete again.t;if(x.t==='choice')again.t='choice';
  s.q.splice(Math.min(s.i+4,s.q.length),0,again);
 }
 x.done=result;save();
}
const next=()=>{const s=D.ses;s.i++;save()};

// 単語の状態：0 未学習 / 1 学習中 / 2 定着中 / 3 覚えた
const level=w=>{if(D.intro[w]===undefined)return 0;const a=card(w,'fj'),b=card(w,'jf');const m=Math.min(a?a.b:0,b?b.b:0);return m>=MASTER?3:m>=3?2:1};
const streak=()=>{let d=day(),n=0;const on=x=>D.log[x]&&D.log[x].q>=20;if(!on(d))d--;while(on(d)){n++;d--}return n};

const norm=s=>s.normalize('NFC').toLowerCase().replace(/œ/g,'oe').replace(/[’‘']/g,"'").replace(/[-\s]+/g,' ').trim().replace(/^(un|une|le|la|les|l'|des|du)\s+|^l'/,'');
const bare=s=>norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function grade(input,w){const a=norm(input);if(a===norm(w))return'ok';if(syn(w).some(x=>norm(x)===a))return'syn';if(bare(input)===bare(w))return'accent';return'ng'}

const C=window.C={W,IV,TAG,DAYS,syn,order,day,load,save,card,get,today,shuf,start,session,typeOf,introduce,answer,next,level,streak,grade,norm,dueList,build,shift:0,saveOk:true,
 get D(){return D},
 export:()=>JSON.stringify(D),
 import:t=>{let x;try{x=JSON.parse(t)}catch(e){return false}if(!x||!x.c||!x.intro||!x.log)return false;D={...fresh(),...x,set:{...fresh().set,...x.set},ses:null};save();return true},
 reset:()=>{D=fresh();save()}};
load();
})();
