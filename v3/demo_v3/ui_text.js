/* Dream Tree v3 시험판 — 바깥 화면의 언어 리소스 (v5.2 8장, docs/DreamTree_Claude_v5_2_KO.md, 사용자 2026-12-20).
   v5.2 로 고친 단추 여섯 개 · 방향 확인 문구 · 3개 초과 질문 · SYSTEM ERROR 질문 · 메모 안내 · 진행 상태를 언어별로 둔다.
   - 친구의 말투: 한국어는 따뜻한 반말, 다른 언어도 친한 친구 말투(문서 예시 en · ja · zh-Hans 는 그대로).
   - 문장을 조각으로 이어 붙이지 않는다. 바뀌는 값은 {이름} 자리로 두고, 자리의 위치는 언어마다 다르다.
   - 없는 글은 한국어로 보인다(app/i18n.js 와 같은 대체 규칙). 언어 목록도 app/i18n.js 와 같은 열 가지.
   - 바깥 화면의 나머지 글은 아직 한국어뿐이라, 언어는 확인용 주소 값 ?lang=xx 로만 바꾼다(기본 한국어).
     ?lang=pseudo  영어 글을 늘리고 악센트를 붙인 가짜 긴 글 (넘침 확인용)
     ?big=1.3     글자만 1.3배로 키운 흉내 (큰 글꼴 확인용, 실제 기기 설정이 아님)
   - 태국어는 한국어 최종 검토 뒤에 넣는다. 글꼴 대체(Thai)와 줄 높이는 CSS 에 미리 준비해 두었다.
   한국어 외의 번역은 원어민 검수를 거치지 않았다. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_TEXT = api;
})(typeof window !== "undefined" ? window : this, function (root) {
  "use strict";
  var LANGS = ["ko", "en", "ja", "zh-Hans", "zh-Hant", "es", "fr", "de", "pt", "ru"];
  var R = {
    ko: {
      "btn.talk": "얘기해 볼래", "btn.today": "오늘 해 볼래", "btn.tomorrow": "내일 이어서 할래", "btn.tomorrowOn": "✓ 내일 이어서 할래", "btn.memo": "메모 남기기",
      "btn.skip": "건너뛰기", "btn.resume": "다시 시작하기", "btn.swap": "하나 바꿀래", "btn.keep": "그대로 둘래",
      "dir.miss": "요즘 어떻게 지내? 혹시 무슨 일이 있었어?", "dir.post": "이 일을 시작할 때 마음에 걸리는 게 있어?",
      "dir.basic": "이번 주엔 네가 이루고 싶었던 일도 해 봤어?", "dir.back": "오랜만이야! 그동안 어떻게 지냈어?",
      "full": "오늘 할 일을 {count} 골라 뒀네. 이 일을 먼저 하고 싶다면 하나를 바꿔 볼까?",
      "count.3": "세 가지", "count.4": "네 가지", "count.5": "다섯 가지", "count.n": "{n}가지",
      "swapPick": "어떤 일과 바꿀까?",
      "se": "지금 걸어가는 길이 네가 원하는 미래로 이어지고 있는지, 우리 잠깐 같이 돌아볼까?",
      "added": "오늘 할 일에 담았어.",
      "memoDone": "오늘 네가 해낸 것 중에 기억해 두고 싶은 건 뭐야?", "memoPaused": "어디까지 해 뒀어? 다음에 바로 이어 갈 수 있게 첫걸음만 적어 둘까?",
      "st.done": "마쳤어", "st.prog": "조금 진행했어", "st.miss": "오늘은 못 했어", "st.later": "나중에 적을래"
    },
    en: {
      "btn.talk": "Let's talk", "btn.today": "Add to today", "btn.tomorrow": "Continue tomorrow", "btn.tomorrowOn": "✓ Continue tomorrow", "btn.memo": "Add note",
      "btn.skip": "Skip", "btn.resume": "Resume", "btn.swap": "Swap one", "btn.keep": "Keep as is",
      "dir.miss": "How have you been lately? Did something happen?", "dir.post": "Is anything weighing on you when you start this?",
      "dir.basic": "This week, did you also try the things you wanted to achieve?", "dir.back": "It's been a while! How have you been?",
      "full": "You've already picked {count} things for today. If you'd like to do this first, want to swap one?",
      "count.3": "three", "count.4": "four", "count.5": "five", "count.n": "{n}",
      "swapPick": "Which one should it replace?",
      "se": "Shall we take a moment together to see whether the path you're on leads to the future you want?",
      "added": "Added to today.",
      "memoDone": "Of what you did today, what would you like to remember?", "memoPaused": "How far did you get? Want to jot down just the first step, so you can pick it up right away next time?",
      "st.done": "Done", "st.prog": "Made some progress", "st.miss": "Couldn't today", "st.later": "I'll note it later"
    },
    ja: {
      "btn.talk": "話してみる", "btn.today": "今日の予定に追加", "btn.tomorrow": "明日続ける", "btn.tomorrowOn": "✓ 明日続ける", "btn.memo": "メモする",
      "btn.skip": "スキップ", "btn.resume": "再開する", "btn.swap": "ひとつ入れ替える", "btn.keep": "このままにする",
      "dir.miss": "最近どう過ごしてる？何かあった？", "dir.post": "これを始めるとき、何か気になっていることある？",
      "dir.basic": "今週は、きみが叶えたかったこともやってみた？", "dir.back": "久しぶり！元気にしてた？",
      "full": "今日やることを{count}選んであるね。これを先にやりたいなら、ひとつ入れ替えてみる？",
      "count.3": "3つ", "count.4": "4つ", "count.5": "5つ", "count.n": "{n}つ",
      "swapPick": "どれと入れ替える？",
      "se": "今歩いている道が、きみの望む未来につながっているか、ちょっと一緒に振り返ってみない？",
      "added": "今日の予定に追加したよ。",
      "memoDone": "今日やり遂げたことで、覚えておきたいことは何？", "memoPaused": "どこまでやった？次にすぐ続けられるように、最初の一歩だけメモしておく？",
      "st.done": "終わった", "st.prog": "少し進んだ", "st.miss": "今日はできなかった", "st.later": "あとで書く"
    },
    "zh-Hans": {
      "btn.talk": "聊聊吧", "btn.today": "加入今日计划", "btn.tomorrow": "明天继续", "btn.tomorrowOn": "✓ 明天继续", "btn.memo": "添加备注",
      "btn.skip": "跳过", "btn.resume": "继续", "btn.swap": "换掉一个", "btn.keep": "保持不变",
      "dir.miss": "最近过得怎么样？是不是发生了什么事？", "dir.post": "开始做这件事的时候，有什么让你放不下心的吗？",
      "dir.basic": "这周，你也试着做了你想实现的事吗？", "dir.back": "好久不见！这段时间过得怎么样？",
      "full": "你已经为今天选好了{count}事。如果想先做这件，要不要换掉一个？",
      "count.3": "三件", "count.4": "四件", "count.5": "五件", "count.n": "{n}件",
      "swapPick": "要换掉哪一件？",
      "se": "你现在走的路，是否通往你想要的未来？我们一起停下来回顾一下，好吗？",
      "added": "已加入今日计划。",
      "memoDone": "今天完成的事情里，有什么想记下来的吗？", "memoPaused": "做到哪里了？要不要只记下第一步，下次可以马上接着做？",
      "st.done": "完成了", "st.prog": "推进了一点", "st.miss": "今天没做成", "st.later": "以后再写"
    },
    "zh-Hant": {
      "btn.talk": "聊聊吧", "btn.today": "加入今日計畫", "btn.tomorrow": "明天繼續", "btn.tomorrowOn": "✓ 明天繼續", "btn.memo": "新增備註",
      "btn.skip": "略過", "btn.resume": "繼續", "btn.swap": "換掉一個", "btn.keep": "保持不變",
      "dir.miss": "最近過得怎麼樣？是不是發生了什麼事？", "dir.post": "開始做這件事的時候，有什麼讓你放不下心的嗎？",
      "dir.basic": "這週，你也試著做了你想實現的事嗎？", "dir.back": "好久不見！這段時間過得怎麼樣？",
      "full": "你已經為今天選好了{count}事。如果想先做這件，要不要換掉一個？",
      "count.3": "三件", "count.4": "四件", "count.5": "五件", "count.n": "{n}件",
      "swapPick": "要換掉哪一件？",
      "se": "你現在走的路，是否通往你想要的未來？我們一起停下來回顧一下，好嗎？",
      "added": "已加入今日計畫。",
      "memoDone": "今天完成的事情裡，有什麼想記下來的嗎？", "memoPaused": "做到哪裡了？要不要只記下第一步，下次可以馬上接著做？",
      "st.done": "完成了", "st.prog": "推進了一點", "st.miss": "今天沒做成", "st.later": "之後再寫"
    },
    es: {
      "btn.talk": "Hablemos", "btn.today": "Añadir a hoy", "btn.tomorrow": "Seguir mañana", "btn.tomorrowOn": "✓ Seguir mañana", "btn.memo": "Añadir nota",
      "btn.skip": "Omitir", "btn.resume": "Retomar", "btn.swap": "Cambiar una", "btn.keep": "Dejarlo así",
      "dir.miss": "¿Cómo has estado últimamente? ¿Pasó algo?", "dir.post": "¿Hay algo que te pese cuando vas a empezar esto?",
      "dir.basic": "Esta semana, ¿también probaste lo que querías lograr?", "dir.back": "¡Cuánto tiempo! ¿Cómo has estado?",
      "full": "Ya elegiste {count} cosas para hoy. Si quieres hacer esta primero, ¿cambiamos una?",
      "count.3": "tres", "count.4": "cuatro", "count.5": "cinco", "count.n": "{n}",
      "swapPick": "¿Por cuál la cambiamos?",
      "se": "¿Nos tomamos un momento juntos para ver si el camino que llevas te lleva al futuro que quieres?",
      "added": "Añadido a hoy.",
      "memoDone": "De lo que lograste hoy, ¿qué te gustaría recordar?", "memoPaused": "¿Hasta dónde llegaste? ¿Anotamos solo el primer paso para que puedas seguir enseguida la próxima vez?",
      "st.done": "Terminado", "st.prog": "Avancé un poco", "st.miss": "Hoy no pude", "st.later": "Lo anoto luego"
    },
    fr: {
      "btn.talk": "Parlons-en", "btn.today": "Ajouter à aujourd'hui", "btn.tomorrow": "Continuer demain", "btn.tomorrowOn": "✓ Continuer demain", "btn.memo": "Ajouter une note",
      "btn.skip": "Passer", "btn.resume": "Reprendre", "btn.swap": "En changer une", "btn.keep": "Laisser ainsi",
      "dir.miss": "Comment ça va, ces temps-ci ? Il s'est passé quelque chose ?", "dir.post": "Est-ce que quelque chose te retient quand tu commences ça ?",
      "dir.basic": "Cette semaine, as-tu aussi essayé ce que tu voulais accomplir ?", "dir.back": "Ça faisait longtemps ! Comment tu vas ?",
      "full": "Tu as déjà choisi {count} choses pour aujourd'hui. Si tu veux faire celle-ci d'abord, on en change une ?",
      "count.3": "trois", "count.4": "quatre", "count.5": "cinq", "count.n": "{n}",
      "swapPick": "Laquelle remplacer ?",
      "se": "Et si on prenait un moment ensemble pour voir si le chemin que tu suis mène à l'avenir que tu veux ?",
      "added": "Ajouté à aujourd'hui.",
      "memoDone": "Parmi ce que tu as réussi aujourd'hui, qu'aimerais-tu garder en mémoire ?", "memoPaused": "Tu en es où ? On note juste le premier pas, pour reprendre tout de suite la prochaine fois ?",
      "st.done": "Terminé", "st.prog": "J'ai un peu avancé", "st.miss": "Pas pu aujourd'hui", "st.later": "Je noterai plus tard"
    },
    de: {
      "btn.talk": "Lass uns reden", "btn.today": "Zu heute hinzufügen", "btn.tomorrow": "Morgen weitermachen", "btn.tomorrowOn": "✓ Morgen weitermachen", "btn.memo": "Notiz hinzufügen",
      "btn.skip": "Überspringen", "btn.resume": "Fortsetzen", "btn.swap": "Eins tauschen", "btn.keep": "So lassen",
      "dir.miss": "Wie geht's dir in letzter Zeit? Ist etwas passiert?", "dir.post": "Gibt es etwas, das dich zögern lässt, wenn du damit anfängst?",
      "dir.basic": "Hast du diese Woche auch das versucht, was du erreichen wolltest?", "dir.back": "Lange nicht gesehen! Wie ist es dir ergangen?",
      "full": "Du hast für heute schon {count} Dinge ausgewählt. Wenn du das hier zuerst machen willst, tauschen wir eins?",
      "count.3": "drei", "count.4": "vier", "count.5": "fünf", "count.n": "{n}",
      "swapPick": "Wofür soll es Platz machen?",
      "se": "Wollen wir kurz gemeinsam schauen, ob dein Weg zu der Zukunft führt, die du dir wünschst?",
      "added": "Zu heute hinzugefügt.",
      "memoDone": "Was von dem, was du heute geschafft hast, möchtest du dir merken?", "memoPaused": "Wie weit bist du gekommen? Sollen wir nur den ersten Schritt notieren, damit du nächstes Mal gleich weitermachen kannst?",
      "st.done": "Erledigt", "st.prog": "Ein Stück weiter", "st.miss": "Heute nicht geschafft", "st.later": "Trage ich später ein"
    },
    pt: {
      "btn.talk": "Vamos conversar", "btn.today": "Adicionar a hoje", "btn.tomorrow": "Continuar amanhã", "btn.tomorrowOn": "✓ Continuar amanhã", "btn.memo": "Adicionar nota",
      "btn.skip": "Pular", "btn.resume": "Retomar", "btn.swap": "Trocar uma", "btn.keep": "Deixar assim",
      "dir.miss": "Como você tem andado? Aconteceu alguma coisa?", "dir.post": "Tem alguma coisa te travando quando você vai começar isso?",
      "dir.basic": "Nesta semana, você também tentou o que queria conquistar?", "dir.back": "Quanto tempo! Como você tem passado?",
      "full": "Você já escolheu {count} coisas para hoje. Se quiser fazer esta primeiro, que tal trocar uma?",
      "count.3": "três", "count.4": "quatro", "count.5": "cinco", "count.n": "{n}",
      "swapPick": "Trocar por qual?",
      "se": "Que tal pararmos um pouco juntos para ver se o caminho que você está seguindo leva ao futuro que você quer?",
      "added": "Adicionado a hoje.",
      "memoDone": "Do que você conseguiu hoje, o que gostaria de lembrar?", "memoPaused": "Até onde você chegou? Que tal anotar só o primeiro passo, para continuar logo da próxima vez?",
      "st.done": "Terminei", "st.prog": "Avancei um pouco", "st.miss": "Hoje não deu", "st.later": "Anoto depois"
    },
    ru: {
      "btn.talk": "Давай поговорим", "btn.today": "Добавить на сегодня", "btn.tomorrow": "Продолжить завтра", "btn.tomorrowOn": "✓ Продолжить завтра", "btn.memo": "Добавить заметку",
      "btn.skip": "Пропустить", "btn.resume": "Возобновить", "btn.swap": "Заменить одно", "btn.keep": "Оставить как есть",
      "dir.miss": "Как ты в последнее время? Что-то случилось?", "dir.post": "Тебя что-то останавливает, когда ты берёшься за это?",
      "dir.basic": "А на этой неделе получилось заняться тем, чего тебе хотелось добиться?", "dir.back": "Давно не виделись! Как ты?",
      "full": "На сегодня у тебя уже выбрано {count}. Если хочешь начать с этого, заменим одно?",
      "count.3": "три дела", "count.4": "четыре дела", "count.5": "пять дел", "count.n": "{n} дел",
      "swapPick": "Вместо чего его поставить?",
      "se": "Давай ненадолго вместе посмотрим, ведёт ли твой путь к будущему, которого ты хочешь?",
      "added": "Добавлено на сегодня.",
      "memoDone": "Что из сделанного сегодня тебе хочется запомнить?", "memoPaused": "Докуда удалось дойти? Запишем только первый шаг, чтобы в следующий раз сразу продолжить?",
      "st.done": "Готово", "st.prog": "Чуть продвинулось", "st.miss": "Сегодня не вышло", "st.later": "Запишу позже"
    }
  };

  // ---- 언어 고르기 (확인용 주소 값만) ----
  var lang = "ko", pseudo = false, q = "";
  try { q = (root.location && root.location.search) || ""; } catch (e) { q = ""; }
  var m = /[?&]lang=([A-Za-z-]+)/.exec(q);
  if (m && m[1] === "pseudo") { lang = "en"; pseudo = true; }
  else if (m && LANGS.indexOf(m[1]) >= 0) lang = m[1];

  function fill(s, p) { return String(s).replace(/\{(\w+)\}/g, function (x, k) { return p && p[k] !== undefined ? p[k] : x; }); }
  var ACC = { a: "á", e: "é", i: "í", o: "ö", u: "ü", c: "ç", n: "ñ", y: "ý", A: "Å", E: "É", I: "Î", O: "Ø", U: "Û" };
  function ps(s) {                // 가짜 긴 글: 악센트 + 약 45% 덧붙임 + 괄호 (뜻은 영어 그대로 읽힌다)
    var b = String(s).replace(/[aeioucnyAEIOU]/g, function (c) { return ACC[c] || c; }), extra = Math.max(4, Math.round(b.length * 0.45)), pad = [];
    while (pad.join(" ").length < extra) pad.push("ẍẍẍẍ");
    return "［" + b + " " + pad.join(" ") + "］";
  }
  function get(l, k) { var t = R[l]; return t && Object.prototype.hasOwnProperty.call(t, k) ? t[k] : undefined; }
  function t(key, p) {
    var v = get(lang, key); if (v === undefined) v = get("ko", key);
    if (v === undefined) return key;
    v = fill(v, p);
    return pseudo ? ps(v) : v;
  }
  function count(n) { var raw = get(lang, "count." + n) !== undefined ? get(lang, "count." + n) : get(lang, "count.n") !== undefined ? fill(get(lang, "count.n"), { n: n }) : fill(get("ko", "count." + n) || get("ko", "count.n"), { n: n }); return raw; }
  // 몇 가지인지까지 넣은 문장 (가짜 긴 글은 문장 전체에만 한 번 붙인다)
  function full(n) { var v = get(lang, "full") || get("ko", "full"); v = fill(v, { count: count(n) }); return pseudo ? ps(v) : v; }

  // ---- 큰 글꼴 흉내 (?big=1.3): 새로 그려지는 글자 크기만 k배. 상자 폭은 그대로라 넘침 · 겹침을 볼 수 있다 ----
  var big = /[?&]big=([0-9.]+)/.exec(q), K = big ? Math.max(1, Math.min(2, parseFloat(big[1]) || 1)) : 1;
  if (K > 1 && typeof document !== "undefined") {
    var ORIG = typeof WeakMap === "function" ? new WeakMap() : null;
    var scale = function (rootEl) {
      if (!ORIG || !rootEl || rootEl.nodeType !== 1) return;
      var list = [rootEl].concat(Array.prototype.slice.call(rootEl.querySelectorAll("*"))), sizes = [];
      list.forEach(function (n) {
        if (ORIG.has(n)) { sizes.push(null); return; }
        var cs = parseFloat(getComputedStyle(n).fontSize) || 16, par = n.parentElement;
        // 부모 글자 크기를 그대로 물려받는 글은 부모의 원래 크기를 쓴다(두 번 키우지 않는다)
        if (par && ORIG.has(par) && Math.abs(cs - parseFloat(getComputedStyle(par).fontSize)) < 0.01 && !n.className) cs = ORIG.get(par);
        sizes.push(cs);
      });
      list.forEach(function (n, i) { if (sizes[i] === null) return; ORIG.set(n, sizes[i]); n.style.fontSize = (sizes[i] * K).toFixed(2) + "px"; });
    };
    var start = function () {
      var over = document.body; if (!over) return;
      new MutationObserver(function (ms) { ms.forEach(function (mu) { Array.prototype.forEach.call(mu.addedNodes, scale); }); }).observe(over, { childList: true, subtree: true });
    };
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  }
  if (typeof document !== "undefined" && m && document.documentElement) document.documentElement.lang = pseudo ? "en" : lang;

  return { t: t, full: full, count: count, lang: function () { return lang; }, pseudo: function () { return pseudo; }, LANGS: LANGS, R: R, big: K };
});
