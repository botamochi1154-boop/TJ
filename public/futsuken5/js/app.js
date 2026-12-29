(()=>{
const C=Core,KEY="futsuken5-v1",$=document.getElementById("app");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const NAME={"1":"筆記1 冠詞など","2":"筆記2 動詞の形","3":"筆記3 語順","4":"筆記4 応答","5":"筆記5 仲間はずれ","6":"筆記6 絵に合う文","7":"筆記7 会話",L1:"聞取1 応答",L2:"聞取2 数字",L3:"聞取3 絵を選ぶ",L4:"聞取4 どちらの絵"};
const NED={"7":3,L3:3},need=k=>NED[k]||C.NEED;
const pack=m=>JSON.parse(JSON.stringify(m,(k,v)=>k==="s"&&v&&v.t&&v.s?{i:v.i}:v)),unpack=m=>{const f=o=>{if(o&&typeof o==="object")for(const k in o){if(k==="s"&&o[k]&&o[k].i!==undefined)o[k]=SCENES[o[k].i];else f(o[k])}return o};return f(JSON.parse(JSON.stringify(m)))};
// 保存 -------------------------------------------------
let S,rev=0,dead=false,bad=false,note0="";
const BAK=KEY+"-bak",BRK=KEY+"-broken";
const KEYS=new Set(["n:1","n:2","x","p","t",...UNITS.flatMap(u=>["d","v","o","q"].flatMap(k=>(u[k]||[]).map(x=>k+":"+x)))]);
const num=v=>typeof v==="number"&&isFinite(v),obj=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
// 中身を1つずつ確かめ、おかしいものだけ捨てる
const cards=(o,ok)=>{const r={};if(obj(o))for(const k in o){const x=o[k];if(ok(k)&&obj(x)&&num(x.n)&&num(x.l)&&num(x.s))r[k]={...x,s:Math.min(C.GAP.length-1,Math.max(0,x.s|0))}}return r};
const clean=o=>{if(!obj(o)||o.v!==1)return null;const b=C.blank(),s={...b,...o};
 s.w=cards(o.w,k=>!!C.WB[k.slice(2)]);s.k=cards(o.k,k=>KEYS.has(k));
 s.seen={};if(obj(o.seen))for(const k in o.seen)if(num(o.seen[k]))s.seen[k]=o.seen[k];
 s.rec={};if(obj(o.rec))for(const k in C.PT)if(Array.isArray(o.rec[k]))s.rec[k]=o.rec[k].filter(x=>Array.isArray(x)&&num(x[0])&&num(x[1])).slice(-24);
 s.days=obj(o.days)?o.days:{};s.steps=obj(o.steps)?o.steps:{};
 s.mocks=Array.isArray(o.mocks)?o.mocks.filter(m=>obj(m)&&num(m.p)&&num(m.d)&&num(m.n)):[];
 s.u=Math.min(30,Math.max(0,o.u|0));s.step=Math.max(0,o.step|0);s.rev=o.rev|0;if(typeof o.exam!=="string"||!/^\d{4}-\d\d-\d\d$/.test(o.exam))s.exam=b.exam;
 if(!num(s.lu))delete s.lu;
 if(s.md!==undefined){try{const m=unpack(s.md);if(!(num(m.t0)&&num(m.pg)&&num(m.li)&&m.w.length===7&&m.l.length===4&&m.aw.length===7&&m.al.length===4&&m.w[6][0].blanks.length&&m.l[2].ss.every(x=>x.s.t)))throw 0}catch(e){delete s.md}}
 if(s.uq!==undefined){try{const q=unpack(s.uq.q);if(s.uq.u!==s.u||!Array.isArray(q)||!q.every(x=>x&&x.t)||!Array.isArray(s.uq.ks))throw 0}catch(e){delete s.uq}}
 return s};
const raw=k=>{try{return localStorage.getItem(k)}catch(e){return null}},parse=t=>{try{return clean(JSON.parse(t))}catch(e){return null}};
const load=()=>{const t=raw(KEY);let s=t?parse(t):null;if(t&&!s){try{localStorage.setItem(BRK,t);localStorage.removeItem(KEY)}catch(e){}s=parse(raw(BAK)||"");note0=s?"記録の一部が壊れていたため、直前の自動の控えから戻しました。":"記録が壊れていて読めませんでした。控えがあれば「設定・記録の控え」から戻せます。"}S=s||C.blank();rev=S.rev|0;
 // 1日1回、開いたときの記録を自動で控える
 if(s&&t&&(Object.keys(s.w).length||s.u)){let b=null;try{b=JSON.parse(raw(BAK)||"null")}catch(e){}if(!b||b.bd!==C.day())try{localStorage.setItem(BAK,JSON.stringify({...s,bd:C.day()}))}catch(e){}}};
const save=()=>{if(dead)return;try{const t=localStorage.getItem(KEY);let o=null;try{o=JSON.parse(t||"null")}catch(e){}if(o&&(o.rev|0)!==rev){dead=true;Sound.stop();dialog("別の画面で学習が進んでいます","記録が食い違わないように、最新の記録を読み込み直します。",[["読み込む",()=>location.reload()]]);return}S.rev=++rev;localStorage.setItem(KEY,JSON.stringify(S));bad=false}catch(e){if(!bad){bad=true;dialog("記録を保存できません","今の答えが保存されていません。スマホの空き容量や、プライベートモードになっていないかを確かめてください。",[["わかった",()=>{}]])}}};
// 部品 -------------------------------------------------
let acts={},lockT=0;const act=f=>{const k="a"+Object.keys(acts).length;acts[k]=f;return`data-a="${k}"`};
const lock=(ms=500)=>lockT=Date.now()+ms;
const show=(h,keep)=>{$.innerHTML=h;if(!keep)scrollTo(0,0)};
const begin=()=>{acts={};backTo=null};
const dialog=(t,b,bs)=>{const d=document.createElement("div");d.className="ov";d.innerHTML=`<div role="dialog" aria-modal="true"><h2>${esc(t)}</h2><p>${esc(b)}</p></div>`;bs.forEach(([l,f],i)=>{const x=document.createElement("button");x.className=i?"sec":"big";x.textContent=l;x.onclick=()=>{d.remove();f()};d.firstChild.append(x)});document.body.append(d);d.querySelector("button").focus()};
$.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b||b.disabled||dead)return;if(!b.hasAttribute("data-now")&&Date.now()<lockT)return;const f=acts[b.dataset.a];f&&f(b)});
const spk='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/></svg>';
const snd=(t,l="もう一度聞く",c="")=>`<button class="play ${c}" data-now ${act(()=>Sound.play(t,{fail:mute0}))}>${spk}${l}</button>`;
const mute0=()=>{const e=document.createElement("p");e.className="toast";e.textContent="音が出ませんでした。音量と通信を確かめて、もう一度聞くボタンを押してください。";document.querySelector(".toast")?.remove();document.body.append(e);setTimeout(()=>e.remove(),4500)};
const auto=t=>{if(S.mute)return;Sound.play(t,{fail:mute0})};
const gd=x=>x.g?`<span class="gd ${x.g.slice(0,1)}">${x.g[0]==="m"?"男性名詞":"女性名詞"}${x.g[1]?"（複数で使う）":""}</span>`:"";
const nice=t=>t.replace(/ ([?!:;»])/g,"\u00a0$1");
const today=()=>C.day();
let D=today(),inS=false;
const enter=()=>{if(!inS){inS=true;try{history.pushState({s:1},"")}catch(e){}}};
const leave=()=>{Sound.stop();clearInterval(tick);if(inS){inS=false;try{if(history.state&&history.state.s){history.back()}}catch(e){}}home()};
let backTo=null;
addEventListener("popstate",()=>{document.querySelector(".ov")?.remove();if(!inS)return;const f=backTo;if(f){try{history.pushState({s:1},"")}catch(e){}backTo=null;f();return}inS=false;Sound.stop();clearInterval(tick);home()});
let tick=0;
// はじめの画面 -------------------------------------------------
const dleft=()=>{const[y,m,d]=S.exam.split("-").map(Number);return Math.round((new Date(y,m-1,d)-new Date(new Date().toDateString()))/864e5)};
const st=()=>{if(S.steps.d!==D)S.steps={d:D};return S.steps};
const mockDay=()=>{if(S.md)return true;if(S.u<30||S.mskip===D)return false;return !!st().m||C.mockDue(S,dleft(),D)};
const stepList=()=>{const p=C.plan(S,D),s=st(),nr=p.rw.length+p.rk.reduce((a,k)=>a+(k==="t"?1:S.k[k].b?2:3),0),a=[];
 a.push({k:"a",t:"復習",n:s.a?"終わりました":nr?`${nr}問`:"今日はありません",done:s.a||!nr,go:review});
 if(S.md||mockDay()&&!s.b)a.push({k:"m",t:"模擬試験",n:S.md?"途中です。続きから始めます":s.m?"終わりました":"筆記30分＋聞き取り約15分",done:s.m&&!S.md,go:startMock});
 else{
 if(S.u<30||s.b)a.push({k:"b",t:s.b?"新しい単元":p.heavy?"新しい単元はお休み":`単元${S.u+1}　${UNITS[S.u].t}`,n:s.b?"終わりました":p.heavy?"復習がたまっているので、今日は復習に集中します":`解説${UNITS[S.u].p.length}枚・単語${C.UW[S.u].length}語・練習問題`,done:s.b||p.heavy,go:unit});
 else a.push({k:"b",t:"総合練習",n:"試験の形で約18問（苦手を多めに）",done:s.b,go:mixed});
 a.push({k:"c",t:"聞き取り",n:s.c?"終わりました":S.u?"8問ほど":"単元1のあとで始まります",done:s.c,go:listening})}
 if(S.md){const i=a.findIndex(x=>x.k==="m");if(i>0)a.unshift(...a.splice(i,1))}
 return a};
