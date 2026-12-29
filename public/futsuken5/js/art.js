// 絵の問題のための絵。部品を組み合わせて、その場で描く（画像ファイルは使わない）
window.ART=(()=>{
const K="#26324a",SK="#f3c9a5",C={red:"#d9483b",blue:"#3b6fc4",green:"#3f9b5f",yellow:"#f0bd3a",white:"#fff",black:"#2b2b33",gray:"#9aa3b2",brown:"#8a5a34",pink:"#ee8fae",orange:"#ee8a2f",sky:"#cfe5f7"};
const g=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})">${c}</g>`;
const P=(d,f="none",w=2.5,st=K)=>`<path d="${d}" fill="${f}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const O=(x,y,r,f,ry=r,w=2.5)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}" stroke="${K}" stroke-width="${w}"/>`;
const R=(x,y,w,h,f,r=2,s=2.5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${K}" stroke-width="${s}"/>`;
const T=(x,y,t,s=12,f=K,w=700)=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" text-anchor="middle" fill="${f}" font-family="Arial,sans-serif">${t}</text>`;
const L=(a,b,c,d,w=2.5,st=K)=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${st}" stroke-width="${w}" stroke-linecap="round"/>`;
// ---- もの（原点は足元の中央、およそ40×40）----
const o={
 table:()=>R(-34,-34,68,7,C.brown)+L(-28,-27,-28,0,5,C.brown)+L(28,-27,28,0,5,C.brown),
 chair:()=>R(-13,-46,5,46,C.brown,1)+R(-13,-22,27,6,C.brown,1)+R(9,-17,5,17,C.brown,1),
 bed:()=>R(-40,-18,80,12,C.white)+R(-40,-18,80,10,C.blue)+R(-44,-36,6,36,C.brown)+R(38,-26,6,26,C.brown)+R(-37,-25,20,8,C.white,4),
 door:()=>R(-15,-58,30,58,C.brown)+O(9,-28,2,C.yellow),
 window:()=>R(-22,-46,44,38,C.sky)+L(0,-46,0,-8)+L(-22,-27,22,-27),
 house:()=>R(-28,-34,56,34,"#fdf3dc")+P("M-34-32 L0-62 L34-32Z",C.red)+R(-7,-20,14,20,C.brown)+R(12,-26,11,10,C.sky)+R(-23,-26,11,10,C.sky),
 tree:()=>R(-4,-22,8,22,C.brown)+O(0,-40,21,C.green,23),
 flower:c=>L(0,0,0,-24,3,C.green)+[0,72,144,216,288].map(a=>`<circle cx="${8*Math.cos(a*Math.PI/180)}" cy="${-30+8*Math.sin(a*Math.PI/180)}" r="6.500" fill="${C[c||"pink"]}" stroke="${K}" stroke-width="1.5"/>`).join("")+O(0,-30,5,C.yellow,5,1.5),
 car:c=>P("M-36-8 Q-36-20 -24-21 L-14-34 L14-34 L25-21 Q36-20 36-8Z",C[c||"red"])+P("M-11-31 L-1-31 L-1-21 L-18-21Z",C.sky,2)+P("M3-31 L12-31 L19-21 L3-21Z",C.sky,2)+O(-19,-6,7.500,C.black)+O(19,-6,7.500,C.black),
 bus:()=>R(-42,-40,84,34,C.green,6)+[-34,-16,2,20].map(x=>R(x,-33,13,12,C.sky,1,2)).join("")+O(-24,-5,7,C.black)+O(24,-5,7,C.black),
 train:()=>R(-46,-42,92,34,C.blue,8)+[-38,-20,-2,16].map(x=>R(x,-35,13,13,C.sky,1,2)).join("")+R(34,-35,9,24,C.white,2,2)+[-32,-12,12,32].map(x=>O(x,-5,5,C.black)).join("")+L(-54,1,54,1,3,C.gray),
 plane:()=>P("M-44-24 Q-40-32 0-31 L34-31 Q46-27 34-22 L-36-19Z",C.white)+P("M-6-27 L-22-6 L-12-6 L12-25Z",C.blue)+P("M-42-26 L-50-44 L-40-44 L-28-29Z",C.blue)+[6,14,22].map(x=>O(x,-27,1.600,C.sky,1.600,1)).join(""),
 bike:()=>O(-19,-13,13,"none")+O(19,-13,13,"none")+P("M-19-13 L-7-32 L13-32 L0-13Z M13-32 L19-13 M13-32 L10-41 L19-42 M-7-32 L-10-38 M-16-38 L-5-38","none",3,C.red),
 boat:()=>P("M-34-14 L34-14 L24 0 L-24 0Z",C.brown)+L(0,-14,0,-52)+P("M3-50 L28-19 L3-19Z",C.white),
 dog:c=>P("M-20-22 Q-28-34 -30-36","none",4,C.brown)+O(-2,-20,19,C[c||"brown"],10)+R(-17,-13,6,13,C[c||"brown"],2,2)+R(8,-13,6,13,C[c||"brown"],2,2)+O(20,-31,11,C[c||"brown"],10)+P("M13-39 Q7-30 12-24Z",C.black,2)+`<circle cx="23" cy="-33" r="1.900" fill="${c==="black"?"#fff":K}"/>`+O(31,-29,2.500,C.black),
 cat:c=>P("M-17-12 Q-34-18 -26-38","none",4,C[c||"gray"]==="#fff"?K:C[c||"gray"])+O(-2,-14,16,C[c||"gray"],13)+O(12,-31,11,C[c||"gray"],10)+P("M3-37 L4-49 L12-41Z M14-41 L21-48 L22-36Z",C[c||"gray"],2)+`<circle cx="8" cy="-32" r="1.800" fill="${c==="black"?"#fff":K}"/><circle cx="16" cy="-32" r="1.800" fill="${c==="black"?"#fff":K}"/>`+P("M10-27 L12-26 L14-27","none",1.500,c==="black"?"#fff":K)+L(-1,-28,5,-29,1.2)+L(19,-29,25,-28,1.2),
 bird:()=>O(0,-18,14,C.blue,10)+O(14,-28,8,C.blue)+P("M21-29 L29-27 L21-25Z",C.yellow,2)+`<circle cx="16" cy="-30" r="1.600" fill="${K}"/>`+P("M-4-20 Q-14-34 -22-28 Q-14-14 -2-14Z",C.sky,2)+L(-2,-8,-2,0,2)+L(5,-8,5,0,2),
 horse:()=>O(-2,-28,22,C.brown,11)+[-18,-9,8,16].map(x=>R(x,-22,5,22,C.brown,2,2)).join("")+P("M12-34 L22-54 L31-52 L38-41 L33-37 L26-41 L20-27Z",C.brown)+P("M12-36 Q12-52 22-56","none",5,C.black)+P("M-23-30 Q-34-24 -30-10","none",5,C.black),
 fish:()=>P("M-22-14 Q0-34 20-14 Q0 6 -22-14Z",C.blue)+P("M-20-14 L-34-25 L-34-3Z",C.blue)+`<circle cx="9" cy="-17" r="2" fill="#fff"/>`,
 apple:c=>P("M0-26 Q-20-33 -18-13 Q-14 2 0-1 Q14 2 18-13 Q20-33 0-26Z",C[c||"red"])+P("M0-26 Q0-34 5-37","none",2.500,C.brown),
 banana:()=>P("M-20-24 Q-14 0 16-4 L18-9 Q-4-8 -14-27Z",C.yellow),
 bread:()=>`<g transform="rotate(-24 0 -14)">${R(-32,-21,64,14,"#d99a4e",7)}${[-18,-4,10].map(x=>L(x,-18,x+7,-10,2,C.brown)).join("")}</g>`,
 cake:()=>R(-22,-22,44,22,"#fbe3c0",3)+R(-22,-28,44,9,C.pink,4)+[-11,0,11].map(x=>L(x,-28,x,-40,3,C.blue)+`<circle cx="${x}" cy="-43" r="2.800" fill="${C.orange}"/>`).join(""),
 cheese:()=>P("M-24 0 L-24-14 L22-26 L22 0Z",C.yellow)+O(-8,-6,3,"#d99f1f")+O(9,-13,4,"#d99f1f"),
 egg:()=>O(0,-14,11,"#fff6e6",14),
 coffee:()=>P("M-14-20 L14-20 L11-2 L-11-2Z",C.white)+P("M13-17 Q24-16 21-9 Q18-5 12-7","none")+O(0,-20,14,C.brown,3.500)+P("M-5-27 Q-9-32 -5-37 M4-27 Q0-32 4-37","none",2,C.gray),
 glass:c=>P("M-10-30 L10-30 L8 0 L-8 0Z","#eef6fc")+P("M-9-20 L9-20 L7.500-1.500 L-7.500-1.500Z",c?C[c]:C.sky,1),
 wine:()=>P("M-10-38 Q-11-20 0-18 Q11-20 10-38Z","#eef6fc")+P("M-9.500-30 Q-8-20 0-19.500 Q8-20 9.500-30Z","#8c1f3a",1)+L(0,-18,0,-2)+L(-8,0,8,0),
 bottle:()=>P("M-4-46 L4-46 L4-34 Q11-29 11-22 L11 0 L-11 0 L-11-22 Q-11-29 -4-34Z",C.green)+R(-9,-19,18,11,C.white,1,1.500),
 book:c=>P("M0-24 Q-14-31 -27-25 L-27-3 Q-14-9 0-2 Q14-9 27-3 L27-25 Q14-31 0-24Z",C.white)+L(0,-24,0,-2)+[-20,-14].map(y=>L(-21,y,-6,y+2,1.500,C.gray)+L(6,y+2,21,y,1.500,C.gray)).join(""),
 closedbook:c=>R(-14,-34,28,34,C[c||"red"],2)+R(-8,-27,16,7,C.white,1,1.500),
 journal:()=>R(-22,-32,44,32,C.white,1)+T(0,-22,"JOURNAL",7)+[-17,-12,-7].map(y=>L(-17,y,-2,y,1.500,C.gray)).join("")+R(3,-18,14,12,C.gray,1,1),
 phone:()=>R(-10,-36,20,36,C.black,4)+R(-7,-31,14,24,C.sky,1,1),
 key:()=>O(-15,-12,8,"none",8,4)+L(-7,-12,20,-12,4)+L(14,-12,14,-4,4)+L(20,-12,20,-5,4),
 bag:c=>P("M-9-28 Q-9-42 0-42 Q9-42 9-28","none",3.500)+R(-20,-28,40,28,C[c||"brown"],4)+R(-5,-20,10,6,C.yellow,1,1.500),
 suitcase:()=>P("M-8-36 L-8-44 L8-44 L8-36","none",3.500)+R(-24,-36,48,34,C.orange,4)+L(-12,-36,-12,-2)+L(12,-36,12,-2),
 umbrella:()=>P("M-28-26 Q0-62 28-26 Q18-32 9-26 Q0-32 -9-26 Q-18-32 -28-26Z",C.red)+P("M0-28 L0-6 Q0 1 -7-3","none",3),
 hat:c=>O(0,-6,26,C[c||"black"],5)+P("M-15-7 L-13-28 L13-28 L15-7Z",C[c||"black"])+P("M-15-9 L15-9","none",4,C.red),
 skirt:c=>P("M-11-36 L11-36 L23 0 L-23 0Z",C[c||"red"])+L(-11,-32,11,-32,3),
 shirt:c=>P("M-10-40 L10-40 L26-30 L20-19 L14-23 L14 0 L-14 0 L-14-23 L-20-19 L-26-30Z",C[c||"white"])+P("M-6-40 L0-32 L6-40","none"),
 shoes:()=>[-16,10].map(x=>P(`M${x-8}-14 L${x}-14 Q${x+4}-7 ${x+15}-6 Q${x+18}-1 ${x+14} 0 L${x-8} 0Z`,C.brown)).join(""),
 tv:()=>R(-28,-42,56,36,C.black,3)+R(-24,-38,48,28,C.sky,1,1)+L(-12,0,12,0,4)+L(0,-6,0,0,4),
 computer:()=>R(-22,-36,44,28,C.black,2)+R(-19,-33,38,22,C.sky,1,1)+P("M-28 0 L-22-8 L22-8 L28 0Z",C.gray),
 guitar:()=>`<g transform="rotate(35 0 -20)">${O(0,-4,14,"#d99a4e")}${O(0,-20,10,"#d99a4e")}${O(0,-10,4,C.black)}${R(-3,-56,6,38,C.brown,1)}</g>`,
 piano:()=>P("M-34-42 L34-42 L34-24 L-34-24Z",C.black)+R(-34,-25,68,10,C.white,1)+[-26,-18,-6,2,10,22].map(x=>R(x,-25,4,6,C.black,0,1)).join("")+R(-32,-15,6,15,C.black)+R(26,-15,6,15,C.black),
 ball:()=>O(0,-13,13,C.white)+P("M0-20 L6-15 L4-8 L-4-8 L-6-15Z",C.black,1),
 racket:()=>`<g transform="rotate(30 0 -20)">${O(0,-34,12,"#f7f3d8",15)}${L(-8,-34,8,-34,1)}${L(0,-46,0,-22,1)}${L(-6,-42,-6,-26,1)}${L(6,-42,6,-26,1)}${L(0,-19,0,0,5,C.red)}</g>`+O(24,-8,5,C.yellow),
 letter:()=>R(-24,-32,48,32,C.white)+P("M-24-32 L0-12 L24-32","none"),
 mountain:()=>P("M-50 0 L-16-54 L6-20 L20-40 L50 0Z",C.green)+P("M-26-38 L-16-54 L-6-38 L-13-42 L-19-37Z",C.white,2),
 sea:()=>P("M-60-20 Q-50-28 -40-20 T-20-20 T0-20 T20-20 T40-20 T60-20 L60 6 L-60 6Z",C.blue)+P("M-44-8 Q-37-13 -30-8 M4-6 Q11-11 18-6","none",2,C.white),
 clock:(h,m=0)=>{const a=(h%12+m/60)*30-90,b=m*6-90,c=(d,r)=>[r*Math.cos(d*Math.PI/180),-36+r*Math.sin(d*Math.PI/180)];const[x,y]=c(a,17),[u,v]=c(b,26);return O(0,-36,35,C.white,35,3.500)+[1,2,3,4,5,6,7,8,9,10,11,12].map(n=>{const[p,q]=c(n*30-90,28);return T(p.toFixed(1),(q+3.3).toFixed(1),n,9)}).join("")+L(0,-36,x.toFixed(1),y.toFixed(1),4.500)+L(0,-36,u.toFixed(1),v.toFixed(1),2.800)+`<circle cx="0" cy="-36" r="3" fill="${K}"/>`},
 cal:t=>R(-24,-44,48,44,C.white)+R(-24,-44,48,13,C.red)+T(0,-9,t,20),
 sign:t=>R(-34,-60,68,60,"#fdf3dc")+R(-30,-55,60,15,C.blue,2,2)+T(0,-44,t,t.length>8?8.5:10.5,"#fff")+R(-8,-24,16,24,C.brown)+R(-27,-32,13,13,C.sky,1,2)+R(14,-32,13,13,C.sky,1,2),
 church:()=>R(-14,-34,42,34,"#fdf3dc")+R(-30,-48,18,48,"#fdf3dc")+P("M-33-48 L-21-70 L-9-48Z",C.blue)+L(-21,-70,-21,-82,2.5)+L(-25,-77,-17,-77,2.5)+P("M2 0 L2-14 Q8-22 14-14 L14 0Z",C.brown),
 euros:t=>R(-24,-24,48,24,"#cfe6cf",3)+T(0,-7,t+" €",14),
 money:()=>R(-26,-20,44,20,"#cfe6cf",2)+T(-4,-5,"€",14)+O(20,-6,8,C.yellow)+T(20,-2,"€",9),
 cup:()=>o.coffee(),chicken:()=>P("M-24-10 Q-20-32 4-28 Q24-24 20-8 Q10 0 -24-10Z","#d99a4e")+L(18,-12,33,-18,5,"#f5e6cf")+O(35,-19,4,"#f5e6cf"),
 salad:()=>P("M-26-18 L26-18 Q22 0 0 0 Q-22 0 -26-18Z",C.white)+O(-10,-21,10,C.green,7)+O(8,-22,11,C.green,8)+O(0,-24,5,C.red),
 icecream:()=>P("M-11-22 L11-22 L0 4Z","#d99a4e")+O(0,-29,13,C.pink,12),
 meat:()=>O(0,-14,24,"#b5523f",13)+O(-7,-15,6,C.white,4),
 star:()=>P("M0-34 L6-20 L21-19 L9-9 L13 6 L0-3 L-13 6 L-9-9 L-21-19 L-6-20Z",C.yellow),
 plate:()=>O(0,-5,28,C.white,7),
};
// ---- 人。pose で手足、hold で持ちもの ----
const HAIR={m:C.black,f:C.brown,b:C.brown,g:C.orange,om:"#e3e6ec",of:"#e3e6ec"};
function person(k="m",z={}){const small=k==="b"||k==="g",fem=k==="f"||k==="g"||k==="of",cl=C[z.c]||({m:C.blue,f:C.red,b:C.green,g:C.pink,om:C.gray,of:"#8f79b8"})[k],hair=C[z.hair]||HAIR[k];
 const ps=z.pose||"stand",A={stand:[[-13,-38],[13,-38]],walk:[[-15,-42],[15,-44]],run:[[-19,-52],[19,-54]],up:[[-20,-82],[20,-82]],wave:[[-13,-38],[21,-84]],eat:[[-13,-40],[9,-68]],hold:[[-13,-40],[20,-52]],both:[[-15,-50],[15,-50]],sing:[[-19,-60],[14,-68]],dance:[[-22,-78],[21,-48]],phone:[[-13,-40],[14,-78]],hot:[[-13,-40],[8,-88]],cold:[[8,-52],[-8,-50]],belly:[[-4,-42],[4,-42]],head:[[-14,-84],[14,-84]]}[ps]||[[-13,-38],[13,-38]];
 const G={walk:[[-12,0],[13,0]],run:[[-22,-10],[17,0]],dance:[[-8,0],[21,-14]],sing:[[-6,0],[6,0]]}[ps]||[[-6,0],[6,0]];
 const sit=z.sit,face=z.face||"smile";
 const pants=fem?SK:C[z.pants]||"#4b566d";
 const legs=sit?(sit===1?R(-10,-27,20,5,C.brown,1,2)+L(-7,-22,-8,0,3.5,C.brown)+L(7,-22,8,0,3.5,C.brown):"")+L(-5,-32,16,-28,7,K)+L(-5,-32,16,-28,5,pants)+L(16,-28,16,0,7,K)+L(16,-28,16,0,5,pants)+L(16,0,23,0,5):G.map(([x,y],i)=>L(i?4:-4,-32,x,y,8,K)+L(i?4:-4,-32,x,y,5.500,pants)+L(x,y,x+(ps==="walk"||ps==="run"?7:i?5:-5),y,5)).join("");
 const body=fem&&!z.pantsf?P("M-8-62 L8-62 L15-24 L-15-24Z",cl):P("M-10-62 L10-62 L10-30 L-10-30Z",cl);
 const arm=([x,y],i)=>L(i?8:-8,-58,x,y,7.500,K)+L(i?8:-8,-58,x,y,5,z.sleeve||cl)+`<circle cx="${x}" cy="${y}" r="3.600" fill="${SK}" stroke="${K}" stroke-width="1.600"/>`;
 const long=fem?P(k==="g"?"M-14-78 Q-22-66 -19-58 M14-78 Q22-66 19-58":"M-13-80 Q-17-62 -13-56 L13-56 Q17-62 13-80Z",hair,k==="g"?6:2.500,k==="g"?hair:K):"";
 const head=O(0,-76,13,SK)+(k==="om"?P("M-13-76 Q-14-86 -9-86 M13-76 Q14-86 9-86","none",4,"#b9bfca"):P("M-13-76 Q-15-91 0-91 Q15-91 13-76 Q8-84 0-83 Q-8-84 -13-76Z",hair))+(z.glasses?O(-5,-76,4,"none",4,1.500)+O(5,-76,4,"none",4,1.500)+L(-1,-76,1,-76,1.5):face==="sleep"?P("M-8-75 Q-5-72 -2-75 M2-75 Q5-72 8-75","none",1.800):`<circle cx="-5" cy="-76" r="1.700" fill="${K}"/><circle cx="5" cy="-76" r="1.700" fill="${K}"/>`)+
  ({smile:P("M-5-70 Q0-65 5-70","none",1.900),sad:P("M-5-67 Q0-72 5-67","none",1.900)+P("M-6-72 Q-8-67 -6-66 Q-4-67 -6-72Z",C.blue,1),open:O(0,-68,3.500,"#7a2430",4,1.500),flat:P("M-4-69 L4-69","none",1.900),sleep:P("M-3-69 Q0-67 3-69","none",1.900)})[face]+(k==="om"?P("M-6-71 Q0-74 6-71","none",3,"#cfd4dd"):"");
 const hold=z.hold?g(A[1][0]+(z.hx??3),A[1][1]+(z.hy??8),z.hs||.5,typeof z.hold==="function"?z.hold():o[z.hold](z.hc)):"";
 const hat=z.hat?g(0,-84,.62,o.hat(z.hat)):"";
 const inner=(z.back||"")+long+legs+body+arm(A[0],0)+head+(z.over?hold+arm(A[1],1):arm(A[1],1)+hold)+hat+(z.extra||"");
 return small?`<g transform="scale(.74)">${inner}</g>`:inner}
const lying=(k)=>`<g transform="translate(-24 -27) rotate(90) ">${""}</g>`+o.bed()+g(-26,-28,.9,O(0,0,11,SK)+P("M-11 0 Q-12-13 0-13 Q12-13 11 0 Q5-7 -11 0Z",HAIR[k])+P("M-7 1 Q-4 4 -2 1 M2 1 Q4 4 7 1","none",1.800))+R(-15,-30,52,16,C.blue,6)+T(2,-44,"z",13)+T(14,-54,"z",17);
// ---- 背景 ----
const ground=(c="#dfe9d8")=>`<rect x="0" y="92" width="160" height="28" fill="${c}"/>`,floor=`<rect x="0" y="94" width="160" height="26" fill="#efe6d8"/>`;
const sun=(x=134,y=24,r=12)=>[0,45,90,135,180,225,270,315].map(a=>L((x+(r+4)*Math.cos(a*Math.PI/180)).toFixed(1),(y+(r+4)*Math.sin(a*Math.PI/180)).toFixed(1),(x+(r+10)*Math.cos(a*Math.PI/180)).toFixed(1),(y+(r+10)*Math.sin(a*Math.PI/180)).toFixed(1),3,C.orange)).join("")+O(x,y,r,C.yellow);
const cloud=(x,y,s=1,f="#fff")=>g(x,y,s,P("M-20 8 Q-30 6 -25-3 Q-22-13 -10-9 Q-3-20 8-11 Q20-13 21-2 Q29 6 18 8Z",f));
const rain=()=>[20,44,68,92,116,140].flatMap(x=>[44,66].map((y,i)=>L(x+i*10,y,x+i*10-4,y+11,2.500,C.blue))).join("");
const snow=()=>[18,42,66,90,114,138].flatMap(x=>[44,64,82].map((y,i)=>`<circle cx="${x+i*8}" cy="${y}" r="3" fill="#fff" stroke="${C.blue}" stroke-width="1.200"/>`)).join("");
const moon=()=>P("M134 14 A14 14 0 1 0 146 36 A11 11 0 1 1 134 14Z",C.yellow,2);
const wrap=(inner,bg="#f7fafc")=>`<svg viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect width="160" height="120" fill="${bg}"/>${inner}</svg>`;
const speech=(x,y,t,w=44,s=12)=>P(`M${x-w/2} ${y-15} h${w} v22 h${-w/2+4} l-8 8 v-8 h${-w/2+4}Z`,"#fff",2)+T(x,y,t,s);
const no=(x,y,r=20)=>O(x,y,r,"none",r,4).replace(new RegExp(K,"g"),C.red)+L(x-r*.7,y-r*.7,x+r*.7,y+r*.7,4,C.red);
return{o,g,person,lying,ground,floor,sun,cloud,rain,snow,moon,wrap,speech,no,C,L,P,O,R,T}})();
