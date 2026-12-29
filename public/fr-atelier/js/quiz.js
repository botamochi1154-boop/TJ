// 出題：1問の生成と、学習セットの組み立て（問題は再開できるよう、すべて単純なデータ）
{
const Q=FR.quiz={},S=FR.store,L=FR.lang;
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)],shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a},uniq=a=>[...new Set(a)];
Q.shuf=shuf;
const persons=v=>[0,1,2,3,4,5].filter(i=>v.c[i]);
Q.verbIds=w=>["v:"+w+":m",...persons(L.V[w]).map(i=>"v:"+w+":"+i)];
const seen=id=>!!S.item(id),vSeen=w=>seen("v:"+w+":m"),ok=(id,k)=>{const i=S.item(id);return i?i.k[k][1]:0};
const V=FR.verbUnits.flatMap(u=>u.w),N=FR.nounUnits.flatMap(u=>u.w);
const opts=(a,others,n=4)=>{const o=shuf(uniq([a,...shuf(uniq(others.filter(x=>x&&x!==a))).slice(0,n-1)]));return{o,a:o.indexOf(a)}};
const sents=FR.lessons.flatMap(l=>[...l.s.map((s,i)=>({...s,L:l.id,id:"s:"+l.id+"abcdefgh"[i]})),...(FR.more[l.id]||[]).map(s=>({...s,L:l.id,id:"s:"+l.id+s.k}))]),SB=Object.fromEntries(sents.map(s=>[s.id,s]));Q.sents=sents;Q.sent=id=>SB[id.replace(/^p:/,"s:")];
const fr=s=>s.replace(/'/g,"’");
// ---- 仏単292 との分担 ----
// 同じ端末で「仏単292」を使っていれば、単語の意味と性はそちらに任せ、ここでは冠詞の使い分け・活用・文に時間を使う
let tw=null,twAt=-1;Q.tango=()=>{if(performance.now()-twAt>2000||twAt<0){twAt=performance.now();tw=null;try{const y=JSON.parse(localStorage.getItem("tango-srs-v1")||"null");if(y&&y.intro&&Object.keys(y.intro).length)tw=y.intro}catch(e){}}return tw};
Q.skip=id=>{const t=Q.tango();return!!t&&(id[0]==="n"||id[0]==="v"&&id.endsWith(":m"))};
Q.due=f=>S.due(f).filter(i=>!Q.skip(i));Q.weak=f=>S.weak(f).filter(i=>!Q.skip(i));
const knowN=w=>{const t=Q.tango();return seen("n:"+w)||!!t&&t[w]!==undefined};
// 文に出てくる語をどれも習っていれば「出せる文」
const ready=s=>{if(!S.lesson(s.L))return false;if(!s.w)s.w=uniq(L.links(L.model(s.fr,s.q)).ids.map(i=>i.split(":").slice(0,2).join(":")));return s.w.every(i=>i[0]==="v"?vSeen(i.slice(2)):knowN(i.slice(2)))};
const last=id=>{const i=S.item(id);return i?i.t:0},old=a=>shuf(a).sort((p,q)=>S.day(last(p))-S.day(last(q)));   // しばらく出ていない順
// ---- 動詞 ----
Q.verb=(id,force)=>{const[,w,x]=id.split(":"),v=L.V[w],m=w==="pleuvoir"&&x!=="m"?"ty":force||(ok(id,1)<1?"ch":ok(id,2)>0&&Math.random()<.45?"jf":"ty");
 if(x==="m"){if(m==="ch")return{ty:"ch",id,k:1,f:"v",lab:"動詞の意味",q:w,fr:1,say:w,...opts(v.jp,shuf(V).slice(0,8).map(y=>L.V[y].jp)),w:v.n||""};
  return{ty:"ty",id,k:2,f:"v",lab:"動詞の原形を書く",q:v.jp,acc:[w],ph:"原形で入力",ini:w[0],w:v.n||""}}
 const i=+x,fem=Math.random()<.5,P=i===2&&w!=="pleuvoir"?(fem?"elle":"il"):i===5?(fem?"elles":"ils"):L.PRON[i],PJ=P==="elle"?"彼女は":P==="elles"?"彼女たちは":w==="pleuvoir"?"":L.PJP[i],f=v.c[i],alt=v.alt&&v.alt[i]||[],full=L.elide(P,f);
 const subj=L.elide(P,f).endsWith("’"+f)?P[0]+"’":P;
 const why=`${v.w}：${L.PRON.map((p,j)=>v.c[j]?L.elide(p,v.c[j]):0).filter(Boolean).join(" / ")}`+(v.n?`\n${v.n}`:"");
 if(m==="ch")return{ty:"ch",id,k:1,f:"v",lab:"活用を選ぶ",q:subj+(subj.endsWith("’")?"":" ")+"___",fr:1,sub:`${w}（${v.jp}）`,...opts(f,v.c.filter(y=>!alt.includes(y))),w:why,say:full,sayAfter:1};
 if(m==="jf")return{ty:"ty",id,k:2,f:"v",lab:"活用を書く",pre:subj,q:v.jp,sub:`主語：${PJ.replace(/は$/,"")||"なし（非人称の il）"}　動詞：${w}`,acc:[f,...alt],ph:"動詞だけ入力",w:why,say:full};
 return{ty:"ty",id,k:2,f:"v",lab:"活用を書く",pre:subj,q:subj+(subj.endsWith("’")?"":" ")+"___",fr:1,sub:`${w}（${v.jp}）`,acc:[f,...alt],ph:"動詞だけ入力",w:why,say:full}};
// ---- 名詞 ----
const nwhy=n=>`${n.g==="m"?"男性":"女性"}名詞：${n.t==="no"?n.w:n.t==="def"?L.def(n):n.t==="mass"?L.def(n)+" / "+L.part(n):L.indef(n)+" / "+L.def(n)}${n.t||n.np?"":" / 複数 les "+n.pl}`+(n.n?`\n${n.n}`:"");
Q.nwhy=nwhy;
const SYN=[["lieu","endroit"],["travail","boulot"],["faute","erreur"],["an","année"],["rue","route","chemin"],["salle","pièce","chambre"],["homme","mec"],["père","papa"],["mère","maman"],["façon","genre"]];
Q.noun=(id,force)=>{const n=L.N[id.slice(2)],m=force||(ok(id,1)<1?"ch":"ty"),v=L.vow(n.w);
 const near=()=>shuf(N.filter(w=>w!==n.w&&L.N[w].jp!==n.jp&&(seen("n:"+w)||Math.random()<.3))).slice(0,6).map(w=>L.N[w]);
 if(m==="ch"){if(n.t!=="no"&&ok(id,1)%2===0){ // 冠詞を選ぶ
   if(n.t==="def"){if(v)return{ty:"ch",id,k:1,f:"n",lab:"名詞の性を選ぶ",q:L.head(n),fr:1,sub:n.jp,o:["男性名詞","女性名詞"],a:n.g==="m"?0:1,w:nwhy(n),say:L.head(n)};const o=v?["l’","le","la","les"]:["le","la","l’","les"],a=v?0:n.g==="m"?0:1;return{ty:"ch",id,k:1,f:"n",lab:"冠詞を選ぶ（定冠詞）",q:"___ "+n.w,fr:1,sub:n.jp,o,a,w:nwhy(n),say:L.def(n),sayAfter:1}}
   if(n.t==="mass"){const o=["du","de la","de l’"];return{ty:"ch",id,k:1,f:"n",lab:"冠詞を選ぶ（いくらかの量）",q:"___ "+n.w,fr:1,sub:n.jp,o,a:v?2:n.g==="m"?0:1,w:nwhy(n),say:L.part(n),sayAfter:1}}
   return{ty:"ch",id,k:1,f:"n",lab:"冠詞を選ぶ（1つの・ある）",q:"___ "+n.w,fr:1,sub:n.jp,o:["un","une"],a:n.g==="m"?0:1,w:nwhy(n),say:L.indef(n),sayAfter:1}}
  return Math.random()<.5?{ty:"ch",id,k:1,f:"n",lab:"意味を選ぶ",q:L.head(n),fr:1,say:L.head(n),...opts(n.jp,near().map(x=>x.jp)),w:nwhy(n)}
   :{ty:"ch",id,k:1,f:"n",lab:"フランス語を選ぶ",q:n.jp,...opts(L.head(n),near().map(L.head)),frO:1,w:nwhy(n),say:L.head(n),sayAfter:1}}
 const gq={ty:"ch",id,k:1,f:"n",lab:"名詞の性を選ぶ",q:L.head(n),fr:1,sub:n.jp,o:["男性名詞","女性名詞"],a:n.g==="m"?0:1,w:nwhy(n),say:L.head(n)};
 if(n.t==="def"&&v&&Math.random()<.5)return gq;
 let kind=n.t==="no"?["","冠詞なし",[n.w]]:n.t==="def"?["定冠詞をつけて","le・la・l’",[L.def(n)]]:n.t==="mass"?(Math.random()<.6?["「いくらかの」の冠詞をつけて","du・de la・de l’",[L.part(n)]]:["定冠詞をつけて","le・la・l’",[L.def(n)]])
  :pick([["「1つの」の冠詞をつけて","un・une",[L.indef(n)]],["「1つの」の冠詞をつけて","un・une",[L.indef(n)]],...(v?[]:[["定冠詞をつけて","le・la・l’",[L.def(n)]]]),...(n.np||ok(id,2)<1?[]:[["「その」の冠詞（複数）をつけて","les",["les "+n.pl]],["「いくつかの」の冠詞（複数）をつけて","des",["des "+n.pl]]])]);
 return{ty:"ty",id,k:2,f:"n",lab:kind[0]?kind[0]+"書く":"フランス語で書く",q:n.jp,sub:kind[1],acc:kind[2],ph:kind[0]?"冠詞＋名詞":"入力",ini:n.w[0],w:nwhy(n),say:kind[2][0],syn:(SYN.find(s=>s.includes(n.w))||[]).filter(x=>x!==n.w)}};
Q.articles=n=>{const c=N.filter(w=>{const z=L.N[w];return knowN(w)&&!z.np&&!/^(def|no)$/.test(z.t||"")}).map(w=>"n:"+w),d=c.filter(i=>S.item(i)&&S.item(i).d<=S.day());return uniq([...shuf(d).slice(0,Math.ceil(n/2)),...old(c)]).slice(0,n).map(i=>Q.article(i))};
Q.article=id=>{const n=L.N[id.slice(2)],v=L.vow(L.norm(n.w)),k=n.t==="mass"?pick([["いくらかの量",L.part(n),"du・de la・de l’"],["「〜が好き」に続けて",L.def(n),"le・la・l’"]]):pick([["いくつかの（複数）","des "+n.pl,"des"],["その（複数）","les "+n.pl,"les"],["その（単数）",L.def(n),"le・la・l’"],["1つの",L.indef(n),"un・une"],["〜へ（à ＋ その、単数）",v?"à l’"+n.w:n.g==="m"?"au "+n.w:"à la "+n.w,"au・à la・à l’"],["〜から（de ＋ その、単数）",v?"de l’"+n.w:n.g==="m"?"du "+n.w:"de la "+n.w,"du・de la・de l’"],["この（単数）",n.g==="f"?"cette "+n.w:(v?"cet ":"ce ")+n.w,"ce・cet・cette"],["私の（単数）",n.g==="f"&&!v?"ma "+n.w:"mon "+n.w,"mon・ma"]].filter((z,i)=>i<4||i===4&&S.lesson(13)||i===5&&S.lesson(14)||i===6&&S.lesson(17)||i===7&&S.lesson(16)));
 return{ty:"ty",id,k:2,f:"n",lab:"冠詞の使い分け："+k[0],q:n.jp,sub:k[2],acc:[k[1]],ph:"冠詞などをつけて書く",ini:n.w[0],w:nwhy(n),say:k[1]}};
// ---- 文法・文 ----
Q.lesson=id=>FR.lessons.find(l=>l.id===+id);
const ckQ=(l,c)=>{const o=shuf(c.o);return{ty:"ch",id:"g:"+l.id,k:1,f:"g",lab:"理解度チェック",q:c.q,o,a:o.indexOf(c.o[0]),w:c.w,frO:1,tag:l.t}};
const flQ=(l,c)=>{const m=/^(.*?)\s*\(([^)]+)\)$/.exec(c.q);return{ty:"ty",id:"g:"+l.id,k:2,f:"g",lab:"穴埋め",q:m?m[1]:c.q,fr:1,sub:(m?"（"+m[2]+"） ":"")+c.jp,acc:c.a,ph:"空欄の語を入力",w:c.w,tag:l.t,say:c.q.replace(/\s*\([^)]*\)$/,"").replace("___",c.a[0])}};
const cls=(t,s)=>{const n=L.norm(t);const D=[["le","la","les","l'"],["un","une","des"],["du","de la","des","de l'"],["au","à la","aux","à l'"],["ce","cet","cette","ces"],["mon","ma","mes"],["son","sa","ses"],["notre","nos"],["votre","vos"]];
 const d=D.find(x=>x.includes(n));if(d)return d;if(L.forms.has(n)){const f=L.forms.get(n)[0].v;return f.c.filter(Boolean)}if(L.adjs.has(n))return L.adjs.get(n)[0].a.slice(0,4);if(L.nouns.has(n)){const x=L.nouns.get(n)[0].n;return shuf(FR.nouns.filter(y=>y.g===x.g&&!y.t&&y.w!==x.w&&L.vow(y.w)===L.vow(x.w))).slice(0,3).map(y=>L.nouns.get(n)[0].pl?y.pl:y.w)}if(L.inf.has(n))return persons(L.inf.get(n)).map(i=>L.inf.get(n).c[i]);return[]};
