// 絵の問題。1組＝[文1, 訳1, 絵1, 文2, 訳2, 絵2]。2枚は1か所だけ違うようにする
window.SCENES=(()=>{
const{o,g,person,lying,ground,floor,sun,cloud,rain,snow,moon,wrap,speech,no,C,L,P,O,R,T}=ART;
const F=(...a)=>wrap(floor+a.join("")),G=(...a)=>wrap(ground()+a.join("")),N=(...a)=>wrap(ground("#4d6b57")+moon()+a.join(""),"#33415e"),B=(...a)=>wrap(a.join(""));
const p=(k,x,z,s=1)=>g(x,108,s,person(k,z)),b=(n,x,y,s=1,...a)=>g(x,y,s,o[n](...a));
const tbl=(y=108)=>b("table",80,y,1.25);
const cat=(pos,c)=>pos==="on"?tbl()+b("cat",80,66,.9,c):pos==="under"?tbl()+b("cat",78,107,.75,c):pos==="front"?tbl(100)+b("cat",80,114,.95,c):tbl()+b("cat",140,108,.8,c);
const bigclock=(h,m)=>B(b("clock",80,103,1.3,h,m)),cal=n=>B(b("cal",80,96,1.7,n)),shop=t=>G(b("sign",80,104,1.35,t));
const flag=(cs,vert=1)=>cs;
const temp=(hot)=>"";
const row=(n,y,s,k,gap,...a)=>Array.from({length:k},(_,i)=>b(n,80-(k-1)*gap/2+i*gap,y,s,...a)).join("");
const walkers=(z)=>p("m",62,z)+p("f",100,z);
const X=[
// 数・有無
["Il y a un chat sur la table.","テーブルの上に猫が1匹います。",F(cat("on")),"Il y a un chat sous la table.","テーブルの下に猫が1匹います。",F(cat("under"))],
["Le chien est devant la maison.","犬は家の前にいます。",G(b("house",80,98,1.25),b("dog",80,114,.8)),"Le chien est à côté de la maison.","犬は家の横にいます。",G(b("house",58,104,1.25),b("dog",122,106,.8))],
["Il y a des pommes sur la table.","テーブルの上にりんごがいくつかあります。",F(tbl(),row("apple",66,.8,3,28)),"Il y a une pomme sur la table.","テーブルの上にりんごが1つあります。",F(tbl(),b("apple",80,66,.8))],
["Il n'y a pas de voiture devant l'hôtel.","ホテルの前に車はありません。",G(b("sign",80,100,1.35,"HÔTEL")),"Il y a une voiture devant l'hôtel.","ホテルの前に車が1台あります。",G(b("sign",80,98,1.35,"HÔTEL"),b("car",80,116,.85))],
["Il n'y a personne dans la rue.","通りにだれもいません。",G(b("house",34,96,.9),b("house",126,96,.9),R(0,100,160,20,"#d5d8de",0,0)),"Il y a des gens dans la rue.","通りに人々がいます。",G(b("house",34,96,.9),b("house",126,96,.9),R(0,100,160,20,"#d5d8de",0,0),p("m",60,{pose:"walk"},.8),p("f",90,{pose:"walk"},.8),p("om",116,{},.8))],
["Elle a deux enfants.","彼女には子どもが2人います。",F(p("f",50),p("b",84),p("g",112)),"Elle a un enfant.","彼女には子どもが1人います。",F(p("f",60),p("b",98))],
["Il y a trois livres sur la table.","テーブルの上に本が3冊あります。",F(tbl(),b("closedbook",48,66,.75,"red"),b("closedbook",80,66,.75,"blue"),b("closedbook",112,66,.75,"green")),"Il y a deux livres sur la table.","テーブルの上に本が2冊あります。",F(tbl(),b("closedbook",60,66,.75,"red"),b("closedbook",100,66,.75,"blue"))],
["Les clés sont dans le sac.","鍵はかばんの中にあります。",F(b("key",80,52,1),b("bag",80,108,1.6),P("M58 72 L102 72 L102 78 L58 78Z",C.brown)),"Les clés sont à côté du sac.","鍵はかばんの横にあります。",F(b("bag",58,108,1.4),b("key",120,108,1))],
["Il y a un oiseau dans l'arbre.","木に鳥が1羽います。",G(b("tree",80,108,1.6),b("bird",80,54,.8)),"Il y a un oiseau sous l'arbre.","木の下に鳥が1羽います。",G(b("tree",64,106,1.6),b("bird",108,112,.8))],
["Il y a beaucoup de monde dans le bus.","バスの中は人でいっぱいです。",G(b("bus",80,110,1.7),[29,60,91,121].map(x=>g(x,64,.62,O(0,-2,9,"#f3c9a5"))).join("")),"Il n'y a personne dans le bus.","バスにはだれも乗っていません。",G(b("bus",80,110,1.7))],
["Il y a un chien derrière la chaise.","椅子の後ろに犬が1匹います。",F(b("dog",44,108,.95),b("chair",112,108,1.5)),"Il y a un chien sur la chaise.","椅子の上に犬が1匹います。",F(b("chair",80,110,1.5),b("dog",82,84,.75))],
["Il y a des fleurs sur la table.","テーブルの上に花があります。",F(tbl(),b("glass",80,66,1),b("flower",74,46,.7),b("flower",88,44,.7,"red")),"Il n'y a rien sur la table.","テーブルの上には何もありません。",F(tbl())],
// 動作
["Elle mange une pomme.","彼女はりんごを食べています。",F(p("f",80,{pose:"eat",hold:"apple",hs:.55,hx:2,hy:4,face:"open"},1.1)),"Elle mange un gâteau.","彼女はケーキを食べています。",F(p("f",80,{pose:"eat",hold:"cake",hs:.5,hx:6,hy:5,face:"open"},1.1))],
["Il lit un livre.","彼は本を読んでいます。",F(p("m",80,{pose:"both",over:1,hold:"book",hs:.75,hx:-15,hy:8},1.1)),"Il lit un journal.","彼は新聞を読んでいます。",F(p("m",80,{pose:"both",over:1,hold:"journal",hs:1,hx:-15,hy:12},1.1))],
["Elle téléphone.","彼女は電話をしています。",F(p("f",80,{pose:"phone",hold:"phone",hs:.45,hx:1,hy:9,face:"open"},1.1)),"Elle chante.","彼女は歌っています。",F(p("f",80,{pose:"sing",face:"open"},1.1),T(118,34,"♪",20),T(38,30,"♫",20))],
["Il dort.","彼は眠っています。",F(g(80,106,1.35,lying("m"))),"Il travaille.","彼は仕事をしています。",F(p("m",50,{sit:1},1),b("table",100,108,1),b("computer",96,74,.8))],
["Les enfants jouent au football.","子どもたちはサッカーをしています。",G(p("b",50,{pose:"run"},1.1),p("g",112,{pose:"run"},1.1),b("ball",82,112,.8)),"Les enfants jouent au tennis.","子どもたちはテニスをしています。",G(p("b",44,{pose:"up",hold:"racket",hs:.7,hx:0,hy:6},1.1),p("g",116,{pose:"wave",hold:"racket",hs:.7,hx:0,hy:6},1.1))],
["Il court.","彼は走っています。",G(p("m",80,{pose:"run"},1.1),L(30,60,46,60),L(26,72,44,72)),"Il marche.","彼は歩いています。",G(p("m",80,{pose:"walk"},1.1))],
["Elle joue du piano.","彼女はピアノを弾いています。",F(p("f",42,{sit:1},1),b("piano",104,108,1.15)),"Elle joue de la guitare.","彼女はギターを弾いています。",F(p("f",80,{pose:"both",over:1,hold:"guitar",hs:.8,hx:-18,hy:14},1.1))],
["Ils dansent.","彼らは踊っています。",F(p("m",54,{pose:"dance"}),p("f",106,{pose:"dance"}),T(80,24,"♪",20)),"Ils mangent.","彼らは食べています。",F(p("m",30,{sit:1}),b("table",82,108,.85),b("chicken",82,79,.7),g(136,108,1,`<g transform="scale(-1 1)">${person("f",{sit:1})}</g>`))],
["Il boit du café.","彼はコーヒーを飲んでいます。",F(p("m",80,{pose:"eat",hold:"coffee",hs:.65,hx:7,hy:6},1.1)),"Il boit de l'eau.","彼は水を飲んでいます。",F(p("m",80,{pose:"eat",hold:"glass",hs:.6,hx:5,hy:7},1.1))],
["Elle regarde la télévision.","彼女はテレビを見ています。",F(p("f",42,{sit:1}),b("table",116,108,.75),b("tv",116,84,.95)),"Elle écoute la radio.","彼女はラジオを聴いています。",F(p("f",42,{sit:1}),b("table",116,108,.75),R(96,66,40,18,C.orange),O(106,75,6,C.white),R(117,70,14,4,C.white,1,1.5),T(116,54,"♪",18))],
["Il écrit une lettre.","彼は手紙を書いています。",F(p("m",46,{sit:1}),b("table",100,108,1),R(82,70,26,5,C.white,1,2),L(106,70,116,54,3.5,C.orange)),"Il envoie une lettre.","彼は手紙を出しています。",G(p("m",56,{pose:"hold",hold:"letter",hs:.55,hx:6,hy:4},1),R(104,42,28,66,C.yellow,4),R(109,54,18,5,C.black,1,1),T(118,76,"POSTE",7))],
["Elle ouvre la porte.","彼女はドアを開けています。",F(R(88,22,42,86,"#5a4632",1),P("M130 22 L106 14 L106 116 L130 108Z",C.brown),p("f",62,{pose:"hold"},1)),"Elle ferme la fenêtre.","彼女は窓を閉めています。",F(b("window",112,86,1.3),p("f",60,{pose:"hold"},1))],
["Il achète du pain.","彼はパンを買っています。",G(b("sign",48,102,1.2,"BOULANGERIE"),p("m",118,{pose:"hold",hold:"bread",hs:.75,hx:3,hy:4},.95)),"Il achète des fleurs.","彼は花を買っています。",G(b("sign",48,102,1.2,"FLEURS"),p("m",116,{pose:"hold",hold:"flower",hs:.9,hx:2,hy:14},.95))],
["Elle prend le bus.","彼女はバスに乗ります。",G(b("bus",100,108,1.15),p("f",32,{pose:"walk"},.9)),"Elle prend le train.","彼女は電車に乗ります。",G(b("train",100,108,1.1),p("f",26,{pose:"walk"},.9))],
["Il fait du vélo.","彼は自転車に乗っています。",G(b("bike",80,112,1.4),g(76,88,.85,person("m",{sit:2,pose:"hold"}))),"Il fait du cheval.","彼は馬に乗っています。",G(b("horse",80,112,1.35),g(76,86,.8,person("m",{sit:2,pose:"hold"})))],
["Elle fait la cuisine.","彼女は料理をしています。",F(R(76,72,64,36,C.gray,2),R(88,56,34,16,C.black,2),L(122,62,136,60,4),L(98,48,98,40,2,C.gray),L(110,48,110,38,2,C.gray),p("f",52,{pose:"hold"},1)),"Elle fait du shopping.","彼女は買いものをしています。",G(b("sign",44,102,1.1,"MODE"),p("f",112,{pose:"both"},1),b("bag",96,76,.6,"yellow"),b("bag",129,76,.6,"pink"))],
["Ils nagent dans la mer.","彼らは海で泳いでいます。",wrap(g(46,74,.95,O(0,-6,12,"#f3c9a5")+P("M-12-6 Q-13-20 0-20 Q13-20 12-6 Q5-13-12-6Z",C.black)+L(14,2,28,-14,6,"#f3c9a5"))+g(108,74,.95,O(0,-6,12,"#f3c9a5")+P("M-12-6 Q-13-20 0-20 Q13-20 12-6 Q5-13-12-6Z",C.brown)+L(14,2,28,-14,6,"#f3c9a5"))+g(80,100,1.45,o.sea())+R(0,104,160,16,C.blue,0,0)+sun()),"Ils sont en bateau.","彼らは船に乗っています。",wrap(b("boat",80,94,1.5)+g(62,82,.5,person("m"))+g(100,82,.5,person("f"))+g(80,108,1.45,o.sea())+R(0,112,160,10,C.blue,0,0)+sun())],
["Elle attend le bus.","彼女はバスを待っています。",G(L(110,108,110,40,4),R(92,24,36,24,C.blue,3),T(110,40,"BUS",12,"#fff"),p("f",60,{},1)),"Elle conduit une voiture.","彼女は車を運転しています。",G(b("car",80,108,1.9),g(70,68,.8,O(0,-2,8,"#f3c9a5")+P("M-8-2 Q-10-13 0-13 Q10-13 8-2 Q3-8-8-2Z",C.brown)))],
["Il ouvre son parapluie.","彼は傘を開きます。",G(cloud(40,20,1,"#b9c2cf"),rain(),p("m",84,{pose:"hold",hold:"umbrella",hs:1,hx:2,hy:2},1)),"Il met son chapeau.","彼は帽子をかぶります。",G(sun(),p("m",80,{pose:"up",hat:"black"},1))],
// 状態・気持ち
["J'ai froid !","寒い！",wrap(ground("#eef4fb")+snow()+p("m",80,{pose:"cold",face:"sad"},1.05),"#dbe7f5"),"J'ai chaud !","暑い！",G(sun(),p("m",80,{pose:"hot",face:"open"},1.05),P("M99 40 Q96 47 99 49 Q102 47 99 40Z",C.blue,1),P("M60 36 Q57 43 60 45 Q63 43 60 36Z",C.blue,1))],
["J'ai faim.","おなかがすきました。",F(p("b",50,{pose:"belly",face:"sad"},1.25),P("M84 22 h62 v44 h-46 l-12 10 v-10 h-4Z","#fff",2),b("chicken",112,56,.9)),"J'ai soif.","のどがかわきました。",F(p("b",50,{pose:"belly",face:"sad"},1.25),P("M84 22 h62 v44 h-46 l-12 10 v-10 h-4Z","#fff",2),b("glass",115,62,1.1))],
["J'ai mal à la tête.","頭が痛いです。",F(p("f",80,{pose:"head",face:"sad"},1.1),P("M52 24 l8 6 M108 24 l-8 6 M80 4 v7","none",3,C.red)),"J'ai mal au ventre.","おなかが痛いです。",F(p("f",80,{pose:"belly",face:"sad"},1.1),P("M54 58 l8 3 M106 58 l-8 3","none",3,C.red))],
["Elle est contente.","彼女はうれしそうです。",F(p("f",80,{pose:"up"},1.05)),"Elle est triste.","彼女は悲しそうです。",F(p("f",80,{face:"sad"},1.1))],
["Il est fatigué.","彼は疲れています。",F(p("m",70,{sit:1,face:"sleep"},1.05),P("M62 28 q4-6 8 0 M80 24 q4-6 8 0","none",2,C.gray)),"Il est en forme.","彼は元気です。",G(p("m",80,{pose:"up"},1.05),sun())],
["Il est malade.","彼は病気です。",F(g(80,106,1.35,lying("m").replace(/<text[^>]*>z<\/text>/g,"")),R(106,20,30,30,C.white,3),R(117,25,8,20,C.red,0,0),R(111,31,20,8,C.red,0,0)),"Il est médecin.","彼は医者です。",F(p("m",70,{c:"white",glasses:1},1.05),R(112,30,30,30,C.white,3),R(123,35,8,20,C.red,0,0),R(117,41,20,8,C.red,0,0))],
// 人の様子
["C'est une petite fille.","小さな女の子です。",F(p("g",80,{},1.1)),"C'est une vieille dame.","年を取った女の人です。",F(p("of",80,{},1.1))],
["Elle a les cheveux longs.","彼女は髪が長いです。",F(g(80,150,1.6,person("f"))),"Elle a les cheveux courts.","彼女は髪が短いです。",F(g(80,150,1.6,person("m",{c:"red",hair:"brown"})))],
["Il porte un chapeau.","彼は帽子をかぶっています。",F(p("m",80,{hat:"brown"},1)),"Il porte des lunettes.","彼はめがねをかけています。",F(p("m",80,{glasses:1},1.1))],
["Il est grand et elle est petite.","彼は背が高く、彼女は小さいです。",F(p("m",56,{},1.12),p("f",106,{},.72)),"Il est petit et elle est grande.","彼は背が低く、彼女は高いです。",F(p("m",56,{},.72),p("f",106,{},1.12))],
["Ils sont trois.","彼らは3人です。",F(p("m",40),p("f",80),p("m",120,{c:"green"})),"Ils sont quatre.","彼らは4人です。",F(p("m",28,{},.95),p("f",64,{},.95),p("m",98,{c:"green"},.95),p("f",132,{c:"yellow"},.95))],
["Elle porte une jupe rouge.","彼女は赤いスカートをはいています。",F(p("f",80,{c:"white",extra:P("M-11-42 L11-42 L16-22 L-16-22Z",C.red)},1.1)),"Elle porte une jupe noire.","彼女は黒いスカートをはいています。",F(p("f",80,{c:"white",extra:P("M-11-42 L11-42 L16-22 L-16-22Z",C.black)},1.1))],
["Voici ma grand-mère.","こちらは私の祖母です。",F(p("b",56,{pose:"hold"},1),p("of",106,{},1)),"Voici ma sœur.","こちらは私の姉（妹）です。",F(p("b",56,{pose:"hold"},1),p("g",106,{},1))],
["Elle est assise.","彼女は座っています。",F(b("chair",76,108,1.05),p("f",76,{sit:2},1.05)),"Elle est debout.","彼女は立っています。",F(b("chair",50,108,1.05),p("f",96,{},1.05))],
// 時刻・日付
["Il est trois heures.","3時です。",bigclock(3,0),"Il est treize heures trente.","13時30分です。",bigclock(1,30)],
["Il est sept heures et demie.","7時半です。",bigclock(7,30),"Il est six heures et demie.","6時半です。",bigclock(6,30)],
["Il est deux heures.","2時です。",bigclock(2,0),"Il est douze heures.","12時です。",bigclock(12,0)],
["Il est quatre heures et quart.","4時15分です。",bigclock(4,15),"Il est quatre heures moins le quart.","4時15分前です。",bigclock(3,45)],
["Il est neuf heures.","9時です。",bigclock(9,0),"Il est cinq heures.","5時です。",bigclock(5,0)],
["Il est dix heures dix.","10時10分です。",bigclock(10,10),"Il est six heures dix.","6時10分です。",bigclock(6,10)],
["Il est midi.","正午です。",G(sun(130,22),b("clock",70,104,1.15,12,0)),"Il est minuit.","真夜中の12時です。",N(b("clock",70,104,1.15,12,0))],
["C'est le six.","6日です。",cal("6"),"C'est le seize.","16日です。",cal("16")],
["C'est le treize.","13日です。",cal("13"),"C'est le trois.","3日です。",cal("3")],
["C'est le douze.","12日です。",cal("12"),"C'est le deux.","2日です。",cal("2")],
["Ça coûte quinze euros.","15ユーロです。",B(b("euros",80,86,2.4,"15")),"Ça coûte cinq euros.","5ユーロです。",B(b("euros",80,86,2.4,"5"))],
// 天気・季節
["Il fait beau.","天気がいいです。",G(sun(80,40,18),b("tree",30,106,.9)),"Il pleut.","雨が降っています。",G(cloud(80,26,1.9,"#b9c2cf"),rain(),b("tree",30,106,.9))],
["Il neige.","雪が降っています。",wrap(ground("#fff")+cloud(80,24,1.9,"#cfd6e0")+snow()+b("house",80,108,.7),"#dbe7f5"),"Il fait du vent.","風が吹いています。",G(b("tree",60,106,1.1).replace("scale(1.1)","scale(1.1) skewX(-14)"),P("M92 36 h34 q9 0 9-8 t-9-7 M86 52 h54 q9 0 9 8 t-9 7 M96 68 h24","none",3,C.gray))],
["C'est l'hiver.","冬です。",wrap(ground("#fff")+snow()+g(80,108,1,O(0,-16,17,C.white)+O(0,-42,12,C.white)+`<circle cx="-4" cy="-44" r="1.600" fill="#26324a"/><circle cx="4" cy="-44" r="1.600" fill="#26324a"/>`+P("M0-41 L10-38 L0-38Z",C.orange,1.5))+g(80,60,.5,o.hat()),"#dbe7f5"),"C'est l'été.","夏です。",wrap(R(0,74,160,20,C.blue,0,0)+R(0,92,160,28,"#f3e2b3",0,0)+sun(130,26,14)+b("umbrella",56,106,1.3)+b("icecream",112,108,.9))],
["Il fait nuit.","夜です（暗いです）。",N(b("house",70,108,1.2),g(30,40,.4,o.star()),g(80,30,.4,o.star())),"Il fait jour.","昼です（明るいです）。",G(sun(),b("house",70,108,1.2))],
// 場所
["C'est une école.","学校です。",shop("ÉCOLE"),"C'est une église.","教会です。",G(b("church",82,106,1.15))],
["C'est une gare.","駅です。",G(b("sign",48,100,1.1,"GARE"),b("train",116,110,.7)),"C'est une boulangerie.","パン屋です。",G(b("sign",60,100,1.3,"BOULANGERIE"),b("bread",126,108,.9))],
["C'est une ville.","都市です。",G([[8,60,24],[34,40,26],[62,52,22],[86,30,28],[116,48,30]].map(([x,y,w],i)=>R(x,y,w,100-y,["#c9d3e3","#e3d5c0","#c5d9cc","#d8cfe3","#e6cfc9"][i],1)+[0,1,2].map(r=>R(x+4,y+6+r*13,6,7,C.sky,0,1)+R(x+w-10,y+6+r*13,6,7,C.sky,0,1)).join("")).join(""),R(0,100,160,20,"#d5d8de",0,0),b("car",70,116,.5)),"C'est la campagne.","田舎です。",G(sun(),b("tree",24,100,1),b("house",74,102,.9),b("horse",128,110,.85))],
["Ils sont à la montagne.","彼らは山にいます。",G(b("mountain",80,96,1.5),p("m",56,{},.55),p("f",80,{},.55)),"Ils sont à la plage.","彼らは浜辺にいます。",wrap(R(0,62,160,26,C.blue,0,0)+R(0,86,160,34,"#f3e2b3",0,0)+sun()+p("m",58,{},.75)+p("f",92,{},.75)+b("umbrella",130,110,.9))],
["Elle est dans la cuisine.","彼女は台所にいます。",F(R(84,70,62,38,C.gray,2),O(100,70,9,C.black,3),O(128,70,9,C.black,3),R(104,82,24,18,C.black,2),p("f",50)),"Elle est dans la chambre.","彼女は寝室にいます。",F(b("bed",106,108,1),p("f",40))],
["Le restaurant est à gauche de l'hôtel.","レストランはホテルの左にあります。",G(b("sign",42,104,1.05,"RESTAURANT"),b("sign",118,104,1.05,"HÔTEL")),"Le restaurant est à droite de l'hôtel.","レストランはホテルの右にあります。",G(b("sign",118,104,1.05,"RESTAURANT"),b("sign",42,104,1.05,"HÔTEL"))],
["La poste est entre la banque et le café.","郵便局は銀行とカフェの間にあります。",G(b("sign",29,104,.75,"BANQUE"),b("sign",80,104,.75,"POSTE"),b("sign",131,104,.75,"CAFÉ")),"La banque est entre la poste et le café.","銀行は郵便局とカフェの間にあります。",G(b("sign",29,104,.75,"POSTE"),b("sign",80,104,.75,"BANQUE"),b("sign",131,104,.75,"CAFÉ"))],
["Tournez à droite.","右に曲がってください。",B(R(24,14,112,92,C.blue,8,3),P("M66 92 V56 Q66 46 76 46 H98 V34 L122 54 L98 74 V62 H82 V92Z","#fff",0)),"Allez tout droit.","まっすぐ行ってください。",B(R(24,14,112,92,C.blue,8,3),P("M72 94 V52 H58 L80 24 L102 52 H88 V94Z","#fff",0))],
// もの・動物・色
["C'est une voiture bleue.","青い車です。",G(b("car",80,106,1.7,"blue")),"C'est une voiture verte.","緑の車です。",G(b("car",80,106,1.7,"green"))],
["J'ai un chat noir.","私は黒い猫を飼っています。",F(b("cat",80,106,1.9,"black")),"J'ai un chien noir.","私は黒い犬を飼っています。",F(b("dog",76,106,1.7,"black"))],
["Il y a un chat blanc.","白い猫が1匹います。",F(b("cat",80,106,1.9,"white")),"Il y a deux chats blancs.","白い猫が2匹います。",F(b("cat",46,106,1.4,"white"),b("cat",114,106,1.4,"white"))],
["C'est un avion.","飛行機です。",wrap(cloud(36,30)+cloud(126,96)+b("plane",82,86,1.5),"#cfe5f7"),"C'est un bateau.","船です。",wrap(b("boat",80,92,1.5)+g(80,108,1.45,o.sea())+R(0,112,160,10,C.blue,0,0),"#e6f1fa")],
["Je voudrais un café, s'il vous plaît.","コーヒーを1杯お願いします。",F(b("table",80,110,1),b("coffee",80,76,1.4)),"Je voudrais une glace, s'il vous plaît.","アイスクリームを1つお願いします。",F(b("table",80,110,1),b("icecream",80,70,1.2))],
["Elle aime les chats.","彼女は猫が好きです。",F(p("f",50,{pose:"hold"}),b("cat",110,108,1),T(92,44,"♥",22,C.red)),"Elle n'aime pas les chats.","彼女は猫が好きではありません。",F(p("f",46,{face:"sad"}),b("cat",112,108,1),no(112,88,24))],
["Il a une valise.","彼はスーツケースを持っています。",F(p("m",60),b("suitcase",112,108,1)),"Il a un parapluie.","彼は傘を持っています。",F(p("m",66,{pose:"hold",hold:"umbrella",hs:.9,hx:3,hy:0}))],
["C'est un vélo.","自転車です。",G(b("bike",80,108,1.9)),"C'est une moto.","バイクです。",G(O(40,92,17,C.black),O(120,92,17,C.black),O(40,92,7,C.gray),O(120,92,7,C.gray),P("M40 92 L62 66 L98 64 L120 92 L84 94Z",C.red),P("M56 62 Q70 54 86 62Z",C.black),P("M98 64 L104 46 L94 44","none",4))],
["La fenêtre est ouverte.","窓は開いています。",F(R(46,16,68,64,C.sky,1),sun(80,46,10),P("M46 16 L20 24 L20 88 L46 80Z","#fff"),P("M114 16 L140 24 L140 88 L114 80Z","#fff")),"La fenêtre est fermée.","窓は閉まっています。",F(b("window",80,98,1.7))],
["Il y a un verre sur la chaise.","椅子の上にグラスがあります。",F(b("chair",80,108,1.7),b("glass",82,71,.8)),"Il y a un sac sur la chaise.","椅子の上にかばんがあります。",F(b("chair",80,108,1.7),b("bag",82,71,.75))],
["C'est un petit chien.","小さな犬です。",F(b("dog",50,108,.75),p("m",112)),"C'est un gros chien.","大きな犬です。",F(b("dog",56,108,1.75),p("b",128))],
["La bouteille est vide.","びんは空です。",F(P("M72 20 L88 20 L88 40 Q102 48 102 62 L102 106 L58 106 L58 62 Q58 48 72 40Z","#eef6fc")),"La bouteille est pleine.","びんはいっぱいです。",F(P("M72 20 L88 20 L88 40 Q102 48 102 62 L102 106 L58 106 L58 62 Q58 48 72 40Z","#7bb7e6"))],
// 会話の場面
["Bonne nuit, maman !","おやすみ、ママ！",wrap(floor+moon()+b("bed",60,108,1)+g(36,84,.7,O(0,0,11,"#f3c9a5")+P("M-11 0 Q-12-13 0-13 Q12-13 11 0 Q5-7-11 0Z",C.brown))+p("f",124,{pose:"wave"},.95),"#cdd6e8"),"Bonjour, maman !","おはよう、ママ！",F(sun(26,24),p("b",60,{pose:"wave"},1.1),p("f",112))],
["Au revoir !","さようなら！",G(p("m",40,{pose:"wave"},.95),b("train",112,108,.95),g(100,70,.5,O(0,0,10,"#f3c9a5"))),"Bon appétit !","どうぞめしあがれ！",F(b("table",80,108,1.2),b("chicken",80,66,.9),p("f",136,{pose:"wave"},.8),b("wine",44,66,.7))],
["Joyeux anniversaire !","お誕生日おめでとう！",F(b("table",80,108,1.2),b("cake",80,67,1.1),p("g",136,{pose:"up"},1)),"Joyeux Noël !","メリークリスマス！",wrap(floor+P("M80 14 L108 50 H96 L118 78 H102 L124 100 H36 L58 78 H42 L64 50 H52Z",C.green)+R(74,100,12,10,C.brown)+g(80,20,.45,o.star())+[[70,60,C.red],[90,72,C.yellow],[66,88,C.blue],[96,92,C.red],[82,46,C.blue]].map(([x,y,c])=>O(x,y,3.5,c,3.5,1.5)).join(""))],
["Pardon, madame.","すみません、マダム。",G(p("m",52,{pose:"both",face:"sad"}),p("f",112,{})),"Merci, madame.","ありがとうございます、マダム。",G(p("m",48,{pose:"both"}),p("f",110,{pose:"hold",hold:"flower",hs:.9,hx:-46,hy:8}))],
["Deux cafés, s'il vous plaît.","コーヒーを2つお願いします。",F(tbl(),b("coffee",58,66,1.1),b("coffee",104,66,1.1)),"Deux glaces, s'il vous plaît.","アイスを2つお願いします。",F(tbl(),b("icecream",58,62,1),b("icecream",104,62,1))],
["C'est combien ?","いくらですか？",F(p("f",44,{pose:"hold",hold:"skirt",hs:.55,hx:4,hy:10}),b("euros",116,54,1.1,"?"),p("m",116,{},.0001)),"Quelle heure est-il ?","何時ですか？",F(p("f",44,{pose:"hold"}),b("clock",112,92,1,8,0))],
["Entrez, s'il vous plaît.","どうぞお入りください。",F(R(16,20,44,88,"#5a4632",1),p("m",86,{pose:"hold"}),p("f",132,{pose:"walk"},.9)),"Asseyez-vous, s'il vous plaît.","どうぞお座りください。",F(p("m",40,{pose:"hold"}),b("chair",92,108,1.2),p("f",134,{},.9))],
// 家族・人数・否定（追加）
["Il n'a pas de cravate.","彼はネクタイをしていません。",F(p("m",80,{c:"white"},1.1)),"Il a une cravate.","彼はネクタイをしています。",F(p("m",80,{c:"white",extra:P("M-2.500-61 L2.500-61 L4-40 L0-35 L-4-40Z",C.red,1.5)},1.1))],
["Le bébé dort.","赤ちゃんは眠っています。",F(P("M34 76 L126 76 L118 104 L42 104Z",C.white),g(62,70,.9,O(0,0,13,"#f3c9a5")+P("M-6 1 Q-3 4 0 1 M4 1 Q6 4 9 1","none",1.8)),R(76,62,46,16,C.pink,6),T(98,48,"z",16)),"Le bébé pleure.","赤ちゃんは泣いています。",F(P("M34 76 L126 76 L118 104 L42 104Z",C.white),g(80,66,1.5,O(0,0,13,"#f3c9a5")+O(0,5,4,"#7a2430",4,1.5)+P("M-8-3 L-3-3 M3-3 L8-3","none",1.8)+P("M-9 0 Q-13 8 -10 9 Q-7 8 -9 0Z M9 0 Q6 8 9 9 Q13 8 9 0Z",C.blue,1)))],
["Ils sont mariés.","彼らは結婚しています。",G(p("m",60,{c:"black"}),p("f",100,{c:"white"}),T(80,26,"♥",22,C.red)),"Ils sont étudiants.","彼らは学生です。",G(p("m",52,{pose:"hold",hold:"closedbook",hs:.5}),p("f",106,{pose:"hold",hold:"closedbook",hc:"blue",hs:.5}))],
["Elle porte une robe blanche.","彼女は白いワンピースを着ています。",F(p("f",80,{c:"white"},1.1)),"Elle porte une robe jaune.","彼女は黄色いワンピースを着ています。",F(p("f",80,{c:"yellow"},1.1))],
["Il y a du fromage et du pain.","チーズとパンがあります。",F(tbl(),b("cheese",56,66,1),b("bread",104,68,.8)),"Il y a du fromage et du vin.","チーズとワインがあります。",F(tbl(),b("cheese",56,66,1),b("wine",106,66,1))],
["Il téléphone à son père.","彼は父親に電話しています。",F(p("b",44,{pose:"phone",hold:"phone",hs:.45,hx:1,hy:9},1.1),P("M80 14 h66 v60 h-50 l-12 10 v-10 h-4Z","#fff",2),g(113,104,.75,`<clipPath id="q1"><rect x="-40" y="-110" width="80" height="68"/></clipPath><g clip-path="url(#q1)">${person("m")}</g>`)),"Il téléphone à sa mère.","彼は母親に電話しています。",F(p("b",44,{pose:"phone",hold:"phone",hs:.45,hx:1,hy:9},1.1),P("M80 14 h66 v60 h-50 l-12 10 v-10 h-4Z","#fff",2),g(113,104,.75,`<clipPath id="q2"><rect x="-40" y="-110" width="80" height="68"/></clipPath><g clip-path="url(#q2)">${person("f")}</g>`))],
["Nous allons à l'école en bus.","私たちはバスで学校へ行きます。",G(b("bus",56,110,1),b("sign",132,102,.75,"ÉCOLE")),"Nous allons à l'école à pied.","私たちは歩いて学校へ行きます。",G(p("b",36,{pose:"walk"}),p("g",70,{pose:"walk"}),b("sign",130,104,.8,"ÉCOLE"))],
["Il va pleuvoir.","雨が降りそうです。",G(cloud(60,30,1.9,"#8d97a6"),cloud(118,36,1.5,"#8d97a6"),p("m",80,{hold:"umbrella"},.0001),b("house",80,108,.9)),"Il fait beau et chaud.","天気がよくて暑いです。",G(sun(80,38,18),b("house",80,108,.9))],
["Elle vient de se lever.","彼女は起きたばかりです。",F(b("bed",108,108,.95),sun(24,24),p("f",40,{pose:"up"})),"Elle va se coucher.","彼女はこれから寝ます。",wrap(floor+moon()+b("bed",108,108,.95)+p("f",40,{face:"sleep"}),"#cdd6e8")],
["Paul a dix ans.","ポールは10歳です。",F(b("table",92,108,1.1),b("cake",92,70,1),T(92,20,"10",18,C.red),p("b",34,{pose:"up"},1.05)),"Paul a dix-huit ans.","ポールは18歳です。",F(b("table",92,108,1.1),b("cake",92,70,1),T(92,20,"18",18,C.red),p("m",32,{pose:"up"},.9))],
["Il y a cinq œufs.","卵が5個あります。",F(tbl(),row("egg",66,.95,5,19)),"Il y a sept œufs.","卵が7個あります。",F(tbl(),row("egg",66,.8,7,14))],
["Elle achète un pantalon.","彼女はズボンを買います。",F(p("f",44,{pose:"hold"}),P("M94 34 L130 34 L134 100 L118 100 L112 58 L106 100 L90 100Z",C.blue)),"Elle achète des chaussures.","彼女は靴を買います。",F(p("f",44,{pose:"hold"}),b("shoes",112,100,1.4))],
["Le chat est dans la valise.","猫はスーツケースの中にいます。",F(R(36,44,88,12,C.orange,3),b("cat",80,84,1.1),R(36,76,88,32,C.orange,4)),"Le chat est derrière la valise.","猫はスーツケースの後ろにいます。",F(b("cat",112,104,1.2),b("suitcase",76,108,1.5))],
["Regardez la lune !","月を見て！",N(p("m",50,{pose:"wave"}),p("f",88,{})),"Regardez la mer !","海を見て！",wrap(R(0,60,160,60,C.blue,0,0)+g(80,72,1.45,o.sea())+R(0,98,160,22,"#f3e2b3",0,0)+p("m",50,{pose:"wave"},.95)+p("f",88,{},.95)+sun())],
["Il est professeur.","彼は先生です。",F(R(66,18,84,52,"#2f5f4b",2),T(108,48,"a b c",18,"#fff"),p("m",42,{pose:"hold",glasses:1})),"Il est chanteur.","彼は歌手です。",F(p("m",80,{pose:"sing",face:"open",c:"red"},1.05),T(122,34,"♪",22),T(36,40,"♫",20))],
["Elle mange du poisson.","彼女は魚を食べています。",F(p("f",36,{sit:1}),b("table",102,108,1),O(102,74,24,C.white,5),b("fish",104,76,.8)),"Elle mange de la viande.","彼女は肉を食べています。",F(p("f",36,{sit:1}),b("table",102,108,1),O(102,74,28,C.white,5),b("meat",102,78,.8))],
["Le train part.","電車が出発します。",G(b("train",60,106,1.05),P("M52 36 h44 M96 36 l-9-8 M96 36 l-9 8","none",5,C.red),p("f",138,{pose:"wave"},.6)),"Le bus arrive.","バスが到着します。",G(b("bus",110,108,1),P("M134 40 h-44 M90 40 l9-8 M90 40 l9 8","none",5,C.red),p("f",30,{},.75))],
];
return X.map((r,i)=>({i,t:[r[0],r[3]],j:[r[1],r[4]],s:[r[2],r[5]]}))})();
