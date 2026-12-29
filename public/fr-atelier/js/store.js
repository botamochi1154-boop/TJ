// 学習データの保存・同期・間隔反復・習得度（画面には依存しない）
{
const S=FR.store={},KEY="fr-atelier-v1",DEV=(()=>{try{let d=localStorage.getItem(KEY+"-dev");if(!d)localStorage.setItem(KEY+"-dev",d=Math.random().toString(36).slice(2,8));return d}catch(e){return"mem"+Math.random().toString(36).slice(2,6)}})();
S.now=()=>Date.now()+(S.shift||0)*864e5;                       // shift はテスト用の日付送り
S.day=(t=S.now())=>{const d=new Date(t);return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const fresh=()=>({ep:0,items:{},days:{},miss:[],texts:[],set:{start:0,auto:1,rate:.85,voice:"auto",u:0},plan:null,sess:null});
let D=fresh();S.get=()=>D;
S.FIELDS=[["v","動詞の活用"],["n","名詞・冠詞"],["g","基礎文法"],["s","文章アウトプット"],["p","話す準備"]];
S.STAGES=["見て分かる","選べる","自分で書ける","文の中で使える","自分で文を作れる"];
S.field=id=>/^[hfc]/.test(id)?"s":id[0]==="t"?"p":id[0];
// 1件: s安定度(日) d次回の日 t最終時刻 n回数 l忘れた回数 k[5段階]=[回答数,正解数,正解した日数,最後に正解した日,直近の結果]
const blank=()=>({s:0,d:0,t:0,n:0,l:0,k:[0,0,0,0,0].map(()=>[0,0,0,0,0])});
S.item=id=>D.items[id];
S.keep=it=>{if(!it||!it.s)return 0;return Math.pow(.9,Math.max(0,S.day()-S.day(it.t))/it.s)};   // 覚えている見込み
const GROW=[1.15,1.5,2.3,2.6,2.8];
// res: 1=正解 .5=アクセント違い 0=不正解。soft=文中で使えた等の間接的な記録（復習間隔は縮めない）
// st[5]=「日をあけて、答えを見ずに書けた日数」。数えるのは、その日はじめて聞かれた1回だけ。
// 初めて習った日、答えを見たあとの再出題、つづりが完全でない答え（アクセント違い）は数えない
S.record=(id,k,res,soft,o={})=>{const now=S.now(),td=S.day(),it=D.items[id]||(D.items[id]={...blank(),f:td}),st=it.k[k];
 const first=o.first||it.a!==td&&it.f!==td;if(k>0)it.a=td;
 st[0]++;if(res){st[1]++;if(st[3]!==td){st[2]++;st[3]=td}}if(first||!res)st[4]=res===1?1:0;
 if(first&&res===1&&k>0&&st[6]!==td){st[5]=(st[5]||0)+1;st[6]=td}
 if(soft&&!res){it.t=it.t||now;it.u=now;dirty();return it}
 if(res){const el=it.t?td-S.day(it.t):0;
  if(!it.s){it.s=k===0?1:k===1?1:2;}
  else if(el>0){const g=1+(GROW[k]-1)*Math.min(1.25,el/it.s)*(res<1?.5:1);it.s=Math.min(240,Math.max(it.s*g,it.s+.5))}
  else if(!it.n||it.d<=td)it.s=Math.max(it.s,1);
  if(!soft||it.d<=td||el>0)it.d=td+Math.max(1,Math.min(21,Math.round(it.s)))}
 else{it.l++;it.s=Math.max(.6,it.s*.3);it.d=td}
 it.t=now;it.n++;it.u=now;dirty();return it};
// 段階の合格：別々の2日以上で正解し、直近も正解で、忘れていないこと（正解回数だけでは合格にしない）
S.passed=(it,k)=>{if(!it)return false;const x=it.k[k];return k===0?x[1]>0:(x[5]||0)>=2&&x[4]===1&&S.keep(it)>.7};
// 上の段階（文で使える等）に合格していれば、下の段階（見て分かる・選べる・書ける）もできるとみなす
S.has=(it,k)=>S.passed(it,k)||(k<3&&!!it&&[1,2,3,4].some(j=>j>k&&S.passed(it,j)));
S.stage=it=>{let r=-1;for(let k=0;k<5;k++)if(S.has(it,k))r=k;return r};
S.mastered=it=>!!it&&it.s>=21&&S.stage(it)>=2;
S.acc=it=>{const a=it.k.slice(1).reduce((p,x)=>[p[0]+x[0],p[1]+x[1]],[0,0]);return a[0]?a[1]/a[0]:1};
S.due=f=>Object.entries(D.items).filter(([id,i])=>i.s&&i.d<=S.day()&&!/^[hft]/.test(id)&&(!f||S.field(id)===f)).sort((a,b)=>S.keep(a[1])-S.keep(b[1])).map(x=>x[0]);
S.weak=f=>Object.entries(D.items).filter(([id,i])=>!/^[hf]/.test(id)&&(!f||S.field(id)===f)&&i.l>0&&(S.acc(i)<.75||i.s<3)).sort((a,b)=>S.acc(a[1])-S.acc(b[1])||b[1].l-a[1].l).map(x=>x[0]);
// 日ごとの記録（端末別に積み上げ、同期時は合算する）
const today=()=>{const d=D.days[S.day()]||(D.days[S.day()]={});return d[DEV]||(d[DEV]={ms:0,a:{},e:{},b:0})};
S.log=(f,res,ms,tags=[])=>{const t=today();t.ms+=Math.min(9e4,Math.max(0,ms));const a=t.a[f]||(t.a[f]=[0,0]);a[0]++;if(res)a[1]++;tags.forEach(x=>t.e[x]=(t.e[x]||0)+1);dirty()};
S.addMs=ms=>{today().ms+=Math.min(18e4,Math.max(0,ms));dirty()};
S.blockDone=()=>{today().b++;dirty()};
S.sum=n=>{const o={ms:0,a:{},e:{},b:0,q:0,c:0};const x=D.days[n];if(x)for(const d of Object.values(x)){o.ms+=d.ms;o.b+=d.b;for(const f in d.a){const z=o.a[f]||(o.a[f]=[0,0]);z[0]+=d.a[f][0];z[1]+=d.a[f][1];o.q+=d.a[f][0];o.c+=d.a[f][1]}for(const t in d.e)o.e[t]=(o.e[t]||0)+d.e[t]}return o};
const active=d=>{const s=S.sum(d);return s.b>0||s.q>=5};
S.streak=()=>{let d=S.day(),n=0;if(!active(d))d--;while(active(d)){n++;d--}return n};
S.total=()=>Object.keys(D.days).reduce((a,d)=>a+S.sum(+d).ms,0);
S.range=n=>Array.from({length:n},(_,i)=>{const d=S.day()-n+1+i;return{d,...S.sum(d)}});
S.addMiss=m=>{D.miss.unshift({...m,t:S.now()});D.miss.length=Math.min(D.miss.length,60);dirty()};
S.addText=x=>{D.texts.unshift({...x,t:S.now()});D.texts.length=Math.min(D.texts.length,60);dirty()};
S.saveText=()=>dirty();
S.setting=(k,v)=>{D.set[k]=v;D.set.u=S.now();dirty()};
S.lesson=id=>{const i=D.items["g:"+id];return!!(i&&i.k[0][1])};
S.lessons=()=>FR.lessons.filter(l=>S.lesson(l.id));
// ---- 保存 ----
let tm=0,okLocal=true;
const dirty=S.dirty=()=>{clearTimeout(tm);tm=setTimeout(S.flush,250);S.cloudSoon&&S.cloudSoon()};
S.flush=()=>{clearTimeout(tm);try{localStorage.setItem(KEY,JSON.stringify(D));okLocal=true}catch(e){okLocal=false}};
S.localOk=()=>okLocal;
S.load=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&x.items)D={...fresh(),...x,set:{...fresh().set,...x.set}};else S.flush()}catch(e){okLocal=false;try{localStorage.setItem(KEY+"-broken",localStorage.getItem(KEY))}catch(_){}}};
S.export=()=>JSON.stringify(D);
S.import=t=>{let x;try{x=JSON.parse(t)}catch(e){return false}if(!x||!x.items||!x.days||!x.set)return false;D={...fresh(),...x,set:{...fresh().set,...x.set},sess:null};delete D.hold;S.flush();return true};
S.reset=()=>{const ep=S.now(),set={...D.set,start:0};D=fresh();D.ep=ep;D.set=set;S.flush();S.cloudSoon&&S.cloudSoon(true)};
// ---- 端末間の同期：本人だけが読める領域に、分野ごとの文書で保存 ----
const PART={v:id=>id[0]==="v",n:id=>id[0]==="n",x:id=>!/^[vn]/.test(id)};
const pack=k=>{const o={ep:D.ep};if(k==="log")o.days=D.days;else if(k==="meta"){o.set=D.set;o.miss=D.miss;o.texts=D.texts;o.plan=D.plan}else{o.items={};for(const id in D.items)if(PART[k](id))o.items[id]=D.items[id]}return JSON.stringify(o)};
S.merge=o=>{if(!o||(o.ep||0)<D.ep)return;if((o.ep||0)>D.ep){const set=D.set;D=fresh();D.ep=o.ep;D.set=set}
 for(const id in o.items||{}){const a=D.items[id],b=o.items[id];if(!a||(b.u||0)>(a.u||0))D.items[id]=b}
 for(const d in o.days||{}){const t=D.days[d]||(D.days[d]={});for(const v in o.days[d]){const b=o.days[d][v],a=t[v];const q=z=>Object.values(z.a).reduce((s,x)=>s+x[0],0)*1e9+z.ms;if(!a||q(b)>q(a))t[v]=b}}
 const st=[D.set.start,o.set&&o.set.start].filter(Boolean);
 if(o.set&&(o.set.u||0)>(D.set.u||0))D.set={...D.set,...o.set};
 if(st.length)D.set.start=Math.min(...st);
 for(const k of["miss","texts"])if(o[k]){const s=new Map();[...o[k],...D[k]].forEach(x=>{const y=s.get(x.t);if(!y||x.ai||x.rate)s.set(x.t,x)});D[k]=[...s.values()].sort((a,b)=>b.t-a.t).slice(0,60)}
 if(o.plan&&(!D.plan||o.plan.day>D.plan.day))D.plan=o.plan;
 else if(o.plan&&D.plan&&o.plan.day===D.plan.day)for(const f in o.plan.done)D.plan.done[f]=1};