const cut=s=>{const m=L.model(s.fr,s.q),c=fr(s.c),re=new RegExp("(^|[\\s’\\-])("+c.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+")(?=[\\s.’\\-]|$)"+(c.endsWith("’")?"|(^|\\s)("+c+")":""),"i"),x=re.exec(m);if(!x)return null;const pre=x[1]??x[3]??"",w=x[2]||x[4],p=x.index+pre.length;return{q:m.slice(0,p)+"___"+m.slice(p+w.length),w}};
Q.level=id=>{const a=ok(id,1),b=ok(id,2);return a<1?1:a<2&&b<1?2:b<1?3:4};
Q.sentence=(id,lv)=>{const s=SB[id];lv=lv||Q.level(id);const m=L.model(s.fr,s.q),base={id,f:"s",jp:s.jp,fr0:s.fr,note:s.n,say:m,L:s.L,lv,sq:s.q};
 if(lv===1||lv===3){const c=cut(s);if(lv===1){const o=opts(c.w,(s.o||cls(s.c,s)).map(x=>/^[A-ZÀ-Þ]/.test(c.w)?x[0].toUpperCase()+x.slice(1):x).map(fr));if(o.o.length>1)return{...base,ty:"ch",k:1,lab:"レベル1 単語選択",q:c.q,fr:1,sub:s.jp,...o,sent:1}}
  const v=L.forms.has(L.norm(s.c))&&!L.nouns.has(L.norm(s.c))?L.links(m).ids.find(x=>x[0]==="v"&&L.V[x.split(":")[1]].c.includes(L.norm(s.c))):0;
  return{...base,ty:"ty",k:2,lab:"レベル3 穴埋め",q:c.q,fr:1,sub:s.jp+(v?`（${v.split(":")[1]}）`:""),acc:[c.w],ph:"空欄の語を入力",sent:1}}
 if(lv===2){const ws=m.replace(/\s?[.?!]$/,"").split(" ").map((w,i)=>i||/^(Paul|Marie|Paris|Tokyo)/.test(w)?w:w[0].toLowerCase()+w.slice(1));let t=shuf(ws);if(t.join()===ws.join()&&ws.length>1)t=[...ws].reverse();return{...base,ty:"or",k:1,lab:"レベル2 並べ替え",t}}
 return{...base,ty:"tr",k:3,lab:"レベル4 フランス語に訳す",acc:[s.fr]}};
