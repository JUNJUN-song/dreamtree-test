/* 꿈의 나무 v3 시험판 — 안티비전 문항 (사용자 2026-12-20: "능력치 계산의 질문들이 안티비전에 기반에서도 넣어줘 그게 진짜 중요해").
   새 컨셉 1단계(자기 탐색)의 "회피 행동"을 능력치 계산에 넣는다. 능력 분석 40문항 뒤에 이어서 묻는다.
   - 채점 방법은 기존 그대로다(src/survey/scoring.js 의 습관 층: 능력치마다 그 능력치의 습관 문항 점수/최고점의 평균). 새 공식은 없다.
     이 문항들은 기존 은행의 습관 문항(B..)과 같은 꼴이고, 점수만 거꾸로다: 피한 날이 많을수록 0점, 거의 없으면 4점.
   - 능력치마다 한 문항(근력 · 지구력은 한 문항이 둘 다). 기존 고정 습관 문항이 능력치마다 하나이므로, 습관 층의 절반이 안티비전 문항이 된다.
   - 문항 글과 능력치 연결은 초안이다(검증 전). 기존 은행 파일(data/survey)은 고치지 않는다.
   - 답은 설문 저장 자리에 함께 남는다(3단계 "통찰의 통합"에서 다시 쓴다). 기기 밖으로 나가지 않는다. */
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var SC = NODE ? require("../src/survey/scoring.js") : root.DT_SURVEY_SCORING;
  var AD = NODE ? require("../src/survey/adaptive.js") : root.DT_SURVEY_ADAPTIVE;
  var api = factory(SC, AD);
  if (NODE) module.exports = api; else root.DT_V3_AV = api;
})(this, function (SC, AD) {
  "use strict";
  var CH = [["거의 매일", 0], ["대부분의 날", 1], ["절반 정도", 2], ["가끔", 3], ["거의 없음", 4]];
  var RAW = [
    ["A01", ["STR", "END"], "운동 미루기", "최근 2주 동안 몸을 움직여야 한다는 걸 알면서 '내일부터'라며 넘긴 날은 얼마나 돼요?"],
    ["A02", ["FOC"], "화면으로 도망", "최근 2주 동안 해야 할 일을 앞에 두고 휴대폰·영상·SNS로 빠져나간 날은 얼마나 돼요?"],
    ["A03", ["WIL"], "하지 않기로 한 것을 함", "최근 2주 동안 하지 않기로 한 것(야식·충동구매·늦게까지 보는 화면 등)을 결국 한 날은 얼마나 돼요?"],
    ["A04", ["REC"], "쉬지 않고 버팀", "최근 2주 동안 쉬어야 할 때 쉬지 않고 늦게까지 버티다 다음 날이 무너진 날은 얼마나 돼요?"],
    ["A05", ["INT"], "배움을 덮어 둠", "최근 2주 동안 모르는 것을 알아보거나 배우는 대신 '나중에'라며 덮어 둔 날은 얼마나 돼요?"],
    ["A06", ["CRE"], "시작하지 않음", "최근 2주 동안 만들고 싶은 것이 있는데 '아직 준비가 안 됐다'며 시작하지 않은 날은 얼마나 돼요?"],
    ["A07", ["EMP"], "사람을 피함", "최근 2주 동안 연락하거나 만나야 할 사람을 귀찮거나 두려워서 피한 날은 얼마나 돼요?"],
    ["A08", ["CHA"], "자기 관리를 내버려 둠", "최근 2주 동안 씻기·옷·방 정리 같은 자기 관리를 '어차피'라며 내버려 둔 날은 얼마나 돼요?"],
    ["A09", ["SEF"], "말을 삼킴", "최근 2주 동안 하고 싶은 말이나 거절을 삼키고 남에게 맞춘 날은 얼마나 돼요?"],
    ["A10", ["DIV"], "믿는 것과 다르게 행동", "최근 2주 동안 옳다고 믿는 것과 다르게 행동하고 스스로 변명한 날은 얼마나 돼요?"]
  ];
  var Q = RAW.map(function (r) {
    return { id: r[0], stage: "baseline", antivision: true, label: r[2], situation: r[3], window: "최근 2주", categories: r[1],
             choices: CH.map(function (c) { return { text: c[0], score: c[1], na: false }; }) };
  });
  var IDS = Q.map(function (q) { return q.id; });
  function isComplete(answers) { return IDS.every(function (id) { return Number.isInteger(answers[id]); }); }
  // 40문항 + 안티비전 문항으로 능력치를 낸다 (기존 채점 그대로, 문항만 늘어난다)
  function compute(raw, order, answers) {
    if (!AD.isComplete(order, answers) || !isComplete(answers)) throw new Error("SURVEY_INCOMPLETE");
    var ext = {}; Object.keys(raw).forEach(function (k) { ext[k] = raw[k]; }); ext.questions = raw.questions.concat(Q);
    var r = SC.compute(AD.subBank(ext, order.concat(IDS)), answers);
    r.mode = "adaptive" + AD.TOTAL + "+antivision" + Q.length; r.asked = order.concat(IDS);
    return r;
  }
  // 가장 자주 피한 것부터 (3단계에서 쓴다): [{id, label, score}]
  function avoided(answers) {
    return Q.map(function (q) { return { id: q.id, label: q.label, score: q.choices[answers[q.id]] ? q.choices[answers[q.id]].score : null }; })
      .filter(function (x) { return x.score !== null; }).sort(function (a, b) { return a.score - b.score || IDS.indexOf(a.id) - IDS.indexOf(b.id); });
  }
  return { questions: Q, IDS: IDS, isComplete: isComplete, compute: compute, avoided: avoided, EXPLORE_KEY: "dreamtree.v3.explore" };
});