const verdictText=()=>{const v=C.verdict(S,D),a=S.mocks.filter(m=>m.n>=0),l=a[a.length-1],p=l&&l.p;return{none:"",extra:"追加の模擬試験は見たことのある問題が混ざるので、判定には使いません。",old:`前回の模擬試験（${p}点）から${C.LIFE}日以上たったので、判定は取り消しました。次の模擬試験で確かめます。`,go:`練習に出ない問題で、2回続けて75点以上です。合格ラインの目安（60点前後）を15点上回っていて、受けてよい状態です。${C.LIFE}日たつと、この判定は消えます。`,one:`前回${p}点。別の模擬試験でもう1回75点以上なら「受けてよい」と判定します。`,near:`前回${p}点。合格ラインの目安（60点前後）には届いていますが、まだ余裕がありません。`,far:`前回${p}点。合格ラインの目安（60点前後）に届いていません。苦手な種目を練習に多く出します。`}[v]};
function home(){D=today();begin();const L=stepList(),n=L.find(x=>!x.done),dl=dleft(),pr=C.predict(S,D),learned=Object.keys(S.w).length;
 const known=k=>(S.rec[k]||[]).filter(x=>D-x[0]<45).length>=need(k);
 const ks=Object.keys(C.PT),rd=ks.filter(known);let tot=null;if(rd.length===ks.length)tot=Math.round(ks.reduce((a,k)=>a+avg(k)*C.PT[k],0));
 show(`<header class="top"><h1>仏検5級</h1><div class="cnt">${dl>0?`<span>試験まで</span><b>${dl}</b><span>日</span>`:dl===0?`<b style="font-size:30px">今日が試験日です</b>`:`<span>試験日が過ぎています。設定で次の試験日に変えてください</span>`}</div><p class="sub">${esc(S.exam.replace(/-0?/g,"/"))}${S.exam==="2027-06-20"?"（春季の予定日）":""}</p></header><main>${note0?`<p class="ex w">${note0}</p>`:""}${bad?`<p class="ex w">記録を保存できていません。空き容量を確かめてください。</p>`:""}
 <ol class="steps">${L.map((x,i)=>`<li class="${x.done?"on":""}"><i>${x.done?"✓":i+1}</i><span><b>${esc(x.t)}</b><span class="sub">${esc(x.n)}</span></span></li>`).join("")}</ol>
 ${n?`<button class="big" ${act(()=>n.go())}>${L.some(x=>x.done&&st()[x.k])||S.step?"続きをやる":"今日の分を始める"}</button>${n.k==="m"&&!S.md?`<button class="lnk" ${act(()=>{S.mskip=D;save();home()})}>今日は時間がないので、いつもの練習にする</button>`:""}`:`<p class="ex r"><b>今日の分は終わりました。</b></p><button class="sec" style="margin-top:12px" ${act(()=>{const s=st();if(S.u<30&&!C.plan(S,D).heavy)delete s.b;else{delete s.b;s.c=1}save();(S.u<30&&!C.plan(S,D).heavy?unit:mixed)()})}>${S.u<30&&!C.plan(S,D).heavy?`もう1単元進む（単元${S.u+1}）`:"総合練習をもう1回"}</button>`}
 ${verdictText()?`<section class="blk"><h2>${C.verdict(S,D)==="go"?"判定：受けてよい":"判定：まだ出せません"}</h2><p>${verdictText()}</p></section>`:""}
 <section class="blk"><h2>ここまで</h2><p>単元 ${S.u} / 30　　単語 ${learned} / ${C.WORDS.length}</p></section>
 <section class="blk"><h2>${tot===null?"種目ごとの正答率":`いまの見込み　${tot}点 / 100点`}</h2><p class="sub">${tot===null?"復習・総合練習・聞き取りで、初めて見た問題か2週間以上空いた問題だけを数えます。種目がそろうと、見込み点が出ます。":"練習の正答率からの目安です。受けてよいかは模擬試験で判定します。"}</p>
 ${(rd.length?ks:[]).map(k=>{const v=known(k)?avg(k):null;return`<div class="bar ${v!==null&&v<.7?"lo":""}"><span>${NAME[k]}</span><u><b style="width:${v===null?0:Math.round(v*100)}%"></b></u><em>${v===null?"記録待ち":Math.round(v*100)+"%"}</em></div>`}).join("")}</section>
 <p class="sub" id="ofl" style="margin-top:28px">${ofl}</p><div class="menu" style="margin-top:12px"><button class="sec" ${act(book)}>解説と単語を読み直す</button><button class="sec" ${act(mocks)}>模擬試験</button><button class="sec" ${act(settings)}>設定・記録の控え</button></div></main>`)}
