// フランス語の正規化・辞書・採点・文法チェック（画面には依存しない）
{
const L=FR.lang={};
const VOW=/^[aeiouyàâäéèêëîïôöùûüœæ]/, MUTE=new Set(["habiter","homme","hommes","hôtel","hôtels","heure","heures","hiver","habite","habites","habitons","habitez","habitent","histoire","huile"]);
const vow=L.vow=w=>!!w&&(VOW.test(w)||MUTE.has(w))&&!/^(onze|oui|yaourt)/.test(w);
L.PRON=["je","tu","il","nous","vous","ils"];
L.PJP=["私は","君（tu）は","彼は","私たちは","あなた（vous）は","彼らは"];
L.strip=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe").replace(/ç/g,"c");
L.norm=s=>s.toLowerCase().normalize("NFC").replace(/[’‘`´ʼ′]/g,"'").replace(/oe(?=ur|uf|il)/g,"œ").replace(/[.,!?;:«»"“”…()。、？！]/g," ").replace(/\s*'\s*/g,"'").replace(/[-‐–]/g,"-").replace(/\s+/g," ").trim();
L.tokens=s=>L.norm(s).replace(/aujourd'hui/g,"aujourd_hui").replace(/-/g," -").replace(/'/g,"' ").split(" ").filter(x=>x&&x!=="-").map(x=>{const hy=x[0]==="-";return{t:(hy?x.slice(1):x).replace("_","'"),hy}});
const key=s=>L.tokens(s).map(x=>x.t).join(" ");
L.expand=t=>{const m=/\{([^{}]*)\}/.exec(t);if(!m)return[t.replace(/\s+/g," ").trim()];return m[1].split("|").flatMap(a=>L.expand(t.slice(0,m.index)+a+t.slice(m.index+m[0].length)))};
L.model=(t,q)=>{let s=L.expand(t)[0].replace(/'/g,"’");s=s[0].toUpperCase()+s.slice(1);return s+(q?" ?":/[.!?]$/.test(s)?"":".")};
L.elide=(p,w)=>/^(je|le|la|ne|de|que|ce|me|te|se)$/i.test(p)&&vow(L.norm(w).split(/[ '-]/)[0])?p.slice(0,-1)+"’"+w:p+" "+w;
// 索引
const forms=L.forms=new Map(),nouns=L.nouns=new Map(),adjs=L.adjs=new Map(),inf=L.inf=new Map();
const push=(m,k,v)=>{k=L.norm(k);(m.get(k)||m.set(k,[]).get(k)).push(v)};
const order=FR.verbUnits.flatMap(u=>u.w);L.V={};L.N={};
FR.verbs.forEach(v=>L.V[v.w]=v);FR.nouns.forEach(n=>L.N[n.w]=n);
order.forEach(w=>{const v=L.V[w];inf.set(w,v);v.c.forEach((f,i)=>{if(!f)return;[f,...(v.alt&&v.alt[i]||[])].forEach(x=>push(forms,x,{v,i}))})});
FR.nouns.forEach(n=>{push(nouns,n.w,{n,pl:0});if(n.pl!==n.w)push(nouns,n.pl,{n,pl:1});else nouns.get(L.norm(n.w))[0].inv=1});
FR.adjs.forEach(a=>a.slice(0,4).forEach((f,i)=>push(adjs,f,{a,i})));
const FN=new Set("je j' tu il elle on nous vous ils elles ne n' pas plus jamais rien le la l' les un une des du de d' au aux à ce c' cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos leur leurs me m' te t' se s' y en qu' est-ce moi toi lui eux ça t puis si par plaît".split(" "));
L.known=t=>FN.has(t)||forms.has(t)||nouns.has(t)||adjs.has(t)||inf.has(t)||t in FR.gloss||/^\d+h?\d*$/.test(t);
L.artIndef=n=>n.g==="m"?"un":"une";
L.def=n=>vow(L.norm(n.w))?"l’"+n.w:(n.g==="m"?"le ":"la ")+n.w;
L.indef=n=>L.artIndef(n)+" "+n.w;
L.part=n=>vow(L.norm(n.w))?"de l’"+n.w:(n.g==="m"?"du ":"de la ")+n.w;
L.head=n=>n.t==="no"?n.w:L.def(n);
L.pform=(v,i,fem)=>{const p=fem&&i===2?"elle":fem&&i===5?"elles":L.PRON[i];return L.elide(p,v.c[i])};
// 整列（編集距離）
function align(u,m){const n=u.length,k=m.length,D=Array.from({length:n+1},(_,i)=>Array.from({length:k+1},(_,j)=>i&&j?0:i+j));
 const c=(a,b)=>a===b?0:L.strip(a)===L.strip(b)?.3:kin(a,b)?.7:forms.has(a)&&forms.has(b)?1.1:lev(a,b)<=Math.max(1,b.length/3|0)?.8:1.6;
 for(let i=1;i<=n;i++)for(let j=1;j<=k;j++)D[i][j]=Math.min(D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+c(u[i-1],m[j-1]));
 const o=[];let i=n,j=k;while(i||j){if(i&&j&&Math.abs(D[i][j]-D[i-1][j-1]-c(u[i-1],m[j-1]))<1e-9){o.unshift({u:u[i-1],m:m[j-1],j:j-1,i:i-1,k:u[i-1]===m[j-1]?"eq":"sub"});i--;j--}else if(i&&Math.abs(D[i][j]-D[i-1][j]-1)<1e-9){o.unshift({u:u[i-1],i:i-1,k:"ins",j});i--}else{o.unshift({m:m[j-1],j:j-1,k:"del"});j--}}
 return{o,d:D[n][k]}}
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
L.lev=lev;
const DET=[["le","la","l'","les"],["un","une","des"],["du","de","d'"],["au","aux","à"],["ce","cet","cette","ces"],["mon","ma","mes","ton","ta","tes","son","sa","ses","notre","nos","votre","vos","leur","leurs"]],ALLD=new Set(DET.flat());
const EL={je:"j'",le:"l'",la:"l'",ne:"n'",de:"d'",que:"qu'",ce:"c'",me:"m'",te:"t'",se:"s'"};
const shareV=(a,b)=>{for(const x of forms.get(a)||[])for(const y of forms.get(b)||[])if(x.v===y.v)return{v:y.v,x,y};if(inf.has(a))for(const y of forms.get(b)||[])if(y.v===inf.get(a))return{v:y.v,inf:1,y};if(inf.has(b))for(const x of forms.get(a)||[])if(x.v===inf.get(b))return{v:x.v,x,toInf:1};return null};
const shareA=(a,b)=>{for(const x of adjs.get(a)||[])for(const y of adjs.get(b)||[])if(x.a===y.a)return y;return null};
const shareN=(a,b)=>{for(const x of nouns.get(a)||[])for(const y of nouns.get(b)||[])if(x.n===y.n&&x.pl!==y.pl)return y;return null};
const kin=(a,b)=>EL[a]===b||EL[b]===a||(ALLD.has(a)&&ALLD.has(b))||!!shareV(a,b)||!!shareA(a,b)||!!shareN(a,b);
const subj=(T,j)=>{for(let q=j-1;q>=0&&q>=j-4;q--){const i=pi(T[q]);if(i>=0)return T[q]}return null};
const pi=t=>({je:0,"j'":0,tu:1,il:2,elle:2,on:2,"c'":2,ce:2,nous:3,vous:4,ils:5,elles:5})[t]??-1;
const nextN=(T,j)=>{for(let q=j+1;q<T.length&&q<=j+2;q++){const h=nouns.get(T[q]);if(h)return h[0]}return null};
const GN={m:"男性",f:"女性"},AN=["男性・単数","女性・単数","男性・複数","女性・複数"];
const say=s=>s.replace(/'/g,"’");
function why(op,U,M){const{u,m,k,j}=op;
 if(k==="sub"){const un=U[op.i+1];
  if((EL[u]===m||EL[m]===u)&&un&&(EL[u]===m)!==vow(un))return null;
  if(EL[u]===m)return["elision",`母音（または発音しない h）の前なので「${u}」は「${say(m)}」に縮みます。`];
  if(EL[m]===u)return["elision",`次の語は子音で始まるので「${say(u)}」ではなく「${m}」です。`];
  if(L.strip(u)===L.strip(m)){const x={a:"a は avoir の活用、à は「〜に」の前置詞です。",ou:"où は「どこ」、ou は「または」です。",la:"là は「そこ」、la は冠詞です。"}[L.strip(m)];return["accent",`アクセント記号：「${u}」→「${say(m)}」。${x||""}`]}
  if(ALLD.has(u)&&ALLD.has(m)){const h=nextN(M,j);
   if((m==="de"||m==="d'")&&M.slice(0,j).includes("pas"))return["neg",`否定文では un・une・des・du・de la が「${say(m)}」に変わります。`];
   if((u==="de"||u==="à")&&/^(du|des|au|aux)$/.test(m))return["contract",`「${u} ＋ ${m==="du"||m==="au"?"le":"les"}」は「${m}」に縮みます。`];
   if(h){const N=h.n,f=h.pl?"複数形":`${GN[N.g]}名詞`;
    if(m==="l'")return["article",`${N.w} は母音の音で始まるので l’ を使います。`];
    if(m==="cet")return["article",`${N.w} は母音の音で始まる男性名詞なので cet です。`];
    if(/^(mon|ton|son)$/.test(m)&&N.g==="f"&&!h.pl)return["article",`${N.w} は女性名詞ですが母音で始まるので「${m}」を使います。`];
    const same=DET.find(d=>d.includes(m)&&d.includes(u));
    return["article",same?`${say(M[j+1]===L.norm(N.w)||M[j+1]===L.norm(N.pl)?M[j+1]:N.w)} は${f}なので「${say(m)}」です。`:`ここは「${say(m)}」を使います（${N.w}：${GN[N.g]}名詞）。冠詞の種類の使い分けを確認しましょう。`]}
   return["article",`ここは「${say(m)}」を使います。`]}
  const v=shareV(u,m);
  if(v){if(v.toInf)return["conj",`ここは活用させず、原形の ${m} を使います。`];const s=subj(M,j);return["conj",v.inf?`動詞は原形のままにせず活用します：${v.v.w} → ${m}。`:s&&pi(s)>=0?`主語が ${say(s)} のとき、${v.v.w} は「${m}」になります。`:`${v.v.w} の活用形は、ここでは「${m}」です。`]}
  const a=shareA(u,m);if(a)return["agree",`説明する相手（主語や名詞）が${AN[a.i]}なので、形容詞は「${m}」になります。`];
  const n=shareN(u,m);if(n)return["agree",n.pl?`複数なので「${m}」です。`:`単数なので「${m}」です。`];
  if(lev(u,m)<=Math.max(1,m.length/3|0)&&!L.known(u))return["spell",`つづり：「${say(u)}」→「${say(m)}」。`];
  const mv=(forms.get(m)||[])[0],mn=(nouns.get(m)||[])[0];
  return["word",`ここは「${say(m)}」${mv?`（${mv.v.w}：${mv.v.jp}）`:mn?`（${mn.n.jp}）`:FR.gloss[m]?`（${FR.gloss[m]}）`:""}を使います。`]}
 if(k==="del"){
  if(m==="ne"||m==="n'"||m==="pas")return["neg",`否定は動詞を ne と pas ではさみます。「${say(m)}」が抜けています。`];
  if(ALLD.has(m)&&nextN(M,j)&&!/^(de|d'|à)$/.test(m))return["article",`名詞の前の「${say(m)}」が抜けています。フランス語の名詞には、ふつう冠詞などが必要です。`];
  if(pi(m)>=0)return["word",`主語「${say(m)}」が抜けています。フランス語では主語を省略しません。`];
  if(forms.has(m))return["conj",`動詞「${m}」が抜けています。`];
  return["word",`「${say(m)}」が抜けています。`]}
 if(ALLD.has(u)&&/étudiant|japonais|français/.test(M.join(" ")))return["article",`身分・国籍・言語の前には、ここでは「${say(u)}」をつけません。`];
 return["word",`「${say(u)}」は、ここでは不要です。`]}
// どの文でも成り立つ言い換えを、正解に加える（jp は問題の日本語）
const TIME="(?:demain|aujourd'hui|maintenant|bientôt|midi|à midi|à \\S+ heures|(?:le |ce )?(?:matin|soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|cette semaine|en (?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|été|automne|hiver)|au printemps)";
const TA=new RegExp("^("+TIME+") (.+)$","i"),TZ=new RegExp("^(.+?) ("+TIME+")$","i"),VIT={habite:"vit",habites:"vis",habitons:"vivons",habitez:"vivez",habitent:"vivent"};
L.vary=(list,jp="")=>{const out=new Set(list.map(a=>L.norm(a))),add=f=>{for(const a of[...out])if(out.size<600)for(const b of[].concat(f(a)||[]))if(b)out.add(b)};
 add(a=>/\bhabit(e|es|ons|ez|ent)\b/.test(a)?a.replace(/\b(j'|n')?(habit(?:e|es|ons|ez|ent))\b/g,(m,p,w)=>p==="j'"?"je vis":(p==="n'"?"ne ":"")+(/^je /.test(a)&&w==="habite"?"vis":VIT[w])):0);
 add(a=>{const m=/^nous (ne |n')?(\S+)(.*)$/.exec(a),f=m&&(forms.get(m[2])||[]).find(z=>z.i===3);if(!f||/\b(notre|nos)\b/.test(a))return 0;const v=f.v.c[2];return`on ${m[1]?vow(v)?"n'":"ne ":""}${v}${m[3]}`});
 if(/その|それらの|あの/.test(jp))add(a=>a.split(" ").map((w,i,t)=>{const n=(nouns.get(t[i+1])||[])[0]||(adjs.has(t[i+1])&&(nouns.get(t[i+2])||[])[0]);if(!n)return 0;const c={le:"ce",la:"cette",les:"ces",ce:"le",cette:"la",ces:"les"}[w];return c?[...t.slice(0,i),(c==="le"||c==="la")&&vow(t[i+1])?0:c,...t.slice(i+1)].includes(0)?0:[...t.slice(0,i),c,...t.slice(i+1)].join(" "):0}));
 add(a=>/^(?!c'est|ce|je|tu|nous|vous)\S.* (est|sont) (dans|sur|sous|devant|derrière|à) /.test(a)&&!/^(il|elle|ils|elles) /.test(a)?a.replace(/ est (?=dans|sur|sous|devant|derrière|à )/," se trouve ").replace(/ sont (?=dans|sur|sous|devant|derrière|à )/," se trouvent "):0);
 if(/^これは/.test(jp))add(a=>/^c'est (un|une|le|la|l'|mon|ma|ton|ta|son|sa|notre|votre|leur)/.test(a)?a.replace(/^c'est /,"voici "):0);
 add(a=>/ bientôt \S+(er|ir|re|oir)$/.test(a)?a.replace(/ bientôt (\S+)$/," $1 bientôt"):0);add(a=>{const m=TA.exec(a);return m?`${m[2]} ${m[1]}`:0});add(a=>{const m=TZ.exec(a);return m&&!/^(c'est|il est|nous sommes|on est)/.test(a)?`${m[2]} ${m[1]}`:0});
 add(a=>/ heures?\b/.test(a)?a.replace(/(\S+) heures?\b/,(m,n)=>{const d={une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11}[n]||(/^\d+$/.test(n)?n:0);return d?`${d}h`:m}):0);
 return[...out]};
// 採点。res: ok / accent / ng
L.grade=(user,list,o={})=>{
 const acc=list.flatMap(L.expand),uk=key(user);
 const raw=acc.find(a=>key(a)===uk)||(o.jp&&L.vary(acc,o.jp).find(a=>key(a)===uk)&&user.trim());
 if(raw)return{res:"ok",near:raw,ops:[],why:[]};
 const U=L.tokens(user).map(x=>x.t);let best=null;
 for(const a of acc){const M=L.tokens(a).map(x=>x.t),r=align(U,M);if(!best||r.d<best.d-1e-9)best={...r,a,M}}
 const ops=best.o,W=[];
 const acOnly=acc.find(a=>L.strip(key(a))===L.strip(uk));
 const ct=[["à","le","au"],["de","le","du"],["à","les","aux"],["de","les","des"]].find(c=>best.M.includes(c[2])&&U.some((x,i)=>x===c[0]&&U[i+1]===c[1]));
 if(ct)W.push(["contract",`「${ct[0]} ${ct[1]}」は必ず「${ct[2]}」に縮みます。`]);
 else if(!acOnly&&U.length===best.M.length&&U.length>1&&[...U].sort().join()===[...best.M].sort().join())W.push(["order","使う語は合っています。語順を確認しましょう。"]);
 else{const seen=new Set();for(const op of ops)if(op.k!=="eq"){const w=why(op,U,best.M);if(w&&!seen.has(w[1])){seen.add(w[1]);W.push(w)}}}
 const lt=o.jp&&!acOnly&&W.length&&W.every(w=>w[0]==="word"&&!/抜けています/.test(w[1]))?L.lint(user):null;
 return{res:acOnly&&!o.strict?"accent":"ng",near:best.a,ops,why:W.slice(0,5),unsure:!!lt&&!lt.err.length&&!lt.unk.length}};
const HUM=new Set("père mère frère sœur ami fille garçon homme femme parent fils mari bébé grand-père grand-mère oncle tante cousin maman papa monsieur madame mec dieu".split(" "));
const SETN=/^(peur|besoin|raison|confiance|attention|midi|chaud|froid|mal)$/,NEEDDET=new Set(["avoir","manger","boire","acheter","vouloir","chercher","aimer","prendre","voir","regarder","porter","laver","préférer"]),MOD=new Set(["aller","vouloir","pouvoir","devoir"]);
const bare=(t,T,i)=>{const h=nouns.get(t[i]);return h&&!forms.has(t[i])&&!inf.has(t[i])&&!adjs.has(t[i])&&!h[0].n.t?.match?.(/^(def|no)$/)&&!(T[i]&&T[i].hy)?h[0]:null};
// 主語が名詞の文、述語の形容詞、冠詞の抜け、「助動詞＋原形」、名詞の後ろの形容詞
function lintMore(t,T,i,add){const w=t[i],pv=t[i-1],nx=t[i+1];
 // [限定詞] 名詞 (形容詞) 動詞
 let sj=null,q=0;
 if(ALLD.has(w)&&!/^(à|de|d'|du|au|aux)$/.test(w)&&(i===0||/^(mais|que|qu'|demain|aujourd'hui|maintenant)$/.test(pv))){let j=i+1;if(adjs.has(t[j])&&nouns.has(t[j+1])&&!T[j+1].hy)j++;let h=T[i+2]&&T[i+2].hy?nouns.get("grand-"+t[i+2]):nouns.get(t[j]);if(h&&T[i+2]&&T[i+2].hy)j=i+2;
  if(h){q=j+1;if(adjs.has(t[q])&&t[q+1]&&!nouns.has(t[q+1])&&!nouns.has(t[q])&&(forms.has(t[q+1])||/^n/.test(t[q+1])))q++;const pl=/^(les|des|ces|mes|tes|ses|nos|vos|leurs)$/.test(w);sj={p:pl?5:2,g:h[0].n.g,pl,nm:`${say(t.slice(i,j+1).join(" ")).replace("’ ","’")}`}}}
 else if(/^(paul|marie)$/.test(w)&&(i===0||/^(mais|que|qu'|est-ce)$/.test(pv))){if(nx==="et"&&/^(paul|marie)$/.test(t[i+2]||"")){q=i+3;sj={p:5,g:"m",pl:true,nm:"Paul et Marie"}}else if(nx!=="et"){q=i+1;sj={p:2,g:w==="paul"?"m":"f",pl:false,nm:w[0].toUpperCase()+w.slice(1)}}}
 else if(/^(il|elle|ils|elles)$/.test(w)&&!T[i].hy){q=i+1;sj={g:/^e/.test(w)?"f":"m",pl:/s$/.test(w),nm:w}}
 if(sj){while(/^(ne|n'|me|m'|te|t'|se|s')$/.test(t[q]||""))q++;const f=forms.get(t[q]);
  if(sj.p&&f&&t[q-1]!=="et"&&t[q]!=="et"&&!(T[q]&&T[q].hy)&&!f.some(z=>z.i===sj.p)&&f[0].v.c[sj.p]&&!nouns.has(t[q]))add("conj",`「${sj.nm} … ${t[q]}」：主語が ${sj.nm} なので、${f[0].v.w} は「${f[0].v.c[sj.p]}」です。`);
  if(f&&f.some(z=>z.v.w==="être")){let j=q+1;while(/^(pas|très|aussi|toujours|souvent|bien|maintenant)$/.test(t[j]||""))j++;const a=adjs.get(t[j]),ix=(sj.pl?2:0)+(sj.g==="f"?1:0);
   if(a&&!a.some(z=>z.i===ix)&&!nouns.has(t[j+1]))add("agree",`「${t[j]}」：説明する相手（${sj.nm}）に合わせて「${a[0].a[ix]}」にします。`)}}
 const fs=forms.get(w)||[],isV=fs.length&&!(pv&&ALLD.has(pv)&&pv!=="à"&&nouns.has(w))&&!(pv&&/^(le|la|les|un|une)$/.test(pv));
 if(isV){let j=i+1;while(/^(pas|plus|jamais|bien|beaucoup|aussi|toujours|souvent)$/.test(t[j]||""))j++;
  if(fs.some(z=>MOD.has(z.v.w))&&!T[j]?.hy){const g=forms.get(t[j]);if(g&&!inf.has(t[j])&&!nouns.has(t[j])&&!adjs.has(t[j])&&!T[j+1]?.hy)add("conj",`「${w} ${t[j]}」：${fs[0].v.w} の後ろの動詞は原形の「${g[0].v.w}」にします。`)}
  const n=t[j]&&!T[j].hy&&!/^(beaucoup)$/.test(t[j-1])?bare(t,T,j):null;
  if(n&&!SETN.test(t[j])&&(fs.some(z=>z.v.w==="être")&&!HUM.has(n.n.w)||fs.some(z=>NEEDDET.has(z.v.w))))add("article",`「${w} ${t[j]}」：名詞 ${t[j]} の前に冠詞などが必要です（例：${n.pl?"des "+n.n.pl:say(n.n.t==="mass"?L.part(n.n):L.indef(n.n))}）。`)}
 // 限定詞＋名詞＋形容詞
 const h=nouns.get(w);if(h&&pv&&ALLD.has(pv)&&adjs.has(nx)&&!nouns.has(t[i+2])&&!nouns.has(nx)&&!T[i+1].hy&&!(T[i].hy)){const pl=h[0].inv?/s$/.test(pv):!!h[0].pl,ix=(pl?2:0)+(h[0].n.g==="f"?1:0),a=adjs.get(nx);if(!a.some(z=>z.i===ix))add("agree",`「${w} ${nx}」：${h[0].n.w} は${GN[h[0].n.g]}名詞${pl?"の複数":""}なので「${a[0].a[ix]}」にします。`)}}
// 自由な文の機械チェック（確実に言える誤りだけを指摘する）
L.lint=text=>{const out=[],unk=[];const add=(t,m)=>{if(!out.some(x=>x[1]===m))out.push([t,m])};
 for(const sent of text.split(/[.!?\n。？！]+/)){const T=L.tokens(sent),t=T.map(x=>x.t);if(!t.length)continue;let verb=0;
  if(/(^| )(\S+) \2 \2( |$)/.test(t.join(" ")))add("word",`「${sent.trim()}」は文として読み取れません。`);
  t.forEach((w,i)=>{const nx=t[i+1],pv=t[i-1];lintMore(t,T,i,add);
   if(EL[w]&&w!=="ce"&&nx&&vow(nx)&&!T[i+1].hy&&!T[i].hy&&(forms.has(nx)||nouns.has(nx)||inf.has(nx)||adjs.has(nx)||/^(il|elle|on|un)/.test(nx))&&!(w==="la"&&pv&&nouns.has(pv)))add("elision",`「${w} ${nx}」→「${say(EL[w])}${nx}」：母音の前では縮めます。`);
   if(w==="ce"&&nx==="est")add("elision","「ce est」→「c’est」：母音の前では縮めます。");
   if(w==="à"&&nx==="le"&&nouns.has(t[i+2]))add("contract","「à le」→「au」に縮めます。");if(w==="de"&&nx==="le"&&nouns.has(t[i+2]))add("contract","「de le」→「du」に縮めます。");
   if(w==="à"&&nx==="les")add("contract","「à les」→「aux」に縮めます。");
   // 冠詞と名詞
   if(/^(le|la|un|une|du|au|ce|cet|cette|mon|ma|ton|ta|son|sa|les|des|aux|mes|tes|ses|ces|nos|vos|leurs)$/.test(w)&&!(pv&&(pi(pv)>=0||pv==="ne"||pv==="n'"))){
    let q=i+1;if(adjs.has(t[q])&&nouns.has(t[q+1])&&!T[q+1].hy)q++;const h=T[i+2]&&T[i+2].hy&&/^(père|mère)$/.test(t[i+2])?nouns.get("grand-"+t[i+2]):nouns.get(t[q]);
    if(h){const N=h[0].n,pl=h[0].pl,mas=/^(le|un|du|au|ce|cet)$/.test(w),fem=/^(la|une|cette)$/.test(w),pos=/^(mon|ton|son)$/.test(w),posf=/^(ma|ta|sa)$/.test(w),plu=!(mas||fem||pos||posf);
     if(!plu&&pl)add("agree",`「${w} ${t[q]}」：${t[q]} は複数形です。単数なら ${N.w} にします。`);
     else if(plu&&!pl&&!h[0].inv)add("agree",`「${w} ${t[q]}」：複数なので「${N.pl}」にします。`);
     else if(!plu){const v=vow(t[i+1]);
      if(mas&&N.g==="f"||fem&&N.g==="m")add("article",`「${w} ${t[q]}」：${N.w} は${GN[N.g]}名詞です。`);
      else if(pos&&N.g==="f"&&!v)add("article",`「${w} ${t[q]}」：${N.w} は女性名詞なので ${w[0]}a を使います。`);
      else if(posf&&(N.g==="m"||v))add("article",`「${w} ${t[q]}」：ここは ${w[0]}on を使います。`);
      else if(w==="ce"&&v)add("article",`「ce ${t[q]}」→「cet ${t[q]}」：母音の前では cet。`)}
     if(q>i+1&&!plu){const a=adjs.get(t[i+1])[0];const okA=adjs.get(t[i+1]).some(x=>x.i===(N.g==="f"?1:0));if(!okA&&!/^(bel|nouvel|vieil)$/.test(t[i+1]))add("agree",`「${t[i+1]} ${t[q]}」：${N.w} は${GN[N.g]}名詞なので「${a.a[N.g==="f"?1:0]}」にします。`)}
    }}
   // 主語と動詞
   const p=pi(w);
   if(p>=0&&!T[i].hy&&w!=="ce"&&!(pv&&pi(pv)>=0)&&!/^(avec|chez|pour|et|de|à)$/.test(pv||"")){let q=i+1;while(/^(ne|n'|me|m'|te|t'|se|s'|le|la|l'|les|lui|leur|y|en)$/.test(t[q]||"")||(q>i+1||p<3)&&/^(nous|vous)$/.test(t[q]||""))q++;
    const x=t[q],f=forms.get(x);
    if(f&&f.length){if(!f.some(z=>z.i===p)){const v=f[0].v;if(v.c[p])add("conj",`「${say(w)} … ${x}」：主語が ${say(w)} のとき ${v.w} は「${v.c[p]}」です。`)}}
    else if(inf.has(x)){const v=inf.get(x);add("conj",`「${say(w)} ${x}」：動詞を活用させて「${say(L.elide(w==="j'"?"je":w,v.c[p]||x))}」にします。`)}
   }
   if((w==="ne"||w==="n'")&&!t.slice(i+1).some(z=>/^(pas|plus|jamais|rien|personne|que)$/.test(z)))add("neg","ne だけでは否定文になりません。動詞の後ろに pas を入れます。");
   if(forms.has(w)||inf.has(w)||/^(voudrais|aimerais|appelle|trouve|trouvent|désirez|adore|déteste)$/.test(w))verb=1;
   if(!L.known(w)&&!(FR.gloss[w]))unk.push(w)});
  if(t.some((z,i)=>pi(z)>=0&&t[i+1]&&!L.known(t[i+1])))verb=1;
  if(!verb&&t.length>2&&!/^(bonjour|merci|oui|non|et|un|une)/.test(t[0]))add("conj",`「${sent.trim()}」に動詞が見つかりません。`)}
 return{err:out,unk:[...new Set(unk)]}};
// 文から、使われている動詞の活用・名詞を取り出す（習得度の「文の中で使える」に反映）
L.links=text=>{const T=L.tokens(text),t=T.map(x=>x.t),ids=new Set(),words=[];
 t.forEach((w,i)=>{if(w==="grand"&&T[i+1]&&T[i+1].hy&&/^(père|mère)$/.test(t[i+1])){const g=L.N["grand-"+t[i+1]];ids.add("n:"+g.w);words.push([L.head(g),g.jp]);return}if(T[i].hy&&/^(père|mère)$/.test(w))return;const pv=t[i-1],det=pv&&ALLD.has(pv)&&pv!=="à",f=forms.get(w),n=nouns.get(w);
  if(n&&(det||!f||pv&&adjs.has(pv))){ids.add("n:"+n[0].n.w);words.push([L.head(n[0].n),n[0].n.jp]);return}
  if(inf.has(w)){ids.add("v:"+w+":m");words.push([w,inf.get(w).jp]);return}
  if(f){let s=-1;if(T[i+1]&&T[i+1].hy)s=pi(t[i+1]==="t"?t[i+2]:t[i+1]);if(s<0)for(let q=i-1;q>=0&&q>=i-3;q--){s=pi(t[q]);if(s>=0)break}
   const c=f.find(x=>x.i===s)||(s<0&&f.find(x=>x.i===2))||(s<0&&f.find(x=>x.i===5));if(c){ids.add(`v:${c.v.w}:${c.i}`)}words.push([(c||f[0]).v.w,(c||f[0]).v.jp]);return}
  if(adjs.has(w)){const a=adjs.get(w)[0].a;words.push([a[0]===a[1]?a[0]:a[0]+" / "+a[1],a[4]]);return}
  if(FR.gloss[w]&&!FN.has(w)&&w!=="un")words.push([w,FR.gloss[w]])});
 const s=new Set();return{ids:[...ids],words:words.filter(x=>!s.has(x[0])&&s.add(x[0]))}};
}
