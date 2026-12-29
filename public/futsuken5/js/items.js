// 問題。行頭の ! は模擬試験だけで使う（練習には一度も出さない）
const LN=s=>s.trim().split("\n").map(l=>{const r=l[0]==="!";return{r,f:l.slice(r?1:0).split("|").map(x=>x.trim())}});
window.ITEMS=(()=>{
// 筆記1：文（空欄は [答え]）| 選択肢2つ | 訳 | 理由 | 種類
const det=LN(`
Je cherche [une] jupe noire.|un,des|黒いスカートを探しています。|jupe は女性名詞で、1着なので une。|indef
Il y a [des] fleurs dans le jardin.|un,une|庭に花があります。|fleurs に s があるので複数。des です。|indef
C'est [un] cadeau pour toi.|une,des|これは君へのプレゼントです。|cadeau は男性名詞なので un。|indef
Elle a [un] stylo.|une,des|彼女はペンを持っています。|stylo は男性名詞なので un。|indef
Nous avons [des] amis à Paris.|un,une|私たちはパリに友達がいます。|amis と複数なので des。|indef
Elle achète [une] robe blanche.|un,des|彼女は白いワンピースを買います。|robe は女性名詞なので une。|indef
Fermez [la] porte, s'il vous plaît.|le,les|ドアを閉めてください。|porte は女性名詞なので la。|def
J'aime beaucoup [les] chats.|le,la|猫が大好きです。|種類全体が好きなときは les ＋ 複数形。chats に s があります。|def
[L'] hôtel est près de la gare.|Le,La|ホテルは駅の近くです。|hôtel の h は発音しないので、le が L' に縮みます。|def
Où sont [les] toilettes, s'il vous plaît ?|le,la|トイレはどこですか？|toilettes は複数で使う語です。動詞も sont。|def
Vous aimez [le] fromage ?|la,les|チーズは好きですか？|「〜が好き」は le・la・les。fromage は男性名詞。|def
Il regarde [la] lune.|le,les|彼は月を見ています。|lune は女性名詞。1つしかないものなので定冠詞。|def
Je n'ai pas [de] voiture.|une,des|私は車を持っていません。|否定文では un・une・des が de に変わります。|neg
Il ne mange pas [de] viande.|du,des|彼は肉を食べません。|否定文では de la も de になります。|neg
Elle n'a pas [d'] enfants.|de,un|彼女には子どもがいません。|否定の de は、母音の前で d' に縮みます。|neg
Ce n'est pas [une] école.|de,d'|これは学校ではありません。|être の否定では、un・une は de に変わりません。|neg
Nous n'avons pas [de] pain.|la,des|パンがありません。|否定文では du も de になります。|neg
Je n'aime pas [les] carottes.|de,des|にんじんは好きではありません。|「〜が好き」の les は、否定文でも変わりません。|neg
Paul cherche [ses] clés.|son,sa|ポールは自分の鍵を探しています。|clés と複数なので ses。|poss
Marie aime [son] mari.|sa,ses|マリーは夫を愛しています。|mari が男性名詞なので son。持ち主が女性でも関係ありません。|poss
C'est [mon] amie Sophie.|ma,mes|こちらは友達のソフィーです。|amie は女性ですが、母音で始まるので ma ではなく mon。|poss
Vous avez [votre] passeport ?|vos,ta|パスポートをお持ちですか？|1つなので votre。vos は複数のとき。|poss
Les enfants jouent avec [leur] chien.|leurs,sa|子どもたちは犬と遊んでいます。|「彼らの」＋1匹なので leur。|poss
Tu prends [ta] valise ?|ton,tes|スーツケースを持っていく？|valise は女性名詞なので ta。|poss
Nous invitons [nos] voisins.|notre,ma|私たちは近所の人たちを招きます。|voisins と複数なので nos。|poss
[Cette] maison est très belle.|Ce,Ces|この家はとても美しいです。|maison は女性名詞なので cette。|dem
Je dors dans [cet] hôtel.|ce,cette|私はこのホテルに泊まります。|hôtel は男性名詞で母音の音で始まるので cet。|dem
[Ces] chaussures sont trop petites.|Ce,Cette|この靴は小さすぎます。|chaussures と複数なので ces。|dem
Tu connais [ce] garçon ?|cet,cette|この男の子を知ってる？|garçon は男性名詞で、子音で始まるので ce。|dem
[Cet] arbre est très vieux.|Ce,Cette|この木はとても古いです。|arbre は男性名詞で母音で始まるので cet。|dem
Je voudrais [du] beurre.|de la,des|バターがほしいのですが。|beurre は男性名詞で数えないので du。|part
Marie boit [de l'] eau.|du,des|マリーは水を飲みます。|eau は母音で始まるので de l'。|part
Tu veux [de la] confiture ?|du,des|ジャムはいる？|confiture は女性名詞なので de la。|part
Elle a [de la] chance !|du,des|彼女は運がいい！|chance は女性名詞。avoir de la chance で「運がいい」。|part
Il y a [du] vent aujourd'hui.|de la,des|今日は風があります。|vent は男性名詞なので du。|part
Nous mangeons souvent [du] riz.|de la,des|私たちはよくごはんを食べます。|riz は男性名詞なので du。語尾が z でも単数です。|part
Il y a beaucoup [de] monde.|du,des|人がたくさんいます。|beaucoup のあとは de だけです。|quant
Je bois un verre [de] lait.|du,le|牛乳を1杯飲みます。|「1杯の〜」のように量を言うときは de だけ。|quant
Combien [de] frères as-tu ?|des,les|兄弟は何人いるの？|combien のあとは de だけです。|quant
Vous voulez un peu [de] soupe ?|la,des|スープを少しいかがですか？|un peu のあとは de だけです。|quant
Elle va [à la] banque.|au,aux|彼女は銀行へ行きます。|banque は女性名詞なので à la。縮みません。|contr
Nous allons [au] marché.|à la,aux|私たちは市場へ行きます。|marché は男性名詞。à ＋ le は au。|contr
Il a mal [aux] dents.|au,à la|彼は歯が痛いです。|dents と複数なので、à ＋ les で aux。|contr
Je joue [du] violon.|de la,au|私はバイオリンを弾きます。|楽器は jouer de。violon は男性名詞なので du。|contr
Ils jouent [au] tennis.|à la,du|彼らはテニスをします。|スポーツは jouer à。tennis は男性名詞なので au。|contr
Elle habite [au] Japon.|à la,en|彼女は日本に住んでいます。|Japon は男性名詞の国なので au。女性名詞の国なら en。|contr
C'est le chien [du] voisin.|de la,des|隣の人の犬です。|voisin は男性名詞。de ＋ le は du。|contr
Le train arrive [à l'] heure.|au,à la|電車は時間どおりに着きます。|heure は h を発音しないので à l'。|contr
!Il porte [une] cravate rouge.|un,des|彼は赤いネクタイをしています。|cravate は女性名詞なので une。|indef
!Elle ne boit pas [de] bière.|du,des|彼女はビールを飲みません。|否定文では de だけになります。|neg
!Pierre est content de [sa] montre.|son,ses|ピエールは腕時計に満足しています。|montre は女性名詞なので sa。|poss
!Regarde [cet] oiseau !|ce,cette|あの鳥を見て！|oiseau は男性名詞で母音で始まるので cet。|dem
!Nous achetons [des] fraises.|un,une|私たちはいちごを買います。|fraises と複数なので des。|indef
!Je vais [à l'] hôpital demain.|au,à la|私は明日病院へ行きます。|hôpital の h は発音しないので à l'。|contr
!Vous prenez [du] poisson ?|de la,des|魚になさいますか？|poisson は男性名詞。料理としての量なので du。|part
!Ma sœur aime [la] musique.|le,les|姉は音楽が好きです。|「〜が好き」は定冠詞。musique は女性名詞。|def
!Les Martin vendent [leur] appartement.|leurs,sa|マルタン夫妻はアパートを売ります。|「彼らの」＋1つなので leur。|poss
!Il y a trop [de] voitures ici.|des,les|ここは車が多すぎます。|trop のあとは de だけです。|quant
![Ces] enfants sont très gentils.|Ce,Cet|この子どもたちはとても親切です。|enfants と複数なので ces。|dem
!Il n'y a pas [de] cinéma dans ce village.|des,la|この村には映画館がありません。|il n'y a pas のあとは de。|neg
!C'est la photo [des] enfants.|du,de la|それは子どもたちの写真です。|de ＋ les は des。|contr
!Tu as [un] dictionnaire ?|une,des|辞書を持ってる？|dictionnaire は男性名詞なので un。|indef
!J'écris à [mon] oncle.|ma,mes|私はおじに手紙を書きます。|oncle は男性名詞なので mon。|poss
!Mets [de la] salade dans ton assiette.|du,des|お皿にサラダを取って。|salade は女性名詞なので de la。|part
!Fermez [les] fenêtres, il fait froid.|la,le|窓を閉めてください、寒いです。|fenêtres と複数なので les。|def
!Nous parlons avec [notre] professeur.|nos,mes|私たちは先生と話しています。|1人なので notre。|poss
!Vous connaissez [cette] actrice ?|cet,ce|この女優を知っていますか？|actrice は女性名詞なので、母音の前でも cette。|dem
!Le soir, il joue [de la] guitare.|du,à la|晩に、彼はギターを弾きます。|楽器は jouer de。guitare は女性名詞なので de la。|contr`)
.map((x,i)=>{const m=/\[([^\]]+)\]/.exec(x.f[0]);return{id:"d"+i,r:x.r,q:x.f[0].replace(m[0],"(　)"),a:m[1],o:[m[1],...x.f[1].split(",")],jp:x.f[2],w:x.f[3],k:x.f[4]}});
// 筆記2（模擬試験用。練習は CONJ と FRAMES から自動で作る）
const verb=LN(`
!Les enfants [jouent] dans le parc.|joue,jouez|jouer|子どもたちは公園で遊んでいます。
!Tu [prends] le bus ou le métro ?|prend,prenez|prendre|バスに乗るの、地下鉄に乗るの？
!Mon père et ma mère [sont] à la campagne.|est,êtes|être|父と母は田舎にいます。
!Qu'est-ce que vous [faites] ce soir ?|faisons,font|faire|今晩、何をなさいますか？
!Je ne [peux] pas venir demain.|peut,pouvons|pouvoir|明日は行けません。
!On [va] au restaurant ?|vont,vas|aller|レストランへ行かない？
!Paul et moi, nous [choisissons] un film.|choisissez,choisissent|choisir|ポールと私は映画を選びます。
!Elles [écrivent] à leur grand-mère.|écrit,écrivons|écrire|彼女たちは祖母に手紙を書きます。
!Vous [dites] toujours la vérité.|dit,disent|dire|あなたはいつも本当のことを言います。
!Ma sœur [met] un manteau.|mets,mettent|mettre|姉はコートを着ます。
!Tu [as] quel âge ?|a,ai|avoir|何歳なの？
!Mes amis [viennent] de Lyon.|vient,venez|venir|私の友人たちはリヨンの出身です。
!Nous [finissons] le travail à cinq heures.|finit,finissez|finir|私たちは5時に仕事を終えます。
!Le train [part] à midi.|pars,partent|partir|電車は正午に出発します。
!Les étudiants [lisent] un roman français.|lit,lisons|lire|学生たちはフランスの小説を読んでいます。
!Comment [s'appelle] ta sœur ?|t'appelles,m'appelle|s'appeler|お姉さんの名前は？
!Je [bois] du thé le matin.|boit,buvez|boire|私は朝、紅茶を飲みます。
!Vous [savez] nager ?|sais,savent|savoir|泳げますか？
!Il [veut] un vélo pour son anniversaire.|veux,veulent|vouloir|彼は誕生日に自転車をほしがっています。
!Nous [connaissons] bien cette ville.|connaît,connaissez|connaître|私たちはこの町をよく知っています。`)
.map((x,i)=>{const m=/\[([^\]]+)\]/.exec(x.f[0]);return{id:"vm"+i,r:1,q:x.f[0].replace(m[0],"(　)"),a:m[1],o:[m[1],...x.f[1].split(",")],v:x.f[2],jp:x.f[3]}});
// 筆記3：[ ] の3語を並べかえる
const order=LN(`
Je [ne parle pas] anglais.|私は英語を話しません。|ne と pas で動詞をはさみます。|neg
Il [n'aime pas le] poisson.|彼は魚が好きではありません。|n'aime / pas / le|neg
Nous [n'avons pas de] voiture.|私たちは車を持っていません。|n'avons / pas / de|neg
Ce [n'est pas un] hôtel.|ここはホテルではありません。|n'est / pas / un|neg
Elle [ne travaille pas] le dimanche.|彼女は日曜日は働きません。|ne と pas で動詞をはさみます。|neg
[Où est la] gare ?|駅はどこですか？|「どこ＋です＋駅」の順です。|quest
[Est-ce que tu] viens avec nous ?|ぼくたちと来る？|Est-ce / que / tu|quest
[Quel âge a] ton frère ?|お兄さんは何歳？|quel は名詞 âge のすぐ前。|quest
[Combien de livres] lisez-vous ?|本を何冊読みますか？|combien ＋ de ＋ 名詞。|quest
[Qu'est-ce que vous] cherchez ?|何をお探しですか？|Qu'est-ce / que / vous|quest
À [quelle heure partez-vous] demain ?|明日は何時に出発しますか？|quelle は heure のすぐ前。|quest
[Pourquoi est-ce que] tu ris ?|なぜ笑っているの？|Pourquoi / est-ce / que|quest
Ma mère [est très fatiguée].|母はとても疲れています。|très は形容詞の前。|adj
Ces fleurs [sont vraiment belles].|この花は本当に美しいです。|程度を表す語は形容詞の前。|adj
Ils [sont trop jeunes].|彼らは若すぎます。|trop は形容詞の前。|adj
Cette robe [est un peu] chère.|このワンピースは少し高いです。|est / un / peu|adj
C'est [une petite maison].|それは小さな家です。|petit は名詞の前。|adjpos
Elle met [une jupe verte].|彼女は緑のスカートをはきます。|色は名詞の後ろ。|adjpos
J'ai [un petit chat] noir.|私は小さな黒い猫を飼っています。|petit は前、色は後ろ。|adjpos
Il achète [une jolie voiture].|彼はきれいな車を買います。|joli は名詞の前。|adjpos
C'est [un film français].|それはフランス映画です。|国籍は名詞の後ろ。|adjpos
Nous avons [un bon professeur].|私たちにはよい先生がいます。|bon は名詞の前。|adjpos
Le chat est [sous la table].|猫はテーブルの下にいます。|前置詞＋冠詞＋名詞。|place
La banque est [à côté du] cinéma.|銀行は映画館の横です。|à / côté / du|place
Il y a [une voiture devant] la maison.|家の前に車があります。|「もの＋場所」の順。|place
Mon école est [loin de la] mer.|私の学校は海から遠いです。|loin / de / la|place
[Il y a] un parc près d'ici.|この近くに公園があります。|Il / y / a|place
Je [vais prendre un] café.|私はコーヒーを飲みます（これから）。|aller ＋ 原形。|fut
Ils [vont partir en] vacances.|彼らはこれから休暇に出かけます。|aller ＋ 原形。|fut
Elle [vient de sortir].|彼女は出かけたばかりです。|venir ＋ de ＋ 原形。|fut
Nous [n'allons pas manger] ici.|私たちはここでは食べません（これから）。|aller を ne … pas ではさみます。|fut
Le train [vient d'arriver à] Paris.|電車はパリに着いたばかりです。|venir ＋ d' ＋ 原形。|fut
Il est [trois heures et] demie.|3時半です。|時刻＋ et demie。|time
Le cours commence [à neuf heures].|授業は9時に始まります。|à ＋ 時刻。|time
C'est [le premier mai].|5月1日です。|le ＋ 日 ＋ 月。1日は premier。|time
Je travaille [tous les jours].|私は毎日働いています。|tous / les / jours|time
[Il fait très] froid ce matin.|今朝はとても寒いです。|天気の主語は il。très は froid の前。|weather
Il [ne fait pas] beau aujourd'hui.|今日は天気がよくありません。|ne と pas で動詞をはさみます。|weather
[Il pleut beaucoup] en juin.|6月は雨がたくさん降ります。|beaucoup は動詞の後ろ。|weather
Je [voudrais un verre] d'eau.|水を1杯ほしいのですが。|voudrais / un / verre|modal
Vous [devez tourner à] gauche.|左に曲がらなければなりません。|devoir ＋ 原形。|modal
Tu [peux fermer la] fenêtre ?|窓を閉めてくれる？|pouvoir ＋ 原形。|modal
Il [ne veut pas] travailler.|彼は働きたがりません。|1つ目の動詞を ne … pas ではさみます。|modal
Il [faut partir à] midi.|正午に出発しなければなりません。|il faut ＋ 原形。|modal
[Ne fumez pas] ici.|ここでたばこを吸わないでください。|否定の命令は ne ＋ 動詞 ＋ pas。|imp
[Allez tout droit], s'il vous plaît.|まっすぐ行ってください。|命令形は動詞から始めます。|imp
[Regarde ce bel] oiseau !|あの美しい鳥を見て！|beau は母音の前で bel。名詞の前。|imp
[Donnez-moi du pain], s'il vous plaît.|パンをください。|Donnez-moi / du / pain|imp
Tu viens [au cinéma avec] moi ?|ぼくと映画に行く？|「場所＋ avec ＋人」。|ton
Il habite [chez ses parents].|彼は両親の家に住んでいます。|chez ＋ 人。|ton
Ce cadeau est [pour toi et] moi.|このプレゼントは君と私のためのものです。|前置詞のあとは toi・moi。|ton
Il [n'y a personne] dans la rue.|通りにはだれもいません。|n'y / a / personne|neg2
Elle [ne fume plus].|彼女はもうたばこを吸いません。|ne ＋ 動詞 ＋ plus。|neg2
Je [ne mange jamais] de viande.|私は決して肉を食べません。|ne ＋ 動詞 ＋ jamais。|neg2
Il [n'y a rien] dans le sac.|かばんの中には何もありません。|n'y / a / rien|neg2
Elle [chante très bien].|彼女は歌がとても上手です。|副詞は動詞の後ろ。très は bien の前。|adv
Il [parle un peu] français.|彼は少しフランス語を話します。|un peu は動詞の後ろ。|adv
Nous [mangeons souvent au] restaurant.|私たちはよくレストランで食べます。|souvent は動詞の後ろ。|adv
Il [fait trop chaud] ici.|ここは暑すぎます。|trop は形容詞の前。|weather
[Quel temps fait-il] à Paris ?|パリはどんな天気ですか？|quel は temps のすぐ前。|weather
Il [va neiger demain].|明日は雪が降るでしょう。|aller ＋ 原形 ＋ 時。|weather
Il [y a du] vent.|風があります。|il y a ＋ du。|weather
Il [ne pleut plus].|もう雨は降っていません。|ne ＋ 動詞 ＋ plus。|weather
Il [fait un peu] froid.|少し寒いです。|un peu は形容詞の前。|weather
Je dîne [avec eux ce] soir.|今晩、彼らと夕食をとります。|avec ＋ eux。|ton
Vous [venez chez nous] demain ?|明日、私たちの家に来ますか？|chez ＋ 人。|ton
Ce [livre est à] moi.|この本は私のです。|être à ＋ 人 で「〜のもの」。|ton
Elle [parle toujours de] lui.|彼女はいつも彼の話をします。|副詞は動詞のすぐ後ろ。|ton
Il [part sans elle].|彼は彼女を置いて出発します。|sans ＋ 人。|ton
Tu [parles trop vite].|君は話すのが速すぎます。|trop は副詞の前。|adv
Elle [arrive toujours en] retard.|彼女はいつも遅刻します。|toujours は動詞のすぐ後ろ。|adv
Je [mange beaucoup de] légumes.|私は野菜をたくさん食べます。|beaucoup ＋ de ＋ 名詞。|adv
Il [travaille encore au] bureau.|彼はまだ会社で働いています。|encore は動詞のすぐ後ろ。|adv
Nous [allons parfois à] la mer.|私たちはときどき海へ行きます。|parfois は動詞のすぐ後ろ。|adv
Vous [chantez vraiment bien].|あなたは本当に歌が上手です。|vraiment は bien の前。|adv
!Il [neige beaucoup en] hiver.|冬は雪がたくさん降ります。|beaucoup は動詞の後ろ。|weather
!C'est [une vieille église].|それは古い教会です。|vieux は名詞の前。|adjpos
!Je [viens de finir] mes devoirs.|私は宿題を終えたばかりです。|venir ＋ de ＋ 原形。|fut
!Elle [n'a pas de] frère.|彼女には兄弟がいません。|n'a / pas / de|neg
!À [quelle heure mangez-vous] ?|何時に食べますか？|quelle は heure のすぐ前。|quest
!Ma chambre [est assez grande].|私の部屋はかなり大きいです。|assez は形容詞の前。|adj
!Le musée est [en face de] la gare.|美術館は駅の向かいです。|en / face / de|place
!On [ne peut pas] entrer.|入ることはできません。|1つ目の動詞をはさみます。|modal
!Nous [allons visiter un] musée.|私たちはこれから美術館を見学します。|aller ＋ 原形。|fut
![Ne parlez pas] si vite.|そんなに速く話さないでください。|否定の命令。|imp
!Il porte [un chapeau noir].|彼は黒い帽子をかぶっています。|色は名詞の後ろ。|adjpos
![Qui est ce] monsieur ?|あの男の人はだれですか？|Qui / est / ce|quest
!Je [ne vois rien].|何も見えません。|ne ＋ 動詞 ＋ rien。|neg2
!Elle dîne [chez sa tante].|彼女はおばの家で夕食をとります。|chez ＋ 人。|ton
!Mon frère [travaille beaucoup trop].|兄は働きすぎです。|副詞は動詞の後ろ。|adv
![Combien de temps] restez-vous ?|どのくらい滞在しますか？|combien ＋ de ＋ 名詞。|quest`)
.map((x,i)=>{const m=/\[([^\]]+)\]/.exec(x.f[0]);let w=m[1].split(" ");if(w.length>3){const j=w.slice(0,w.length-2).join(" ");w=[j,...w.slice(-2)]}return{id:"o"+i,r:x.r,q:x.f[0].replace(m[0],"[]"),a:w,jp:x.f[1],w:x.f[2],k:x.f[3]}});
// 応答：質問 | 正しい答え | まちがい | 質問の訳 | 理由 | 種類。L で始まる行は聞き取り用
const qa=LN(`
Vous êtes japonais ?|Oui, je suis japonais.|Oui, vous êtes japonais.|日本の方ですか？|「あなたは」と聞かれたら「私は」で答えます。|yn
Tu n'aimes pas le chocolat ?|Si, j'aime beaucoup le chocolat.|Oui, je n'aime pas le chocolat.|チョコレートは好きじゃないの？|否定の質問に「いや、好き」と答えるときは Si。|yn
Est-ce qu'elle a des enfants ?|Non, elle n'a pas d'enfants.|Non, il n'a pas d'enfants.|彼女には子どもがいますか？|elle のことを聞かれているので elle で答えます。|yn
C'est votre voiture ?|Non, c'est la voiture de Paul.|Non, je n'aime pas la voiture.|これはあなたの車ですか？|だれの車かを答えます。|yn
Vous avez des frères ?|Oui, j'ai deux frères.|Oui, ils ont un frère.|兄弟はいますか？|「あなた」への質問なので je で答えます。|yn
Où habitez-vous ?|J'habite à Lyon.|J'habite avec ma mère.|どこにお住まいですか？|Où は場所。avec ma mère は「だれと」の答えです。|wh
Quand partez-vous ?|Demain matin.|En train.|いつ出発しますか？|Quand は時。En train は「どうやって」の答えです。|wh
Comment vas-tu à l'école ?|À pied.|À huit heures.|学校へはどうやって行くの？|Comment は手段。À huit heures は時刻です。|wh
Qui est cette dame ?|C'est ma tante.|C'est ma maison.|あの女の人はだれですか？|Qui は人をたずねます。|wh
Qu'est-ce que tu fais ?|Je lis un journal.|Je suis très grand.|何をしているの？|「何をしているか」には動作で答えます。|wh
Combien de sœurs as-tu ?|J'en ai deux.|Elles sont grandes.|姉妹は何人いるの？|Combien は数。en は「それを」の意味です。|wh
Pourquoi es-tu triste ?|Parce que mon chat est malade.|Avec mon chat.|なぜ悲しいの？|Pourquoi には Parce que（なぜなら）で答えます。|wh
Qu'est-ce que c'est ?|C'est un cadeau pour vous.|C'est mon frère.|これは何ですか？|ものをたずねています。人なら Qui est-ce ? です。|wh
Comment est ton professeur ?|Il est très gentil.|Il est dans la classe.|君の先生はどんな人？|Comment est …? は様子をたずねます。|wh
Quelle heure est-il ?|Il est dix heures.|C'est lundi.|何時ですか？|heure は時刻。曜日ではありません。|time
Quel jour sommes-nous ?|Nous sommes mardi.|Il est huit heures.|今日は何曜日ですか？|曜日は Nous sommes または C'est で言います。|time
À quelle heure commence le film ?|À vingt heures.|Vingt euros.|映画は何時に始まりますか？|時刻は à ＋ 時刻。euros は値段です。|time
Tu viens avec moi ?|Oui, je viens avec toi.|Oui, je viens avec moi.|ぼくと来る？|「私と」と聞かれたら「君と」で答えます。|ton
C'est pour qui, ce café ?|C'est pour moi.|C'est pour boire.|このコーヒーはだれの？|pour qui は「だれのため」。人で答えます。|ton
J'aime le sport. Et toi ?|Moi aussi.|Moi non plus.|スポーツが好き。君は？|肯定の文に「私も」は Moi aussi。Moi non plus は否定に続けます。|ton
Vous désirez, madame ?|Je voudrais une tarte aux pommes.|Je suis très contente.|何になさいますか？|店の人の決まった言い方。ほしいものを答えます。|talk
C'est combien ?|C'est douze euros.|C'est à midi.|いくらですか？|値段で答えます。|talk
On va au cinéma ce soir ?|Bonne idée !|Bon appétit !|今晩、映画に行かない？|誘いには「いい考えだね」。Bon appétit は食事の前に言います。|talk
Merci beaucoup, monsieur.|Je vous en prie.|S'il vous plaît.|ありがとうございます。|お礼には Je vous en prie か De rien。|talk
La gare, s'il vous plaît ?|Allez tout droit.|Elle est très belle.|駅はどちらですか？|道をたずねる言い方です。|talk
Comment allez-vous ?|Très bien, merci.|En voiture.|お元気ですか？|体調をたずねるあいさつ。交通手段ではありません。|talk
L Vous parlez anglais ?|Oui, un peu.|Oui, il est anglais.|英語を話しますか？|「少し」と程度を答えています。|yn
L Tu as faim ?|Non, pas encore.|Non, il fait froid.|おなかすいた？|「いいえ、まだ」。天気の答えは合いません。|yn
L Il est médecin ?|Non, il est professeur.|Non, elle est professeur.|彼は医者ですか？|il のことなので il で答えます。|yn
L Vous n'avez pas froid ?|Si, un peu.|Oui, il fait beau.|寒くないですか？|否定の質問に「いや、寒い」と答えるときは Si。|yn
L Elle travaille le samedi ?|Non, elle travaille du lundi au vendredi.|Oui, elle est samedi.|彼女は土曜日に働きますか？|曜日について答えています。|yn
L Il y a une banque près d'ici ?|Oui, à côté de la poste.|Oui, à côté de Paul.|この近くに銀行はありますか？|場所で答えます。|yn
L Où est ton frère ?|Dans sa chambre.|Avec plaisir.|お兄さんはどこ？|Où は場所をたずねます。|wh
L Quand est ton anniversaire ?|Le quinze mars.|J'ai quinze ans.|誕生日はいつ？|Quand は時。年齢ではありません。|wh
L Qui chante ?|C'est ma sœur.|C'est une chanson.|だれが歌っているの？|Qui は人をたずねます。|wh
L Comment s'appelle ton chien ?|Il s'appelle Max.|Je m'appelle Max.|君の犬の名前は？|犬のことなので il で答えます。|wh
L Combien ça coûte ?|Dix-huit euros.|Dix-huit ans.|いくらですか？|値段なので euros。ans は年齢です。|wh
L Pourquoi tu ne manges pas ?|Parce que je n'ai pas faim.|Parce qu'il est midi.|なぜ食べないの？|食べない理由になっているほうを選びます。|wh
L Qu'est-ce que vous buvez ?|Un jus d'orange.|Un sandwich.|何を飲みますか？|buvez は boire（飲む）。飲みものを選びます。|wh
L Où vas-tu en vacances ?|En Italie.|En été.|休暇はどこへ行くの？|Où は場所。En été は「いつ」の答えです。|wh
L De quelle couleur est ta voiture ?|Elle est grise.|Elle est rapide.|君の車は何色？|couleur は色です。|wh
L Quel temps fait-il ?|Il pleut.|Il est midi.|どんな天気ですか？|temps はここでは天気。時刻ではありません。|wh
L Quel âge a ta fille ?|Elle a six ans.|Elle a deux filles.|娘さんは何歳？|âge は年齢です。|wh
L Vous avez l'heure ?|Il est deux heures et quart.|J'ai deux montres.|何時かわかりますか？|時刻をたずねる決まった言い方です。|time
L À quelle heure tu te lèves ?|À sept heures.|Sept heures de train.|何時に起きるの？|時刻は à ＋ 時刻。|time
L On est quel jour ?|On est jeudi.|On est en juin.|今日は何曜日？|jour は曜日。月ではありません。|time
L Tu habites chez tes parents ?|Oui, j'habite chez eux.|Oui, j'habite chez toi.|両親の家に住んでいるの？|「両親」は eux で受けます。|ton
L Je suis fatigué. Et vous ?|Moi aussi.|Merci, et vous ?|疲れました。あなたは？|「私も」と答えています。|ton
L Qui est-ce ? C'est Paul ?|Oui, c'est lui.|Oui, c'est moi, Marie.|だれ？ポール？|ポールのことなので lui（彼）。|ton
L Un café, s'il vous plaît.|Tout de suite, monsieur.|Non, je ne sais pas.|コーヒーを1つお願いします。|店員の「ただいまお持ちします」。|talk
L Allô ? Je voudrais parler à Marie.|C'est moi.|C'est à droite.|もしもし、マリーさんをお願いします。|「私です」と答えています。|talk
L Au revoir, à demain !|À demain !|Bonjour !|さようなら、また明日！|別れのあいさつには別れのあいさつで。|talk
L Pardon, je suis en retard.|Ce n'est pas grave.|Félicitations !|遅れてすみません。|「大丈夫ですよ」と返します。|talk
L Je vous présente mon mari.|Enchantée, monsieur.|Au revoir, monsieur.|夫をご紹介します。|初対面のあいさつは Enchanté(e)。|talk
L Vous prenez un dessert ?|Non merci, l'addition s'il vous plaît.|Non merci, je n'ai pas soif.|デザートはいかがですか？|「結構です、お会計を」。soif はのどの渇き。|talk
L Bon anniversaire !|Merci, c'est gentil.|De rien, à bientôt.|お誕生日おめでとう！|お祝いにはお礼で答えます。|talk
Tu as des frères et sœurs ?|Oui, une sœur.|Oui, une seule fois.|兄弟や姉妹はいる？|いるかどうかに「はい、姉が1人」と答えています。|yn
Est-ce que Paul est à la maison ?|Non, il est au bureau.|Non, elle est au bureau.|ポールは家にいますか？|Paul は男性なので il。|yn
Vous ne travaillez pas aujourd'hui ?|Non, je suis en vacances.|Si, je suis en vacances.|今日はお仕事ではないのですか？|「しない」と答えるので Non。Si は「いや、する」のとき。|yn
Marie aime les chats ?|Oui, elle a trois chats.|Oui, il a trois chats.|マリーは猫が好き？|Marie は女性なので elle。|yn
Tu connais Paris ?|Non, pas très bien.|Non, pas très grand.|パリは知ってる？|bien は「よく」。どのくらい知っているかを答えます。|yn
Ils habitent à Tokyo ?|Non, ils habitent à Osaka.|Non, elles habitent au Japon.|彼らは東京に住んでいますか？|ils のことなので ils で答えます。|yn
Il reste du pain ?|Non, il n'y a plus de pain.|Non, il n'y a personne.|パンは残ってる？|ne … plus で「もうない」。personne は人のこと。|yn
Vous fumez ?|Non, jamais.|Non, toujours.|たばこは吸いますか？|jamais は「決して〜ない」。|yn
Où est-ce que tu travailles ?|Dans un restaurant.|Depuis lundi.|どこで働いているの？|Où は場所をたずねます。|wh
Où sont tes lunettes ?|Sous le journal.|Avec Paul.|君のめがねはどこ？|Où は場所。avec は「だれと」です。|wh
D'où venez-vous ?|Je viens d'Espagne.|Je vais en Espagne.|ご出身はどちらですか？|D'où は「どこから」。venir de で答えます。|wh
Quand est-ce que vous mangez ?|Vers une heure.|Avec mes parents.|いつ食べますか？|Quand は時。だれと、ではありません。|wh
Qui est à la porte ?|C'est mon oncle.|C'est mon stylo.|玄関に来ているのはだれですか？|Qui は人をたずねます。|wh
Avec qui parles-tu ?|Avec le professeur.|En français.|だれと話しているの？|Avec qui は「だれと」。|wh
Comment est la soupe ?|Elle est très bonne.|Elle est sur la table.|スープの味はどう？|Comment est …? は様子をたずねます。|wh
Combien d'enfants avez-vous ?|Trois : deux filles et un garçon.|Trois euros.|お子さんは何人ですか？|人数を答えます。|wh
Que cherchez-vous ?|Je cherche mon chien.|Je cherche à la gare.|何を探していますか？|Que は「何を」。場所ではありません。|wh
Pourquoi est-ce que tu ne dors pas ?|Parce qu'il fait trop chaud.|Parce que je dors bien.|なぜ寝ないの？|眠れない理由を答えます。|wh
Quel sport aimez-vous ?|J'aime la natation.|J'aime la musique.|どんなスポーツが好きですか？|sport は運動。音楽ではありません。|wh
Quelle est ta couleur préférée ?|Le bleu.|Le lundi.|好きな色は？|couleur は色です。|wh
Il est quelle heure ?|Il est presque midi.|Il est presque fini.|何時ですか？|時刻で答えます。|time
Quel jour est-ce qu'il arrive ?|Il arrive samedi.|Il arrive de Paris.|彼は何曜日に着きますか？|jour は曜日です。|time
Le film commence bientôt ?|Oui, dans cinq minutes.|Oui, depuis cinq ans.|映画はもうすぐ始まる？|dans は「（これから）〜後に」。|time
La banque ouvre à quelle heure ?|À neuf heures.|À côté du musée.|銀行は何時に開きますか？|時刻で答えます。場所ではありません。|time
C'est quand, les vacances ?|En août.|En Italie.|休暇はいつ？|quand は時。En Italie は場所です。|time
Tu manges avec eux ?|Oui, avec eux et leurs enfants.|Oui, avec lui.|彼らと食べるの？|eux は「彼ら」。lui は1人です。|ton
Je n'aime pas le froid. Et toi ?|Moi non plus.|Moi aussi.|寒いのは嫌い。君は？|否定の文に「私も」は Moi non plus。|ton
C'est à qui, ce sac ?|C'est à moi.|C'est à gauche.|このかばんはだれの？|à qui は「だれのもの」。|ton
Nous allons au parc. Et vous ?|Nous aussi.|Nous sommes mardi.|私たちは公園に行きます。あなたたちは？|「私たちも」と答えています。|ton
Bonjour, je peux vous aider ?|Oui, je cherche une chemise.|Oui, je suis une chemise.|いらっしゃいませ、何かお探しですか？|店員の決まった言い方です。|talk
Avec du sucre ?|Non, sans sucre, merci.|Non, sans voiture.|砂糖は入れますか？|sans は「〜なしで」。|talk
Excusez-moi, où sont les toilettes ?|Au fond, à droite.|Au mois de mai.|すみません、トイレはどこですか？|場所で答えます。|talk
Bon appétit !|Merci, vous aussi.|Merci, j'ai sommeil.|召し上がれ！|食事の前のあいさつに「あなたも」。|talk
Tu veux danser ?|Avec plaisir !|Avec mon frère, hier.|踊らない？|誘いに「喜んで」と答えています。|talk
Bonne nuit, papa !|Bonne nuit, dors bien.|Bonjour, assieds-toi.|おやすみ、パパ！|寝る前のあいさつです。|talk
Je suis malade.|Oh, repose-toi bien.|Oh, félicitations.|具合が悪いの。|「ゆっくり休んで」と返します。|talk
Vous payez comment ?|Par carte.|Par avion.|お支払いはどうなさいますか？|払い方をたずねています。|talk
Allô, qui est à l'appareil ?|C'est Paul Martin.|C'est mon appareil photo.|もしもし、どちらさまですか？|電話で名前をたずねる言い方です。|talk
Tu as un nouveau portable ?|Oui, il est très pratique.|Oui, elle est très pratique.|新しい携帯なの？|portable は男性名詞なので il。|yn
Elle est comment, ta nouvelle voisine ?|Très sympathique.|Dans la cuisine.|新しいお隣さんはどんな人？|人の様子を答えます。|wh
!Où est mon portefeuille ?|Il est sur la table.|Il est noir.|私の財布はどこ？|Où は場所。色ではありません。|wh
!Avec qui dînez-vous ?|Avec mes amis.|Avec du vin.|だれと夕食をとりますか？|qui は人をたずねます。|wh
!Vous restez combien de jours ?|Trois jours.|Le trois mai.|何日滞在しますか？|日数を答えます。日付ではありません。|wh
!Tu ne viens pas ?|Si, j'arrive !|Oui, je viens de Paris.|来ないの？|否定の質問に「いや、行くよ」は Si。|yn
!Comment vient-il ?|En bus.|À midi.|彼はどうやって来ますか？|Comment は手段。|wh
!Ces livres sont à toi ?|Non, ils sont à Paul.|Non, il est à la poste.|これらの本は君の？|être à 人 で「〜のもの」。複数なので ils。|yn
!Que fait votre père ?|Il est boulanger.|Il est à Paris.|お父さんのお仕事は？|Que fait …? で職業をたずねます。|wh
!Quelle est la date aujourd'hui ?|C'est le douze avril.|C'est vendredi.|今日は何月何日ですか？|date は日付です。|time
!Est-ce que tes parents sont là ?|Non, ils sont en vacances.|Non, vous êtes en vacances.|ご両親はいる？|両親のことなので ils。|yn
!Qu'est-ce que tu cherches ?|Mes lunettes.|Ma sœur aussi.|何を探しているの？|「何を」にはもので答えます。|wh
!Pourquoi étudiez-vous le français ?|Parce que j'aime la France.|Depuis deux ans.|なぜフランス語を勉強していますか？|理由は Parce que。|wh
!Je n'aime pas la bière. Et toi ?|Moi non plus.|Moi aussi.|ビールは好きじゃない。君は？|否定の文に「私も」は Moi non plus。|ton
!Tu connais cette fille ?|Oui, c'est ma voisine.|Oui, c'est ma ville.|あの女の子を知ってる？|人について答えます。|yn
!Quand est-ce que tu travailles ?|Le lundi et le mardi.|Dans un hôpital.|いつ働いているの？|Quand は時。場所ではありません。|wh
!Vous voulez encore du café ?|Non, merci.|Non, de rien.|コーヒーのおかわりはいかがですか？|断るときは Non, merci。|talk
!La boulangerie est ouverte ?|Non, elle est fermée le lundi.|Non, il est fermé le lundi.|パン屋は開いていますか？|boulangerie は女性名詞なので elle。|yn
!L Où est la poste ?|Juste en face.|Juste une lettre.|郵便局はどこですか？|「すぐ向かいです」。Où は場所。|wh
!L Quand arrive le train ?|Dans dix minutes.|Sur le quai.|電車はいつ着きますか？|Quand は時。sur le quai は場所。|wh
!L Vous êtes marié ?|Oui, j'ai aussi deux enfants.|Oui, c'est mercredi.|結婚していますか？|marié は「結婚している」。|yn
!L Comment est ta maison ?|Petite, mais jolie.|À dix heures.|君の家はどんな家？|Comment est …? は様子。時刻ではありません。|wh
!L Tu as un stylo ?|Oui, le voilà.|Oui, le voisin.|ペンある？|「はい、これです」。|yn
!L Qui est au téléphone ?|C'est ton père.|C'est mon portable.|電話はだれから？|Qui は人。|wh
!L Vous prenez du thé ou du café ?|Du thé, s'il vous plaît.|Oui, s'il vous plaît.|紅茶とコーヒー、どちらにしますか？|「どちら」には Oui で答えられません。|talk
!L Combien de personnes êtes-vous ?|Nous sommes quatre.|Il est quatre heures.|何名様ですか？|人数を答えます。|wh
!L Tu vas mieux ?|Oui, beaucoup mieux, merci.|Oui, je vais au bureau.|具合はよくなった？|aller mieux で「具合がよくなる」。|talk
!L Il fait froid dehors ?|Oui, mets ton manteau.|Oui, ouvre la fenêtre.|外は寒い？|寒いので「コートを着て」。|yn
!L C'est loin, la gare ?|Non, à cinq minutes à pied.|Non, à cinq heures.|駅は遠いですか？|歩いて5分。時刻ではありません。|talk
!L Qu'est-ce que tu manges ?|Un sandwich au fromage.|Un verre d'eau.|何を食べてるの？|manger は「食べる」。|wh
!L Ce sac est à vous, madame ?|Ah oui, merci !|Ah oui, il est midi.|このかばんはあなたのですか？|être à 人 で「〜のもの」。|talk
!L Vous venez d'où ?|Du Canada.|Demain.|ご出身はどちらですか？|venir de で出身。場所で答えます。|wh
!L Tu sors ce soir ?|Non, je reste à la maison.|Non, je sors du cinéma.|今晩出かけるの？|「いや、家にいる」。|yn
!L Je peux entrer ?|Oui, bien sûr.|Oui, il entre.|入ってもいいですか？|許可を求めています。|talk
!L Quelle est votre adresse ?|Douze, rue Victor Hugo.|Douze ans.|ご住所は？|adresse は住所です。|wh
!L Pourquoi tu cours ?|Parce que je suis en retard.|Parce que je suis au lit.|なぜ走ってるの？|走る理由になるほうを選びます。|wh
!L Bonsoir, une table pour deux ?|Oui, s'il vous plaît.|Oui, il est deux heures.|こんばんは、2名様ですか？|レストランの入口での会話です。|talk
!L Tu connais la date de l'examen ?|Oui, c'est le vingt juin.|Oui, c'est très difficile.|試験の日を知ってる？|date は日付です。|time
!L Bonne journée !|Merci, à vous aussi.|Merci, il est tard.|よい一日を！|「あなたもね」と返します。|talk
!L Où sont les enfants ?|Ils jouent dans le jardin.|Ils ont faim.|子どもたちはどこ？|Où は場所です。|wh`)
.map((x,i)=>{const L=/^L /.test(x.f[0]);return{id:"q"+i,r:x.r,L,q:x.f[0].replace(/^L /,""),a:x.f[1],b:x.f[2],jp:x.f[3],w:x.f[4],k:x.f[5]}});
// 筆記5（模擬試験用）：分類 | 仲間はずれ | 仲間 | 仲間
const odd=LN(`
!体|chaise|main|nez
!飲みもの|assiette|lait|bière
!曜日|juillet|jeudi|samedi
!乗りもの|escalier|vélo|avion
!家族|voisin|oncle|fille
!色|long|vert|gris
!季節|août|automne|hiver
!動物|forêt|lapin|cheval
!着るもの・身につけるもの|cuillère|jupe|manteau
!果物|carotte|fraise|citron
!職業|cadeau|médecin|chanteur
!町の建物|valise|gare|église
!数|rouge|quinze|sept
!天気|clé|pluie|vent
!家具|tomate|armoire|lit
!食べもの|couteau|jambon|fromage`).map((x,i)=>({id:"x"+i,r:1,c:x.f[0],a:x.f[1],o:[x.f[1],x.f[2],x.f[3]]}));
// 筆記7：会話。[答え/ほか/ほか]
const talk=LN(`
Au café|— Bonjour, madame. Vous [désirez/partez/habitez] ?##— Je voudrais [un/une/des] thé au lait, s'il vous plaît.##— Et avec ça ?##— C'est tout, merci. C'est [combien/comment/quand] ?##— Quatre euros.##— [Voilà/Pourquoi/Bonsoir], monsieur.|カフェで
Dans la rue|— Pardon, monsieur. [Où/Qui/Quand] est la gare, s'il vous plaît ?##— Allez tout droit et [tournez/mangez/lisez] à gauche.##— C'est [loin/libre/lent] ?##— Non, à dix minutes à [pied/main/tête].|道をたずねる
Au téléphone|— Allô ? Je [voudrais/suis/mange] parler à Paul.##— C'est [moi/toi/je].##— Salut, Paul ! Tu es [libre/livre/lire] ce soir ?##— Oui, [pourquoi/combien/où] ?##— On va au cinéma !|電話で
À la boulangerie|— Bonjour, [je voudrais/je viens/je dors] une baguette.##— [Oui/Si/Non], madame. Et avec ça ?##— [Deux/De/Dans] croissants, s'il vous plaît.##— Ça [fait/va/est] trois euros cinquante.|パン屋で
Une rencontre|— Bonjour, je [m'appelle/s'appelle/t'appelles] Ken.##— [Enchantée/À demain/De rien]. Moi, c'est Sophie.##— Vous êtes [française/France/français], Sophie ?##— Non, je suis belge. J'habite [à/en/du] Bruxelles.|初対面
Chez le médecin|— Bonjour, monsieur. Qu'est-ce que vous [avez/êtes/allez] ?##— J'ai [mal/faim/chaud] à la gorge.##— Vous avez de la fièvre ?##— Oui, [un peu/une fois/un jour].##— Prenez ce médicament [trois/troisième/treize] fois par jour.|医者に行く
Au restaurant|— Bonsoir. Une table pour [deux/deuxième/dans], s'il vous plaît.##— Oui, monsieur. Voici la [carte/lettre/photo].##— Qu'est-ce que vous me conseillez ?##— Le poisson est très [bon/bons/bonne].##— D'accord, je [prends/prend/prenez] le poisson.|レストランで
Le week-end|— Qu'est-ce que tu fais [samedi/mars/hiver] ?##— Je [vais/va/vas] à la mer avec ma sœur.##— Vous y allez [en/dans/sur] train ?##— Non, en voiture. Tu viens avec [nous/je/tu] ?|週末の予定
Dans un magasin|— Bonjour. Je [cherche/regarde à/pense] un pull bleu.##— [Quelle/Quel/Quels] est votre taille ?##— Moyenne. Je [peux/peut/pouvez] essayer ?##— Bien [sûr/sur/sous]. C'est par là.|洋服屋で
L'heure|— Excusez-moi, vous [avez/êtes/faites] l'heure ?##— Oui, il est [cinq/cinquième/cent] heures et demie.##— [Déjà/Hier/Demain] ! Je suis en retard !##— Dépêchez-[vous/moi/les] !|時刻をたずねる
À l'hôtel|— Bonsoir. Vous avez une [chambre/cuisine/classe] pour cette nuit ?##— Oui. Pour [combien/comment/pourquoi] de personnes ?##— Pour une personne, [avec/chez/entre] salle de bains.##— Très bien. Voici votre [clé/pied/pluie].|ホテルで
En famille|— Papa, je peux [sortir/sors/sortez] ?##— Et tes [devoirs/dents/oreilles] ?##— Je [viens/vais/veux] de finir.##— Alors, d'accord. Mais mets ton manteau, il [fait/est/a] froid dehors.|家族の会話
Au parc|— Il est [beau/belle/beaux], ton chien !##— Merci. Il a deux [ans/an/heures].##— Comment [s'appelle/m'appelle/t'appelles]-t-il ?##— Max. Il aime [beaucoup/combien/très] les enfants.|公園で
Une nouvelle voisine|— Bonjour, je [suis/ai/vais] votre nouvelle voisine.##— Ah, bonjour ! Vous [venez/venir/viens] d'où ?##— [De/À/En] Marseille.##— Bienvenue ! Voici [ma/mon/mes] femme, Claire.|新しい隣人
Le petit déjeuner|— Tu [bois/boit/buvez] du café ou du thé ?##— Du thé, avec un peu [de/du/le] lait.##— Et tu manges [quoi/qui/où] ?##— Du pain [avec/chez/sous] de la confiture.|朝食
Au musée|— Le musée est [ouvert/ouverte/ouvrir] aujourd'hui ?##— Oui, [jusqu'à/entre/chez] dix-huit heures.##— C'est [combien/comment/pourquoi], l'entrée ?##— Neuf euros. C'est gratuit [pour/par/sur] les enfants.|美術館で
Les devoirs|— Tu ne [comprends/comprend/comprendre] pas l'exercice ?##— Non, c'est trop [difficile/facile/content].##— [Montre/Montres/Montrer]-moi ton livre.##— Merci, tu es [gentil/gentils/gentille], papa.|宿題
Le temps|— Quel [temps/heure/jour] fait-il à Nice ?##— Il fait [beau/bon marché/belle] et très chaud.##— Quelle chance ! Ici, il [pleut/pleure/plaît].##— [Viens/Vient/Venir] chez nous ce week-end !|天気の話
Un anniversaire|— C'est quand, [ton/ta/tes] anniversaire ?##— C'est [le/en/à] douze mai.##— Et tu [as/es/fais] quel âge maintenant ?##— Dix-neuf ans. Je fais une fête. Tu [viens/venez/vient] ?|誕生日
Un ami malade|— Paul n'est pas [là/le/les] aujourd'hui ?##— Non, il est [malade/maladie/médecin].##— Ah bon ? [Qu'est-ce qu'/Est-ce qu'/Parce qu']il a ?##— Il a mal [au/à la/du] ventre.|友達が休み
!À la gare|— Bonjour, un [billet/bateau/journal] pour Lyon, s'il vous plaît.##— À quelle [heure/minute/année] voulez-vous partir ?##— [Vers/Sur/Chez] onze heures.##— Il y a un train à onze heures dix.##— C'est [parfait/mauvais/malade], merci.|駅で
!Une invitation|— Tu [veux/veut/voulez] dîner chez moi samedi ?##— Avec [plaisir/peur/raison] ! À quelle heure ?##— À sept heures. Tu connais mon [adresse/âge/avis] ?##— Oui. J'apporte [un/une/des] gâteau.|招待する
!Au marché|— Bonjour, monsieur. Je voudrais [des/une/la] pommes.##— Oui, [combien/comment/quand] ?##— Un kilo. Elles [sont/est/ont] bonnes ?##— Très bonnes ! Et avec [ça/ce/cet] ?##— C'est tout.|市場で
!Une photo de famille|— [Qui/Quoi/Que] est ce garçon ?##— C'est mon [frère/sœur/fille]. Il s'appelle Luc.##— [Quel/Quelle/Combien] âge a-t-il ?##— Il [a/est/fait] douze ans.|家族の写真`)
.map((x,i)=>({id:"t"+i,r:x.r,t:x.f[0],jp:x.f[2],l:x.f[1].split("##")}));
// 聞き取り2：数字の入る文。{n} に 1〜20。f=女性名詞が続く（1 は une）
const num=[["Il est {n} heure{s}.","{n}時です。",1],["J'ai {n} an{s}.","私は{n}歳です。"],["Ça coûte {n} euro{s}.","{n}ユーロです。"],["Il y a {n} élève{s} dans la classe.","クラスに生徒が{n}人います。"],["Le train part dans {n} minute{s}.","電車は{n}分後に出ます。",1],["J'habite au {n}, rue de Paris.","パリ通り{n}番地に住んでいます。"],["Nous avons {n} livre{s}.","私たちは本を{n}冊持っています。"],["Elle reste {n} jour{s} à Lyon.","彼女はリヨンに{n}日滞在します。"],["Je voudrais {n} orange{s}.","オレンジを{n}個ください。",1],["Il y a {n} chaise{s} ici.","ここに椅子が{n}脚あります。",1]];
return{det,verb,order,qa,odd,talk,num}})();