const avg=k=>{const r=(S.rec[k]||[]).filter(x=>D-x[0]<45);return r.length?r.reduce((a,x)=>a+x[1],0)/r.length:0};
// 出題 -------------------------------------------------
let Q=[],qi=0,total=0,ses=null;
// opt: title, count(記録に数えるか), done()
const run=(q,opt)=>{enter();Q=q;qi=0;total=q.length;ses={...opt,left:{},bad:{},n:{},right:0,asked:0,miss:[]};q.forEach(x=>{if(x.kp)ses.left[x.kp]=(ses.left[x.kp]||0)+1});next()};
const next=()=>{Sound.stop();lock(350);if(ses.keep&&qi<Q.length){S.uq={u:S.u,ks:ses.keep,q:pack(Q.slice(qi))};save()}if(qi>=Q.length){const f=ses.done;return f()}const q=Q[qi++];({page:vPage,card:vCard,info:vInfo,det:vChoice,verb:vChoice,qa:vChoice,odd:vChoice,word:vWord,order:vOrder,num:vNum,pic:vPic,five:vFive,talk:vTalk})[q.t](q)};
const head=()=>`<div class="hd"><button class="x" aria-label="やめる" ${act(leave)}>×</button><u><b style="width:${Math.round((qi-1)/Math.max(1,Q.length)*100)}%"></b></u><span>${esc(ses.title)} ${qi}/${Q.length}</span></div>`;
const foot=(l="次へ")=>`<div class="ft"><button class="big" id="nx" ${act(next)}>${l}</button></div>`;
// 答えたあとの記録。frac=0〜1
const settle=(q,frac)=>{const ok=frac===1;if(!q.again){ses.asked++;if(ok)ses.right++;
 if(q.t==="word"){if(q.k)C.grade(S.w,q.k,ok,D);else S.seen[q.id]=D}
 else{if(ses.count){if(frac===1||frac===0)C.note(S,q,ok,D);else{const o=S.seen[q.id];C.note(S,q,ok,D);if(o===undefined||D-o>=14){const r=S.rec[q.sec];r[r.length-1][1]=frac}}}else S.seen[q.id]=D;if(q.t==="five")q.ss.forEach(x=>S.seen["p3:"+x.s.i]=D)}
 if(q.kp){ses.n[q.kp]=(ses.n[q.kp]||0)+1;if(!ok)ses.bad[q.kp]=(ses.bad[q.kp]||0)+1;if(!--ses.left[q.kp])C.gradeK(S.k,q.kp,ses.bad[q.kp]||0,ses.n[q.kp],D)}
 S.days[D]=(S.days[D]||0)+1}
 if(!ok&&!q.noRetry){const c={...q,again:1};if(c.o)c.o=C.sh(c.o);if(c.c&&c.t==="order"){c.c=C.order({...q,k:q.k.slice(2)}).c}if(c.blanks)c.blanks=c.blanks.map(b=>({...b,o:C.sh(b.o)}));const rest=Q.length-qi;if(rest<2){const ok1=x=>!["page","card","info","talk","five"].includes(x.t)&&x!==q&&x.id!==q.id&&!(x.t==="word"&&q.t==="word"&&x.x===q.x);const f=C.sh(Q.slice(0,qi).filter(ok1)),u=new Set();for(const x of f){if(Q.length-qi>=2)break;if(u.has(x.id))continue;u.add(x.id);Q.push({...x,again:1,noRetry:1,o:x.o&&C.sh(x.o)})}}Q.push(c)}save();lock(600)};
