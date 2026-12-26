(function(){
const app=document.getElementById('app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const vow=w=>/^[aeiouyàâéèêëîïôœ]|^h(?!aricot|éros)/i.test(w);
const art=w=>{const x=C.W[w];if(!x.g||C.DAYS.includes(w))return'';return vow(w)?(x.g==='m'?'un ':'une '):(x.g==='m'?'le ':'la ')};
const head=w=>art(w)+w;
let mode='home',fb=null,lock=0,pick=[],gender=null,shown=false,tiles=null,note='',cur=null,choices=null;

// ---- 音声（端末のフランス語音声）----
const syn=window.speechSynthesis;let voice=null;
const loadVoice=()=>{if(syn)voice=syn.getVoices().find(v=>/^fr[-_]FR/i.test(v.lang))||syn.getVoices().find(v=>/^fr/i.test(v.lang))||null};
if(syn){loadVoice();syn.onvoiceschanged=loadVoice}
const say=t=>{if(!syn)return;syn.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='fr-FR';if(voice)u.voice=voice;u.rate=.85;syn.speak(u)};
const sayB=w=>syn?`<button class="say" data-say="${esc(head(w))}" aria-label="発音を聞く">♪ 発音</button>`:'';

const gtag=w=>{const x=C.W[w];return x.verb?'<span class="g v">動詞</span>':`<span class="g ${x.g}">${x.g==='m'?'男性名詞':'女性名詞'}</span>`};
function detail(w){const x=C.W[w],t=C.TAG[w],others=C.syn(w);
 return`<div class="word">${gtag(w)}<p class="fr ${x.g}" lang="fr">${esc(head(w))}</p><p class="jp">${esc(x.jp)}</p>${t?`<p class="note">使い分け：${esc(t)}${others.length?`（似た語：<span lang="fr">${esc(others.join('、'))}</span>）`:''}</p>`:''}${x.g&&!C.DAYS.includes(w)?`<p class="note" lang="fr">${x.g==='m'?'un':'une'} ${esc(w)}</p>`:''}${sayB(w)}${x.verb?`<details><summary>現在形の活用を見る</summary><table lang="fr">${['je','tu','il / elle','nous','vous','ils / elles'].map((p,i)=>x.conj[i]?`<tr><th>${p}</th><td>${esc(x.conj[i])}</td></tr>`:'').join('')}</table></details>`:''}</div>`}

// ---- 画面 ----
const stats=()=>{const n=[0,0,0,0];Object.keys(C.W).forEach(w=>n[C.level(w)]++);return n};
const bar=n=>`<div class="meter"><i class="l3" style="width:${n[3]/2.92}%"></i><i class="l2" style="width:${n[2]/2.92}%"></i><i class="l1" style="width:${n[1]/2.92}%"></i></div><p class="legend"><span><b class="l3"></b>覚えた ${n[3]}</span><span><b class="l2"></b>定着中 ${n[2]}</span><span><b class="l1"></b>学習中 ${n[1]}</span><span><b></b>未学習 ${n[0]}</span></p>`;
function home(){const D=C.D,t=C.today(),s=C.session(),n=stats(),due=C.dueList().length,goal=D.set.goal,left=Math.max(0,goal-t.q),intro=Object.values(D.intro).filter(x=>x===C.day()).length,nw=Math.min(n[0],Math.max(0,D.set.new-intro)),done=!s&&t.q>=goal;
 app.innerHTML=`<div class="screen home"><header><h1>仏単<span>292</span></h1><nav><button data-go="record">記録</button><button data-go="set">設定</button></nav></header>
 <section class="today"><p class="lab">今日の回答</p><p class="count"><b>${t.q}</b> / ${goal}問</p><div class="meter big"><i class="l3" style="width:${Math.min(100,t.q/goal*100)}%"></i></div>
 <p class="plan">${s?`途中です。あと${s.q.length-s.i}問`:done?'今日の目標は達成しました':`復習 ${due}枚${nw&&due<=100?`・新しい単語 ${nw}語`:''}`}</p>${C.streak()>1?`<p class="sub">${C.streak()}日続いています</p>`:''}</section>
 <section class="all"><p class="lab">292語の進み具合</p>${bar(n)}</section>
 ${n[0]<292&&C.day()-(D.bk||0)>=7?'<button class="link" data-go="set">記録のバックアップをおすすめします ›</button>':''}
 ${C.saveOk?'':'<p class="warn">この端末では記録を保存できません。プライベートモードを解除してください。</p>'}
 <div class="bottom"><button class="main" data-act="${s?'resume':done?'extra':'start'}">${s?'つづける':done?'もう20問やる':left<goal?'つづける':'はじめる'}</button></div></div>`}

function prep(){const s=C.session();if(!s){mode='done';return render()}
 cur=s.q[s.i];fb=null;pick=[];gender=null;shown=false;note='';tiles=null;choices=null;
 // 途中で閉じた答え合わせ済みの問題は、次へ
 if(cur.done!==undefined){C.next();return prep()}
 const type=C.typeOf(cur),x=C.W[cur.w];
 if(type==='choice'){const others=C.shuf(Object.keys(C.W).filter(w=>w!==cur.w&&C.W[w].verb===x.verb&&!C.syn(cur.w).includes(w))).slice(0,3);choices=C.shuf([cur.w,...others])}
 if(type==='tiles'){const chars=[...x.fr].filter(c=>!/[-' ’]/.test(c));const alt={é:'e',è:'é',ê:'e',e:'é',à:'a',a:'à',ç:'c',c:'ç',î:'i',i:'î',û:'u',u:'û',œ:'o',ô:'o',o:'ô'};const extra=[];for(const c of C.shuf(chars))if(alt[c]&&extra.length<2&&!extra.includes(alt[c]))extra.push(alt[c]);while(extra.length<2)extra.push('nrstl'[Math.random()*5|0]);tiles=C.shuf([...chars,...extra])}
 mode='study';render();
 if(C.D.set.auto&&(cur.d==='fj'))say(head(cur.w));
}
const spelled=()=>{const w=cur.w;let k=0;return[...w].map(c=>/[-' ’]/.test(c)?c:pick[k]!==undefined?tiles[pick[k++]]:(k++,'')).join('')};
const slots=()=>{let k=0;return[...cur.w].map(c=>{if(/[-' ’]/.test(c))return`<b class="sep">${esc(c)}</b>`;const i=pick[k++];return`<b>${i!==undefined?esc(tiles[i]):''}</b>`}).join('')};
const genderB=()=>{const x=C.W[cur.w];if(!x.g)return'';return`<div class="gender" role="group" aria-label="性を選ぶ"><button class="m" data-g="m" aria-pressed="${gender==='m'}">男性 <span lang="fr">un・le</span></button><button class="f" data-g="f" aria-pressed="${gender==='f'}">女性 <span lang="fr">une・la</span></button></div>`};
const ask=()=>{const x=C.W[cur.w];return cur.d==='fj'?`<p class="kind">${x.verb?'動詞':'名詞'}・日本語で何？</p><p class="q fr ${x.g}" lang="fr">${esc(head(cur.w))}</p>${sayB(cur.w)}`
 :`<p class="kind">${x.verb?'動詞（原形）':'名詞'}・フランス語で？</p><p class="q">${esc(x.jp)}</p>${C.TAG[cur.w]?`<p class="note">${esc(C.TAG[cur.w])}</p>`:''}`};
function study(){const s=C.D.ses,type=C.typeOf(cur),x=C.W[cur.w],left=s.q.length-s.i;
 const top=`<div class="top"><button class="x" data-go="home" aria-label="中断する">×</button><div class="meter"><i class="l3" style="width:${s.i/s.q.length*100}%"></i></div><span>あと${left}</span></div>`;
 let mid,low;
 if(fb){mid=`<div class="verdict ${fb.cls}">${fb.title}</div>${fb.yours?`<p class="yours">あなたの答え：<span>${esc(fb.yours)}</span></p>`:''}${detail(cur.w)}`;low=`<button class="main" data-act="next">次へ</button>`}
 else if(type==='intro'){mid=`<p class="kind">新しい単語</p>${detail(cur.w)}`;low=`<button class="main" data-act="seen">覚えて次へ</button>`}
 else if(type==='choice'){mid=ask();low=`<div class="choices">${choices.map(w=>`<button data-c="${esc(w)}">${esc(C.W[w].jp)}</button>`).join('')}</div>`}
 else if(type==='recall'){mid=shown?`${detail(cur.w)}<p class="hint">見る前に、意味が言えましたか？</p>`:ask()+'<p class="hint">頭の中で意味を言ってから、答えを見ましょう。</p>';
  low=shown?'<div class="two"><button class="ng" data-r="0">言えなかった</button><button class="ok" data-r="1">言えた</button></div>':'<button class="main" data-act="show">答えを見る</button>'}
 else if(type==='tiles'){const full=pick.length===[...cur.w].filter(c=>!/[-' ’]/.test(c)).length;
  mid=ask()+`<div class="slots" lang="fr" aria-label="入力中のつづり">${slots()}</div>`;
  low=`${genderB()}<div class="tiles" lang="fr">${tiles.map((c,i)=>`<button data-t="${i}" ${pick.includes(i)||full?'disabled':''} class="${pick.includes(i)?'used':''}">${esc(c)}</button>`).join('')}</div><div class="two small"><button data-act="giveup">わからない</button><button data-act="del" ${pick.length?'':'disabled'}>1字消す</button></div><button class="main" data-act="check" ${full&&(!x.g||gender)?'':'disabled'}>${full&&x.g&&!gender?'性を選んでください':'答え合わせ'}</button>`}
 else{mid=ask()+(note?`<p class="notice" role="status">${esc(note)}</p>`:'');
  low=`<form id="f">${genderB()}<input id="in" lang="fr" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" placeholder="${x.g?'冠詞なしで単語を入力':'原形を入力'}" aria-label="フランス語を入力"><div class="acc" lang="fr">${[...'éèêàâçîôûœ'].map(c=>`<button type="button" data-ins="${c}">${c}</button>`).join('')}</div><div class="two small"><button type="button" data-act="giveup">わからない</button><button class="ok" type="submit">答え合わせ</button></div></form>`}
 app.innerHTML=`<div class="screen study ${type==='type'&&!fb?'typing':''}">${top}<div class="mid">${mid}</div><div class="bottom">${low}</div></div>`}

function verdict(result,title,yours){C.answer(result);lock=performance.now();fb={cls:result===1?'ok':result?'mid':'ng',title,yours};render();if(C.D.set.auto&&cur.d==='jf')say(head(cur.w))}
function checkWritten(input){const x=C.W[cur.w],g=C.grade(input,cur.w),gOk=!x.g||gender===x.g;
 if(g==='ok')return verdict(gOk?1:.5,gOk?'○ 正解':'△ つづりは正解。性が違います',gOk?'':(gender==='m'?'男性':'女性'));
 if(g==='accent')return verdict(.5,'△ 惜しい。アクセント記号を確認',input);
 verdict(0,'× もう一度覚えましょう',input)}
function done(){const D=C.D,s=D.ses,t=C.today(),miss=s?s.miss:[];
 app.innerHTML=`<div class="screen"><div class="mid"><p class="kind">${t.q>=D.set.goal?'今日の目標を達成':'ひと区切り'}</p><p class="count"><b>${t.q}</b>問</p>${s&&s.n?`<p>${s.n}問中 ${s.ok}問を1回目で正解</p>`:''}
 ${miss.length?`<h2>明日もう一度出る単語</h2><ul class="list">${miss.map(w=>`<li><span lang="fr">${esc(head(w))}</span><span>${esc(C.W[w].jp)}</span></li>`).join('')}</ul>`:''}</div>
 <div class="bottom"><button class="main" data-go="home">ホームへ</button><button class="link" data-act="extra">もう20問やる</button></div></div>`}

const back=t=>`<header><button class="x" data-go="home" aria-label="ホームへ戻る">‹</button><h1>${t}</h1><span></span></header>`;
function record(sel){const D=C.D,words=C.order,n=stats();
 const weak=Object.keys(C.W).map(w=>[w,(C.card(w,'fj')?.l||0),(C.card(w,'jf')?.l||0)]).filter(x=>x[1]+x[2]>0).sort((a,b)=>b[1]+b[2]-a[1]-a[2]).slice(0,20);
 const days=Array.from({length:14},(_,i)=>(D.log[C.day()-13+i]||{q:0}).q),max=Math.max(D.set.goal,...days);
 app.innerHTML=`<div class="screen page">${back('記録')}<div class="mid">${bar(n)}<p class="note">「覚えた」は、仏→日と日→仏の両方で、35日あけた出題に正解した単語です。</p>
 <h2>292語の地図</h2><p class="note">四角を押すと単語が見られます。</p>${sel?detail(sel):''}<div class="grid">${words.map(w=>`<button class="l${C.level(w)}${sel===w?' sel':''}" data-w="${esc(w)}" aria-label="${esc(w)}"></button>`).join('')}</div>
 <h2>直近14日の回答数</h2><div class="chart">${days.map(q=>`<i style="height:${q/max*100}%" title="${q}問"></i>`).join('')}</div><p class="note">今日 ${C.today().q}問・最も多い日 ${Math.max(...days)}問</p>
 <h2>苦手な単語</h2>${weak.length?`<ul class="list">${weak.map(([w,a,b])=>`<li><span lang="fr">${esc(head(w))}</span><span>${esc(C.W[w].jp)}<small>仏→日 ${a}回・日→仏 ${b}回</small></span></li>`).join('')}</ul>`:'<p class="note">まだありません。</p>'}</div></div>`}
function settings(msg){const D=C.D,seg=(k,o)=>`<div class="seg">${o.map(([v,t])=>`<button data-set="${k}:${v}" aria-pressed="${D.set[k]===v}">${t}</button>`).join('')}</div>`;
 app.innerHTML=`<div class="screen page">${back('設定')}<div class="mid">
 <h2>1日の新しい単語</h2>${seg('new',[[5,'5語'],[10,'10語'],[15,'15語']])}<p class="note">10語なら、約30日で292語すべてが一度出ます。「覚えた」が揃うのは、順調で約3か月です。</p>
 <h2>1日の目標</h2>${seg('goal',[[50,'50問'],[80,'80問'],[120,'120問']])}
 <h2>発音の自動再生</h2>${seg('auto',[[1,'する'],[0,'しない']])}<p class="note">${syn?(voice?'端末のフランス語音声を使います。':'フランス語の音声が見つかりません。端末の設定で追加できる場合があります。'):'この端末では読み上げを使えません。'}</p>
 <h2>バックアップ</h2><p class="note">記録はこの端末の中だけにあります。ときどき書き出して保存してください。</p><button class="sub" data-act="export">記録を書き出す</button><label class="sub file">記録を読み込む<input type="file" id="imp" accept=".json,application/json"></label>${msg?`<p class="notice" role="status">${esc(msg)}</p>`:''}
 <h2>やり直す</h2><button class="sub danger" data-act="reset">すべての記録を消す</button></div></div>`}
let sel=null,msg='';
function render(){({home,study,done,record:()=>record(sel),set:()=>settings(msg)})[mode]()}

async function exp(){const file=new File([C.export()],`tango-${new Date().toISOString().slice(0,10)}.json`,{type:'application/json'});
 const ok=()=>{C.D.bk=C.day();C.save();msg='書き出しました。';render()};
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file]});return ok()}}catch(e){if(e.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.append(a);a.click();a.remove();ok()}

app.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
 if(d.say)return say(d.say);
 if(d.go){mode=d.go;sel=null;msg='';syn&&syn.cancel();render();return scrollTo(0,0)}
 // 解説が出た直後の2度タップは受け付けない
 if(d.act==='next'){if(performance.now()-lock<600)return;C.next();return prep()}
 if(d.act==='start'){C.start(false);return prep()}if(d.act==='extra'){C.start(true);return prep()}if(d.act==='resume')return prep();
 if(d.act==='seen'){C.introduce(cur.w);C.D.ses.q[C.D.ses.i].done=1;C.next();lock=performance.now();return prep()}
 if(d.c!==undefined){if(performance.now()-lock<400)return;const ok=d.c===cur.w;return verdict(ok?1:0,ok?'○ 正解':'× ちがいます',ok?'':C.W[d.c].jp)}
 if(d.act==='show'){shown=true;lock=performance.now();render();return C.D.set.auto&&say(head(cur.w))}
 if(d.r!==undefined){if(performance.now()-lock<600)return;C.answer(+d.r);C.next();lock=performance.now();return prep()}
 if(d.g){gender=d.g;const v=document.getElementById('in');if(v){app.querySelectorAll('[data-g]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.g===gender));return}return render()}
 if(d.t!==undefined){pick.push(+d.t);return render()}
 if(d.act==='del'){pick.pop();return render()}
 if(d.act==='check'){const s=spelled();return checkWritten(s)}
 if(d.act==='giveup')return verdict(0,'答えを確認しましょう');
 if(d.ins){const i=document.getElementById('in');i.setRangeText(d.ins,i.selectionStart,i.selectionEnd,'end');return i.focus()}
 if(d.w){sel=d.w;render();return app.querySelector('.word').scrollIntoView({block:'center'})}
 if(d.set){const[k,v]=d.set.split(':');C.D.set[k]=+v;C.save();return render()}
 if(d.act==='export')return exp();
 if(d.act==='reset'){if(confirm('すべての記録を消します。元に戻せません。よろしいですか？')){C.reset();msg='記録を消しました。';render()}}
});
app.addEventListener('pointerdown',e=>{if(e.target.closest('[data-ins]'))e.preventDefault()});
app.addEventListener('submit',e=>{e.preventDefault();const i=document.getElementById('in'),v=i.value.trim();if(!v)return i.focus();
 if(C.grade(v,cur.w)==='syn'){note=`「${v}」も近い意味の語です。ここでは別の言い方を入力してください（${cur.w.length}文字、${cur.w[0]} で始まります）。`;const keep=gender;render();gender=keep;render();return}
 if(C.W[cur.w].g&&!gender){note='先に、男性か女性かを選んでください。';render();document.getElementById('in').value=v;return}
 checkWritten(v)});
app.addEventListener('change',async e=>{if(e.target.id!=='imp'||!e.target.files[0])return;const t=await e.target.files[0].text();if(!confirm('今の記録を、ファイルの内容に置き換えます。よろしいですか？'))return;msg=C.import(t)?'記録を読み込みました。':'このファイルは読み込めません。';render()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&mode==='home')render()});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
render();
})();
