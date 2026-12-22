// 音声：読み上げ（端末の音声 → Claudeの音声）、音声認識、録音。使えない環境では自己チェックに切り替える
{
const V=FR.voice={tts:null,rec:true,mic:true},S=FR.store,syn=window.speechSynthesis;
let vs=[];const load=()=>{try{vs=syn.getVoices().filter(v=>/^fr/i.test(v.lang)).sort((a,b)=>(/FR/.test(b.lang)-/FR/.test(a.lang))||(b.localService-a.localService));V.onready&&V.onready()}catch(e){}};
if(syn){load();try{syn.addEventListener("voiceschanged",load)}catch(e){}}
V.init=async()=>{try{if(window.claude&&claude.use){V.tts=await claude.use("tts");V.onready&&V.onready()}}catch(e){}};
V.engine=()=>{const w=S.get().set.voice;if(w==="claude"&&V.tts)return"claude";if(w==="device"&&syn)return"device";return vs.length?"device":V.tts?"claude":syn?"device":null};
V.label=()=>({claude:"Claude の音声",device:vs.length?"端末のフランス語音声（"+vs[0].name+"）":"端末の音声（フランス語音声が見つかりません）"})[V.engine()]||"利用できません";
let keepU;
V.say=async(t,slow)=>{const e=V.engine(),r=S.get().set.rate*(slow?.75:1);t=t.replace(/___/g,"").replace(/’/g,"'");if(!e)return false;
 try{if(e==="claude"){await V.tts.speak(t,{language:"fr",rate:Math.max(.7,r)});return true}
  return await new Promise(ok=>{syn.cancel();const u=keepU=new SpeechSynthesisUtterance(t);u.lang="fr-FR";if(vs[0])u.voice=vs[0];u.rate=r;let st=0;u.onstart=()=>st=1;u.onend=()=>ok(true);u.onerror=x=>ok(/interrupted|canceled/.test(x.error));syn.speak(u);setTimeout(()=>{if(!st&&!syn.speaking)ok(false)},2500);setTimeout(()=>ok(true),15000)})}
 catch(x){return x&&x.code==="viewer_stopped"}};
V.stop=()=>{try{syn&&syn.cancel();V.tts&&V.tts.stop()}catch(e){}};
const R=window.SpeechRecognition||window.webkitSpeechRecognition;V.rec=!!R;V.mic=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
let cur=null;
V.listen=()=>new Promise((ok,no)=>{V.stop();const r=cur=new R();r.lang="fr-FR";r.maxAlternatives=5;r.interimResults=false;let got=0;r.onresult=e=>{got=1;ok([...e.results[0]].map(a=>a.transcript))};r.onerror=e=>{got=1;if(/not-allowed|service-not-allowed|audio-capture|language-not/.test(e.error))V.rec=false;no(e.error)};r.onend=()=>{cur=null;if(!got)no("no-speech")};try{r.start()}catch(e){no("start")}});
V.stopListen=()=>{try{cur&&cur.stop()}catch(e){}};
let mr=null;
V.record=async()=>{V.stop();let st;try{st=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){V.mic=false;throw e}const ch=[];mr=new MediaRecorder(st);mr.ondataavailable=e=>ch.push(e.data);const m=mr;const p=new Promise(ok=>m.onstop=()=>{st.getTracks().forEach(t=>t.stop());ok(URL.createObjectURL(new Blob(ch,{type:m.mimeType})))});m.start();setTimeout(()=>{if(m.state==="recording")m.stop()},30000);return{done:p}};
V.stopRecord=()=>{if(mr&&mr.state==="recording")mr.stop()};
}