const after=(h,ok)=>`<div class="ex ${ok?"r":"w"}" id="ex" role="status"><h3>${ok?"正解":"ちがいます"}</h3>${h}</div>`;
const reveal=()=>{const e=document.getElementById("ex");if(e){const r=e.getBoundingClientRect(),h=innerHeight-90;if(r.bottom>h)scrollBy({top:Math.min(r.bottom-h,r.top-70),behavior:"smooth"})}};
const lab=q=>`<p class="lab">${q.again?"もう一度　":""}${({det:"(　)に入るのは？",verb:"動詞の正しい形は？",qa:q.L?"聞こえた文に合う答えは？":"答えとして合うのは？",order:"日本語に合う順に押してください",num:"聞こえた数字は？",talk:"会話の(　)に入るのは？"})[q.t]||""}</p>`;
const bl=(t,x)=>esc(nice(t)).replace("(　)",`<span class="bl">${x?esc(x):"　"}</span>`).replace(/(&#39;) (<span)/,"$1$2");
const W=w=>C.WB[w];
function vPage(q){begin();const L=q.x.split("\n");show(head()+`<main class="pg"><p class="lab">${esc(q.lab)}</p><h2>${esc(q.h)}</h2>${L.map(l=>l[0]===">"?`<div class="e">${esc(nice(l.slice(1)))}</div>`:`<p>${esc(l)}</p>`).join("")}</main>`+foot())}
function vInfo(q){begin();show(head()+`<main class="pg"><h2>${esc(q.h)}</h2><p>${esc(q.x)}</p></main>`+foot("始める"))}
function vCard(q){begin();const x=q.x;show(head()+`<main><p class="lab">${q.i}語目 / ${q.n}語　声に出して読んでみてください</p><div class="card"><div class="wd">${esc(C.art(x))}</div>${gd(x)}<div class="mn">${esc(x.jp)}</div>${snd(C.art(x),"聞く","c")}</div></main>`+foot());auto(C.art(x))}
function vWord(q,sel){begin();const x=q.x,done=sel!==undefined,ok=sel===x,f=y=>q.dir===1?esc(C.art(y)):esc(y.jp);
 const top=q.dir===1?`<p class="lab">フランス語では？</p><div class="q">${esc(x.jp)}</div>`:q.dir===2&&!done?`<p class="lab">聞こえた単語の意味は？</p>${snd(C.art(x),"もう一度聞く","c")}`:`<p class="lab">意味は？</p><div class="q">${esc(C.art(x))}</div>${done?"":snd(C.art(x))}`;
 show(head()+`<main>${q.again?'<p class="lab">もう一度</p>':""}${top}<div class="ops">${q.o.map(y=>`<button class="op ${done?y===x?"r":y===sel?"w":"":""}" ${done?"disabled":act(()=>{vWord(q,y)})}>${f(y)}${done&&y===sel&&!ok?`<small>${esc(q.dir===1?y.jp:C.art(y))}</small>`:""}</button>`).join("")}</div>${done?after(`<p><b class="fr">${esc(C.art(x))}</b>　${esc(x.jp)} ${gd(x)}</p>${snd(C.art(x))}`,ok):""}</main>`+(done?foot():""),done);
 if(done){settle(q,ok?1:0);reveal();if(q.dir===1)auto(C.art(x))}else if(q.dir!==1)auto(C.art(x))}
const conj=(v,p)=>`<div class="cj">${C.LB.map((l,i)=>`<span class="${i===p?"on":""}">${l} <b>${esc(C.vform(v,i))}</b></span>`).join("")}</div>`;
const why=q=>q.t==="det"?`<p class="fr">${bl(q.q,q.a)}</p><p>${esc(q.jp)}</p><p>${esc(q.w)}</p>`:q.t==="verb"?`<p class="fr">${bl(q.q,q.a)}</p><p>${esc(q.jp)}</p><p class="sub">${esc(q.v)} の現在形</p>${conj(q.v,q.p)}`:q.t==="qa"?`<p class="fr">${esc(nice(q.q))}</p><p>${esc(q.jp)}</p><p class="fr">— ${esc(nice(q.a))}</p><p>${esc(q.w)}</p>`:q.t==="odd"?`<p>「${esc(q.c)}」でないのは <b>${esc(q.a)}</b>。</p>${q.o.map(w=>`<p><b>${esc(w)}</b>　${esc(W(w)?W(w).jp:"")}</p>`).join("")}`:q.t==="order"?`<p class="fr">${esc(nice(q.q.replace("[]",q.a.join(" "))))}</p><p>${esc(q.jp)}</p><p>${esc(q.w)}</p>`:q.t==="num"?`<p class="fr">${esc(nice(q.au))}</p><p>${esc(q.jp)}</p><p><b>${C.NW[q.a-1]} ＝ ${q.a}</b></p>`:q.t==="pic"?`<p class="fr">${esc(q.s.t[q.side])}</p><p>${esc(q.s.j[q.side])}</p><p class="sub">もう一方：${esc(q.s.t[1-q.side])}（${esc(q.s.j[1-q.side])}）</p>`:"";
const wsnd=q=>{const t=q.t==="qa"?[q.q,q.a]:q.au;return q.t==="odd"||!q.au||!Sound.has([].concat(t)[0])?"":snd(t)};
function vChoice(q,sel){begin();const done=sel!==undefined,ok=sel===q.a;
 const top=q.t==="odd"?`<p class="lab">${q.again?"もう一度　":""}「${esc(q.c)}」<b>ではない</b>ものは？</p>`:lab(q)+(q.t==="qa"?q.L&&!done?snd(q.q,"もう一度聞く","c"):`<div class="q">${esc(nice(q.q))}</div>`:`<div class="q">${bl(q.q,done?q.a:"")}</div>`);
 show(head()+`<main>${top}<div class="ops">${q.o.map(o=>`<button class="op ${done?o===q.a?"r":o===sel?"w":"":""}" ${done?"disabled":act(()=>vChoice(q,o))}>${esc(nice(o))}</button>`).join("")}</div>${done?after(why(q)+wsnd(q),ok):""}</main>`+(done?foot():""),done);
 if(done){settle(q,ok?1:0);reveal();if(q.t==="det"||q.t==="verb"){if(Sound.has(q.au))auto(q.au)}}else if(q.L)auto(q.q)}
function vOrder(q,sel=[],done){begin();const ok=done&&sel.map(i=>q.c[i]).join(" ")===q.a.join(" ");const pa=q.q.split("[]");
 const box=[0,1,2].map(i=>`<span class="bl">${sel[i]===undefined?"　":esc(q.c[sel[i]])}</span>`).join(" ");
 show(head()+`<main>${lab(q)}<p class="jp">${esc(q.jp)}</p><div class="q">${esc(pa[0])}${box}${esc(nice(pa[1]))}</div>${done?after(why(q)+wsnd(q),ok):`<div class="chips">${q.c.map((w,i)=>`<button class="op" ${sel.includes(i)?"disabled":""} ${act(()=>{const s=[...sel,i];s.length===3?vOrder(q,s,1):vOrder(q,s)})} data-now>${esc(w)}</button>`).join("")}</div>${sel.length?`<button class="lnk" data-now ${act(()=>vOrder(q,sel.slice(0,-1)))}>1つ戻す</button>`:""}`}</main>`+(done?foot():""),true);if(!sel.length)scrollTo(0,0);
 if(done){settle(q,ok?1:0);reveal();if(Sound.has(q.au))auto(q.au)}}
function vNum(q,sel){begin();const done=sel!==undefined,ok=sel===q.a;show(head()+`<main>${lab(q)}${snd(q.au,"もう一度聞く","c")}<div class="keys">${[...Array(20).keys()].map(i=>`<button class="op ${done?i+1===q.a?"r":i+1===sel?"w":"":""}" ${done?"disabled":act(()=>vNum(q,i+1))}>${i+1}</button>`).join("")}</div>${done?after(why(q),ok):""}</main>`+(done?foot():""),done);if(done){settle(q,ok?1:0);reveal()}else auto(q.au)}
function vPic(q,sel){begin();const done=sel!==undefined,ok=sel===q.side,wr=q.sec==="6",cl=i=>done?i===q.side?"r":i===sel?"w":"":"";
 const flip=q.fl===undefined?(q.fl=C.R(2)):q.fl,ord=flip?[1,0]:[0,1];
 show(head()+`<main><p class="lab">${q.again?"もう一度　":""}${wr?"絵に合う文は？":"聞こえた文に合う絵は？"}</p>${wr?`<div class="one">${q.s.s[q.side]}</div><div class="ops">${ord.map(i=>`<button class="op ${cl(i)}" ${done?"disabled":act(()=>vPic(q,i))}>${esc(nice(q.s.t[i]))}</button>`).join("")}</div>`:`${done?"":snd(q.au,"もう一度聞く","c")}<div class="pics">${ord.map((i,n)=>`<button class="op ${cl(i)}" aria-label="絵${n+1}" ${done?"disabled":act(()=>vPic(q,i))}>${q.s.s[i]}</button>`).join("")}</div>`}${done?after(why(q)+wsnd(q),ok):""}</main>`+(done?foot():""),done);
 if(done){settle(q,ok?1:0);reveal();if(wr)auto(q.au)}else if(!wr)auto(q.au)}
function vFive(q,a=[],cur=0){begin();if(!q.ord)q.ord=C.sh([0,1,2,3,4]);const n=q.ss.length,done=a.length===n&&cur<0,x=q.ss[Math.max(0,cur)];
 if(!done){show(head()+`<main><p class="lab">5つの文を聞いて、合う絵を1つずつ選びます（${cur+1}つ目）</p>${snd(x.s.t[x.side],"もう一度聞く","c")}<div class="pics p5">${q.ord.map((i,k)=>`<button class="op pn" data-n="${k+1}" aria-label="絵${k+1}" ${a.includes(i)?"disabled style='opacity:.3'":""} ${act(()=>{const b=[...a,i];lock(300);b.length===n?vFive(q,b,-1):vFive(q,b,cur+1)})}>${q.ss[i].s.s[q.ss[i].side]}</button>`).join("")}</div>${cur?`<button class="lnk" ${act(()=>vFive(q,a.slice(0,-1),cur-1))}>1つ戻る</button>`:""}</main>`,cur>0);auto(x.s.t[x.side]);return}
 Sound.stop();const r=a.filter((v,i)=>v===i).length;show(head()+`<main>${after(`<p>5つのうち ${r} つ正解です。</p>`,r===n)}${q.ss.map((y,i)=>`<div class="mq"><p class="fr"><span style="color:var(--${a[i]===i?"ok":"ng"})">${a[i]===i?"○":"×"}</span> ${esc(y.s.t[y.side])}</p><p>${esc(y.s.j[y.side])}</p><div class="one" style="max-width:200px;margin:8px 0">${y.s.s[y.side]}</div>${snd(y.s.t[y.side],"聞く")}</div>`).join("")}</main>`+foot());settle({...q,noRetry:1},r/n)}
const talkLines=(q,a,done)=>{let b=0;return`<div class="dl">${q.x.l.map(l=>`<p>${esc(nice(l)).replace(/\[[^\]]+\]/g,()=>{const i=b++,B=q.blanks[i];return a[i]===undefined?`<span class="s ${i===a.length?"now":""}">（${i+1}）</span>`:done===2?`<span class="s ${a[i]===B.a?"r":"w"}">${esc(B.a)}</span>`:`<span class="s ${a[i]===B.a?"r":"w"}">${esc(a[i])}</span>`})}</p>`).join("")}</div>`};
const talkAu=q=>q.x.l.map(l=>l.replace(/\[([^\/\]]+)[^\]]*\]/g,"$1").replace(/^— ?/,""));
function vTalk(q,a=[],sh2){begin();const n=q.blanks.length,i=a.length,done=i===n;
 if(!done){const B=q.blanks[i];show(head()+`<main>${lab(q)}<p><b>${esc(q.x.jp)}</b></p>${talkLines(q,a)}<div class="ops">${B.o.map(o=>`<button class="op" ${act(()=>{lock(400);vTalk(q,[...a,o])})}>（${i+1}） ${esc(o)}</button>`).join("")}</div></main>`,i>0);return}
 const r=a.filter((v,k)=>v===q.blanks[k].a).length;show(head()+`<main><p><b>${esc(q.x.jp)}</b></p>${talkLines(q,a,2)}${after(`<p>4つのうち ${r} つ正解です。${r<n?"赤い字が、まちがえたところの正しい答えです。":""}</p>${a.map((v,k)=>v===q.blanks[k].a?"":`<p>（${k+1}）× ${esc(v)}　○ ${esc(q.blanks[k].a)}</p>`).join("")}${snd(talkAu(q),"会話を聞く")}`,r===n)}</main>`+foot());settle(q,r/n);reveal()}
