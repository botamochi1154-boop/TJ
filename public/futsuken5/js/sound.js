// 音声。audio/ のまとめファイルから1文ずつ切り出して鳴らす
(()=>{
const AU=window.AUDIO||{t:{},n:0},packs={},el=new Audio(),urls=new Map();let token=0,ready=false;el.preload="auto";
const pack=i=>packs[i]=packs[i]||fetch(`audio/p${i}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete packs[i];throw e});
const url=async t=>{if(urls.has(t))return urls.get(t);const e=AU.t[t];const b=await pack(e[0]);const u=URL.createObjectURL(new Blob([b.slice(e[1],e[1]+e[2])],{type:"audio/mpeg"}));urls.set(t,u);if(urls.size>60){const k=urls.keys().next().value;URL.revokeObjectURL(urls.get(k));urls.delete(k)}return u};
// 最初に画面に触れたときに、音を鳴らす許可をとる
const SIL="data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==";
addEventListener("pointerdown",()=>{if(ready)return;ready=true;if(el.paused){el.src=SIL;el.play().catch(()=>{ready=false})}},true);
const tts=t=>new Promise(ok=>{const s=window.speechSynthesis;if(!s)return ok(false);const u=new SpeechSynthesisUtterance(t);u.lang="fr-FR";u.rate=.85;const v=s.getVoices().find(v=>/^fr/i.test(v.lang));if(v)u.voice=v;u.onend=()=>ok(true);u.onerror=()=>ok(false);s.cancel();s.speak(u);setTimeout(()=>ok(false),6000)});
const once=async(t,my)=>{if(!AU.t[t])return tts(t);let u;try{u=await url(t)}catch(e){return my===token&&tts(t)}if(my!==token)return false;return new Promise(ok=>{let d=0;const fin=r=>{if(!d){d=1;ok(r)}};el.onended=()=>fin(true);el.onerror=()=>fin(false);el.src=u;el.play().then(()=>{},()=>fin(false));const iv=setInterval(()=>{if(d||my!==token){clearInterval(iv);fin(false)}},200)})};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
window.Sound={has:t=>!!AU.t[t],
 stop(){token++;el.pause();window.speechSynthesis&&speechSynthesis.cancel()},
 async play(list,{times=1,gap=600,on,fail}={}){Sound.stop();const my=token;list=[].concat(list).filter(Boolean);let ok=true;for(let n=0;n<times;n++){on&&on(n+1);for(let i=0;i<list.length;i++){ok=await once(list[i],my);if(my!==token)return false;if(!ok){if(fail)fail();else on&&on(0);return false}if(i<list.length-1)await wait(350);if(my!==token)return false}if(n<times-1)await wait(gap);if(my!==token)return false}on&&on(0);return ok},
 preload(){let p=Promise.resolve();for(let i=0;i<AU.n;i++)p=p.then(()=>pack(i)).catch(()=>{})}};
})();
