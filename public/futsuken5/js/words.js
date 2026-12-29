// 5級の語彙。分類ごとに「冠詞＋単語=意味」。冠詞 m/f は性、mp/fp は複数で使う語
window.CATS=`家族|m père=父,f mère=母,m frère=兄・弟,f sœur=姉・妹,m fils=息子,f fille=娘・女の子,m oncle=おじ,f tante=おば,m cousin=いとこ（男）,f cousine=いとこ（女）,mp parents=両親,m grand-père=祖父,f grand-mère=祖母,m mari=夫,f femme=妻・女の人,m enfant=子ども
食べもの|m pain=パン,m riz=米・ごはん,f viande=肉,m poisson=魚,m œuf=卵,m fromage=チーズ,f soupe=スープ,m gâteau=ケーキ,f salade=サラダ,m jambon=ハム,m beurre=バター,f confiture=ジャム,f glace=アイスクリーム,f tarte=タルト,m croissant=クロワッサン,m sandwich=サンドイッチ,m poulet=鶏肉
飲みもの|f eau=水,m lait=牛乳,m café=コーヒー,m thé=紅茶,m vin=ワイン,m jus=ジュース,f bière=ビール
果物|f pomme=りんご,f orange=オレンジ,f banane=バナナ,f fraise=いちご,m citron=レモン,m raisin=ぶどう
野菜|f tomate=トマト,f carotte=にんじん,f pomme de terre=じゃがいも,m oignon=玉ねぎ
色|blanc=白い,noir=黒い,rouge=赤い,bleu=青い,vert=緑の,jaune=黄色い,gris=灰色の,rose=ピンクの,brun=茶色の,marron=栗色の・茶色い
曜日|m lundi=月曜日,m mardi=火曜日,m mercredi=水曜日,m jeudi=木曜日,m vendredi=金曜日,m samedi=土曜日,m dimanche=日曜日
月|m janvier=1月,m février=2月,m mars=3月,m avril=4月,m mai=5月,m juin=6月,m juillet=7月,m août=8月,m septembre=9月,m octobre=10月,m novembre=11月,m décembre=12月
季節|m printemps=春,m été=夏,m automne=秋,m hiver=冬
時を表す語|m matin=朝,m soir=晩,m midi=正午,m minuit=真夜中の12時,f nuit=夜,m après-midi=午後,aujourd'hui=今日,demain=明日,hier=昨日,maintenant=今
体|f tête=頭,f main=手,m pied=足,m œil=目,f bouche=口,m nez=鼻,f oreille=耳,m bras=腕,f jambe=脚,m dos=背中,f dent=歯,m ventre=おなか,f gorge=のど,m doigt=指,mp cheveux=髪の毛
家の中の場所|f chambre=寝室,f cuisine=台所,m salon=居間,f salle de bains=浴室,m escalier=階段,fp toilettes=トイレ
家具|f table=テーブル,f chaise=椅子,m lit=ベッド,f armoire=たんす,m fauteuil=ひじ掛け椅子
町の建物|f école=学校,m hôtel=ホテル,m restaurant=レストラン,m cinéma=映画館,f gare=駅,f banque=銀行,f poste=郵便局,m hôpital=病院,f église=教会,m musée=美術館・博物館,f pharmacie=薬局,f boulangerie=パン屋,m supermarché=スーパー,f bibliothèque=図書館,m théâtre=劇場,m aéroport=空港,f université=大学
乗りもの|f voiture=車,m train=電車,m bus=バス,m métro=地下鉄,m avion=飛行機,m vélo=自転車,m taxi=タクシー,m bateau=船,f moto=バイク
着るもの・身につけるもの|f jupe=スカート,f robe=ワンピース,f chemise=シャツ,m pantalon=ズボン,m manteau=コート,m chapeau=帽子,fp chaussures=靴,m pull=セーター,f veste=上着,f cravate=ネクタイ,f montre=腕時計,fp lunettes=めがね
職業|m professeur=先生,m médecin=医者,m employé=会社員・従業員,m avocat=弁護士,m boulanger=パン屋の人,m journaliste=ジャーナリスト,m musicien=音楽家,m chanteur=歌手,m acteur=俳優,m infirmier=看護師
国|f France=フランス,m Japon=日本,f Angleterre=イギリス,f Allemagne=ドイツ,f Italie=イタリア,f Espagne=スペイン,f Chine=中国,m Canada=カナダ,mp États-Unis=アメリカ
国籍・言語|français=フランスの,japonais=日本の,anglais=イギリスの,allemand=ドイツの,italien=イタリアの,espagnol=スペインの,chinois=中国の,américain=アメリカの
動物|m chien=犬,m chat=猫,m oiseau=鳥,m cheval=馬,f vache=牛,m lapin=うさぎ,m cochon=豚
自然|f mer=海,f montagne=山,f rivière=川,f forêt=森,m arbre=木,f fleur=花,m ciel=空,m soleil=太陽,f lune=月（空の）,f île=島,m lac=湖,f plage=浜辺
天気|f pluie=雨,f neige=雪,m vent=風,m nuage=雲
学校で使うもの|m livre=本,m cahier=ノート,m stylo=ペン,m crayon=鉛筆,m dictionnaire=辞書,f gomme=消しゴム
スポーツ|m tennis=テニス,m football=サッカー,f natation=水泳,m ski=スキー,m judo=柔道,m rugby=ラグビー
楽器|m piano=ピアノ,f guitare=ギター,m violon=バイオリン,f flûte=フルート
食器|m verre=グラス,f tasse=カップ,f assiette=皿,m couteau=ナイフ,f fourchette=フォーク,f cuillère=スプーン,f bouteille=びん
食事|m petit déjeuner=朝食,m déjeuner=昼食,m dîner=夕食,m dessert=デザート,m repas=食事
数|un=1,deux=2,trois=3,quatre=4,cinq=5,six=6,sept=7,huit=8,neuf=9,dix=10,onze=11,douze=12,treize=13,quatorze=14,quinze=15,seize=16,dix-sept=17,dix-huit=18,dix-neuf=19,vingt=20
場所を表す語|dans=〜の中に,sur=〜の上に,sous=〜の下に,devant=〜の前に,derrière=〜の後ろに,entre=〜の間に,près de=〜の近くに,loin de=〜から遠くに,à côté de=〜の横に
疑問を表す語|où=どこ,quand=いつ,qui=だれ,comment=どのように,pourquoi=なぜ,combien=いくつ・いくら,quel=どの・どんな
頻度・程度を表す語|toujours=いつも,souvent=よく・しばしば,parfois=ときどき,très=とても,trop=〜すぎる,beaucoup=たくさん,un peu=少し,assez=十分に,jamais=決して（〜ない）
あいさつ|bonjour=こんにちは,bonsoir=こんばんは,salut=やあ・じゃあね,au revoir=さようなら,bonne nuit=おやすみなさい,à demain=また明日,à bientôt=またね,enchanté=はじめまして
人の様子・気持ち|grand=大きい,petit=小さい,jeune=若い,vieux=年を取った,content=満足した,triste=悲しい,fatigué=疲れた,malade=病気の,heureux=幸せな,gentil=親切な,riche=金持ちの,pauvre=貧しい,occupé=忙しい
ものの性質|bon=よい・おいしい,mauvais=悪い・まずい,beau=美しい,nouveau=新しい,long=長い,court=短い,gros=太い・大きい,facile=簡単な,difficile=難しい,cher=高価な,chaud=熱い,froid=冷たい,libre=空いている・ひまな,important=大切な
持ちもの|m sac=かばん,f clé=鍵,m téléphone=電話,m parapluie=傘,f valise=スーツケース,m passeport=パスポート,m portefeuille=財布,m billet=切符・紙幣,m ordinateur=コンピューター,f télévision=テレビ,f radio=ラジオ,f photo=写真
読みもの・楽しみ|m journal=新聞,m roman=小説,f lettre=手紙,m film=映画（作品）,f chanson=歌,m concert=コンサート,f musique=音楽
学校・勉強|f classe=クラス・授業,m élève=生徒,m étudiant=学生,m examen=試験,m devoir=宿題,f leçon=レッスン,f langue=言語,f question=質問,m exercice=練習問題
人|f personne=人,m homme=男の人,m garçon=男の子,m ami=友達,m voisin=隣の人,mp gens=人々,m monsieur=男の人（丁寧）,f dame=女の人（丁寧）,m bébé=赤ちゃん
町・場所|f adresse=住所,f rue=通り,f place=広場・席,f ville=都市・町,m village=村,m pays=国,m quartier=地区・界隈,m pont=橋,m parc=公園,m marché=市場,f campagne=田舎,m appartement=アパート,f maison=家,m étage=階
買いもの|m prix=値段,m euro=ユーロ,m argent=お金,m client=客,m magasin=店,m cadeau=プレゼント,f carte=カード・地図・メニュー,f addition=（飲食店の）会計
大切な動詞|aider=手伝う,oublier=忘れる,rencontrer=出会う,traverser=渡る,tourner=曲がる,coûter=（値段が）〜する,montrer=見せる,étudier=勉強する,changer=変える・乗り換える,fumer=たばこを吸う,nager=泳ぐ,courir=走る,cuisiner=料理する,dîner=夕食をとる,habiter=住む,parler=話す,neiger=雪が降る,conduire=運転する
家のまわり|f porte=ドア,f fenêtre=窓,m jardin=庭,f famille=家族
時間の単位|m jour=日,f semaine=週,m mois=（暦の）月,f année=年・1年,m an=〜年・〜歳,f heure=時間・〜時,f minute=分,m temps=時間・天気,m week-end=週末
予定・行事|m anniversaire=誕生日,f fête=パーティー・祭り,m travail=仕事,m bureau=会社・事務所・机,m cours=授業,m rendez-vous=会う約束・予約,f date=日付,fp vacances=休暇
食卓のもの|m légume=野菜,m fruit=果物,m sucre=砂糖,m chocolat=チョコレート
よく使う動詞|chercher=探す,acheter=買う,donner=あげる・渡す,arriver=着く,commencer=始まる・始める,rester=残る・とどまる,entrer=入る,danser=踊る,visiter=見学する,payer=払う,porter=身につけている・運ぶ,trouver=見つける
前置詞・つなぐ言葉|avec=〜といっしょに,sans=〜なしで,chez=〜の家で,pour=〜のために,avant=〜の前に（時間）,après=〜のあとに,et=〜と・そして,ou=または,mais=しかし,ici=ここ,là=そこ・そこにいる,en face de=〜の向かいに
ようすを表す語|bien=よく・上手に,vite=速く,encore=まだ・また,déjà=もう・すでに,presque=ほとんど,ensemble=いっしょに（みんなで）,vraiment=本当に,tôt=（時刻が）早く,tard=遅く,aussi=〜もまた
状態を表す語|ouvert=開いている,fermé=閉まっている,léger=軽い,lourd=重い,intéressant=おもしろい,rapide=速い,marié=結婚している,seul=1人の
会話の決まり文句|s'il vous plaît=お願いします,merci=ありがとう,pardon=すみません,excusez-moi=すみません（話しかけるとき）,de rien=どういたしまして,d'accord=わかりました・賛成です,bien sûr=もちろん,avec plaisir=喜んで,allô=もしもし,félicitations=おめでとう,bon appétit=めしあがれ,bon voyage=よい旅を,voilà=はい、どうぞ,je vous en prie=どういたしまして・どうぞ`.split("\n").map(l=>{const[n,w]=l.split("|");return{n,w:w.split(/,(?=(?:mp |fp |m |f )?[^=,]+=)/).map(x=>{const m=/^(?:(mp|fp|m|f) )?(.+?)=(.+)$/.exec(x);return{w:m[2],g:m[1]||"",jp:m[3]}})}});
// 仲間はずれ問題：この分類に「入れてもよさそうに見える」語は、仲間はずれに使わない
window.NOODD={"食べもの":["果物","野菜","食事","飲みもの","動物"],"果物":["野菜","食べもの","色","飲みもの"],"野菜":["果物","食べもの","色"],"飲みもの":["食べもの","果物","食事"],"食事":["食べもの","飲みもの","時を表す語"],"色":["果物","人の様子・気持ち","ものの性質"],"時を表す語":["曜日","月","季節","食事"],"曜日":["時を表す語"],"月":["時を表す語","季節"],"季節":["月","時を表す語"],"家の中の場所":["家具","町・場所","町の建物"],"家具":["家の中の場所","持ちもの"],"町の建物":["町・場所","買いもの","家の中の場所"],"乗りもの":[],"着るもの・身につけるもの":["持ちもの"],"職業":["人","学校・勉強","家族"],"国":["国籍・言語","町・場所"],"国籍・言語":["国","職業"],"動物":["食べもの"],"自然":["天気","動物","町・場所","色"],"天気":["自然","季節","ものの性質"],"学校で使うもの":["持ちもの","読みもの・楽しみ","学校・勉強"],"スポーツ":["読みもの・楽しみ"],"楽器":["読みもの・楽しみ","持ちもの"],"食器":["持ちもの"],"数":["買いもの"],"体":[],"家族":["人","職業"],"あいさつ":["会話の決まり文句"],"場所を表す語":["疑問を表す語"]};
window.Q5CATS=Object.keys(NOODD);