// 1日の流れ -------------------------------------------------
const finish=(k,t,b)=>{st()[k]=1;save();begin();const L=stepList(),n=L.find(x=>!x.done);Sound.stop();show(`<main class="pg" style="padding-top:60px"><h2>${esc(t)}</h2><p>${esc(b)}</p>${ses.asked?`<p>最初の答えの正解：${ses.right} / ${ses.asked}問</p>`:""}</main><div class="ft">${n?`<button class="big" ${act(()=>n.go())}>次は「${esc(n.t.replace(/　.*/,""))}」</button><button class="lnk" style="width:100%;text-align:center" ${act(leave)}>ここでやめる</button>`:`<button class="big" ${act(leave)}>今日の分は終わりです</button>`}</div>`)};
function review(){const p=C.plan(S,D),ws=p.rw.map(i=>C.wq(C.WB[i.slice(2)],S.w[i].s%2?0:1)),ks=p.rk.flatMap(k=>C.forKey(S,k,S.k[k].b?2:3).map(q=>({...q,kp:k})));
 const a=C.sh(ws),b=C.sh(ks);run([...a,...b],{title:"復習",count:1,done:()=>finish("a","復習が終わりました","まちがえたものは、明日また出ます。")})}
function unit(){const i=S.u,u=UNITS[i],ws=C.UW[i],sets=[];const n=Math.max(1,Math.round(ws.length/7));for(let k=0;k<n;k++)sets.push(ws.slice(Math.round(k*ws.length/n),Math.round((k+1)*ws.length/n)));
 const last=sets.length+1;const go=()=>{const s=S.step;
  if(s===0)return run(u.p.map((x,k)=>({t:"page",x,h:u.t,lab:`単元${i+1}　解説 ${k+1}/${u.p.length}`})),{title:"解説",done:()=>{S.step=1;save();go()}});
  if(s<last){const w=sets[s-1];return run([...w.map((x,k)=>({t:"card",x,i:k+1,n:w.length})),{t:"info",h:`いま見た${w.length}語を確かめます`,x:"順番は入れ替わります。まちがえた語は、最後にもう一度出ます。"},...C.sh(w).map(x=>C.wq(x,0))],{title:sets.length>1?`単語${s}/${sets.length}`:"単語",done:()=>{S.step=s+1;save();go()}})}
  if(S.uq&&S.uq.u===i){const q=unpack(S.uq.q),ks=S.uq.ks;return run(q,{title:"練習",keep:ks,done:()=>endU(ks)})}
  const q=C.unitQs(S,i),K0=[...new Set(q.map(x=>x.k))];run([{t:"info",h:"試験と同じ形で練習します",x:`「${u.t}」の内容から${q.length}問です。`},...q],{title:"練習",keep:K0,done:()=>endU(K0)})};
 const endU=ks=>{for(const k of ks)if(!S.k[k])S.k[k]={s:0,n:D+1,l:D};delete S.uq;S.lu=D;S.u=i+1;S.step=0;finish("b",`単元${i+1}が終わりました`,"今日の内容は、明日から間をあけて復習に出ます。")};go()}