Q.guided=g=>({ty:"gd",id:g.id,k:4,f:"s",lab:"レベル5 ヒント付き作文",jp:g.jp,h:g.h,L:g.L,m:g.m[0]});
Q.free=g=>({ty:"fe",id:g.id,k:4,f:"s",lab:"レベル6 自由作文",jp:g.jp,tip:g.tip,L:g.L,m:g.m});
Q.speak=(id,mode)=>{const s=Q.sent(id),m=L.model(s.fr,s.q);mode=mode||(ok(id,1)<1?"read":"say");return{ty:"sp",id,k:mode==="read"?1:3,f:"p",mode,lab:mode==="read"?"音読":"日本語を見て話す",jp:s.jp,fr0:s.fr,m,say:m}};
Q.talk=t=>({ty:"sp",id:t.id,k:4,f:"p",mode:t.k,lab:t.k==="qa"?"質問に答える":"短い自己紹介",jp:t.qj,qs:t.q,ms:t.m.map(fr),say:t.q||t.m[0]});
// 組み合わせ問題：習った動詞・名詞・文法を部品から組み立てる
Q.combo=()=>{const C=FR.combo,kn=a=>a.filter(knowN),J=w=>L.N[w].jp.split(/[・(（]/)[0],c=[];
 const P=[["Je","私"],["Tu","君"],["Il","彼"],["Elle","彼女"],["Nous","私たち"],["Vous","あなた"],["Ils","彼ら"],["Elles","彼女たち"]],ix=[0,1,2,2,3,4,5,5];
 const mk=(w,o,neg,jp,no)=>{const r=rnd(8),[p,pj]=P[r],f=L.V[w].c[ix[r]];const t=neg?`${p} ${L.elide("ne",f)} pas ${o}`:`${L.elide(p,f)} ${o}`;const alt=p==="Vous"?(()=>{const g=L.V[w].c[1];return`|Tu ${neg?L.elide("ne",g)+" pas":g} ${o}`})():"";
  return{ty:"tr",id:"c:"+w,k:3,f:"s",lab:"組み合わせ問題",jp:jp(pj),acc:[t.replace(/’/g,"'"),...(alt?[alt.slice(1).replace(/’/g,"'")]:[])],fr0:t.replace(/’/g,"'"),note:no,say:L.model(t.replace(/’/g,"'")),lv:4,combo:1}};
 const neg=S.lesson(9)&&Math.random()<.45,h=kn(C.have),kk=kn(C.kin),li=kn(C.like);
 if(S.lesson(4)&&vSeen("avoir")){if(h.length)c.push(()=>{const w=pick(h);return mk("avoir",neg?`de {${w}|${L.N[w].pl}}`:L.indef(L.N[w]),neg,p=>`${p}は${J(w)}を${neg?"持っていません":"持っています"}。`,neg?"否定文では un / une が de に変わります。":nwhy(L.N[w]).split("\n")[0])});
  if(kk.length)c.push(()=>{const w=pick(kk);return mk("avoir",neg?`de {${w}|${L.N[w].pl}}`:L.indef(L.N[w]),neg,p=>w==="chien"?`${p}は犬を${neg?"飼っていません":"1匹飼っています"}。`:`${p}には${({frère:"兄弟",sœur:"姉妹",fils:"息子",fille:"娘"})[w]}が${neg?"いません":"1人います"}。`,"家族やペットも avoir で表します。")});
  for(const w of["chercher","acheter"])if(vSeen(w)&&h.length)c.push(()=>{const x=pick(h.filter(y=>y!=="jardin").concat(h[0]));return mk(w,L.indef(L.N[x]),false,p=>`${p}は${J(x)}を1つ${w==="chercher"?"探しています":"買います"}。`,nwhy(L.N[x]).split("\n")[0])})}
 if(S.lesson(7)&&vSeen("aimer")&&li.length)c.push(()=>{const n8=S.lesson(8)&&Math.random()<.45,w=pick(li);return mk("aimer",L.def(L.N[w]).replace("’","'"),n8,p=>`${p}は${J(w)}が好き${n8?"ではありません":"です"}。`,"好みを言うときは、否定文でも定冠詞のままです。")});
 // 動詞22種 × 名詞：「その」は定冠詞でも指示形容詞でも正解
 if(S.lesson(6))for(const[v,vj,ns,d,pt="を"]of C.it){const a=kn(ns);if(!vSeen(v)||!a.length)continue;const mkI=()=>{const w=pick(a),n=L.N[w],n8=S.lesson(8)&&(d||S.lesson(9))&&Math.random()<.35;const J2=vj.replace(/（.*）$/,""),nj=J2.endsWith("ています")?J2.slice(0,-2)+"いません":J2.endsWith("ます")?J2.slice(0,-2)+"ません":J2;
   const q=mk(v,d?L.def(n).replace("’","'"):n8?`${L.vow(w)?"d'":"de "}${w}`:L.indef(n),n8,p=>`${p}は${d?"その":""}${J(w)}${pt}${d?"":"1つ"}${n8?nj:J2}。`,nwhy(n).split("\n")[0]);if(!d)q.jp=q.jp.replace("1つ",n8?"":({livre:"1冊",journal:"1部",message:"1通",voiture:"1台",chien:"1匹",maison:"1軒",carte:"1枚",téléphone:"1台"})[w]||"1つ");return q};
  c.push(mkI,mkI)}
 return c.length?pick(c)():null};
Q.byId=(id,lv)=>id[0]==="v"?Q.verb(id):id[0]==="n"?Q.noun(id):id[0]==="g"?Q.gram(id):id[0]==="s"?Q.sentence(id,lv):id[0]==="p"?Q.speak(id):id[0]==="t"?Q.talk(FR.talk.find(t=>t.id===id)):null;
Q.gram=id=>{const l=Q.lesson(id.slice(2)),a=ok(id,1),b=ok(id,2);const r=Math.random();if(a<2||r<.08)return ckQ(l,pick(l.ck));if(b<2||r<.16)return flQ(l,pick(l.fl));const all=sents.filter(s=>s.L===l.id),rd=all.filter(ready),s=old((rd.length?rd:all).map(s=>s.id))[0];return{...Q.sentence(s,Math.max(3,Q.level(s))),gid:id}};
// ---- 進み具合とバランス ----
// 3か月プラン：90日で今の単語を仕上げる。新しい項目は最初の60日で出し切り、残りは仕上げに使う
Q.DAYS=90;const INTRO=60;
Q.dayNo=()=>{const st=S.get().set;if(!st.start){st.start=S.day();S.dirty()}return Math.max(1,S.day()-st.start+1)};
const newToday=f=>Object.entries(S.get().items).filter(([i,x])=>x.f===S.day()&&(f==="v"?i[0]==="v"&&i.endsWith(":m"):i[0]===f)).length;
// 今日これから追加する新しい項目の数（休んだ日があれば、残り日数に合わせて増える）
Q.quota=f=>{const left=Math.max(1,INTRO-Q.dayNo()+1),done=newToday(f);
 if(f==="g"){const want=Math.ceil(FR.lessons.length*Math.min(1,Q.dayNo()/44));return done||S.lessons().length>=want?0:1}
 if(f==="n"&&Q.tango())return 0;if(Q.due("v").length+Q.due("n").length>200)return 0;
 const rest=(f==="v"?V.filter(w=>!vSeen(w)):N.filter(w=>!seen("n:"+w))).length;
 return Math.max(0,Math.min(f==="v"?4:10,Math.ceil((rest+done)/left))-done)};
Q.canNew=f=>Q.quota(f)>0;
// 仕上がり：全活用・性別・文法を、日をあけて自分で書けた項目
Q.goal=()=>{const all=[...V.flatMap(Q.verbIds),...N.map(w=>"n:"+w),...FR.lessons.map(l=>"g:"+l.id)].filter(i=>!Q.skip(i));return[all.filter(i=>S.has(S.item(i),2)).length,all.length]};
Q.nextLesson=()=>FR.lessons.find(l=>!S.lesson(l.id));
Q.unitOf=f=>{const U=f==="v"?FR.verbUnits:FR.nounUnits,i=U.findIndex(u=>u.w.some(w=>f==="v"?!vSeen(w):!seen("n:"+w)));return i<0?U.length-1:i};
// 1日の量（分）。v,n,s,r=各分野の出題数の目安、nv,nn=新しい動詞・名詞の数、sp=発話の数
const SIZE={s:10,r:18,sp:2};
Q.size=()=>SIZE;
const doneToday=id=>{const i=S.item(id);return i&&S.day(i.t)===S.day()&&i.d>S.day()};
Q.newVerb=w=>{const ids=Q.verbIds(w),p=shuf(ids.slice(1));return[{ty:"iv",f:"v",w,ids},...(Q.skip(ids[0])&&Q.tango()[w]!==undefined?[]:[Q.verb(ids[0],"ch")]),...p.slice(0,3).map(i=>Q.verb(i,"ch")),...shuf(p).map(i=>Q.verb(i,"ty"))]};
Q.newNouns=ws=>{const o=[];for(let i=0;i<ws.length;i+=3){const g=ws.slice(i,i+3);g.forEach(w=>o.push({ty:"in",f:"n",w,ids:["n:"+w]}));shuf(g).forEach(w=>o.push(Q.noun("n:"+w,"ch")))}shuf(ws).forEach(w=>o.push(Q.noun("n:"+w,"ty")));return o};
const fill=(f,n,has)=>{const P=i=>S.has(S.item(i),2)?1:0,ids=Object.keys(S.get().items).filter(id=>id[0]===f&&!Q.skip(id)&&!has.has(id)&&S.day(S.item(id).t)<S.day()).sort((a,b)=>P(a)-P(b)||S.keep(S.item(a))-S.keep(S.item(b))||S.item(a).s-S.item(b).s);return shuf(ids.slice(0,Math.ceil(n*1.5))).slice(0,n)};
Q.build=(f,o={})=>{const z=Q.size();
 if(f==="n"&&Q.tango())return Q.articles(8);
 if(f==="v"||f==="n"){const due=Q.due(f).slice(0,f==="v"?90:60),has=new Set(due),out=due.map(i=>Q.byId(i)),k=Q.quota(f);
  const nw=(f==="v"?V:N).filter(w=>f==="v"?!vSeen(w):!seen("n:"+w)).slice(0,k);
  if(nw.length){if(f==="v")nw.forEach(w=>out.push(...Q.newVerb(w,14)));else out.push(...Q.newNouns(nw))}
  const min=f==="v"?20:16;if(out.length<min)out.push(...fill(f,min-out.length,has).map(i=>Q.byId(i)));
  if(!out.length)out.push(...shuf(Object.keys(S.get().items).filter(i=>i[0]===f)).slice(0,12).map(i=>Q.byId(i)));return out}
 if(f==="g"){const l=Q.nextLesson();if(l&&Q.canNew("g"))return Q.lessonRun(l.id);
  const d=S.due("g"),r=uniq([...d,...fill("g",10,new Set(d))]);if(!r.length)r.push(...S.lessons().slice(-3).map(l=>"g:"+l.id));return r.slice(0,12).map(i=>Q.gram(i))}
 if(f==="s"){const n=o.n||z.s,ls=S.lessons().length,can=sents.filter(ready),cs=new Set(can.map(s=>s.id)),due=S.due("s").filter(i=>SB[i]).slice(0,Math.ceil(n/2));
  // 新しい文は、まだ文で使っていない単語が入っているものから。1日の数は、残りの文と日数から決める
  const used={};can.forEach(s=>{if(seen(s.id))s.w.forEach(w=>used[w]=(used[w]||0)+1)});
  const nx=shuf(can.filter(s=>!seen(s.id))).sort((a,b)=>Math.min(9,...a.w.map(w=>used[w]||0))-Math.min(9,...b.w.map(w=>used[w]||0))||a.L-b.L).map(s=>s.id),rest=sents.length-sents.filter(s=>seen(s.id)).length;
  const nw=nx.slice(0,Math.max(n-due.length,Math.min(8,Math.ceil(rest/Math.max(20,Q.DAYS-Q.dayNo()+1)))));
  let ids=uniq([...due,...nw,...old(sents.filter(s=>S.lesson(s.L)&&!doneToday(s.id)).map(s=>s.id))]).slice(0,Math.max(n,due.length+nw.length)),out=ids.map(i=>Q.sentence(i));
  // 新しい文は、選択のあと、少し間をあけて自分で書く
  nw.slice(0,2).forEach(i=>out.push(Q.sentence(i,3)));
  // 毎日1題は自分の文を書く：ヒント付き作文と自由作文を交互に。しばらく書いていない題から
  const G=FR.guided.filter(g=>S.lesson(g.L)),F=FR.free.filter(g=>S.lesson(g.L)),pk=a=>{const i=old(a.map(g=>g.id))[0];return a.find(g=>g.id===i)};
  if(F.length&&S.day()%2)out.push(Q.free(pk(F)));else if(G.length)out.push(Q.guided(pk(G)));
  // 話す：文の発話と、質疑応答を毎日1題
  const T=FR.talk.filter(t=>S.lesson(t.L));if(ls>=3)out.push(...Q.speakSet(z.sp));if(T.length)out.push(Q.talk(pk(T)));return out}
 if(f==="r"){const n=o.n||z.r,due=mix((()=>{let p=0,s=0;return Q.due().filter(i=>i[0]==="p"?p++<2:i[0]==="s"?s++<10:true)})()).slice(0,30); // 文と発話は1日の数を決め、残りは翌日以降に回す（忘れかけの順）
 let ids=[...due];if(ids.length<n)ids.push(...Q.weak().filter(i=>!ids.includes(i)).slice(0,n-ids.length));
  const out=ids.map(i=>Q.byId(i)).filter(Boolean);const cb=Math.max(n>=12?4:1,Math.min(8,n-out.length));for(let i=0;i<cb;i++){const c=Q.combo();if(c&&!out.some(x=>x.jp===c.jp))out.push(c)}
  if(out.length<n){const has=new Set(ids);(Q.tango()?["v"]:["v","n"]).forEach(k=>out.push(...fill(k,Math.ceil((n-out.length)/2),has).map(i=>ok(i,1)?(k==="v"?Q.verb(i,"ty"):Q.noun(i,"ty")):Q.byId(i))))}return out}};
const mix=ids=>{const g={};ids.forEach(i=>(g[S.field(i)]||(g[S.field(i)]=[])).push(i));const o=[];while(Object.values(g).some(a=>a.length))for(const k of["v","n","g","s","p"])if(g[k]&&g[k].length)o.push(g[k].shift());return o};
Q.lessonRun=id=>{const l=Q.lesson(id),out=l.p.map((_,i)=>({ty:"rd",f:"g",L:id,pg:i}));out.push({ty:"rd",f:"g",L:id,pg:9,ids:["g:"+id]});
 out.push(...l.ck.map(c=>ckQ(l,c)),...l.fl.map(c=>flQ(l,c)));const s=sents.filter(s=>s.L===l.id);out.push(Q.sentence(s[0].id,2),Q.sentence(s[0].id,4),{...Q.sentence(s[1].id,4),show:1});
 const pv=old(sents.filter(x=>x.L<l.id&&ready(x)).map(x=>x.id))[0];if(pv)out.push({...Q.sentence(pv,4),lab:"応用：これまでの文法"});return out};
Q.speakSet=n=>{const pool=sents.filter(ready).map(s=>"p:"+s.id.slice(2)),d=S.due("p").filter(i=>i[0]==="p"),nw=pool.filter(i=>!seen(i));return uniq([...d.slice(0,1),...shuf(nw),...old(pool)]).slice(0,n).map(i=>Q.speak(i))};
Q.weakSet=(n=10)=>{const w=Q.weak().slice(0,n);return shuf(w).map(i=>Q.byId(i)).filter(Boolean)};
Q.comboSet=(n=6)=>{const o=[];for(let i=0;i<n*5&&o.length<n;i++){const c=Q.combo();if(c&&!o.some(x=>x.jp===c.jp))o.push(c)}return o};
Q.levelSet=(lv,n=6)=>{if(lv===5)return FR.guided.filter(g=>S.lesson(g.L)).map(Q.guided);if(lv===6)return FR.free.filter(g=>S.lesson(g.L)).map(Q.free);
 const rp=sents.filter(ready),p=rp.length>=n?rp:sents.filter(s=>S.lesson(s.L));return shuf(p).sort((a,b)=>(doneToday(a.id)?1:0)-(doneToday(b.id)?1:0)||Math.abs(Q.level(a.id)-lv)-Math.abs(Q.level(b.id)-lv)).slice(0,n).map(s=>Q.sentence(s.id,lv))};
Q.plan=()=>{const D=S.get(),t=S.day();if(!D.plan||D.plan.day!==t){D.plan={day:t,done:{}};S.dirty()}return D.plan};
Q.ORDER=()=>["v","n","g","s","r"];
// ---- 結果の記録 ----
Q.save=(q,res,ms,o={})=>{ // o:{tags,user,near,again,text}
 S.log(q.f,res,ms,res===1?[]:o.tags||[]);
 if(!q.combo&&!o.unsure)S.record(q.id,q.k,res,o.again&&res>0&&S.item(q.id)&&S.item(q.id).d>S.day());
 if(q.gid&&!o.unsure)S.record(q.gid,q.k,res);
 if(q.id[0]==="s"&&q.k===3&&S.item("g:"+q.L)&&!q.gid&&!o.unsure)S.record("g:"+q.L,3,res,1);
 if(q.k===4&&q.f==="s"&&S.item("g:"+q.L)&&res)S.record("g:"+q.L,4,res,1);
 const tx=o.text||(q.fr0?L.model(q.fr0):"");
 if(res===1&&!o.again&&q.k>=3&&tx&&q.f!=="p")L.links(tx).ids.forEach(i=>{if(S.item(i))S.record(i,q.k,1,1)});
 if(res<1&&o.user!==undefined&&q.f!=="p")S.addMiss({f:q.f,id:q.id,q:q.jp||(q.sub?q.q+"　"+q.sub:q.q),u:String(o.user).slice(0,200),a:o.near||"",r:res,w:o.why||""})};
}
