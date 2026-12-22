// 形容詞 [男単,女単,男複,女複,意味]
FR.adjs=[["grand","grande","grands","grandes","大きい・背が高い"],["petit","petite","petits","petites","小さい"],["bon","bonne","bons","bonnes","よい・おいしい"],["joli","jolie","jolis","jolies","きれいな"],["jeune","jeune","jeunes","jeunes","若い"],["beau","belle","beaux","belles","美しい"],["nouveau","nouvelle","nouveaux","nouvelles","新しい"],["vieux","vieille","vieux","vieilles","古い・年老いた"],["content","contente","contents","contentes","満足した・うれしい"],["fatigué","fatiguée","fatigués","fatiguées","疲れた"],["triste","triste","tristes","tristes","悲しい"],["intelligent","intelligente","intelligents","intelligentes","頭のよい"],["intéressant","intéressante","intéressants","intéressantes","面白い"],["sympathique","sympathique","sympathiques","sympathiques","感じのよい"],["gentil","gentille","gentils","gentilles","親切な"],["français","française","français","françaises","フランスの・フランス人"],["japonais","japonaise","japonais","japonaises","日本の・日本人"],["anglais","anglaise","anglais","anglaises","イギリスの"],["rouge","rouge","rouges","rouges","赤い"],["bleu","bleue","bleus","bleues","青い"],["blanc","blanche","blancs","blanches","白い"],["noir","noire","noirs","noires","黒い"],["vert","verte","verts","vertes","緑の"],["cher","chère","chers","chères","高価な・親愛なる"],["facile","facile","faciles","faciles","簡単な"],["difficile","difficile","difficiles","difficiles","難しい"],["chaud","chaude","chauds","chaudes","熱い・暑い"],["froid","froide","froids","froides","冷たい・寒い"],["étudiant","étudiante","étudiants","étudiantes","学生"]];
// CSVにない補助語と意味
FR.gloss={"voici":"ここに〜がある","et":"そして・〜と","ou":"または","mais":"しかし","très":"とても","bien":"よく・とても","beaucoup":"たくさん","aussi":"〜も","demain":"明日","aujourd'hui":"今日","maintenant":"今","bientôt":"まもなく","souvent":"よく・しばしば","toujours":"いつも","ici":"ここ","là":"そこ","bonjour":"こんにちは","merci":"ありがとう","oui":"はい","non":"いいえ","dans":"〜の中","sur":"〜の上","sous":"〜の下","devant":"〜の前","derrière":"〜の後ろ","avec":"〜と一緒に","chez":"〜の家に","pour":"〜のために","en":"〜に・〜で","à":"〜に・〜へ","de":"〜の・〜から","où":"どこ","quand":"いつ","comment":"どのように","pourquoi":"なぜ","combien":"いくつ・いくら","qui":"だれ","que":"何・〜ということ","quoi":"何（会話）","vingt":"20","un":"1","deux":"2","trois":"3","quatre":"4","cinq":"5","six":"6","sept":"7","huit":"8","neuf":"9","dix":"10","trente":"30","demie":"半","parce":"（parce que で）なぜなら","professeur":"先生","médecin":"医師","s'il":"もし〜なら","musique":"音楽","japon":"日本","france":"フランス","paris":"パリ","tokyo":"東京","marie":"マリー（人名）","paul":"ポール（人名）","voudrais":"〜がほしいのですが（丁寧）","aimerais":"〜したいのですが（丁寧）","beau":"美しい・天気がよい","tous":"すべての","trouve":"（se trouver で）ある","dîner":"夕食をとる","sport":"スポーツ","soir":"晩","appelle":"（je m’appelle で）〜という名前だ","week-end":"週末","clefs":"鍵（clés の別のつづり）","désirez":"お望みになる"};
// 作文レベル5：ヒント付き作文。need:[ラベル, 正規表現(小文字・アポストロフィは')]
FR.guided=[
{id:"h1",L:4,jp:"自分の年齢と、身分（学生など）か国籍を書いてみましょう。",h:["J’ai … ans.","Je suis …"],need:[["J’ai … ans で年齢",/\bj'ai .+ ans\b/],["Je suis … で身分や国籍",/\bje suis \S+/]],m:["J'ai vingt-cinq ans. Je suis japonais."]},
{id:"h2",L:4,jp:"家族か持ちものについて「〜がいます・〜を持っています」を2つ書きましょう。",h:["J’ai un / une …","家族：un frère, une sœur / もの：un livre, une voiture"],need:[["J’ai … が2回",/j'ai [\s\S]*j'ai |j'ai .+ et (un|une|des) /]],m:["J'ai une sœur. J'ai un chien."]},
{id:"h3",L:7,jp:"好きなものを1つと、好きなことを1つ書きましょう。",h:["J’aime le / la / les ＋ 名詞","J’aime ＋ 動詞の原形"],need:[["aimer ＋ 定冠詞つきの名詞",/\baime (bien )?(le |la |les |l')/],["aimer ＋ 動詞の原形",/\baime (bien )?\S+(er|ir|re)\b/]],m:["J'aime le café. J'aime voyager."]},
{id:"h4",L:9,jp:"持っていないものと、好きではないものを1つずつ書きましょう。",h:["Je n’ai pas de …","Je n’aime pas le / la / les …"],need:[["n’ai pas de … で「持っていない」",/n'ai pas (de |d')/],["n’aime pas ＋ 定冠詞",/n'aime pas (le |la |les |l')/]],m:["Je n'ai pas de voiture. Je n'aime pas le vin."]},
{id:"h5",L:10,jp:"初対面の人に、質問を2つしてみましょう。（vous を使って）",h:["Est-ce que vous … ?","Vous êtes … ? / Vous aimez … ?"],need:[["vous を使う",/\bvous\b/],["疑問文が2つ（? を2つ）",/\?[\s\S]*\?/]],m:["Est-ce que vous êtes français ? Vous aimez le café ?"]},
{id:"h6",L:12,jp:"自分の部屋か家にあるものを、形容詞をつけて2つ説明しましょう。",h:["J’ai un petit …","J’ai une … noire / rouge / blanche"],need:[["J’ai か C’est を使う",/\bj'ai |\bc'est /],["形容詞を使う",/\b(petite?s?|grande?s?|bon(ne)?s?|jolie?s?|rouges?|noire?s?|bleue?s?|blanc(he)?s?|verte?s?|vieux|vieille|nouveau|nouvelle|belle|beau)(?=[\s.,!?]|$)/]],m:["J'ai un petit bureau. J'ai une chaise noire."]},
{id:"h7",L:13,jp:"今日行くところと、行かないところを書きましょう。",h:["Je vais au / à la / à l’ …","Je ne vais pas …"],need:[["Je vais ＋ 場所",/\bje vais (au|à|aux|chez) /],["行かない（ne vais pas）",/ne vais pas/]],m:["Je vais au bureau. Je ne vais pas au cinéma."]},
{id:"h8",L:16,jp:"家族を1人紹介しましょう。（だれか・どこに住んでいるか・どんな人か）",h:["Mon père / Ma mère …","Il / Elle habite à …","Il / Elle est …"],need:[["mon / ma / mes を使う",/\b(mon|ma|mes) /],["habite で住んでいる所",/\bhabite(nt)? /],["est ＋ 説明",/\best \S+/]],m:["C'est ma mère. Elle habite à Tokyo. Elle est gentille."]},
{id:"h9",L:18,jp:"朝に食べるもの・飲むものを書きましょう。",h:["Le matin, je mange du / de la …","Je bois du / de l’ …"],need:[["manger か prendre を使う",/\b(mange|prends) /],["boire か prendre を使う",/\b(bois|prends) /],["部分冠詞か不定冠詞",/\b(du|de la|un|une|des) |de l'/]],m:["Le matin, je mange du pain. Je bois du café."]},
{id:"h10",L:20,jp:"明日の予定を2つ書きましょう。",h:["Demain, je vais ＋ 原形","Je ne vais pas ＋ 原形"],need:[["demain を使う",/\bdemain\b/],["aller ＋ 原形",/\bvais (pas )?\S+(er|ir|re|oir)\b/]],m:["Demain, je vais travailler. Je ne vais pas sortir."]}
];
// 作文レベル6：自由作文
FR.free=[
{id:"f1",L:7,jp:"自己紹介を3文以上で書きましょう。",tip:"名前・国籍・住んでいる町・好きなもの",m:"Bonjour. Je suis japonaise. J'habite à Tokyo. J'aime le cinéma."},
{id:"f2",L:9,jp:"好きなものと、好きではないものについて書きましょう。",tip:"mais（しかし）でつなぐと文がなめらかになります",m:"J'aime le café, mais je n'aime pas le thé. J'aime les chiens."},
{id:"f3",L:12,jp:"自分の家、または住んでみたい家を説明しましょう。",tip:"大きさ・色・部屋。Il y a … も使えます",m:"J'ai une petite maison. C'est une maison blanche. J'aime le jardin."},
{id:"f4",L:16,jp:"家族か友達について、4文以上で書きましょう。",tip:"だれか・住んでいる所・仕事・好きなもの",m:"C'est mon ami Paul. Il habite à Paris. Il est grand. Il aime la cuisine japonaise."},
{id:"f5",L:19,jp:"フランス人の友達に送る短いメッセージを書きましょう。質問を1つ入れてください。",tip:"Bonjour … で始め、最後に質問",m:"Bonjour Marie. Comment vas-tu ? Je suis à Paris. Où es-tu ?"},
{id:"f6",L:20,jp:"週末の予定を書きましょう。",tip:"aller ＋ 原形、だれと、どこへ",m:"Samedi, je vais aller au restaurant avec mon frère. Dimanche, je ne vais pas travailler."},
{id:"f7",L:22,jp:"今日の1日を、時刻や天気も入れて書きましょう。",tip:"Il est … / Il fait … / à … heures",m:"Aujourd'hui, il fait froid. Je travaille à dix heures. Le soir, je mange avec ma famille."}
];
// 話す練習：質疑応答と自己紹介（L=必要な文法レッスン）
FR.talk=[
{id:"t1",L:2,k:"qa",q:"Bonjour, vous êtes japonais ?",qj:"こんにちは、日本の方ですか？",m:["Oui, je suis japonais.","Oui, je suis japonaise."]},
{id:"t2",L:4,k:"qa",q:"Vous avez un chien ?",qj:"犬を飼っていますか？",m:["Oui, j'ai un chien.","Oui, j'ai deux chiens."]},
{id:"t3",L:6,k:"qa",q:"Vous habitez où ?",qj:"どこに住んでいますか？",m:["J'habite à Tokyo.","J'habite à Paris."]},
{id:"t4",L:7,k:"intro",q:"",qj:"自己紹介をしましょう（国籍・住んでいる町・好きなもの）",m:["Bonjour. Je suis japonais. J'habite à Tokyo. J'aime le café.","Bonjour. Je suis japonaise. J'habite à Tokyo. J'aime les livres."]},
{id:"t5",L:9,k:"qa",q:"Est-ce que vous aimez le vin ?",qj:"ワインは好きですか？",m:["Oui, j'aime le vin.","Non, je n'aime pas le vin."]},
{id:"t6",L:13,k:"qa",q:"Vous allez où ?",qj:"どちらへ行くのですか？",m:["Je vais au restaurant.","Je vais à l'hôtel."]},
{id:"t7",L:14,k:"qa",q:"Vous venez d’où ?",qj:"どちらの出身ですか？",m:["Je viens du Japon.","Je viens de Tokyo."]},
{id:"t8",L:16,k:"intro",q:"",qj:"家族を1人紹介しましょう",m:["C'est ma mère. Elle habite à Tokyo. Elle aime la cuisine.","C'est mon frère. Il est étudiant. Il aime le cinéma."]},
{id:"t9",L:19,k:"qa",q:"Comment allez-vous ?",qj:"お元気ですか？",m:["Je vais bien, merci. Et vous ?","Ça va, merci."]},
{id:"t10",L:21,k:"qa",q:"Bonjour, vous désirez ?",qj:"（店で）いらっしゃいませ、何になさいますか？",m:["Je voudrais un café, s'il vous plaît.","Je voudrais du pain, s'il vous plaît."]}
];
// 組み合わせ問題の部品：avoir / chercher / acheter / aimer と安全に組み合わせられる名詞
FR.combo={have:["livre","voiture","sac","clé","table","chaise","maison","téléphone","jardin","verre","carte","jupe"],kin:["frère","sœur","fils","fille","chien"],like:["café","thé","vin","pain","chocolat","fromage","cinéma","viande","riz","soupe"]};