function mixed(){run(C.mix(S),{title:"総合",count:1,done:()=>finish("b","総合練習が終わりました","正答率の低い種目を、次も多めに出します。")})}
function listening(){run(C.listen(S,D),{title:"聞き取り",count:1,done:()=>finish("c","聞き取りが終わりました","本番では、どの文も3回ずつ読まれます。")})}
// 模擬試験 -------------------------------------------------
const INS=["1. (　)に入るものを選んでください。","2. 動詞の正しい形を選んでください。","3. 3つの語を並べかえたとき、（★）に入るものを選んでください。","4. 答えとして合うものを選んでください。","5. 種類がちがうものを選んでください。","6. 絵に合う文を選んでください。","7. 会話の(　)に入るものを選んでください。"];
let M=null;
function startMock(){enter();ses={title:"模擬試験",right:0,asked:0};if(S.md){M=unpack(S.md);return M.ph?listenGo():written()}
 begin();const used=S.mocks.filter(m=>m.n>=0).length;const nn=C.mockNext(S,dleft()),nx=nn<0?undefined:nn;
 show(`<main class="pg" style="padding-top:30px"><h2>模擬試験 ${nx===undefined?"（追加）":`第${nx+1}回 / 全4回`}</h2><p>${nx===undefined?(S.mocks.some(m=>m.n===3)?"用意した4回分は終わりました。":"残りの2回分は、仕上げ用に試験の6週間前まで取っておきます。")+"今回は練習の問題を組み合わせて出します。見たことのある問題も混ざるので点は高めに出ます。「受けてよい」の判定には使いません。":"練習や解説には出てこない問題です。"}</p><p><b>筆記 30分・60点</b><br>前の問題に戻れます。時間になると終わります。</p><p><b>聞き取り 約15分・40点</b><br>1文につき3回流れます。前には戻れません。本番では自分で「次へ」を押せず、音声の進みに合わせて答えます。数字は十の位と一の位を分けてマークします。</p><p>まず音が聞こえるか確かめてください。</p>${snd("Bonjour, madame. Vous désirez ?","音を確かめる")}</main><div class="ft"><button class="big" ${act(()=>{const m=nx===undefined?C.mockAuto(S.seen):C.mock(nx);m.w.flat().concat(m.l.flat()).forEach(q=>{if(q.t==="pic")q.fl=C.R(2);if(q.t==="five")q.ord=C.sh([0,1,2,3,4])});M={...m,aw:[[],[],[],[],[],[],[]],al:[[],[],[],[]],t0:Date.now(),ph:0,pg:0,li:0};keepM();written()})}>筆記を始める</button><button class="lnk" style="width:100%;text-align:center" ${act(leave)}>あとにする</button></div>`)}
const keepM=()=>{S.md=pack(M);save()};
const left=()=>Math.max(0,1800-Math.floor((Date.now()-M.t0)/1000));
const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
function written(keep){clearInterval(tick);if(left()<=0)return endWritten();begin();backTo=()=>{written();quitM()};const p=M.pg,qs=M.w[p],A=M.aw[p],set=(i,v)=>{A[i]=v;keepM();written(true)};
 const op=(i,v,l,c="")=>`<button class="op ${A[i]===v?"sel":""} ${c}" data-now aria-pressed="${A[i]===v}" ${act(()=>set(i,v))}>${l}</button>`;
 const body=p===6?(()=>{const q=qs[0];let b=0;return`<p><b>${esc(q.x.jp)}</b></p><div class="dl">${q.x.l.map(l=>`<p>${esc(nice(l)).replace(/\[[^\]]+\]/g,()=>`<span class="s now">（${++b}）</span>`)}</p>`).join("")}</div>${q.blanks.map((B,i)=>`<div class="mq"><span class="no">（${i+1}）</span><div class="row">${B.o.map(o=>op(i,o,esc(o))).join("")}</div></div>`).join("")}`})()
 :qs.map((q,i)=>`<div class="mq"><span class="no">（${i+1}）</span>${q.t==="det"||q.t==="verb"?`<span class="fr">${bl(q.q)}</span>${q.t==="verb"?`<span class="sub">　${esc(q.v)}</span>`:""}<div class="row">${q.o.map(o=>op(i,o,esc(o))).join("")}</div>`:q.t==="order"?`<span class="fr">${esc(q.q.split("[]")[0])}____ （★） ____${esc(nice(q.q.split("[]")[1]))}</span><p class="sub">${esc(q.jp)}</p><div class="row">${q.c.map(o=>op(i,o,esc(o))).join("")}</div>`:q.t==="qa"?`<span class="fr">${esc(nice(q.q))}</span><div class="ops">${q.o.map(o=>op(i,o,esc(nice(o)))).join("")}</div>`:q.t==="odd"?`<b>「${esc(q.c)}」ではないもの</b><div class="row">${q.o.map(o=>op(i,o,esc(o))).join("")}</div>`:`<div class="one" style="max-width:240px">${q.s.s[q.side]}</div><div class="ops">${(q.fl?[1,0]:[0,1]).map(k=>op(i,k,esc(q.s.t[k]))).join("")}</div>`}</div>`).join("");
 show(`<div class="hd"><button class="x" aria-label="中断する" ${act(quitM)}>×</button><u><b style="width:${(p+1)/7*100}%"></b></u><span class="tm" id="tm">${fmt(left())}</span></div><main><p><b>${INS[p]}</b></p>${body}</main><div class="ft" style="display:grid;grid-template-columns:1fr 2fr;gap:10px"><button class="sec" ${p?"":"disabled style='opacity:.35'"} ${act(()=>{M.pg--;keepM();written()})}>前へ</button><button class="big" ${act(()=>{if(p<6){M.pg++;keepM();lock(300);return written()}const un=M.w.reduce((a,q,i)=>a+(i===6?4:q.length)-M.aw[i].filter(v=>v!==undefined&&v!==null).length,0);dialog("筆記を終えますか？",un?`まだ答えていない問題が${un}問あります。終えると戻れません。`:"すべて答えました。終えると戻れません。",[["終えて聞き取りへ",endWritten],["見直す",()=>{}]])})}>${p<6?"次へ":"筆記を終える"}</button></div>`,keep);
 tick=setInterval(()=>{const t=document.getElementById("tm");if(!t)return clearInterval(tick);t.textContent=fmt(left());if(left()<=0)endWritten()},1000)}
