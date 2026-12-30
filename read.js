// 「相手を読む」パネル＋ホーム訴求（Day別データ版）
// 各Dayのシチュエーションに即して、決める人・払う人・相手の恐れ・今日の一問を考える。
// 既存の進捗・回答保存・音声モード（聞く／停止のみ）には触れず、UIだけを追加する。
// 保存先は従来どおり localStorage の rapport-read-v1（Day別 decider/payer/fear/question）。
(function () {
  'use strict';
  var KEY = 'rapport-read-v1';
  var silenceTimer = null;
  var panelAudio = null;

  // scene: 場面名 / partner: 今日の相手像（決める・払うを考える手がかり）
  // fears: 恐れの仮説候補 / questions: 今日の一問候補 / move: このDayで鍛える一手
  var DAY_DATA = {
    1: { scene: '初回のオンライン体験相談', partner: '参加した本人。今日この場で何か決めるつもりはなく、まず「ここで何を求められるのか」を確かめている。払うかどうかは、まだ先の話。',
      fears: ['その場で申し込みを迫られるのではないか', '断ったら気まずくなって、もう相談できないのではないか', '悩みを話したら、弱みにつけ込まれるのではないか'],
      questions: ['今日はどんな時間になれば「来てよかった」と思えそうですか？', '何も決めずに帰れる前提で、今いちばん気になっていることは何ですか？', '話しにくいことは後回しで大丈夫です。まず、どのあたりから話すと楽そうですか？'],
      move: 'まず、売らない空気をつくる。決めなくてよいことを最初に言葉にする一手。' },
    2: { scene: '高額なキャリア支援の相談', partner: '相談者本人。あなたの実績を聞いて身構えている。決めるのも払うのも本人だが、今は比較されて自信を失いかけている。',
      fears: ['自分なんて場違いだと思われているのではないか', '実績の差を見せつけられて、見下されるのではないか', 'すごい経歴を理由に、高額なプランを勧められるのではないか'],
      questions: ['今の状況で、一番変えたいと感じている場面はどこですか？', '実績の話は置いておいて、今いちばん困っていることを聞かせてもらえますか？', 'どんな進め方なら、安心して話せそうですか？'],
      move: '自己紹介で距離を縮める。優劣の構図をつくらず、主役を相手に戻す一手。' },
    3: { scene: 'カウンセリング相談での沈黙', partner: '相談者本人。課題を聞かれて黙り込んでいる。決める・払う以前に、言葉にすること自体が負担になっている。',
      fears: ['うまくまとまらないと呆れられるのではないか', '話し始めると、深いところまで引き出されるのではないか', '答えを間違えたら、見当違いだと思われるのではないか'],
      questions: ['話せるところからで大丈夫です。最近、引っかかっている場面はありますか？', '言葉になる前に浮かんでいる感覚があるとしたら、どんな感じですか？', '今日は触れたくない範囲があれば、先に教えてもらえますか？'],
      move: '沈黙を急いで埋めない。質問を重ねず、待つことで整理を支える一手。' },
    4: { scene: 'SNS毎日更新が正解だという持論', partner: '営業コンサルの体験セッションに来た本人。決めるのも払うのも本人で、大切にしてきたやり方を否定されるかどうかを見ている。',
      fears: ['続けてきた努力そのものを否定されるのではないか', 'やり方を全否定されて、別の方法を買わされるのではないか', '成果が出ていない責任を、自分に押しつけられるのではないか'],
      questions: ['毎日更新を続けてみて、手応えを感じた瞬間はどんな時でしたか？', '続ける中で、少し気になっている部分があるとしたら、どこですか？', 'やり方を変える場合でも、守りたいことは何ですか？'],
      move: '否定せずに受け止める。同意ではなく、経験と結果を聞く一手。' },
    5: { scene: '質問が続いた事業相談', partner: '個人事業主本人。収益や活動を聞かれ続けている。決める・払うのは本人だが、今は情報を出す側として評価されている感覚がある。',
      fears: ['収益が低いと判断されて、見下されるのではないか', '話した情報が、そのまま営業に使われるのではないか', '質問が終わらず、尋問のようになるのではないか'],
      questions: ['今日いちばん相談したいことは、どのあたりですか？', '聞かれたくない範囲があれば、先に教えてもらえますか？', '質問に答える形ではなく、一緒に見てみたい数字や場面はありますか？'],
      move: '質問攻めをやめる。関わり方を修正し、テーマを相手に返す一手。' },
    6: { scene: '会社を辞めたい理由の相談', partner: '副業スクールの無料相談に来た本人。決めるのは本人だが、払うお金と生活の安定は家計全体に関わる。',
      fears: ['辞めて生活が崩れるのではないか', '辞めないまま、後悔し続けるのではないか', '優柔不断だと思われて、背中を強く押されるのではないか'],
      questions: ['仕事を変えたい気持ちが一番強くなるのは、どんな場面ですか？', '安定を失う不安は、具体的に何が一番大きいですか？', '変えたい気持ちと安定の両方を守れる条件があるとしたら、何ですか？'],
      move: '理解を確認する。葛藤の両面を仮説として返し、訂正してもらう一手。' },
    7: { scene: '集客できないコーチの相談', partner: '営業支援を検討しているコーチ本人。決めるのも払うのも本人で、売上に直結する話だからこそ慎重になっている。',
      fears: ['原因を決めつけられて、集客の商品を買わされるのではないか', '自分の実力不足が露呈するのではないか', 'またお金だけ出て、相談につながらないのではないか'],
      questions: ['出会う人数と、出会った後の相談につながる部分、どちらで一番つまずいていますか？', '最近、見込みの方と話した場面で、どこで止まってしまいましたか？', '理想の相談の入り口は、どんな形だと思いますか？'],
      move: '表面的な悩みの奥を聞く。原因を決めつけず、具体場面を特定する一手。' },
    8: { scene: '家族との時間を大事にしたい相談', partner: 'キャリアコーチングの相談者本人。決めるのは本人だが、時間もお金も家族と共有するもの。価値観を否定されるかどうかを見ている。',
      fears: ['稼ぐほど家族との時間が犠牲になるのではないか', '家族を大事にしたい気持ちを、甘いと言われるのではないか', '月100万円のような目標を押しつけられるのではないか'],
      questions: ['家族との時間が取れている暮らしは、具体的にどんな一日ですか？', '収入が増えても、守りたい時間はどこですか？', '今いちばん削られていると感じる場面は、どんな時ですか？'],
      move: '理想を押しつけない。相手自身の成功基準を具体化する一手。' },
    9: { scene: '過去に高額講座で失敗した相談', partner: '個人事業主本人。決めるのも払うのも本人で、再びお金を出すこと自体に慎重になっている。',
      fears: ['また成果が出ず、お金だけ失うのではないか', '見る目がない人だと思われるのではないか', '前の講座の悪口を言われて、乗り換えを迫られるのではないか'],
      questions: ['前回、期待していたことと違ったのは、どんなところでしたか？', '今回、申し込む前に確認しておきたい条件は何ですか？', '合わないと早めに分かるサインがあるとしたら、何だと思いますか？'],
      move: '過去の失敗を責めない。期待と現実の差から判断基準を整理する一手。' },
    10: { scene: '実践に自信がない相談', partner: '講座に興味がある本人。決めるのも払うのも本人だが、続けられるかどうかが判断の中心にある。',
      fears: ['ついていけず、置いていかれるのではないか', '分からないことを質問するのが恥ずかしいのではないか', 'お金を払って、途中で挫折するのではないか'],
      questions: ['どんな場面を想像すると「難しそう」と感じますか？', 'これまで続けられた経験では、どんな条件がそろっていましたか？', 'どんな支援があれば、最初の一歩を踏めそうですか？'],
      move: '感情をわかったつもりにならない。根拠のない励ましをせず、不安を特定する一手。' },
    11: { scene: '変わりたいが動けない相談', partner: '個人向けビジネス相談の本人。決めるのも払うのも本人だが、今の生活の負荷が行動の壁になっている。',
      fears: ['覚悟が足りないと責められるのではないか', '始めたら生活が崩れるのではないか', '動けない自分を、変われない人間だと確定させてしまうのではないか'],
      questions: ['動きづらさの背景に、何がありそうですか？', '今の生活で、これ以上増やせない負荷はどこですか？', '小さくなら試せそうな変化があるとしたら、何ですか？'],
      move: '言葉と行動のズレに寄り添う。葛藤の両面を認めて背景を聞く一手。' },
    12: { scene: '成長したい管理職の相談', partner: 'コーチングを検討している管理職本人。決めるのは本人だが、費用を自分で払うのか会社負担なのかは確認が要る。',
      fears: ['抽象的な目標のまま、高額な契約になるのではないか', '職場で変化が見えず、無駄だったと思われるのではないか', '成長の過程で、部下との関係が悪くなるのではないか'],
      questions: ['半年後に「やってよかった」と言えるのは、どんな場面ですか？', '周りの人から見て、どんな変化が起きていたら成功と言えますか？', '避けたい成長の形があるとしたら、どんなものですか？'],
      move: '相手の成功条件を言語化する。成果を行動で確認できる形にする一手。' },
    13: { scene: '提案へ移る直前の場面', partner: '状況を十分話してくれた相談者本人。ここから提案を聞くかどうかを決めるのは相手。払う話は、まだその先。',
      fears: ['ここから売り込みが始まるのではないか', '聞き始めたら、断りにくくなるのではないか', '持ち帰って考えることが許されないのではないか'],
      questions: ['役に立てるかもしれない方法が思い浮かびました。お伝えしてもいいですか？', '聞く前に、確認しておきたい条件はありますか？', '必要な部分だけ持ち帰る前提で、聞いてみますか？'],
      move: '提案の前に許可を得る。聞く時間から提案への橋渡しをする一手。' },
    14: { scene: '時間不足の営業コンサル説明', partner: '営業コンサルを検討する本人。決めるのは本人（会社の場合もある）で、払う側の確認も要る。時間がないことが一番の制約。',
      fears: ['動画や教材を消化できず、お金が無駄になるのではないか', '盛りだくさんの内容に圧倒されるのではないか', '自分の現場には合わないのではないか'],
      questions: ['商談前の準備で、一番時間が取られているのはどこですか？', '次回の商談で変えたい場面を一つ挙げるとしたら、どこですか？', '現実的に使える時間は、週にどれくらいですか？'],
      move: '機能ではなく相手との接点を伝える。課題と使い方をつなぐ一手。' },
    15: { scene: '成果を聞かれた講座説明', partner: 'オンラインビジネス講座を検討する本人。決めるのも払うのも本人で、成果の再現性を確かめようとしている。',
      fears: ['稼げると言われて、裏切られるのではないか', '自分だけ成果が出ないのではないか', '条件が後から出てくるのではないか'],
      questions: ['どんな事例があれば、判断材料になりますか？', 'ご自身と開始時点が近い人の条件を聞くと、参考になりますか？', '成果が出ない場合についても、知っておきたいことはありますか？'],
      move: '実績を誇張せず伝える。根拠・条件・限界を正直に示す一手。' },
    16: { scene: '価格を伝えた直後の場面', partner: '3か月のコンサルティングを検討する本人。決めるのも払うのも本人（会社負担の場合は確認が要る）。金額の大きさを受け止めている最中。',
      fears: ['高額を払って、回収できないのではないか', '高いと感じたことを、自己投資が足りないと言われるのではないか', '支払いで生活が圧迫されるのではないか'],
      questions: ['どんな変化や条件があれば、費用に見合うと感じられそうですか？', '金額以外で、気になっている点はありますか？', '比較している選択肢があるとしたら、どんなものですか？'],
      move: '価格を価値基準で説明する。「高い」を否定せず判断基準を聞く一手。' },
    17: { scene: '代行だと誤解している場面', partner: '個別支援を検討する本人。決めるのも払うのも本人だが、実践する主体が自分だとまだ分かっていない。',
      fears: ['全部やってもらえると思ったのに、結局は自分の作業なのではないか', 'できないことを責められるのではないか', '契約した後で、支援の範囲が違うと分かるのではないか'],
      questions: ['代行してほしい範囲は、具体的にどこですか？', 'ご自身でできるようになりたい範囲はありますか？', '伴走する形なら、任せたい支援はどんなものですか？'],
      move: '合わない可能性も伝える。提供範囲の境界を先に明確にする一手。' },
    18: { scene: '説明後の相づちだけの場面', partner: '資格講座の説明を受けた本人。決めるのも払うのも本人だが、理解できているかどうかはまだ確認できていない。',
      fears: ['質問したら、理解力が低いと思われるのではないか', '申し込んだ後で、条件が思っていたものと違うのではないか', '断る理由を探さなければならないのではないか'],
      questions: ['今の内容で「ここはこう理解したけど合っている？」という部分はありますか？', '説明が多かった中で、残っている疑問はどこですか？', '決める前に確認しておきたい条件はありますか？'],
      move: '相手の理解度を確かめる。相づちを同意とみなさない一手。' },
    19: { scene: '「検討します」と言われた場面', partner: '3か月の伴走プログラムを提案された本人。決めるのは本人だが、家族や予算への影響も判断に入る。',
      fears: ['今日決めないと損だと言われるのではないか', '断る理由を追及されるのではないか', '持ち帰ったら、連絡攻めに遭うのではないか'],
      questions: ['検討される際に、まだ確認しておきたいことはありますか？', '整理しておきたい条件は、どのあたりですか？', 'いつまでに何が分かれば、判断しやすくなりそうですか？'],
      move: '検討します、に向き合う。持ち帰りを尊重し、未解決事項を聞く一手。' },
    20: { scene: 'お金が厳しいと言われた場面', partner: 'キャリア支援の費用を見た本人。払うのは本人とその家計で、必要性と支払い可能性が切り分けられていない。',
      fears: ['分割を迫られて、生活が苦しくなるのではないか', '投資しないから変われないと責められるのではないか', '必要でも払えないことを、恥ずかしく感じてしまうのではないか'],
      questions: ['支援が必要かどうかと、今負担なく支払えるか、分けて考えるとどう感じますか？', '無理のない範囲や時期があるとしたら、どんな形ですか？', '今できる代替の進め方を、一緒に考えますか？'],
      move: 'お金がない、の背景を理解する。必要性と支払い可能性を分ける一手。' },
    21: { scene: '家族に相談したいと言われた場面', partner: '結婚相談所の入会を検討する本人。決めるのは本人だが家族の合意が要り、払うのが本人か家族の支援かも関わる。',
      fears: ['家族に反対されて、決められなくなるのではないか', '相談を止められて、一人で抱えることになるのではないか', '費用や条件を家族にうまく説明できないのではないか'],
      questions: ['ご家族への説明で、必要な情報はどんなものですか？', 'ご家族が心配しそうな点は、どこだと思いますか？', '相談した後、いつ頃までに決めたいとお考えですか？'],
      move: '家族に相談したい、を尊重する。共有できる正確な情報を渡す一手。' },
    22: { scene: '繁忙期でタイミングが悪い場面', partner: '起業塾の面談に来た本人。決めるのも払うのも本人だが、今は仕事の繁忙期で時間が制約になっている。',
      fears: ['忙しいことを言い訳だと責められるのではないか', '始めたら仕事が崩れるのではないか', '今を逃したら、一生始められないと言われるのではないか'],
      questions: ['どんな状況になったら、取り組みやすくなりそうですか？', '繁忙期が落ち着く見通しは、いつ頃ですか？', 'その時に改めて聞きたい情報はありますか？'],
      move: '今はタイミングじゃない、を見極める。開始条件を本人に整理してもらう一手。' },
    23: { scene: '他社と比較している場面', partner: 'コーチ養成講座を検討する本人。決めるのも払うのも本人で、比較の軸がまだ定まっていない。',
      fears: ['他社の悪口で、選ばされるのではないか', '選んだ後で、サポートが弱いと分かるのではないか', '比較基準が曖昧なまま決めて、後悔するのではないか'],
      questions: ['選ぶ基準として、大事にしたいのはどのあたりですか？', '私たちの講座で、できることとできないこと、どちらを知りたいですか？', '他社と比べて確認しておきたい条件はありますか？'],
      move: '他社比較に誠実に対応する。競合を否定せず比較軸を明確にする一手。' },
    24: { scene: '続けられるか心配な場面', partner: 'コーチングを検討し、仕事と育児の両立を心配する本人。決めるのも払うのも本人だが、家族との時間配分が前提になる。',
      fears: ['続けられず、お金が無駄になるのではないか', '気持ちが弱いと責められるのではないか', '育児や仕事にしわ寄せがいくのではないか'],
      questions: ['過去に続けられたことでは、どんな条件がそろっていましたか？', '現実的に使える時間は、週にどれくらいですか？', '難しくなりそうな週は、どんな様子ですか？'],
      move: '自信がない相手の障壁を知る。精神論でなく生活条件と照合する一手。' },
    25: { scene: '契約しないと決めた場面', partner: '個別相談の最後に、申し込まないと決めた本人。決断はすでに相手のもの。払う話はここで終わる。',
      fears: ['引き止められて、罪悪感を抱かされるのではないか', '断ったら関係が切れてしまうのではないか', '理由を追及されるのではないか'],
      questions: ['今回見送られる理由で、差し支えない範囲で聞かせてもらえますか？', '今後必要になった時に、連絡しやすい方法はありますか？', '今日の話で、持ち帰れそうな気づきはありましたか？'],
      move: '断りを受け入れる。追加の説得をせず、感謝して終える一手。' },
    26: { scene: '迷いが残る提案の場面', partner: 'パーソナルコンサルを提案された本人。決めるのも払うのも本人で、期待と懸念の両方が残っている。',
      fears: ['片方だけ押し出されて、反発してしまうのではないか', '決めた後で後悔するのではないか', '迷っている自分を責められるのではないか'],
      questions: ['申し込みたいと思う理由は、どんなところですか？', '慎重になっている理由は、どのあたりですか？', 'どちらが解けると、判断しやすくなりそうですか？'],
      move: '迷いの中身を一緒に整理する。賛成と慎重の両面を言語化する一手。' },
    27: { scene: '変わりたいと言われた場面', partner: '体験セッションの最後に前向きな気持ちを示した本人。変わりたい意思はあるが、購入意思はまだ別。払う判断はこれから。',
      fears: ['前向きな発言をきっかけに、契約を迫られるのではないか', '変わりたい気持ちを利用されるのではないか', '選択肢がこの商品だけに狭められるのではないか'],
      questions: ['どんな変化から始めたいですか？', '今ある選択肢を、一緒に整理してみますか？', '支援を使うとしたら、任せたい部分はどこですか？'],
      move: '相手の決意を横取りしない。変化への意志と購入意思を分ける一手。' },
    28: { scene: '申し込むと決断した場面', partner: '高額な営業支援に申し込むと決めた本人。決めるのも払うのも本人（会社負担の場合は確認が要る）。高揚の中で条件確認が要る。',
      fears: ['勢いで条件を見落として、後悔するのではないか', '解約の条件が分からないまま進むのではないか', '期待と提供範囲がずれているのではないか'],
      questions: ['始める前に、確認しておきたい条件はありますか？', '期待されている支援の範囲は、どんなイメージですか？', '不安が残っている条項はありますか？'],
      move: '契約前に認識をそろえる。決済の前に重要条件を確認する一手。' },
    29: { scene: '検討中だが返信がない場面', partner: '検討中で、フォローの了承を得ている本人。決めるのも払うのも本人。返信がない理由は分からない。',
      fears: ['催促されて、圧力を感じるのではないか', '見送りを言い出しにくい空気になるのではないか', '枠や期限で急かされるのではないか'],
      questions: ['検討中に不明点があれば、いつでもご連絡ください、と伝える形でよいか？', '今回は見送られる場合も、遠慮なくお知らせください、と添えられるか？', '連絡が不要な場合に止められる一文を入れているか？'],
      move: '追客で圧をかけない。返信・見送り・連絡停止の選択肢を残す一手。' },
    30: { scene: '費用・継続・家族相談が重なる最終相談', partner: '事業伴走サービスを検討する本人。決めるのは本人だが家族との相談が要り、払うのも本人。懸念が複数重なっている。',
      fears: ['金額・継続・家族のことすべてを抱えて、混乱するのではないか', '分割を理由に、今決めさせられるのではないか', '家族に反対されたり、続けられなかったりして後悔するのではないか'],
      questions: ['費用・継続・ご家族との相談、どれから整理すると判断しやすそうですか？', 'ご家族への相談で、必要な情報はどんなものですか？', '無理なく続けられる条件があるとしたら、何ですか？'],
      move: '総合実践：相手のためのセールス。懸念の優先順位を相手に委ねる一手。' }
  };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return ('0' + n).slice(-2); }

  // Day別パネル用の追加スタイル（配色は既存の墨色×生成り×真鍮に合わせる）
  function injectStyle() {
    if (document.getElementById('read-day-style')) return;
    var st = document.createElement('style');
    st.id = 'read-day-style';
    st.textContent =
      '.read-context{background:#f6f1e4;border:1px solid #ddd2bd;border-radius:12px;padding:14px 16px;margin:12px 0}' +
      '.read-context p{margin:0 0 8px}.read-context p:last-child{margin-bottom:0}' +
      '.read-move{border-left:4px solid #a07c46;background:#fdf9ec;border-radius:0 12px 12px 0;padding:12px 16px;margin:12px 0}' +
      '.read-move p{margin:0}' +
      '.read-reflect .read-recall{background:#f6f1e4;border:1px solid #ddd2bd;border-radius:12px;padding:14px 16px;margin:10px 0}' +
      '.read-reflect .read-recall p{margin:0 0 8px;overflow-wrap:anywhere}.read-reflect .read-recall p:last-child{margin-bottom:0}' +
      '.read-panel .read-candidate{overflow-wrap:anywhere}';
    document.head.appendChild(st);
  }

  // ホーム：差別化訴求（相手を読むだけでなく、選ばれる対話と終盤4場面の順番まで）
  function injectHome() {
    var hero = document.querySelector('.hero');
    if (!hero || document.querySelector('.home-diff')) return;
    var sec = document.createElement('section');
    sec.className = 'card home-diff';
    sec.innerHTML =
      '<div class="eyebrow">このトレーニングの違い</div>' +
      '<h2>相手を読むところで終わらせない。売り込まずに選ばれる対話まで。</h2>' +
      '<p>毎日のレッスンは、その日の場面に即して「決めるのは誰か」「払うのは誰か」「相手が一番恐れていることは何か」を確かめ、提案の話に入る前に一問だけ聞いて、黙って待つ練習から始まります。書いた恐れと一問は、解説と完了画面で振り返れます。</p>' +
      '<p>そのうえで、終盤の4場面——提案の切り出し、価格の見せ方、持ち帰りへの返し方、別れ際の一言——を順番に身につけます。読む力と、選ばれる伝え方。その両方を1日10分で磨く30日間です。</p>';
    hero.parentNode.insertBefore(sec, hero.nextSibling);
  }

  function dayId(wrap) {
    var pill = wrap.querySelector('.lesson-meta .pill');
    var m = pill && pill.textContent.match(/DAY\s*(\d+)/);
    if (m) return parseInt(m[1], 10);
    var h1 = wrap.querySelector('.done-banner h1, h1');
    m = h1 && h1.textContent.match(/DAY\s*(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  }
  function lessonTitle(wrap) {
    var h1 = wrap.querySelector('.lesson-head h1');
    return h1 ? h1.textContent.trim() : '';
  }
  function phaseName(wrap) {
    var spans = wrap.querySelectorAll('.lesson-meta span');
    return spans.length > 1 ? spans[1].textContent.trim() : '';
  }
  function currentStep(wrap) {
    var units = wrap.querySelectorAll('.step-bar .step-unit');
    var step = 0;
    units.forEach(function (u, i) { if (u.classList.contains('active')) step = i + 1; });
    return step;
  }

  function fieldHTML(name, label, hint, value, placeholder) {
    return '<div class="read-field">' +
      '<label class="field-label" for="read-' + name + '">' + label + '</label>' +
      '<p class="small muted read-hint">' + hint + '</p>' +
      '<textarea id="read-' + name + '" data-read-field="' + name + '" maxlength="1000" placeholder="' + esc(placeholder) + '">' + esc(value) + '</textarea>' +
      '</div>';
  }
  function candidatesHTML(kind, list, current) {
    return '<div class="read-candidates">' +
      list.map(function (c, i) {
        var on = current === c;
        return '<button type="button" class="read-candidate' + (on ? ' selected' : '') + '" data-read-' + kind + '-candidate="' + i + '" aria-pressed="' + on + '">' + esc(c) + '</button>';
      }).join('') +
      '</div>';
  }

  function injectPanel(wrap, id, d) {
    var data = load();
    var rec = data[id] || {};
    var title = lessonTitle(wrap);
    var phase = phaseName(wrap);
    var panel = document.createElement('section');
    panel.className = 'card read-panel';
    panel.dataset.day = id;
    panel.innerHTML =
      '<div class="eyebrow">レッスンの前に · DAY ' + pad(id) + (phase ? ' · ' + esc(phase) : '') + '</div>' +
      '<h2>相手を読む：' + esc(d.scene) + '</h2>' +
      '<p class="muted">この場面では「' + esc(title) + '」がテーマです。切り返しを考える前に、今日の相手を確かめましょう。分からないところは「分からない」と書いて大丈夫です。そこが、次に聞くべきことです。</p>' +
      '<div class="read-context">' +
      '<p><strong>今日の相手像</strong></p>' +
      '<p>' + esc(d.partner) + '</p>' +
      '</div>' +
      fieldHTML('decider', '決めるのは誰か', 'この場面で、その場で決められるのは誰か。相手像を手がかりに。', rec.decider, '例：相談者本人。ただし家族の合意が要る') +
      fieldHTML('payer', '払うのは誰か', '決める人と払う人が違う場合は、その人の顔も思い浮かべて。', rec.payer, '例：本人。家計全体に影響する') +
      '<div class="read-field">' +
      '<span class="field-label">相手が一番恐れていることは何か</span>' +
      '<p class="small muted read-hint">この場面で相手が恐れていそうな仮説です。近いものを選ぶか、自分の言葉で書き換えてください。</p>' +
      candidatesHTML('fear', d.fears, rec.fear) +
      '<textarea id="read-fear" data-read-field="fear" maxlength="1000" placeholder="自分の言葉で恐れの仮説を書く">' + esc(rec.fear) + '</textarea>' +
      '</div>' +
      '<div class="read-field">' +
      '<span class="field-label">今日の一問</span>' +
      '<p class="small muted read-hint">この場面で、提案や切り返しの前に聞く一問です。候補から選ぶか、自分の言葉で書いてください。</p>' +
      candidatesHTML('question', d.questions, rec.question) +
      '<textarea id="read-question" data-read-field="question" maxlength="1000" placeholder="自分の言葉で一問を書く">' + esc(rec.question) + '</textarea>' +
      '</div>' +
      '<div class="read-move">' +
      '<p><strong>このDayで鍛える一手</strong></p>' +
      '<p>' + esc(d.move) + '</p>' +
      '</div>' +
      '<div class="read-silence">' +
      '<div><strong>黙って待つ練習</strong><p class="small muted read-hint">今日の一問を聞いたら、すぐに補足しない。5秒だけ黙って、相手の言葉を待ちます。</p></div>' +
      '<div class="read-silence-actions">' +
      '<button type="button" class="btn secondary sm voice-btn" data-read-silence>5秒、黙って待つ</button>' +
      '<span class="read-silence-status" aria-live="polite"></span>' +
      '</div></div>' +
      '<div class="read-listen voice-field read-voice">' +
      '<button type="button" class="btn secondary sm voice-btn" data-read-listen>🔊 このパネルの案内を聞く</button>' +
      '<span class="read-listen-status" aria-live="polite"></span>' +
      '</div>';
    var scenario = wrap.querySelector('.scenario');
    if (scenario && scenario.nextSibling) wrap.insertBefore(panel, scenario.nextSibling);
    else if (scenario) wrap.appendChild(panel);
    else wrap.appendChild(panel);
  }

  function recallHTML(rec, d) {
    var fear = rec.fear && rec.fear.trim() ? rec.fear.trim() : '（まだ書かれていません。ステップ1に戻って書けます）';
    var question = rec.question && rec.question.trim() ? rec.question.trim() : '（まだ選ばれていません）';
    return '<div class="read-recall">' +
      '<p><strong>あなたが読んだ相手の恐れ</strong><br>' + esc(fear) + '</p>' +
      '<p><strong>今日の一問</strong><br>' + esc(question) + '</p>' +
      '<p><strong>このDayで鍛える一手</strong><br>' + esc(d.move) + '</p>' +
      '</div>';
  }

  // ステップ2・3：書いた恐れと一問を、解説・言い直しと比べて振り返る
  function injectReflect(wrap, id, d, step) {
    var rec = load()[id] || {};
    var sec = document.createElement('section');
    sec.className = 'card read-panel read-reflect';
    sec.dataset.day = id;
    var prompt = step === 2
      ? '下の比較と心理解説を読む前に、自分の仮説を思い出してください。解説の心理の動きと比べて、恐れの読みは合っていましたか。今日の一問は、その恐れに触れる問いになっていますか。'
      : '言い直す切り返しの中に、相手の恐れへの配慮と、今日の一問の視点は入っていますか。入っていない場合は、言葉を足す前に一問を置く順番を考えてみてください。';
    sec.innerHTML =
      '<div class="eyebrow">相手を読む · 振り返り</div>' +
      '<h2>' + esc(d.scene) + 'で、あなたが読んだ相手</h2>' +
      recallHTML(rec, d) +
      '<p class="muted">' + prompt + '</p>';
    var scenario = wrap.querySelector('.scenario');
    if (scenario && scenario.nextSibling) wrap.insertBefore(sec, scenario.nextSibling);
    else wrap.appendChild(sec);
  }

  // 完了画面：今日の一問と一手を、次に使う言葉として残す
  function injectDone(wrap, id, d) {
    var rec = load()[id] || {};
    var sec = document.createElement('section');
    sec.className = 'card read-panel read-reflect read-done';
    sec.dataset.day = id;
    sec.innerHTML =
      '<div class="eyebrow">相手を読む · 今日の持ち帰り</div>' +
      '<h2>' + esc(d.scene) + 'で読んだ相手</h2>' +
      recallHTML(rec, d) +
      '<p class="muted">次の商談では、提案の前にこの一問を聞いて、5秒黙って待つところから試してみてください。恐れの仮説は、相手の答えで確かめて初めて使える材料になります。</p>';
    var banner = wrap.querySelector('.done-banner');
    if (banner && banner.nextSibling) wrap.insertBefore(sec, banner.nextSibling);
    else wrap.appendChild(sec);
  }

  function inject() {
    injectStyle();
    injectHome();
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap || wrap.querySelector('.read-panel')) return;
    var id = dayId(wrap);
    var d = DAY_DATA[id];
    if (!d) return;
    if (wrap.querySelector('.done-banner')) { injectDone(wrap, id, d); return; }
    var step = currentStep(wrap);
    if (step <= 1) injectPanel(wrap, id, d);
    else injectReflect(wrap, id, d, step);
  }

  function updateRec(panel, name, value) {
    var data = load();
    var id = panel.dataset.day;
    if (!data[id]) data[id] = {};
    data[id][name] = value;
    save(data);
  }

  document.addEventListener('input', function (e) {
    var x = e.target;
    if (!x.dataset || !x.dataset.readField) return;
    var panel = x.closest('.read-panel');
    if (!panel) return;
    updateRec(panel, x.dataset.readField, x.value);
    var d = DAY_DATA[Number(panel.dataset.day)];
    if (!d) return;
    if (x.dataset.readField === 'question' || x.dataset.readField === 'fear') {
      var kind = x.dataset.readField;
      var list = kind === 'question' ? d.questions : d.fears;
      panel.querySelectorAll('[data-read-' + kind + '-candidate]').forEach(function (b) {
        var on = list[Number(b.getAttribute('data-read-' + kind + '-candidate'))] === x.value;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  });

  function startSilence(btn) {
    var panel = btn.closest('.read-panel');
    var status = panel && panel.querySelector('.read-silence-status');
    if (silenceTimer) clearInterval(silenceTimer);
    var remain = 5;
    btn.disabled = true;
    if (status) status.textContent = '黙って待つ… あと' + remain + '秒';
    silenceTimer = setInterval(function () {
      remain--;
      if (remain > 0) {
        if (status) status.textContent = '黙って待つ… あと' + remain + '秒';
      } else {
        clearInterval(silenceTimer);
        silenceTimer = null;
        btn.disabled = false;
        if (status) status.textContent = '完了。相手の言葉を待ち切れました。';
      }
    }, 1000);
  }

  function listenPanel(btn) {
    var panel = btn.closest('.read-panel');
    var status = panel && panel.querySelector('.read-listen-status');
    if (panelAudio) { try { panelAudio.pause(); } catch (e) {} panelAudio = null; }
    panelAudio = new Audio('audio/read-panel.mp3');
    if (status) status.textContent = '読み上げを開始しています…';
    panelAudio.onplaying = function () { if (status) status.textContent = '読み上げ中です…'; };
    panelAudio.onended = function () { if (status) status.textContent = '読み上げが終わりました。'; };
    panelAudio.onerror = function () {
      if (status) status.textContent = '音声ファイルを再生できませんでした。テキストでご確認ください。';
    };
    var pr = panelAudio.play();
    if (pr && pr.catch) pr.catch(function () {
      if (status) status.textContent = '再生を開始できませんでした。マナーモードを解除し、音量を上げてからもう一度押してください。';
    });
  }

  document.addEventListener('click', function (e) {
    var cand = e.target.closest('[data-read-question-candidate],[data-read-fear-candidate]');
    if (cand) {
      var panel = cand.closest('.read-panel');
      var d = panel && DAY_DATA[Number(panel.dataset.day)];
      if (!d) return;
      var kind = cand.hasAttribute('data-read-question-candidate') ? 'question' : 'fear';
      var list = kind === 'question' ? d.questions : d.fears;
      var text = list[Number(cand.getAttribute('data-read-' + kind + '-candidate'))];
      var field = document.getElementById('read-' + kind);
      if (field && text != null) {
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    var silenceBtn = e.target.closest('[data-read-silence]');
    if (silenceBtn && !silenceBtn.disabled) { startSilence(silenceBtn); return; }
    var listenBtn = e.target.closest('[data-read-listen]');
    if (listenBtn && !listenBtn.disabled) { listenPanel(listenBtn); return; }
  });

  window.addEventListener('hashchange', function () {
    if (silenceTimer) { clearInterval(silenceTimer); silenceTimer = null; }
    if (panelAudio) { try { panelAudio.pause(); } catch (e) {} panelAudio = null; }
  });

  var app = document.getElementById('app');
  if (app) new MutationObserver(function () { inject(); }).observe(app, { childList: true, subtree: true });
  inject();
})();
