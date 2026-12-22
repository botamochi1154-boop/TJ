// 学習セッション：出題の表示、回答、フィードバック
{
const U=FR.ui={},S=FR.store,Q=FR.quiz,L=FR.lang,V=FR.voice,A=FR.ai;
const $=s=>document.querySelector(s),esc=U.esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const IC={home:'<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',learn:'<path d="M12 6.5C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13"/>',write:'<path d="M5 19l1-4L16.500 4.500a2 2 0 0 1 3 3L9 18zM14 7l3 3"/>',review:'<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500M12 8v4l3 2"/>',record:'<path d="M5 20v-7M12 20V5M19 20v-10"/>',gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',ok:'<path d="M5 12.500l4.500 4.500L19 7"/>',say:'<path d="M4 10v4h3.500L12 18V6L7.500 10zM15.500 9.500a4 4 0 0 1 0 5M18 7a7.500 7.500 0 0 1 0 10"/>',mic:'<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',chev:'<path d="M9 5l7 7-7 7"/>',back:'<path d="M15 5l-7 7 7 7"/>',rec:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',lock:'<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'};
const ic=U.ic=(n,c="")=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const sayB=U.sayB=(t,l="聞く",slow)=>V.engine()?`<button class="say" data-say="${esc(t)}"${slow?" data-slow=1":""} aria-label="${esc(l)}">${ic("say")}${l?`<span>${l}</span>`:""}</button>`:"";
const sayI=U.sayI=t=>V.engine()?`<button class="ib" data-say="${esc(t)}" aria-label="音声を聞く">${ic("say")}</button>`:"";
const box=$("#sess");let t0=0,cur=null,phase="ask",pick=[],hint=0,pend=null,lock=0;
const D=()=>S.get(),SS=()=>D().sess;
const persist=()=>S.dirty();
U.start=(qs,o)=>{qs=qs.filter(Boolean);if(!qs.length)return false;D().sess={qs,i:0,ok:0,n:0,ng:[],title:o.title,block:o.block||null,t:S.now()};S.flush();U.open();return true};
U.open=()=>{box.hidden=false;document.body.style.overflow="hidden";show()};
U.close=()=>{auto++;V.stop();V.stopListen();V.stopRecord();const s=SS();box.hidden=true;box.innerHTML="";document.body.style.overflow="";if(s&&s.i>=s.qs.length)D().sess=null;S.flush();U.render()};
const gap=(q,fill,no)=>esc(q).replace("___",fill?`<span class="blank in${no?" no":""}">${esc(fill)}</span>`:'<span class="blank" aria-label="空欄"></span>');
// 今日のコース：分野を順につないで進む。出題がない分野は飛ばす
U.course=()=>{const p=Q.plan();for(const b of Q.ORDER()){if(p.done[b])continue;if(U.start(Q.build(b),{title:U.BL[b],block:b}))return true;p.done[b]=1}return false};
const segs=s=>{const p=Q.plan(),o=Q.ORDER(),k=o.indexOf(s.block);return`<p class="course"><span>${esc(U.BL[s.block])}</span><span>${s.i<s.qs.length?`あと${s.qs.length-s.i}問`:""}</span></p><div class="segs">${o.map(b=>`<i><b style="width:${b===s.block?s.i/s.qs.length*100:p.done[b]?100:0}%"></b></i>`).join("")}</div>`};
const bar=()=>{const s=SS();if(s.block)return`<div class="sbar"><button class="ib" data-do="quit" aria-label="中断してホームに戻る">${ic("x")}</button><div class="cw" role="progressbar" aria-valuenow="${s.i}" aria-valuemax="${s.qs.length}" aria-label="${esc(U.BL[s.block])}の進み具合">${segs(s)}</div></div>`;return`<div class="sbar"><button class="ib" data-do="quit" aria-label="中断してホームに戻る">${ic("x")}</button><div class="bar" role="progressbar" aria-valuenow="${s.i}" aria-valuemax="${s.qs.length}" aria-label="進み具合"><i style="width:${s.i/s.qs.length*100}%"></i></div><span class="num">あと${s.qs.length-s.i}問</span></div>`};
const ACC="éèêàâçùûîôœ’";
const accBar=()=>`<div class="acc" aria-label="アクセント記号">${[...ACC].map(c=>`<button type="button" data-ins="${c}" lang="fr">${c}</button>`).join("")}</div>`;
const inp=(id,ph,area,cls="",val="")=>{const at=`id="${id}" class="inp ${cls}" lang="fr" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${area===2?"enter":"done"}"`;return area?`<textarea ${at} rows="${area===2?5:2}">${esc(val)}</textarea>`:`<input ${at} type="text" value="${esc(val)}">`};
const line=t=>/^[A-Za-zÀ-ÿœ’'“(]/.test(t)&&!/^(vouloir|avec|ce の)/.test(t)?`<p class="fr" lang="fr">${esc(t)}</p>`:`<p>${esc(t)}</p>`;
function show(){const s=SS();if(!s)return;auto++;V.stop();if(s.i>=s.qs.length)return finish();
 cur=s.qs[s.i];phase="ask";pick=[];hint=0;pend=null;t0=performance.now();box.innerHTML=bar()+`<div class="q">${body(cur,s.draft&&s.draft.i===s.i?s.draft.v:"")}</div>`;box.scrollTop=0;
 const i=$("#ans");if(i&&(cur.ty==="ty"||cur.ty==="tr"))i.focus({preventScroll:true});
 if(cur.show&&$("#hint")){showWords();box.querySelector("[data-do=hint]").remove()}
 if(D().set.auto){if(cur.say&&!cur.sayAfter&&(cur.ty==="ch"&&!cur.sent||cur.ty==="sp"&&cur.mode!=="say"&&cur.mode!=="intro"))V.say(cur.say);if(cur.ty==="in")V.say(L.head(L.N[cur.w]));if(cur.ty==="iv")V.say(cur.w)}}
function showWords(){hint=1;$("#hint").innerHTML=`<div class="card"><p class="lab">使う単語</p>${L.links(L.model(cur.fr0)).words.map(w=>`<p><span lang="fr">${esc(w[0])}</span>　<span class="mute">${esc(w[1])}</span></p>`).join("")}</div>`}
function body(q,draft){const lab=q.lab?`<p class="lab">${esc(q.lab)}${q.tag?"　"+esc(q.tag):""}</p>`:"";
 switch(q.ty){
 case"rd":{const l=Q.lesson(q.L);if(q.pg===9)return`<p class="lab">文法 ${l.id}　例文と文の形</p><h1>${esc(l.t)}</h1><div class="st">${l.st.map(x=>`<span lang="fr">${esc(x[0])}<small lang="ja">${esc(x[1])}</small></span>`).join("")}</div><ul class="ex">${l.ex.map(e=>`<li><div><p lang="fr">${esc(e[0])}</p><p class="mute small">${esc(e[1])}</p></div>${sayI(e[0])}</li>`).join("")}</ul><p class="mute small">音声のあとに続けて、声に出して読んでみましょう。</p><div class="foot"><button class="b" data-do="seen">練習問題へ</button></div>`;
  return`<p class="lab">文法 ${l.id}　解説 ${q.pg+1} / ${l.p.length}</p>${q.pg===0?`<div><h1>${esc(l.t)}</h1><p class="mute">目標：${esc(l.goal)}</p></div>`:`<h2>${esc(l.t)}</h2>`}<div class="rd">${l.p[q.pg].split("\n").map(line).join("")}</div><div class="foot"><button class="b" data-do="seen">次へ</button></div>`}
 case"iv":{const v=L.V[q.w];return`<p class="lab">新しい動詞</p><div class="line"><span class="big" lang="fr">${esc(v.w)}</span>${sayI(v.w)}</div><p>${esc(v.jp)}</p>${conj(v)}${v.n?`<p class="mute small">${esc(v.n)}</p>`:""}<div class="foot"><button class="b" data-do="seen">覚えた、練習へ</button></div>`}
 case"in":{const n=L.N[q.w];return`<p class="lab">新しい名詞</p>${nounCard(n)}<div class="foot"><button class="b" data-do="seen">次へ</button></div>`}
 case"ch":{const n=q.o.every(o=>/[ぁ-ん一-龥]/.test(o)?o.length<=7:o.length<=11);return`${lab}<div><p class="ask ${q.q.length>16?"long":""}"${q.fr?' lang="fr"':""}>${gap(q.q)}</p>${q.sub?`<p class="sub">${esc(q.sub)}</p>`:""}</div><div class="opts ${n?"n":""}">${q.o.map((o,i)=>`<button class="opt" data-opt="${i}"${q.frO||q.fr&&/[a-zà-ÿ’]/i.test(o)&&!/[ぁ-ん一-龥]/.test(o)?' lang="fr"':""}>${esc(o)}</button>`).join("")}</div><div id="fb"></div>`}
 case"ty":return`${lab}<div><p class="ask ${q.q.length>16?"long":""}"${q.fr?' lang="fr"':""}>${gap(q.q)}</p>${q.sub?`<p class="sub">${esc(q.sub)}</p>`:""}</div><form id="form" class="sec">${inp("ans",q.ph||"入力")}${accBar()}<button class="b" type="submit">答え合わせ</button><button class="txt" type="button" data-do="hint">${q.ini||q.f==="v"?"最初の文字を見る":"わからない"}</button></form><div id="fb"></div>`;
 case"tr":return`${lab}<p class="ask long">${esc(q.jp)}</p><form id="form" class="sec">${inp("ans","フランス語で書く",1,"",draft)}${accBar()}<div id="hint"></div><button class="b" type="submit">答え合わせ</button><button class="txt" type="button" data-do="hint">単語のヒントを見る</button></form><div id="fb"></div>`;
 case"or":return`${lab}<p class="ask long">${esc(q.jp)}</p><div id="or"></div><div id="fb"></div>`+(setTimeout(tiles),"");
 case"gd":return`${lab}<p class="ask long">${esc(q.jp)}</p><div class="card"><p class="lab">使ってみましょう</p>${q.h.map(x=>`<p lang="fr">${esc(x)}</p>`).join("")}</div><form id="form" class="sec">${inp("ans","文を書く",2,"",draft)}${accBar()}<button class="b" type="submit">確認する</button></form><div id="fb"></div>`;
 case"fe":return`${lab}<div><p class="ask long">${esc(q.jp)}</p><p class="sub">${esc(q.tip)}</p></div><form id="form" class="sec">${inp("ans","自由に書く",2,"big",draft)}${accBar()}<button class="b" type="submit">確認する</button></form><div id="fb"></div>`;
 case"sp":return lab+speak(q)}
 return""}
const conj=U.conj=v=>`<table class="conj"><tbody>${v.c.map((f,i)=>f?`<tr><td lang="fr">${[L.elide("je",f).includes("’")?"j’":"je","tu","il / elle","nous","vous","ils / elles"][i]}<small>${["私","君","彼／彼女","私たち","あなた（たち）","彼ら／彼女ら"][i]}</small></td><td lang="fr">${esc(f)}${v.alt&&v.alt[i]?` <span class="mute small">/ ${esc(v.alt[i][0])}</span>`:""}</td><td>${sayI(L.pform(v,i))}</td></tr>`:"").join("")}</tbody></table>`;
const nounCard=U.nounCard=n=>`<div class="nc"><span class="gt ${n.g}">${n.g==="m"?"男性名詞":"女性名詞"}</span><div class="line"><span class="big ${n.g}" lang="fr">${esc(n.t==="no"||n.t==="def"?L.head(n):n.t==="mass"?L.def(n):L.indef(n))}</span>${sayI(n.t==="no"||n.t==="def"?L.head(n):n.t==="mass"?L.def(n):L.indef(n))}</div><p class="ask long">${esc(n.jp)}</p><div class="g" lang="fr">${n.t==="no"||n.t==="def"?"":n.t==="mass"?`<span>${esc(L.part(n))}</span>`:`<span>${esc(L.def(n))}</span>${n.np?"":`<span>les ${esc(n.pl)}</span><span>des ${esc(n.pl)}</span>`}`}</div>${n.t==="mass"?'<p class="mute small">数えない名詞なので、いくらかの量は du / de la / de l’ で表します。</p>':""}${n.n?`<p class="mute small">${esc(n.n)}</p>`:""}${n.t?"":'<p class="mute small legend"><span lang="fr">un・une</span> 1つの　<span lang="fr">le・la</span> その　<span lang="fr">les</span> その（複数）　<span lang="fr">des</span> いくつかの</p>'}</div>`;
function tiles(){const q=cur,o=$("#or");if(!o||q.ty!=="or")return;o.className="sec";o.innerHTML=`<div class="tiles slot" aria-label="作った文">${pick.map((x,i)=>`<button class="tile" data-un="${i}" lang="fr">${esc(q.t[x])}</button>`).join("")||'<span class="mute">下の語を順番にタップ</span>'}</div><div class="tiles">${q.t.map((w,i)=>`<button class="tile ${pick.includes(i)?"off":""}" data-tile="${i}" lang="fr"${pick.includes(i)?" disabled":""}>${esc(w)}</button>`).join("")}</div><button class="b" data-do="order" ${pick.length<q.t.length?"disabled":""}>答え合わせ</button>`}
// ---- 判定 ----
const disp=t=>{const k=L.tokens(t);return k};
const marked=(user,ops)=>{const bad=new Set(ops.filter(o=>o.k!=="eq"&&o.i!==undefined).map(o=>o.i));let r="";L.tokens(user).forEach((x,i)=>{r+=(i&&!r.endsWith("’</mark>")&&!r.endsWith("’")?(x.hy?"-":" "):"")+(bad.has(i)?`<mark>${esc(x.t.replace(/'/g,"’"))}</mark>`:esc(x.t.replace(/'/g,"’")))});return r||"（未回答）"};
const HD={ok:["ok","正解"],accent:["mid","アクセント記号だけ違います"],ng:["no","もう一度確認しましょう"]};
const nextB=l=>`<div class="foot"><button class="b" id="next" data-do="next">${l||"次へ"}</button></div>`;
function feedback(html){phase="fb";lock=performance.now();const f=$("#fb");f.innerHTML=html;const fm=$("#form");if(fm){fm.hidden=true;const a=$("#ans");a&&a.blur()}const n=$("#next");n&&n.focus({preventScroll:true});
 const r=f.firstElementChild&&f.firstElementChild.getBoundingClientRect();if(r&&(r.bottom>innerHeight-20))f.scrollIntoView({block:r.height>innerHeight*.75?"start":"end"})}
const commit=(res,o={})=>{const s=SS(),q=cur;if(!q.again||res<1){}Q.save(q,res,performance.now()-t0,{...o,again:q.again});s.n+=q.again?0:1;if(res===1&&!q.again)s.ok++;delete s.draft;
 if(res===0&&q.ty!=="sp"&&q.ty!=="gd"&&q.ty!=="fe"){s.ng.push(q.jp||(q.q+(q.sub?"　"+q.sub:"")));if((q.again||0)<2){const c={...q,again:(q.again||0)+1};if(c.ty==="ch"){const a=c.o[c.a];c.o=Q.shuf(c.o);c.a=c.o.indexOf(a)}s.qs.splice(Math.min(s.i+4,s.qs.length),0,c)}}
 q.saved=1;persist();
 said=D().set.auto&&q.say&&(q.sayAfter||q.ty!=="ch"||q.sent)&&q.ty!=="sp"?V.say(q.say):null};
let said=null,auto=0;
const stop=()=>{auto++;const n=$("#next");n&&n.classList.remove("auto")};
const flow=(q,res)=>{if(res!==1||hint||!D().set.next||!(q.f==="v"||q.f==="n")||!(q.ty==="ch"||q.ty==="ty"))return;const n=$("#next");if(!n)return;n.classList.add("auto");const id=++auto,wait=ms=>new Promise(r=>setTimeout(r,ms));
 Promise.all([wait(1300),Promise.race([said,wait(3200)])]).then(()=>{if(id===auto&&cur===q&&phase==="fb"&&!box.hidden)next()})};
function choose(i){if(phase!=="ask")return;const q=cur,good=i===q.a;box.querySelectorAll(".opt").forEach((b,j)=>{b.disabled=true;if(j===q.a)b.classList.add("ok");else if(j===i)b.classList.add("no")});
 const a=box.querySelector(".ask");if(q.q.includes("___"))a.innerHTML=gap(q.q,q.o[q.a]);
 commit(good?1:0,{tags:[tagOf(q)],user:q.o[i],near:q.o[q.a],why:q.w||q.note});
 feedback(`<div class="fb ${good?"ok":"no"}"><h2>${good?ic("ok")+"正解":"正解は「"+esc(q.o[q.a])+"」"}</h2>${q.w||q.note?`<p class="pre">${esc(q.w||q.note)}</p>`:""}${q.say?`<div class="line">${sayB(q.say)}</div>`:""}</div>`+nextB());flow(q,good?1:0)}
const tagOf=q=>q.f==="v"?(/意味|原形/.test(q.lab)?"word":"conj"):q.f==="n"?(/冠詞/.test(q.lab)?"article":"word"):q.f==="g"?"gram":L.forms.has(L.norm(q.o?q.o[q.a]:""))?"conj":"article";
function submit(){if(phase!=="ask")return;const q=cur,i=$("#ans"),u=i.value.trim();if(!u){i.focus();return}
 if(q.ty==="gd"||q.ty==="fe")return compose(u);
 let g=L.grade(u,q.acc);if(g.res!=="ok"&&q.also){const h=L.grade(u,q.also);if(h.res==="ok"||h.res==="accent"&&g.res==="ng")g=h}
 if(g.res!=="ok"&&q.acc[0].endsWith("’")&&L.norm(u)===L.norm(q.acc[0]).slice(0,-1))g={res:"ok",near:q.acc[0],ops:[],why:[]};
 if(q.syn&&g.res==="ng"){const w=(L.tokens(u).pop()||{}).t;if(w&&q.syn.some(x=>L.norm(x)===w)){notice(`「${w}」も近い意味の語です。ここでは「${q.ini}」で始まる ${L.N[q.id.slice(2)].w.length} 文字の語を書きましょう。`);return}}
 if(q.ty==="ty")return typed(u,g);answer(u,g)}
const notice=t=>{let n=$("#note");if(!n){n=document.createElement("p");n.id="note";n.className="fb mid";n.setAttribute("role","status");$("#form").prepend(n)}n.textContent=t};
function typed(u,g){const q=cur,res=g.res==="ok"?1:g.res==="accent"?.5:0,[c,t]=HD[g.res],near=(q.acc.includes(g.near)||!q.also?g.near:q.acc[0]).replace(/'/g,"’"),why=g.why.filter(w=>/accent|elision|spell/.test(w[0])||w[0]==="conj"&&q.f==="v").map(w=>w[1]);
 if(hint&&res)q.k=1;const tg=g.res==="accent"?["accent"]:g.why.length&&q.f!=="v"&&g.why[0][0]!=="word"?g.why.map(w=>w[0]).slice(0,2):[tagOf(q)];commit(res,{tags:tg,user:u,near,why:q.w||q.note});
 const a=box.querySelector(".ask");if(q.q.includes("___"))a.innerHTML=gap(q.q,near);
 feedback(`<div class="fb ${c}"><h2>${res===1?ic("ok"):""}${t}</h2><dl>${res<1?`<dt>自分の回答</dt><dd lang="fr">${marked(u,g.ops)}</dd>`:""}<dt>${res<1?"正解":"答え"}</dt><dd lang="fr">${esc(near)}</dd></dl>${why.length?`<ul>${why.map(w=>`<li>${esc(w)}</li>`).join("")}</ul>`:""}${q.w||q.note?`<p class="pre">${esc(q.w||q.note)}</p>`:""}${hint&&res?'<p class="small mute">ヒントを使ったので「選べる」段階として記録しました。</p>':""}<div class="line">${q.say?sayB(q.say):""}</div></div>`+nextB());flow(q,res)}
function answer(u,g){const q=cur,res=g.res==="ok"?1:g.res==="accent"?.5:0,[c,t]=HD[g.res],near=L.model(g.near,q.sq),others=[...new Set(q.ty==="or"?[]:q.acc.flatMap(L.expand).map(x=>L.model(x,q.sq)))].filter(x=>x!==near).slice(0,3);
 if(hint&&res&&q.k===3)q.k=2;commit(res,{tags:g.why.map(w=>w[0]).filter((x,i,a)=>a.indexOf(x)===i).slice(0,3),user:u,near,why:g.why.map(w=>w[1]).join(" "),text:g.near});
 pend={u,near};
 feedback(`<div class="fb ${c}" id="fbc"><h2>${res===1?ic("ok"):""}${t}</h2><dl><dt>自分の回答</dt><dd lang="fr">${res===1?esc(q.ty==="or"?near:u):marked(u,g.ops)}</dd><dt>正解例</dt><dd lang="fr">${esc(near)}</dd>${others.length?`<dt>ほかの正解</dt>${others.map(x=>`<dd lang="fr" style="font-size:17px">${esc(x)}</dd>`).join("")}`:""}</dl>${g.why.length?`<div><p class="lab">間違いの理由</p><ul>${g.why.map(w=>`<li>${esc(w[1])}</li>`).join("")}</ul></div>`:""}${q.note?`<div><p class="lab">自然な表現のポイント</p><p class="pre">${esc(q.note)}</p></div>`:""}${hint&&res&&q.ty==="tr"?'<p class="small mute">ヒントを使ったので「自分で書ける」段階として記録しました。</p>':""}<div class="line">${sayB(near)}${sayB(near,"ゆっくり",1)}</div>${res<1&&q.ty==="tr"&&A.fn?`<div id="ai"><button class="b o s" data-do="aicheck">この答えも正しいか、AIに確認</button></div>`:""}</div>`+nextB())}
async function aiCheck(){const o=$("#ai"),q=cur,p=pend;o.innerHTML='<p class="spin" role="status">確認しています…</p>';try{const r=await A.check(q.jp,p.near,p.u);if(cur!==q)return;
 if(r.correct){const s=SS();s.ok+=q.again?0:1;s.ng.pop();const j=s.qs.findIndex((x,i)=>i>s.i&&x.id===q.id&&x.again&&x.jp===q.jp);if(j>0)s.qs.splice(j,1);if(!q.combo){const it=S.item(q.id);if(it){it.l=Math.max(0,it.l-1);it.s=Math.max(it.s,1)}S.record(q.id,q.k,1)}D().miss.shift();S.flush();const f=$("#fbc");f.className="fb ok";f.querySelector("h2").innerHTML=ic("ok")+"別の正しい言い方です。正解にしました";f.querySelectorAll("mark").forEach(m=>m.replaceWith(m.textContent));o.previousElementSibling;
  [...f.querySelectorAll(".lab")].filter(x=>x.textContent==="間違いの理由").forEach(x=>x.parentNode.remove())}
 o.innerHTML=`<p class="lab">AIの確認結果</p>${r.correct?"":`<p lang="fr">${esc(r.corrected)}</p>`}<ul>${[].concat(r.points||[]).slice(0,4).map(x=>`<li>${esc(typeof x==="string"?x:x.why||"")}</li>`).join("")}</ul>${r.natural?`<p class="small">${esc(r.natural)}</p>`:""}`}catch(e){if(cur===q)o.innerHTML=`<p class="small">${esc(A.err(e))}</p><button class="b o s" data-do="aicheck">もう一度</button>`}}
// ---- 作文 ----
function compose(u){const q=cur,r=L.lint(u),low=L.norm(u)===""?"":u.toLowerCase().replace(/[’‘]/g,"'"),g=q.ty==="gd"?FR.guided.find(x=>x.id===q.id):null,need=g?g.need.map(n=>[n[0],n[1].test(low)]):null,all=!need||need.every(n=>n[1]),res=r.err.length?0:all?1:.5;
 pend={u,res,tags:r.err.map(e=>e[0]),why:r.err.map(e=>e[1]).join(" "),ai:null};
 const c=res===1?"ok":r.err.length?"no":"mid";
 feedback(`<div class="fb ${c}" id="fbc"><h2>${res===1?ic("ok")+"機械チェックでは誤りなし":r.err.length?`直せるところが${r.err.length}つあります`:"条件がまだ残っています"}</h2><dl><dt>自分の文</dt><dd class="pre" lang="fr">${esc(u)}</dd></dl>${need?`<ul>${need.map(n=>`<li>${esc(n[0])}：${n[1]?"できています":"<strong>まだ</strong>"}</li>`).join("")}</ul>`:""}${r.err.length?`<div><p class="lab">間違いと理由</p><ul>${r.err.map(e=>`<li>${esc(e[1])}</li>`).join("")}</ul></div>`:""}${r.unk.length?`<p class="small">教材の辞書にない語：<span lang="fr">${esc(r.unk.join(", "))}</span>。つづりを確認しましょう。</p>`:""}<div><p class="lab">${q.ty==="gd"?"正解例":"書き方の例"}</p><p lang="fr">${esc(q.m.replace(/'/g,"’"))}</p></div><p class="small mute">機械チェックは、冠詞・活用・否定・縮約など確実に判断できる点だけを見ています。</p><div id="ai">${A.fn?'<button class="b g" data-do="aireview">AIに添削してもらう</button>':'<p class="small">提出前の自己チェック：主語はあるか／動詞は主語に合っているか／名詞に冠詞があるか／形容詞の語尾は合っているか</p>'}</div><div class="line">${sayB(u,"自分の文を聞く")}</div><p class="small">最後に、自分の文を声に出して読みましょう。</p></div><button class="b o" data-do="edit">書き直す</button><div class="foot"><button class="b" id="next" data-do="savetext">保存して次へ</button></div>`)}
async function aiReview(){const o=$("#ai"),q=cur,p=pend;o.innerHTML='<p class="spin" role="status">添削しています…</p>';try{const r=await A.review(q.jp,p.u);if(cur!==q)return;p.ai={c:String(r.corrected||""),pt:[].concat(r.points||[]).slice(0,6).map(x=>({w:String(x.wrong||""),r:String(x.right||""),y:String(x.why||x||"")})),n:String(r.natural||""),ok:!!r.correct};p.res=r.correct?Math.max(p.res,.5)===.5&&p.tags.length?1:Math.max(p.res,.5):0;
 o.innerHTML=aiHtml(p.ai)}catch(e){if(cur===q)o.innerHTML=`<p class="small">${esc(A.err(e))}</p><button class="b o s" data-do="aireview">もう一度</button>`}}
const aiHtml=U.aiHtml=a=>`<p class="lab">AIの添削${a.ok?"：誤りは見つかりませんでした":""}</p>${a.ok?"":`<p class="pre" lang="fr" style="font-size:19px">${esc(a.c)}</p>`}${a.pt.length?`<ul>${a.pt.map(x=>`<li>${x.w||x.r?`<span lang="fr">${esc(x.w)} → ${esc(x.r)}</span><br>`:""}${esc(x.y)}</li>`).join("")}</ul>`:""}${a.n?`<p style="margin-top:8px"><span class="lab">より自然に</span><br>${esc(a.n)}</p>`:""}`;
// ---- 発話 ----
function speak(q){const hid=q.mode==="say",tx=q.mode==="qa"?q.qs:q.mode==="intro"?"":q.m;
 return`<div>${q.mode==="qa"?`<p class="ask" lang="fr">${esc(q.qs)}</p><p class="sub">${esc(q.jp)}</p>`:q.mode==="read"?`<p class="ask" lang="fr">${esc(q.m)}</p><p class="sub">${esc(q.jp)}</p>`:`<p class="ask long">${esc(q.jp)}</p>`}</div>
 ${tx&&!hid?`<div class="line">${sayB(tx)}${sayB(tx,"ゆっくり",1)}</div>`:""}<p>${{read:"お手本を聞いてから、声に出して読みましょう。",say:"日本語を見て、フランス語で言ってみましょう。",qa:"フランス語で答えましょう。",intro:"声に出して紹介しましょう。"}[q.mode]}</p>
 <div class="line" id="mics">${mics()}</div><div id="heard" role="status"></div>${q.mode==="read"?rate():`<button class="b o" data-do="reveal">答えを見て確認</button>`}<div id="fb"></div>`}
const mics=()=>`${V.rec?`<button class="say" data-do="listen">${ic("mic")}<span>話して判定</span></button>`:""}${V.mic?`<button class="say" data-do="record">${ic("rec")}<span>録音して聞く</span></button>`:""}${!V.rec&&!V.mic?'<p class="small mute">この環境ではマイクを使えません。声に出してから、お手本と聞き比べて自己評価してください。</p>':""}`;
const rate=()=>`<div class="sec"><p class="lab">自分の発話はどうでしたか？</p><div class="opts"><button class="opt" data-rate="1">すらすら言えた</button><button class="opt" data-rate="0.5">つかえながら言えた</button><button class="opt" data-rate="0">まだ言えない</button></div></div>`;
async function listen(b){const q=cur,h=$("#heard");b.classList.add("on");b.lastElementChild.textContent="聞いています…";h.textContent="";try{const alts=await V.listen();if(cur!==q)return;
  if(q.mode==="qa"||q.mode==="intro"){const r=L.lint(alts[0]);h.innerHTML=`<div class="fb"><p class="lab">聞き取れた言葉</p><p lang="fr">${esc(alts[0])}</p>${r.err.map(e=>`<p class="small">${esc(e[1])}</p>`).join("")}</div>`}
  else{const tg=L.expand(q.fr0),n=s=>L.strip(L.norm(s)).replace(/[- ']/g,"");let best=[0,alts[0]];for(const a of alts)for(const t of tg){const x=n(a),y=n(t),s=1-L.lev(x,y)/Math.max(x.length,y.length);if(s>best[0])best=[s,a]}const p=best[0];
   h.innerHTML=`<div class="fb ${p>=.88?"ok":p>=.65?"mid":"no"}"><h2>${p>=.88?ic("ok")+"きちんと伝わりました":p>=.65?"だいたい伝わりました":"別の言葉に聞こえました"}</h2><p class="lab">聞き取れた言葉</p><p lang="fr">${esc(best[1])}</p>${p<.88?'<p class="small">お手本を「ゆっくり」で聞いて、もう一度試しましょう。</p>':""}</div>`}
 }catch(e){if(cur!==q)return;h.innerHTML=`<p class="small">${V.rec?"声を聞き取れませんでした。もう一度お試しください。":"この環境では音声認識を使えません。録音か自己評価で進めてください。"}</p>`}const m=$("#mics");if(m)m.innerHTML=mics()}
async function record(b){const h=$("#heard");if(b.classList.contains("on")){V.stopRecord();return}const q=cur;try{const r=await V.record();b.classList.add("on");b.lastElementChild.textContent="録音を止める";const url=await r.done;if(cur!==q)return;h.innerHTML=`<div class="fb"><p class="lab">自分の録音</p><audio controls src="${url}" style="width:100%"></audio>${q.say&&q.mode!=="qa"?`<div class="line">${sayB(q.m||q.ms[0],"お手本")}</div>`:""}</div>`}catch(e){if(cur!==q)return;h.innerHTML='<p class="small">マイクを使えませんでした。自己評価で進めてください。</p>'}const m=$("#mics");if(m)m.innerHTML=mics()}
function reveal(){const q=cur;const ms=q.ms||[q.m],b=box.querySelector("[data-do=reveal]");b&&b.remove();$("#fb").innerHTML=`<div class="fb"><p class="lab">${q.ms?"答え方の例":"正解"}</p>${ms.map(m=>`<div class="line"><p lang="fr" style="flex:1;font-size:20px">${esc(m)}</p>${sayI(m)}</div>`).join("")}</div><div style="height:16px"></div>${rate()}`;if(D().set.auto)V.say(ms[0]);$("#fb").scrollIntoView({block:"nearest"})}
// ---- 終了 ----
function finish(){const s=SS();if(!s.end){s.end=1;S.blockDone();if(s.block)Q.plan().done[s.block]=1;S.dirty();S.flush()}
 const p=Q.plan(),nx=s.block?Q.ORDER().find(b=>!p.done[b]):null,ng=[...new Set(s.ng)],day=S.sum(S.day());
 const score=s.n?`${s.n}問中${s.ok}問を1回目で正解`:"";
 const more=ng.length?`<div class="card" style="text-align:start"><p class="lab">もう一度出てくる問題</p>${ng.slice(0,4).map(x=>`<p>${esc(x.replace("___","＿＿"))}</p>`).join("")}</div>`:"";
 box.innerHTML=nx?`${bar()}<div class="q done"><div><p class="lab">${esc(s.title)} おわり</p><p class="mute">${score}</p></div><div class="nxt"><p class="lab">つぎは</p><p class="big">${esc(U.BL[nx])}</p></div>${more}<div class="foot"><button class="b" data-do="go">次へ</button><button class="txt" data-do="close">今日はここまで（続きは保存されます）</button></div></div>`
 :`<div class="q done"><div><p class="lab">${esc(s.title)}</p><p class="big">${s.block?"今日の分は完了です":"ここまで完了"}</p><p class="mute">${score}</p></div><div class="stats"><div><b>${day.q}<small>問</small></b><span>今日の回答</span></div><div><b>${Math.round(day.ms/6e4)}<small>分</small></b><span>今日の時間</span></div><div><b>${S.streak()}<small>日</small></b><span>連続学習</span></div></div>${more}<div class="foot"><button class="b" data-do="close">ホームに戻る</button></div></div>`;box.scrollTop=0}
U.BL={v:"動詞の活用",n:"名詞・冠詞",g:"基礎文法",s:"文章アウトプット",r:"復習"};
const next=()=>{const s=SS();s.i++;delete s.draft;S.flush();show()};
U.act=(d,b)=>{const q=cur;switch(d){
 case"seen":(q.ids||[]).forEach(i=>{if(!S.item(i)||!S.item(i).k[0][1])S.record(i,0,1)});S.addMs(performance.now()-t0);next();return 1;
 case"next":next();return 1;case"go":if(!U.course()){D().sess=null;U.close()}return 1;case"quit":case"close":U.close();return 1;
 case"hint":if(q.ty==="tr"){showWords();b.remove()}
  else if(b.textContent==="わからない"){const i=$("#ans");i.value="?";typed("?",L.grade("?",q.acc))}else{hint=1;const a=q.acc[0].replace(/^(l’|le |la |les |un |une |des |du |de la |de l’|je |j’|tu |il |elle |nous |vous |ils |elles )/,"");b.textContent="わからない";notice(`「${a.slice(0,1)}」で始まる ${a.length} 文字です。`)}return 1;
 case"order":{const u=pick.map(i=>q.t[i]).join(" "),g=L.grade(u,[q.fr0]);$("#or").hidden=true;answer(u,g);return 1}
 case"aicheck":aiCheck();return 1;case"aireview":aiReview();return 1;
 case"edit":phase="ask";$("#fb").innerHTML="";$("#form").hidden=false;$("#ans").focus();return 1;
 case"savetext":{const p=pend;S.addText({id:q.id,jp:q.jp,x:p.u,ai:p.ai});commit(p.res,{tags:p.tags,user:p.u,near:p.ai&&p.ai.c||q.m,why:p.why,text:p.u});next();return 1}
 case"reveal":reveal();return 1;case"listen":listen(b);return 1;case"record":record(b);return 1}return 0};
box.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.opt!==undefined)choose(+d.opt);else if(d.tile!==undefined){pick.push(+d.tile);tiles()}else if(d.un!==undefined){pick.splice(+d.un,1);tiles()}
 else if(d.ins){const i=$("#ans"),s=i.selectionStart,t=i.selectionEnd;i.setRangeText(d.ins,s,t,"end");i.focus({preventScroll:true});i.dispatchEvent(new Event("input",{bubbles:true}))}
 else if(d.rate!==undefined){commit(+d.rate,{});next()}});
box.addEventListener("pointerdown",e=>{if(!e.target.closest("#next"))stop();if(e.target.closest("[data-ins]"))e.preventDefault()});
box.addEventListener("mousedown",e=>{if(e.target.closest("[data-ins]"))e.preventDefault()});
box.addEventListener("submit",e=>{e.preventDefault();submit()});
box.addEventListener("input",e=>{if(e.target.id==="ans"&&cur&&/tr|gd|fe/.test(cur.ty)){SS().draft={i:SS().i,v:e.target.value};persist()}});
addEventListener("keydown",e=>{if(box.hidden||e.isComposing)return;if(e.key==="Tab")stop();if(e.key==="Enter"&&!e.shiftKey){if(phase==="ask"&&e.target.id==="ans"&&cur.ty==="tr"){e.preventDefault();submit()}else if(phase==="fb"&&$("#next")&&performance.now()-lock>250&&!/button|textarea|a$/i.test(e.target.tagName)){e.preventDefault();$("#next").click()}}
 if(phase==="ask"&&cur&&cur.ty==="ch"&&/^[1-4]$/.test(e.key)&&cur.o[e.key-1])choose(e.key-1)});
}