const quitM=()=>dialog("模擬試験を中断しますか？",M.ph?"聞き取りは、今の問題から再開できます。":"筆記の時間は、中断している間も進みます。",[["続ける",()=>{}],["中断する",leave]]);
function endWritten(){clearInterval(tick);document.querySelector(".ov")?.remove();M.ph=1;keepM();listenGo()}
function listenGo(){begin();show(`<main class="pg" style="padding-top:50px"><h2>聞き取り試験</h2><p>全部で20問です。それぞれ3回流れます。答えを選んだら「次へ」を押してください。</p></main><div class="ft"><button class="big" ${act(()=>vL())}>${M.li?"続きから始める":"始める"}</button></div>`)}
// 聞き取りを1文ずつに並べる
const Llist=()=>[...M.l[0].map((q,i)=>[0,i,q]),...M.l[1].map((q,i)=>[1,i,q]),...M.l[2].ss.map((x,i)=>[2,i,x]),...M.l[3].map((q,i)=>[3,i,q])];
let live=0;
function vL(keep,sub){const L=Llist();if(M.li>=L.length)return grade();begin();backTo=()=>{vL();quitM()};live=1;const[p,i,q]=L[M.li],A=M.al[p],set=v=>{A[i]=v;keepM();vL(true,1)};
 const op=(v,l,c="",d)=>`<button class="op ${A[i]===v?"sel":""} ${c}" data-now ${d||""} ${act(()=>set(v))}>${l}</button>`;
 const au=p===2?q.s.t[q.side]:q.t==="qa"?q.q:q.au;
 const b=p===0?`<div class="ops">${q.o.map(o=>op(o,esc(nice(o)))).join("")}</div>`:p===1?`<div class="keys">${[...Array(20).keys()].map(n=>op(n+1,n+1)).join("")}</div>`:p===2?`<div class="pics p5">${M.l[2].ord.map((k,n)=>op(k,M.l[2].ss[k].s.s[M.l[2].ss[k].side],"pn",`data-n="${n+1}" aria-label="絵${n+1}"`)).join("")}</div>${A.slice(0,i).some(v=>v===A[i]&&v!==undefined)?`<p class="sub" style="margin-top:8px">この絵は前の文でも選んでいます。</p>`:""}`:`<div class="pics">${(q.fl?[1,0]:[0,1]).map((k,n)=>op(k,q.s.s[k],"",`aria-label="絵${n+1}"`)).join("")}</div>`;
 const T=["聞こえた文に合う答えを選んでください。","聞こえた数字を選んでください。","聞こえた文に合う絵を選んでください。","聞こえた文に合う絵を選んでください。"][p];
 show(`<div class="hd"><button class="x" aria-label="中断する" ${act(quitM)}>×</button><u><b style="width:${(M.li+1)/L.length*100}%"></b></u><span>聞き取り${p+1}（${i+1}）</span></div><main><p><b>${T}</b></p><p class="play c" id="pl" style="justify-content:center">${spk}<span id="pt">${sub?pt:"1回目"}</span></p>${b}</main><div class="ft"><button class="big" ${act(()=>{M.li++;keepM();lock(400);vL()})}>${A[i]===undefined||A[i]===null?"答えずに次へ":"次へ"}</button></div>`,keep);
 if(!sub){pt="1回目";Sound.play(au,{times:3,gap:2500,fail:()=>{pt="音が出ません";const e=document.getElementById("pt");if(e)e.textContent=pt;dialog("音が出ませんでした","音量や通信を確かめてください。この問題は、もう一度1回目から流します。",[["もう一度流す",()=>vL(true)]])},on:n=>{pt=n?`${n}回目 / 3回`:"3回流れました";const e=document.getElementById("pt");if(e)e.textContent=pt}})}}
let pt="";
const secs=["1","2","3","4","5","6","7"],Ls=["L1","L2","L3","L4"];
const right=(q)=>q.t==="order"?q.a[1]:q.t==="pic"?q.side:q.a;
function grade(){Sound.stop();const by={},miss=[],K=(k,ok)=>{if(!k)return;(by_[k]=by_[k]===undefined?ok:by_[k]&&ok)},by_={};let p=0;const add=(k,ok)=>{by[k]=(by[k]||0)+(ok?2:0);if(ok)p+=2};
 M.w.forEach((qs,s)=>{if(s===6)qs[0].blanks.forEach((B,i)=>{const ok=M.aw[6][i]===B.a;add("7",ok);K("t",ok)});else qs.forEach((q,i)=>{const ok=M.aw[s][i]===right(q);add(secs[s],ok);K(q.k,ok)})});
 M.l.forEach((qs,s)=>{if(s===2)qs.ss.forEach((x,i)=>{const ok=M.al[2][i]===i;add("L3",ok);K("p",ok)});else qs.forEach((q,i)=>{const ok=M.al[s][i]===right(q);add(Ls[s],ok);K(q.k,ok)})});
 for(const k in by_)if(!by_[k]&&S.k[k])C.grade(S.k,k,false,D);
 S.mocks.push({n:M.n,d:D,p,by});delete S.md;const s=st();s.m=1;s.c=1;const R0=M;save();result(R0,S.mocks[S.mocks.length-1])}
function result(m,r){begin();const row=k=>`<div class="bar ${r.by[k]/C.PT[k]<.7?"lo":""}"><span>${NAME[k]}</span><u><b style="width:${r.by[k]/C.PT[k]*100}%"></b></u><em>${r.by[k]} / ${C.PT[k]}</em></div>`;
 const item=(ok,no,mine,h,au)=>`<div class="mq"><p><b style="color:var(--${ok?"ok":"ng"})">${ok?"○":"×"} ${no}</b>${ok||mine===undefined||mine===null?mine===undefined||mine===null?"　無回答":"":`　あなたの答え：${esc(mine)}`}</p>${h}${au?snd(au,"聞く"):""}</div>`;
 const pict=q=>`<div class="one" style="max-width:180px;margin:6px 0">${q.s.s[q.side]}</div>`;
 const det=m.w.map((qs,s)=>`<h2 style="margin-top:26px;font-size:18px">${NAME[secs[s]]}</h2>`+(s===6?talkLines(qs[0],qs[0].blanks.map((_,i)=>m.aw[6][i]??""),2)+qs[0].blanks.map((B,i)=>{const v=m.aw[6][i];return v===B.a?"":`<p>（${i+1}）× ${esc(v??"無回答")}　○ ${esc(B.a)}</p>`}).join("")+snd(talkAu(qs[0]),"会話を聞く"):qs.map((q,i)=>{const v=m.aw[s][i];return item(v===right(q),`（${i+1}）`,q.t==="pic"&&v!==undefined&&v!==null?q.s.t[v]:v,(q.t==="pic"?pict(q):"")+why(q),q.t==="odd"?"":q.t==="qa"?[q.q,q.a]:Sound.has(q.au)?q.au:"")}).join(""))).join("")
 +m.l.map((qs,s)=>`<h2 style="margin-top:26px;font-size:18px">${NAME[Ls[s]]}</h2>`+(s===2?qs.ss.map((x,i)=>item(m.al[2][i]===i,`（${i+1}）`,m.al[2][i]===undefined||m.al[2][i]===null?undefined:`絵${qs.ord.indexOf(m.al[2][i])+1}`,pict(x)+`<p class="fr">${esc(x.s.t[x.side])}</p><p>${esc(x.s.j[x.side])}</p>`,x.s.t[x.side])).join(""):qs.map((q,i)=>{const v=m.al[s][i];return item(v===right(q),`（${i+1}）`,q.t==="pic"&&v!==undefined&&v!==null?"もう一方の絵":v,(q.t==="pic"?pict(q):"")+why(q),q.t==="qa"?[q.q,q.a]:q.au)}).join(""))).join("");
 show(`<main><div class="score"><p>模擬試験の結果</p><b>${r.p}</b> <span>点 / 100点</span></div><p class="ex ${r.p>=60?"r":"w"}">${verdictText()}</p><section class="blk">${Object.keys(C.PT).map(row).join("")}</section><section class="blk"><h2>答え合わせ</h2>${det}</section></main><div class="ft"><button class="big" ${act(leave)}>終わる</button></div>`)}
