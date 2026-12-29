// 出題と学習管理（画面に触らない部分）
(()=>{
const I=ITEMS,rnd=()=>Math.random(),R=n=>Math.floor(rnd()*n);
const sh=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=R(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
// いま使ってよい語（習った語＋その単元の語）。null なら全部
let KN=null;const okw=x=>!KN||KN.has(x.id);const pk=a=>{const b=a.filter(okw);return pick(b.length?b:a)};
const pick=a=>a[R(a.length)];
const vow=w=>/^[aeiouyéèêëàâîïôùûœh]/i.test(w)&&!/^(huit|haut)/i.test(w);
const nz=t=>(t||"").toLowerCase().replace(/[^a-zà-ÿœ0-9]+/g," ").trim();
const cap=s=>s[0].toUpperCase()+s.slice(1);
// 単語 -------------------------------------------------
const WORDS=[],WB={};
CATS.forEach(c=>c.w.forEach(w=>{if(WB[w.w])return;const x={id:"w:"+w.w,w:w.w,g:w.g||"",jp:w.jp,c:c.n};WB[w.w]=x;WORDS.push(x)}));
// 数えない・1つしかないものは le / la / l' で覚える（性別は札で示す）
const DEFW=new Set("pain riz viande beurre confiture jambon eau lait vin bière thé matin soir nuit après-midi ciel soleil lune mer pluie neige vent poste campagne musique argent".split(" "));
const art=x=>/p$/.test(x.g)?(/^(gens|chaussures|lunettes)$/.test(x.w)?"des ":"les ")+x.w:!x.g||x.c==="曜日"||x.c==="月"||x.w==="midi"||x.w==="minuit"?x.w:DEFW.has(x.w)||["国","スポーツ","季節"].includes(x.c)?(vow(x.w)?"l'":x.g==="f"?"la ":"le ")+x.w:(x.g==="f"?"une ":"un ")+x.w;
const plural=w=>/ de /.test(w)?w.replace(/^\S+/,m=>plural(m)):/[sxz]$/.test(w)?w:/eau$/.test(w)?w+"x":/al$/.test(w)?w.slice(0,-2)+"aux":w+"s";
const UW=UNITS.map(u=>{const o=[];for(const n of u.w)for(const w of CATS.find(c=>c.n===n).w)if(WB[w.w].c===n)o.push(WB[w.w]);return o});
// 「数」は単元10・11へ
{const n=WORDS.filter(x=>x.c==="数");UW[9]=n.slice(0,10);UW[10]=[...n.slice(10),...UW[10]]}
const CAPW=17;// 1日の語数をならす：1単元17語まで。あふれた分は次の単元へ
for(let i=0,c=[];i<UW.length;i++){const a=[...UW[i],...c];UW[i]=a.slice(0,CAPW);c=a.slice(CAPW);if(i===UW.length-1)UW[i]=a}
const THING=new Set(["家具","学校で使うもの","持ちもの","着るもの・身につけるもの","食器","動物","町の建物"]);
// 男女どちらでも使える語は、冠詞の問題に使わない
const BOTH=new Set(["livre","poste","après-midi","élève","enfant","journaliste","professeur"]),SAME=new Set(["bus","bras","dos","nez","jus","repas","pays","prix","fils"]);
const things=WORDS.filter(x=>THING.has(x.c)&&(x.g==="m"||x.g==="f")&&!BOTH.has(x.w));
const PET=x=>x.c!=="動物"||x.w==="chien"||x.w==="chat",J=x=>x.jp.split("・")[0].replace(/（.*?）/g,"");
const PLACE=WORDS.filter(x=>x.c==="町の建物"&&!BOTH.has(x.w)&&/^[mf]$/.test(x.g));
const MASS=[["le","pain","パン"],["la","viande","肉"],["le","fromage","チーズ"],["la","salade","サラダ"],["le","riz","ごはん"],["la","soupe","スープ"],["le","poisson","魚"],["la","glace","アイスクリーム"],["le","jambon","ハム"],["le","poulet","鶏肉"]].map(([a,w,jp])=>({id:"w:"+w,w,jp,g:a==="la"?"f":"m",v:"mange",t:"を食べます。"})).concat([["f","eau","水"],["m","lait","牛乳"],["m","café","コーヒー"],["m","thé","紅茶"],["m","vin","ワイン"],["f","bière","ビール"]].map(([g,w,jp])=>({id:"w:"+w,w,jp,g,v:"bois",t:"を飲みます。"})));
const sx=g=>g==="f"?"女性名詞":"男性名詞";
const mk=(id,k,q,a,o,jp,w,au)=>({id,t:"det",sec:"1",k:"d:"+k,q,a,o:sh([a,...o]),jp,w,au:au||q.replace("(　)",a).replace(/' /g,"'")});
const GEN={
indef(){const n=pk(things),pl=R(3)===0;return pl?mk("g",'indef',`Ce sont (　) ${plural(n.w)}.`,"des",["un","une"],`それらは${J(n)}です。`,`${plural(n.w)} と複数なので des。`,art(n)):mk("g",'indef',`C'est (　) ${n.w}.`,n.g==="f"?"une":"un",[n.g==="f"?"un":"une","des"],`それは${J(n)}です。`,`${n.w} は${sx(n.g)}で1つなので ${n.g==="f"?"une":"un"}。`,art(n))},
def(){const n=pk(things),v=vow(n.w),a=v?"l'":n.g==="f"?"la":"le";return mk("g",'def',`Où est (　) ${n.w} ?`,a,v?["la","les"]:[n.g==="f"?"le":"la","les"],`${J(n)}はどこですか？`,v?`${n.w} は母音の音で始まるので l'。`:`${n.w} は${sx(n.g)}なので ${a}。`,art(n))},
neg(){const n=pk(things.filter(x=>x.c!=="町の建物"&&PET(x))),v=vow(n.w),a=v?"d'":"de";return mk("g",'neg',`Je n'ai pas (　) ${n.w}.`,a,[n.g==="f"?"une":"un","des"],`私は${J(n)}を${n.c==="動物"?"飼って":"持って"}いません。`,`否定文では un・une・des が de になります。${v?"母音の前なので d'。":""}`,art(n))},
poss(){const n=pk(things.filter(x=>x.c!=="町の建物"&&PET(x)&&!SAME.has(x.w))),p=pick([["mon","ma","mes","私の","Je cherche"],["ton","ta","tes","君の","Je cherche"],["son","sa","ses","彼の","Paul cherche"]]),pl=R(3)===0,fv=n.g==="f"&&!vow(n.w),i=pl?2:fv?1:0,wd=pl?plural(n.w):n.w;return mk("g",'poss',`${p[4]} (　) ${wd}.`,p[i],p.slice(0,3).filter((_,j)=>j!==i),`${p[4][0]==="J"?"私":"ポール"}は${p[3]==="君の"?"君の":"自分の"}${J(n)}を探しています。`,pl?`${wd} と複数なので ${p[2]}。`:n.g==="f"&&vow(n.w)?`${n.w} は女性名詞ですが、母音の音で始まるので ${p[0]}。`:`${n.w} は${sx(n.g)}なので ${p[i]}。`,art(n))},
dem(){const n=pk(things.filter(x=>!SAME.has(x.w))),pl=R(4)===0,a=pl?"ces":n.g==="f"?"cette":vow(n.w)?"cet":"ce",wd=pl?plural(n.w):n.w;return mk("g",'dem',`Regardez (　) ${wd}.`,a,sh(["ce","cet","cette","ces"].filter(x=>x!==a)).slice(0,2),`${pl?"これらの":"この"}${J(n)}を見てください。`,pl?`${wd} と複数なので ces。`:n.g==="f"?`${n.w} は女性名詞なので cette。`:vow(n.w)?`${n.w} は男性名詞で、母音の音で始まるので cet。`:`${n.w} は男性名詞なので ce。`,art(n))},
part(){const n=pk(MASS),v=vow(n.w),a=v?"de l'":n.g==="f"?"de la":"du";return mk("g",'part',`Je ${n.v} (　) ${n.w}.`,a,v?["du","des"]:[n.g==="f"?"du":"de la","des"],`私は${n.jp}${n.t}`,v?`${n.w} は母音で始まるので de l'。`:`${n.w} は${sx(n.g)}なので ${a}。`," ")},
quant(){const n=pk(MASS),v=vow(n.w),a=v?"d'":"de",q=pick([["beaucoup","たくさん"],["un peu","少し"],["trop","…すぎるほど"]]);return mk("g",'quant',`Je ${n.v} ${q[0]} (　) ${n.w}.`,a,v?["de l'","des"]:[n.g==="f"?"de la":"du","des"],q[0]==="trop"?`私は${n.jp}を${n.v==="mange"?"食べ":"飲み"}すぎます。`:`私は${n.jp}を${q[1]}${n.t.slice(1)}`,`${q[0]} のあとは de だけです。${v?"母音の前なので d'。":""}`," ")},
contr(){const n=pk(PLACE),v=vow(n.w),d=R(2),a=d?(v?"de l'":n.g==="f"?"de la":"du"):v?"à l'":n.g==="f"?"à la":"au";const o=(d?["du","de la","des"]:["au","à la","aux"]).filter(x=>x!==a);return mk("g",'contr',`Je ${d?"viens":"vais"} (　) ${n.w}.`,a,v?sh(o).slice(0,2):o,`私は${J(n)}${d?"から来ます":"へ行きます"}。`,v?`${n.w} は母音の音で始まるので ${a}。`:`${n.w} は${sx(n.g)}なので ${n.g==="f"?`${a}（縮みません）`:`${d?"de":"à"} ＋ le で ${a}`}。`,art(n))}};
const det=x=>({id:x.id,t:"det",sec:"1",k:"d:"+x.k,q:x.q,a:x.a,o:sh(x.o),jp:x.jp,w:x.w,au:x.q.replace("(　)",x.a).replace(/' /g,"'")});
// 動詞 -------------------------------------------------
const SUB=[[["Je","私は"]],[["Tu","君は"]],[["Il","彼は"],["Elle","彼女は"]],[["Nous","私たちは"]],[["Vous","あなたは"]],[["Ils","彼らは"],["Elles","彼女たちは"]]];
const NAMED={2:[["Paul","ポールは"],["Ma mère","母は"],["On","私たちは"]],5:[["Mes amis","友人たちは"],["Paul et Marie","ポールとマリーは"]]};
const REF=["me ","te ","se ","nous ","vous ","se "],REV=["m'","t'","s'","nous ","vous ","s'"];
const LB=["je","tu","il / elle","nous","vous","ils / elles"];
const refl=v=>/^s'/.test(v)?REV:/^se /.test(v)?REF:null;
const vform=(v,p)=>(refl(v)?refl(v)[p]:"")+CONJ[v][p];
const sentence=(v,p,f,s)=>{const F=vform(v,p),S=s||SUB[p][f%SUB[p].length];const el=S[0]==="Je"&&vow(F);return{q:(el?"J'":S[0]+" ")+"(　) "+FRAMES[v][f][0]+".",full:(el?"J'":S[0]+" ")+F+" "+FRAMES[v][f][0]+".",jp:S[1]+(/^[^、]*、/.test(FRAMES[v][f][1])?"、":"")+FRAMES[v][f][1]+"。"}};
const verb=(v,p,f,s)=>{const a=vform(v,p),pre=refl(v);let o=[...new Set(CONJ[v].map((x,i)=>pre?pre[i]+x:x))].filter(x=>x!==a);
 const el=/^J'/.test(sentence(v,p,f,s).q);if(el){const y=o.filter(vow);if(y.length>1)o=y}
 // まぎらわしい形（つづりが近いもの）を先に
 const near=x=>{let i=0;while(x[i]===a[i]&&i<a.length)i++;return -i+rnd()*2};o=o.map(x=>[near(x),x]).sort((m,n)=>m[0]-n[0]).slice(0,2).map(x=>x[1]);
 const S=sentence(v,p,f,s);return{id:`v:${v}:${p}:${f}`,t:"verb",sec:"2",k:"v:"+v,v,p,q:S.q,a,o:sh([a,...o]),jp:S.jp,au:s?"":S.full}};
const verbM=x=>({id:x.id,t:"verb",sec:"2",k:"v:"+x.v,v:x.v,p:CONJ[x.v].map((f,i)=>i).filter(i=>vform(x.v,i)===x.a)[0],q:x.q,a:x.a,o:sh(x.o),jp:x.jp,au:x.q.replace("(　)",x.a)});
// そのほか -------------------------------------------------
const order=x=>{let c=sh(x.a);for(let i=0;i<9&&c.join()===x.a.join();i++)c=sh(x.a);return{id:x.id,t:"order",sec:"3",k:"o:"+x.k,q:x.q,a:x.a,c,jp:x.jp,w:x.w,au:x.q.replace("[]",x.a.join(" ")).replace(/' /g,"'")}};
// 語順の問題を組み合わせで作る（決まった問題だけだと覚えてしまうため）
const ADJ=[["petit","petite","小さな"],["grand","grande","大きな"],["joli","jolie","きれいな"],["vieux","vieille","古い"],["beau","belle","美しい"]],COL=[["rouge","rouge","赤い"],["noir","noire","黒い"],["blanc","blanche","白い"],["bleu","bleue","青い"],["vert","verte","緑の"],["jaune","jaune","黄色い"],["gris","grise","灰色の"]];
const PS=[["Je","私は"],["Tu","君は"],["Elle","彼女は"],["Nous","私たちは"],["Vous","あなたは"],["Ils","彼らは"]];
const DO=[["finir","le","travail","仕事を終え"],["visiter","le","musée","美術館を見学し"],["regarder","la","télévision","テレビを見"],["fermer","la","fenêtre","窓を閉め"],["prendre","le","train","電車に乗"],["lire","le","journal","新聞を読"],["acheter","une","voiture","車を買"],["faire","la","cuisine","料理をし"],["choisir","un","cadeau","プレゼントを選"],["écouter","la","radio","ラジオを聴"]];
// 訳の語尾：[ます, たばかりです, たいです, なければなりません, ことができます]
const TL={"し":["します","したばかりです","したいです","しなければなりません","することができます"],"え":["えます","えたばかりです","えたいです","えなければなりません","えることができます"],"見":["見ます","見たばかりです","見たいです","見なければなりません","見ることができます"],"め":["めます","めたばかりです","めたいです","めなければなりません","めることができます"],"乗":["乗ります","乗ったばかりです","乗りたいです","乗らなければなりません","乗ることができます"],"読":["読みます","読んだばかりです","読みたいです","読まなければなりません","読むことができます"],"買":["買います","買ったばかりです","買いたいです","買わなければなりません","買うことができます"],"選":["選びます","選んだばかりです","選びたいです","選ばなければなりません","選ぶことができます"],"聴":["聴きます","聴いたばかりです","聴きたいです","聴かなければなりません","聴くことができます"]};
const tj=(d,i)=>d[3].slice(0,-1)+TL[d[3].slice(-1)][i];
const og=(k,q,a,jp,w)=>order({id:"g:"+q+a.join(" "),k,q,a,jp,w});
const NEGV=["regarder|la télévision|テレビを見","prendre|le métro|地下鉄に乗り","manger|à midi|正午に食べ","parler|à Marie|マリーに話し","travailler|le lundi|月曜日は働き","jouer|au tennis|テニスをし","sortir|ce soir|今晩出かけ","finir|le travail|仕事を終え","comprendre|la question|質問がわかり","dormir|bien|よく眠り","choisir|le vin|ワインを選び","chanter|devant la classe|クラスの前で歌い","voir|la gare|駅が見え","fermer|la porte|ドアを閉め"].map(x=>x.split("|")).filter(x=>CONJ[x[0]]);
const OGEN={
neg(){const v=pick(NEGV),p=R(6);return og("neg",`${PS[p][0]} [] ${v[1]}.`,["ne",CONJ[v[0]][p],"pas"],`${PS[p][1]}${v[2]}ません。`,"ne と pas で動詞をはさみます。")},
neg2(){const v=pick(NEGV.filter(x=>!["choisir","voir","comprendre","sortir","finir"].includes(x[0])).concat([["sortir","le soir","夜は出かけ"]])),p=R(6),m=pick([["plus","もう"],["jamais","決して"]]);return og("neg2",`${PS[p][0]} [] ${v[1]}.`,["ne",CONJ[v[0]][p],m[0]],`${PS[p][1]}${/を|に|は|で/.test(v[2])?v[2].replace(/^(.*[をにはで])(.+)$/,`$1${m[1]}$2`):m[1]+v[2]}ません。`,`ne ＋ 動詞 ＋ ${m[0]}。`)},
fut(){const d=pick(DO),p=R(6);if(R(2))return og("fut",`${PS[p][0]} [] ${d[2]}.`,[CONJ.aller[p],d[0],d[1]],`${PS[p][1]}これから${tj(d,0)}。`,"aller ＋ 原形。");const c=vow(d[0])?["d'"+d[0]]:["de",d[0]];return c.length===2?og("fut",`${PS[p][0]} [] ${d[1]} ${d[2]}.`,[CONJ.venir[p],...c],`${PS[p][1]}${tj(d,1)}。`,"venir ＋ de ＋ 原形。"):og("fut",`${PS[p][0]} [] ${d[2]}.`,[CONJ.venir[p],...c,d[1]],`${PS[p][1]}${tj(d,1)}。`,"venir ＋ d' ＋ 原形。")},
modal(){const d=pick(DO),p=R(6),m=pick([["vouloir",2],["devoir",3],["pouvoir",4]]);return og("modal",`${PS[p][0]} [] ${d[2]}.`,[CONJ[m[0]][p],d[0],d[1]],`${PS[p][1]}${tj(d,m[1])}。`,`${m[0]} ＋ 原形。`)},
adjpos(){const n=pk(things.filter(x=>!/ /.test(x.w)&&x.c!=="町の建物"&&x.c!=="動物")),f=n.g==="f"?1:0,u=f?"une":"un",v=pick([["Il achète","彼は","を買います"],["J'ai","私は","を持っています"],["C'est","それは","です"]]);if(R(2)){const c=pick(COL);return og("adjpos",v[0]+" [].",[u,n.w,c[f]],`${v[1]}${c[2]}${J(n)}${v[2]}。`,"色は名詞の後ろ。")}const a=pick(vow(n.w)&&!f?ADJ.slice(0,3):ADJ);return og("adjpos",v[0]+" [].",[u,a[f],n.w],`${v[1]}${a[2]}${J(n)}${v[2]}。`,`${a[0]} は名詞の前。`)},
place(){const o=pick([["Le chat","猫"],["Le chien","犬"],["Mon sac","私のかばん"]]),l=pick(WORDS.filter(x=>x.c==="家具"||x.w==="porte"||x.w==="fenêtre").filter(x=>!vow(x.w))),e=pick(l.c==="家具"?[["sur","の上"],["sous","の下"],["devant","の前"],["derrière","の後ろ"]]:[["devant","の前"],["près de","の近く"]].slice(0,1));return og("place",`${o[0]} est [].`,[e[0],l.g==="f"?"la":"le",l.w],`${o[1]}は${l.jp}${e[1]}に${o[0]==="Mon sac"?"あります":"います"}。`,"前置詞＋冠詞＋名詞。")},
adj(){const s=pick([["Ma mère","母は",1],["Mon père","父は",0],["Paul","ポールは",0],["Marie","マリーは",1]]),d=pick([["très","とても"],["un peu","少し"],["vraiment","本当に"]].filter(x=>x[0]!=="un peu")),a=pick([["fatigué","fatiguée","疲れています"],["content","contente","満足しています"],["triste","triste","悲しんでいます"],["occupé","occupée","忙しいです"],["grand","grande","背が高いです"]].slice(0,d[0]==="trop"?4:5));return og("adj",s[0]+" [].",["est",d[0],a[s[2]]],`${s[1]}${d[0]==="trop"?a[2].replace(/疲れています/,"疲れすぎています").replace(/満足しています/,"満足しすぎています").replace(/悲しんでいます/,"悲しみすぎています").replace(/忙しいです/,"忙しすぎます"):d[1]+a[2]}。`,`${d[0]} は形容詞の前。`)},
quest(){const v=pick(NEGV.filter(x=>x[0]!=="chanter")),p=pick([1,4]);return og("quest",`[] ${CONJ[v[0]][p]} ${v[1]} ?`,["Est-ce","que",p===1?"tu":"vous"],`${PS[p][1]}${v[2]}ますか？`,"Est-ce / que / 主語。")},
time(){const n=2+R(10),x=pick([["Le film commence","映画は","始まります"],["Le train arrive","電車は","着きます"],["Nous partons","私たちは","出発します"],["Le magasin ouvre","店は","開きます"],["Je finis","私は","終わります"]]);return og("time",x[0]+" [].",["à",NW[n-1],"heures"],`${x[1]}${n}時に${x[2]}。`,"à ＋ 数 ＋ heures。")},
imp(){const v=pick([["parler","si vite","そんなに速く話さ"],["manger","ici","ここで食べ"],["prendre","ce bus","このバスに乗ら"],["regarder","la télévision","テレビを見"],["sortir","ce soir","今晩出かけ"],["jouer","dans la rue","通りで遊ば"],["fermer","la porte","ドアを閉め"],["dormir","ici","ここで眠ら"],["parler","dans la classe","教室で話さ"],["manger","dans le train","電車で食べ"],["jouer","devant la maison","家の前で遊ば"],["fermer","les yeux","目を閉じ"],["prendre","cette rue","この通りを行か"],["sortir","de la chambre","部屋から出"],["travailler","le dimanche","日曜日に働か"],["écouter","cette chanson","この歌を聴か"]].filter(x=>!vow(x[0])).filter(x=>CONJ[x[0]]));return og("imp",`[] ${v[1]}.`,["Ne",CONJ[v[0]][4],"pas"],`${v[2]}ないでください。`,"否定の命令は ne ＋ 動詞 ＋ pas。")}};
const qa=(x,L)=>({id:x.id+(L?"L":"")+(x.r?"r":""),t:"qa",sec:L?"L1":"4",L:!!L,k:"q:"+x.k,q:x.q,a:x.a,o:sh([x.a,x.b]),jp:x.jp,w:x.w,au:x.q,au2:x.a});
const odd=x=>({id:x.id,t:"odd",sec:"5",k:"x",c:x.c,a:x.a,o:sh(x.o)});
// 分類はちがうが、入れても通ってしまう語
const BADW=Object.fromEntries(`色|orange citron
自然|rose nuage pluie neige vent soleil ciel parc
天気|soleil ciel parapluie nuage chaud froid
果物|tomate avocat jus
野菜|avocat
食べもの|avocat lapin cochon dessert vache œuf
動物|poisson poulet
食事|gâteau glace tarte sandwich midi
町の建物|café maison magasin marché appartement
家族|bébé garçon homme
職業|élève étudiant client
学校で使うもの|ordinateur sac livre
着るもの・身につけるもの|sac parapluie
家具|piano télévision
月|sept
食器|café`.split("\n").map(l=>{const[a,b]=l.split("|");return[a,b.split(" ")]}));
const oddGen=known=>{const ok=known&&known.size>=15?x=>known.has(x.id):()=>true;for(let n=0;n<400;n++){const c=pick(Q5CATS),m=WORDS.filter(x=>x.c===c&&ok(x)&&x.w!=="sept");if(m.length<2)continue;const bad=NOODD[c]||[],bw=BADW[c]||[],o=WORDS.filter(x=>x.c!==c&&!bw.includes(x.w)&&x.w!=="sept"&&!bad.includes(x.c)&&Q5CATS.includes(x.c)&&ok(x)&&!CATS.find(y=>y.n===c).w.some(y=>y.w===x.w));if(!o.length)continue;const z=pick(o),s=sh(m).slice(0,2);return{id:"xg:"+c+":"+z.w,t:"odd",sec:"5",k:"x",c,a:z.w,o:sh([z.w,...s.map(x=>x.w)])}}return odd({id:"xg",c:"色",a:"table",o:["table","rouge","vert"]})};
const NW="un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt".split(" ");
const numText=(i,n)=>I.num[i][0].replace("{n}",n===1&&I.num[i][2]?"une":NW[n-1]).replace(/\{s\}/g,n>1?"s":"");
const num=(i,n)=>({id:`n:${i}:${n}`,t:"num",sec:"L2",k:n>10?"n:2":"n:1",a:n,au:numText(i,n),jp:I.num[i][1].replace("{n}",n)});
const numP=n=>{const a=I.num.map((_,i)=>i).filter(i=>!inMock(numText(i,n)));return num(pick(a),n)};
const pic=(s,side,sec)=>({id:`p${sec}:${s.i}:${side}`,t:"pic",sec,k:"p",s,side,au:s.t[side],a:side});
const five=ss=>({id:"f:"+ss.map(x=>x.s.i).join(),t:"five",sec:"L3",k:"p",ss});
const talk=(x,r)=>({id:x.id,t:"talk",sec:"7",k:"t",x,blanks:x.l.flatMap((l,i)=>[...l.matchAll(/\[([^\]]+)\]/g)].map(m=>{const o=m[1].split("/");return{i,a:o[0],o:sh(o)}}))});
// 模擬試験 -------------------------------------------------
const SIDES=sec=>PRACSC.flatMap(s=>[0,1].map(d=>({id:`p${sec}:${s.i}:${d}`,s,d})));
// 模試の絵：解説の例文と重ならない組から、まんべんなく56組。残りを練習に使う
const LESN=new Set(WORDS.map(x=>nz(x.w)).concat(UNITS.flatMap(u=>u.p.join("\n").split("\n").flatMap(l=>l.replace(/^>/,"").split(/[/／—→＝=]| ・ /).map(t=>nz(t.replace(/[ぁ-んァ-ヶ一-龠].*$/,"")))))));
const ELI=SCENES.filter(s=>!s.t.some(t=>LESN.has(nz(t)))),MOCKSC=Array.from({length:56},(_,i)=>ELI[Math.floor(i*ELI.length/56)]),PRACSC=SCENES.filter(s=>!MOCKSC.includes(s));
const mock=n=>{const P=(a,k)=>a.slice(n*k,n*k+k),q=I.qa.filter(x=>x.r);const sc=[];for(let i=n;i<MOCKSC.length;i+=4)sc.push(MOCKSC[i]);
 const side=(s,k)=>(s.i+n+k)%2;
 const nums=[[3,12,16,7,19],[2,13,15,8,20],[6,11,5,18,14],[9,17,4,10,13]][n],nt=[[9,1,2,3,4],[5,0,7,8,2],[9,1,8,2,4],[6,3,0,5,7]][n];
 return{n,w:[P(I.det.filter(x=>x.r),5).map(det),P(I.verb,5).map(verbM),P(I.order.filter(x=>x.r),4).map(order),P(q.filter(x=>!x.L),4).map(x=>qa(x)),P(I.odd,4).map(odd),sc.slice(0,4).map((s,k)=>pic(s,side(s,k),"6")),[talk(I.talk.filter(x=>x.r)[n])]],
 l:[P(q.filter(x=>x.L),5).map(x=>qa(x,1)),nums.map((v,k)=>num(nt[k],v)),five(sc.slice(4,9).map((s,k)=>({s,side:side(s,k)}))),sc.slice(9,14).map((s,k)=>pic(s,side(s,k),"L4"))]}};
const mockAuto=seen=>{const old=(a,k)=>sh(a).sort((x,y)=>(seen[x.id]||0)-(seen[y.id]||0)).slice(0,k),q=I.qa.filter(x=>!x.r),sc=sh(PRACSC).slice(0,14),vs=sh(Object.keys(CONJ)).slice(0,5);
 return{n:-1,w:[old(I.det.filter(x=>!x.r),5).map(det),vs.map(v=>{const a=[];for(let p=0;p<6;p++)for(let f=0;f<FRAMES[v].length;f++)if(!inMock(sentence(v,p,f).full))a.push([p,f]);const y=pick(a);return verb(v,...y)}),old(I.order.filter(x=>!x.r),4).map(order),old(q.filter(x=>!x.L),4).map(x=>qa(x)),[0,1,2,3].map(()=>oddGen()),sc.slice(0,4).map(s=>pic(s,R(2),"6")),[talk(old(I.talk.filter(x=>!x.r),1)[0])]],
 l:[old(q.filter(x=>x.L),5).map(x=>qa(x,1)),sh([...Array(20).keys()]).slice(0,5).map(v=>numP(v+1)),five(sc.slice(4,9).map(s=>({s,side:R(2)}))),sc.slice(9,14).map(s=>pic(s,R(2),"L4"))]}};
// 学習記録 -------------------------------------------------
const GAP=[1,3,7,14,30,60];
const PT={"1":10,"2":10,"3":8,"4":8,"5":8,"6":8,"7":8,L1:10,L2:10,L3:10,L4:10};
const blank=()=>({v:1,rev:0,u:0,step:0,w:{},k:{},seen:{},rec:{},mocks:[],exam:"2027-06-20",days:{},steps:{}});
// 1日1回目の答えだけで段階を動かす
const grade=(o,id,ok,d)=>{const x=o[id];if(!x){o[id]=ok?{s:0,n:d+1,l:d}:{s:0,n:d+1,l:d,m:1,b:1};return}if(x.l===d)return;x.l=d;if(ok){x.s=x.b?x.s:Math.min(x.s+1,GAP.length-1);delete x.b;x.n=d+GAP[x.s]}else{x.s=Math.max(0,x.s-2);x.m=(x.m||0)+1;x.b=1;x.n=d+1}};
// 文法は3問1組：全部正解で次へ。1つでもまちがえたら翌日にもう一度（1つなら段階はそのまま、2つ以上なら戻す）
const gradeK=(o,id,miss,n,d)=>{const x=o[id];if(!x||x.l===d)return;x.l=d;if(!miss){x.s=x.b?x.s:Math.min(x.s+1,GAP.length-1);delete x.b;x.n=d+GAP[x.s]}else{if(miss>1)x.s=Math.max(0,x.s-2);x.m=(x.m||0)+1;x.b=1;x.n=d+1}};
const due=(o,d)=>Object.keys(o).filter(i=>o[i].n<=d).sort((a,b)=>(o[b].b|0)-(o[a].b|0)||o[a].s-o[b].s||o[a].n-o[b].n);
const note=(S,q,ok,d)=>{const old=S.seen[q.id];S.seen[q.id]=d;if(old!==undefined&&d-old<14)return;const r=S.rec[q.sec]=S.rec[q.sec]||[];r.push([d,ok?1:0]);if(r.length>24)r.shift()};
const NEED=10;
const predict=(S,d)=>{let t=0,all=true;const by={};for(const k in PT){const r=(S.rec[k]||[]).filter(x=>d-x[0]<45);if(r.length<NEED){all=false;by[k]=null;continue}const p=r.reduce((a,x)=>a+x[1],0)/r.length;by[k]=p;t+=p*PT[k]}return{by,total:all?Math.round(t):null}};
const unlocked=(S,n=S.u)=>{const s={d:[],v:[],o:[],q:[],num:n>10,n1:n>9,sc:n>=8,talk:n>=30};UNITS.slice(0,n).forEach(u=>{for(const k of["d","v","o","q"])for(const x of u[k]||[])if(!s[k].includes(x))s[k].push(x)});return s};
// 文の中の「単語表にあるのに、まだ習っていない語」の数
const TK=new Map();const toks=t=>{if(!TK.has(t))TK.set(t,[...new Set(t.toLowerCase().replace(/\b(l|d|j|n|qu|c|s|m|t)'/g," ").split(/[^a-zà-ÿœ-]+/))].map(w=>WB[w]||WB[w.replace(/s$/,"")]||WB[w.replace(/e$/,"")]||WB[w.replace(/es$/,"")]).filter(Boolean).map(x=>x.id));return TK.get(t)};
const unk=t=>KN?toks(t).filter(i=>!KN.has(i)).length:0;
const unkN=t=>KN?toks(t).filter(i=>!KN.has(i)&&WB[i.slice(2)].g).length:0;
// 習った語だけの問題が足りていればそこから、足りなければ未習の語が少ない順に選ぶ
const fit=(a,n,f)=>{if(!KN)return a;const b=a.filter(x=>unk(f(x))===0);if(b.length>=n)return b;return a.map(x=>[unk(f(x)),x]).sort((x,y)=>x[0]-y[0]).slice(0,Math.max(n,b.length)).map(x=>x[1])};
const TX={s:y=>y.s.t.join(" "),q:y=>y.q+" "+y.a+" "+y.b,o:y=>y.q+" "+y.a.join(" ")};
const least=(S,a,k)=>sh(a).sort((x,y)=>(S.seen[x.id]??-1)-(S.seen[y.id]??-1)).slice(0,k);
const MOCKT=new Set();
const inMock=t=>!!nz(t)&&MOCKT.has(nz(t));
const D0=(S,id)=>S.seen[id]===undefined?1e9:Core.day()-S.seen[id];
// 応答は、同じ文を「読む」「聞く」の両方で使う。最後に見たのが古い順
const qseen=(S,y)=>Math.max(S.seen[y.id]??-1,S.seen[y.id+"L"]??-1);
const leastQ=(S,a,n,L)=>sh(a).sort((x,y)=>qseen(S,x)-qseen(S,y)).slice(0,n).map((y,i)=>qa(y,L===undefined?(S.seen[y.id]??-1)>=(S.seen[y.id+"L"]??-1)&&S.seen[y.id]!==undefined||(S.seen[y.id]===undefined&&S.seen[y.id+"L"]===undefined&&i%2===1):L));
// 項目 key から問題を n 個
const withKn=(S,i,f)=>{const o=KN;KN=new Set(Object.keys(S.w));if(i!==undefined)UW[i].forEach(x=>KN.add(x.id));if(KN.size>=WORDS.length)KN=null;try{return f()}finally{KN=o}};
const forKey=(S,key,n)=>KN?forKey0(S,key,n):withKn(S,undefined,()=>forKey0(S,key,n));
const forKey0=(S,key,n)=>{const[k,x]=[key.slice(0,key.indexOf(":")<0?9:key.indexOf(":")),key.slice(key.indexOf(":")+1)];
 if(k==="d"){const m=Math.ceil(n*.6),a=least(S,I.det.filter(y=>!y.r&&y.k===x&&unkN(y.q.replace("(　)"," "))===0),m).map(det),q=new Set();while(a.length<n){const g=GEN[x]();if(!inMock(g.au)&&!q.has(g.q)){q.add(g.q);g.id="g:"+g.q;a.push(g)}}return sh(a)}
 if(k==="v"){const a=[];for(let p=0;p<6;p++)for(let f=0;f<FRAMES[x].length;f++)if(!inMock(sentence(x,p,f).full))a.push({id:`v:${x}:${p}:${f}`,p,f});const out=[],ps=new Set();const ka=a.filter(y=>!unkN(FRAMES[x][y.f][0]));const src=new Set(ka.map(y=>y.p)).size>=n?ka:a;for(const y of least(S,src,src.length)){if(ps.has(y.p))continue;ps.add(y.p);const nm=NAMED[y.p]&&x!=="s'appeler"&&R(2)?pick(NAMED[y.p]):null;out.push(verb(x,y.p,y.f,nm));if(out.length>=n)break}return out}
 if(k==="o"){const a=least(S,fit(I.order.filter(y=>!y.r&&y.k===x),n,TX.o).filter(y=>!(OGEN[x]&&D0(S,y.id)<21)),OGEN[x]?Math.ceil(n*.4):n).map(order),u=new Set();let z=0;while(OGEN[x]&&a.length<n&&z++<60){const g=OGEN[x](),key=g.a.join()+g.q;if(!inMock(g.au)&&!u.has(key)&&(z>40||D0(S,g.id)>=30)){u.add(key);a.push(g)}}return sh(a)}
 if(k==="q")return leastQ(S,fit(I.qa.filter(y=>!y.r&&y.k===x),n*2,TX.q),n);
 if(k==="n"){const lo=x==="1"?1:11;return sh([...Array(10).keys()]).slice(0,n).map(v=>numP(v+lo))}
 if(k==="x"){const kn=KN||new Set(Object.keys(S.w)),a=[];const q=new Set();while(a.length<n){const g=oddGen(kn);if(!q.has(g.a)){q.add(g.a);a.push(g)}}return a}
 if(k==="p")return least(S,fit(SIDES("6"),n*3,TX.s),n).map(y=>pic(y.s,y.d,"6"));
 if(k==="t")return least(S,I.talk.filter(y=>!y.r),1).map(y=>talk(y));
 return[]};
const unitQs=(S,i)=>withKn(S,i,()=>unitQs0(S,i));
const unitQs0=(S,i)=>{const u=UNITS[i],a=[];for(const x of u.d||[])a.push(...forKey(S,"d:"+x,5));const vn=(u.v||[]).length;for(const x of u.v||[])a.push(...forKey(S,"v:"+x,vn===1?5:vn<4?3:2));for(const x of u.o||[])a.push(...forKey(S,"o:"+x,x==="quest"&&i===6?3:4));for(const x of u.q||[])a.push(...forKey(S,"q:"+x,6));if(u.num)a.push(...forKey(S,u.num[0]>1?"n:2":"n:1",8));if(i===29)a.push(...forKey(S,"t",1));if(i>=2&&i%2===0)a.push(...forKey(S,"x",2));if(i>=7&&i%2)a.push(...forKey(S,"p",2));return a};
// 聞き取り：いまの段階に合わせて8問ほど
const listen=(S,d)=>withKn(S,undefined,()=>listen0(S,d));
const listen0=(S,d)=>{const U=unlocked(S),a=[];if(!U.sc){return sh(Object.keys(S.w)).sort((x,y)=>(S.seen["e"+x]??-1)-(S.seen["e"+y]??-1)).slice(0,8).map(i=>ear(WB[i.slice(2)]))}
 if(U.n1)a.push(...forKey(S,"n:1",U.num?1:3));if(U.num)a.push(...forKey(S,"n:2",2));
 a.push(...leastQ(S,fit(I.qa.filter(y=>!y.r&&U.q.includes(y.k)),8,TX.q),3,1));
 if(d%2&&S.u>=12){const ss=least(S,fit(PRACSC.map(s=>({id:"p3:"+s.i,s})),8,TX.s),5).map(y=>({s:y.s,side:R(2)}));a.push(five(ss))}
 else a.push(...least(S,fit(SIDES("L4"),12,TX.s),U.n1?3:6).map(y=>pic(y.s,y.d,"L4")));return a};
// 意味が近くて、選択肢に並ぶと答えが2つになる組
const NEAR=[["de rien","je vous en prie"],["pardon","excusez-moi"],["homme","monsieur","garçon"],["femme","dame","fille"],["salut","bonjour","au revoir","à bientôt","bonsoir","enchanté"],["grand","gros"],["petit","court"],["élève","étudiant"],["magasin","supermarché"],["cuisine","cuisiner"],["étudier","leçon"],["repas","déjeuner","dîner","petit déjeuner"],["temps","temps"],["soir","nuit"],["bon","beau"],["billet","carte"],["d'accord","bien sûr","avec plaisir"],["leçon","classe"],["merci","de rien"]];
const amb=(x,y)=>x.jp===y.jp||NEAR.some(g=>g.includes(x.w)&&g.includes(y.w));
const wrongJp=(x,n)=>{const same=sh(WORDS.filter(y=>y.c===x.c&&!amb(x,y))),oth=sh(WORDS.filter(y=>y.c!==x.c&&!amb(x,y)));return[...same.slice(0,Math.max(0,n-1)),...oth].slice(0,n)};
const wq=(x,dir)=>({id:x.id+dir,t:"word",k:x.id,x,dir,a:x,o:sh([x,...wrongJp(x,3)])});
const ear=x=>({id:"e"+x.id,t:"word",k:null,x,dir:2,a:x,o:sh([x,...wrongJp(x,3)])});
// 総合練習：弱い種目を多めに、11種目を必ず1つずつ
const mix=S=>{const p=predict(S,Core.day()).by,g={"1":()=>forKey(S,"d:"+pick(Object.keys(GEN)),1),"2":()=>forKey(S,"v:"+pick(Object.keys(CONJ)),1),"3":()=>R(3)?forKey(S,"o:"+pick(Object.keys(OGEN)),1):least(S,I.order.filter(y=>!y.r),1).map(order),"4":()=>leastQ(S,I.qa.filter(y=>!y.r),1,0),"5":()=>forKey(S,"x",1),"6":()=>least(S,SIDES("6"),1).map(y=>pic(y.s,y.d,"6")),L1:()=>leastQ(S,I.qa.filter(y=>!y.r),1,1),L2:()=>[numP(R(20)+1)],L4:()=>least(S,SIDES("L4"),1).map(y=>pic(y.s,y.d,"L4"))};
 const out=[],used=new Set(),add=k=>{for(let i=0;i<12;i++){const q=g[k]()[0],key=q.id+(q.q||"");if(!used.has(key)){used.add(key);S2.seen[q.id]=1e6;out.push(q);return}}};const S2=S;const keep={...S.seen};
 const ks=Object.keys(g);ks.forEach(add);const weak=ks.slice().sort((a,b)=>(p[a]??.5)-(p[b]??.5)).slice(0,4);for(let i=0;i<8;i++)add(weak[i%4]);S.seen=keep;out.push(...forKey(S,"t",1));return out};
const plan=(S,d)=>{const w=due(S.w,d),k=due(S.k,d),heavy=(w.length>60||k.length>18)&&d-(S.lu??d)<3;/* 復習が多い日は新しい単元を休む。ただし3日に1度は必ず進む */return{w,k,rw:w.slice(0,heavy?70:40),rk:k.slice(0,heavy?14:10),heavy,unit:S.u<UNITS.length&&!heavy}};
const day=()=>{const t=new Date();return Math.floor((t-t.getTimezoneOffset()*6e4)/864e5)};
// 受けてよいか：練習に出ない模試だけで、45日以内に2回続けて75点以上
const LIFE=45;
const verdict=(S,d=Core.day())=>{const a=S.mocks.filter(x=>x.n>=0),m=a.filter(x=>d-x.d<=LIFE).slice(-2);if(!a.length)return S.mocks.length?"extra":"none";if(!m.length)return"old";if(m.length===2&&m.every(x=>x.p>=75)&&m[0].n!==m[1].n)return"go";const l=m[m.length-1].p;return l>=75?"one":l>=60?"near":"far"};
// 模試4回の使いどき：1回目は単元30のあと、2回目は3週間後、3・4回目は試験の6週間前から
const mockNext=(S,left)=>{const n=[0,1,2,3].find(n=>!S.mocks.some(m=>m.n===n));return n===undefined||n>=2&&left>42?-1:n};
const mockDue=(S,left,d)=>{const n=mockNext(S,left),l=S.mocks[S.mocks.length-1];if(S.u<UNITS.length)return false;if(!l)return true;const g=d-l.d;return n<0?g>=21&&left>0:n===1?g>=(left<60?7:21):g>=7};
for(let n=0;n<4;n++){const m=mock(n);m.w[6][0].x.l.forEach(l=>MOCKT.add(nz(l.replace(/\[([^\/\]]+)[^\]]*\]/g,"$1"))));m.w.slice(0,6).flat().concat(m.l[0],m.l[1],m.l[3]).forEach(q=>MOCKT.add(nz(q.au)));m.l[2].ss.forEach(x=>MOCKT.add(nz(x.s.t[x.side])))}
window.Core={unkN,inMock,nz,MOCKT,unk,withKn,sh,pick,R,WORDS,WB,UW,art,plural,vow,GEN,LB,vform,refl,sentence,verb,det,order,qa,num,numText,NW,pic,five,talk,mock,mockAuto,MOCKSC,PRACSC,blank,grade,gradeK,OGEN,due,note,predict,unlocked,forKey,unitQs,listen,wq,ear,mix,plan,day,verdict,mockNext,mockDue,LIFE,PT,GAP,NEED};
// 音声にする文の一覧
Core.texts=()=>{const s=new Map(),A=(t,v)=>{t=t.trim();if(t&&!s.has(t))s.set(t,v||"f")};let c=0;const alt=()=>c++%5<2?"m":"f";
 WORDS.forEach(x=>A(art(x)));SCENES.forEach(x=>{const v=alt();x.t.forEach(t=>A(t,v))});I.num.forEach((_,i)=>{for(let n=1;n<=20;n++)A(numText(i,n),(i+n)%3===0?"m":"f")});I.qa.forEach(x=>{const v=x.L?alt():"f";A(x.q,v);A(x.a,v==="f"?"m":"f")});
 I.det.map(det).concat(I.verb.map(verbM),I.order.map(order)).forEach(q=>A(q.au));for(const v in FRAMES)for(let p=0;p<6;p++)FRAMES[v].forEach((_,f)=>A(sentence(v,p,f).full));
 I.talk.forEach(x=>x.l.forEach((l,i)=>A(l.replace(/\[([^\/\]]+)[^\]]*\]/g,"$1").replace(/^— ?/,""),i%2?"m":"f")));return[...s]};
})();