S.sync="local";
S.connect=async()=>{try{if(!window.claude||!claude.use)return;const[db,user]=await Promise.all([claude.use("db"),claude.use("user")]);if(!db||!user)return;const uid=await user.id();if(!uid)return;
 const col=db.collection("data/users/"+uid),parts=["v","n","x","log","meta"],sent={},ready={};let busy=0,again=0,t2=0;S.sync="connecting";
 const push=async()=>{if(busy){again=1;return}busy=1;try{for(const k of parts){if(!ready[k])continue;const j=pack(k);if(j===sent[k])continue;await col.doc(k).set({json:j});sent[k]=j}S.sync="on"}catch(e){S.sync="error"}busy=0;S.onsync&&S.onsync();if(again){again=0;S.cloudSoon()}};
 S.cloudSoon=now=>{clearTimeout(t2);t2=setTimeout(push,now?0:2500)};
 S.cloudNow=()=>{clearTimeout(t2);return push()};
 parts.forEach(k=>col.doc(k).onSnapshot(s=>{if(s.exists){const j=s.data().json;if(j!==sent[k]){try{S.merge(JSON.parse(j))}catch(e){}if(!(s.metadata&&s.metadata.fromCache))sent[k]=j;S.flush();S.onsync&&S.onsync(1)}}if(!(s.metadata&&s.metadata.fromCache)){if(!ready[k]){ready[k]=1;S.cloudSoon()}}},()=>{S.sync="error";S.onsync&&S.onsync()}));
}catch(e){S.sync="error"}};
addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){S.flush();S.cloudNow&&S.cloudNow()}});
addEventListener("pagehide",()=>S.flush());
}