function mocks(){enter();begin();show(`<div class="hd"><button class="x" aria-label="戻る" ${act(leave)}>×</button><b>模擬試験</b></div><main class="pg"><p>45分前後かかります。練習に出ない問題は4回分です。2回は単元30のあとに、残りの2回は試験の6週間前から使います。</p>${S.mocks.length?`<h2 style="font-size:18px">これまでの結果</h2>${S.mocks.map((m,i)=>`<div class="bar ${m.p<75?"lo":""}"><span>${i+1}回目${m.n<0?"（追加）":""}</span><u><b style="width:${m.p}%"></b></u><em>${m.p}点</em></div>`).join("")}<p>${verdictText()}</p>`:`<p>まだ受けていません。</p>`}</main><div class="ft"><button class="${S.u<30&&!S.md?"sec":"big"}" ${act(startMock)}>${S.md?"続きから受ける":S.u<30?"それでも今受ける":"受ける"}</button></div>`)}
// 読み直し・設定 -------------------------------------------------
function book(){enter();begin();show(`<div class="hd"><button class="x" aria-label="戻る" ${act(leave)}>×</button><b>解説と単語</b></div><main><div class="ops">${UNITS.map((u,i)=>`<button class="op" ${act(()=>unitRead(i))}>${i+1}. ${esc(u.t)}<small>${i<S.u?"学習済み":"これから"}・単語${C.UW[i].length}語</small></button>`).join("")}</div></main>`)}
function unitRead(i){begin();backTo=book;const u=UNITS[i];show(`<div class="hd"><button class="x" aria-label="戻る" ${act(book)}>‹</button><b>単元${i+1}</b></div><main class="pg"><h2>${esc(u.t)}</h2>${u.p.map(x=>x.split("\n").map(l=>l[0]===">"?`<div class="e">${esc(nice(l.slice(1)))}</div>`:`<p>${esc(l)}</p>`).join("")).join('<hr style="border:0;border-top:1px solid var(--line);margin:20px 0">')}${(u.v||[]).map(v=>`<div class="ex"><b>${esc(v)}</b>${conj(v,-1)}</div>`).join("")}<h2 style="margin-top:28px;font-size:19px">単語</h2>${C.UW[i].map(x=>`<div class="mq" style="display:flex;align-items:center;gap:12px;padding:8px 0"><button class="play" style="padding:8px 13px" aria-label="聞く" data-now ${act(()=>Sound.play(C.art(x)))}>${spk}</button><span><b>${esc(C.art(x))}</b><br>${esc(x.jp)}</span></div>`).join("")}</main>`)}
function settings(){enter();begin();const code=()=>btoa(unescape(encodeURIComponent(JSON.stringify(S))));show(`<div class="hd"><button class="x" aria-label="戻る" ${act(leave)}>×</button><b>設定・記録の控え</b></div><main><label for="ex-d">試験日</label><input type="date" id="ex-d" value="${esc(S.exam)}"><p class="sub">2027年春季は6月20日の予定です。申し込みの日程は、公式サイト（apefdapf.org）で確かめてください。</p>
 <label>音</label><button class="sec" id="mt" ${act(()=>{S.mute=S.mute?0:1;save();settings()})}>${S.mute?"自動で鳴らさない（押すと変わります）":"自動で鳴らす（押すと変わります）"}</button><div style="margin-top:10px">${snd("Bonjour, madame. Vous désirez ?","音を確かめる")}</div>
 <label for="bk">記録の控え</label><p class="sub">機種変更や、ブラウザーのデータ消去に備えて、コピーしてメモなどに貼っておけます。</p><textarea id="bk" readonly>${code()}</textarea><button class="sec" ${act(async b=>{const t=document.getElementById("bk");try{await navigator.clipboard.writeText(t.value);b.textContent="コピーしました"}catch(e){t.focus();t.select();b.textContent="選択しました。長押しでコピーしてください"}})}>控えをコピー</button>
 <label for="im">控えから戻す</label><textarea id="im" placeholder="コピーした控えを貼る"></textarea><button class="sec" ${act(()=>{let o=null;try{o=clean(JSON.parse(decodeURIComponent(escape(atob(document.getElementById("im").value.trim())))))}catch(e){}if(!o)return dialog("戻せません","控えの文字が欠けているか、別のものです。今の記録はそのままです。",[["わかった",()=>{}]]);dialog("この控えに置きかえますか？",`今の記録（単元${S.u}・単語${Object.keys(S.w).length}語）が、控えの記録（単元${o.u}・単語${Object.keys(o.w).length}語）に変わります。`,[["やめる",()=>{}],["置きかえる",()=>{S=o;save();leave()}]])})}>控えから戻す</button>
 <label>このアプリについて</label><p class="sub">試験の形式に合わせて作った練習用のアプリで、仏検の公式教材ではありません。問題は過去問ではなく、すべて新しく作ったものです。</p><p class="sub" style="margin-top:8px">音声は合成音声です。女性の声：Piper fr_FR-siwis（SIWIS データベース、CC BY 4.0）。男性の声：Piper fr_FR-upmc Pierre（CC BY-SA 4.0）。生成した音声を切り出し・音量調整して使っています。男性の声の音声は CC BY-SA 4.0 で利用できます。</p></main>`);
 document.getElementById("ex-d").onchange=e=>{if(/^\d{4}-\d\d-\d\d$/.test(e.target.value)){S.exam=e.target.value;save()}}}
document.addEventListener("visibilitychange",()=>{if(document.hidden){Sound.stop()}else if(!inS&&!dead){load();home()}else if(live&&M&&M.ph&&document.getElementById("pt")&&!document.querySelector(".ov")){if(M.li<20)vL(true)}});
addEventListener("storage",e=>{if(e.key===KEY&&!inS&&!dead){load();home()}});
// オフラインの準備ができたか、実際に保存されたファイルを数えて表示する
let ofl="";const setO=t=>{ofl=t;const e=document.getElementById("ofl");if(e)e.textContent=t};
const checkO=async()=>{try{if(!("serviceWorker"in navigator)||!window.caches)throw 0;let r=await navigator.serviceWorker.getRegistration();for(let i=0;!r&&i<5;i++){await new Promise(z=>setTimeout(z,1500));r=await navigator.serviceWorker.getRegistration()}if(!r)throw 0;const need=["./","js/app.js","js/core.js","js/audio-index.js",...Array.from({length:AUDIO.n},(_,i)=>`audio/p${i}.mp3`)];
 for(let t=0;t<60;t++){let n=0;for(const f of need)if(await caches.match(new URL(f,location.href).href,{ignoreSearch:true}))n++;if(n===need.length)return setO("オフラインで使えます（音声も保存済み）");setO(`オフラインの準備中です（${n}/${need.length}）。通信のある場所で、このまま開いておいてください。`);await new Promise(z=>setTimeout(z,2000))}setO("オフラインの準備が終わっていません。通信のある場所で開き直してください。")}catch(e){setO("この画面は通信が必要です（お試し版）。")}};
load();try{if(history.state&&history.state.s)history.replaceState(null,"")}catch(e){}home();checkO();setTimeout(Sound.preload,1200);
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
window.__f5={get S(){return S},get Q(){return[Q,qi]},get M(){return M}};
})();
