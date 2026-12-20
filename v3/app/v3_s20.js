/* 꿈의 나무 v3 시험판 — 첫 능력 분석 S01~S20 (질문·화면 문구 통합본 v4, A편. 사용자 2026-12-20).
   - 20문항, 영역마다 두 문항(홀수 = 한 날이 많을수록 높음, 짝수 = 그런 날이 많을수록 낮음). 선택지 5개, 점수 4·3·2·1·0 / 0·1·2·3·4 (문서의 배점 그대로).
   - 능력치로 바꾸는 길은 기존 그대로다(src/survey/scoring.js): 이 문항들은 기존 은행의 습관 문항과 같은 꼴이라, 능력치마다 (점수/4)의 평균 = 문서의 "영역별 0~8점"/8 이 습관 값이 되고,
     상황 문항이 없으므로 상황 값은 기존 식이 주는 가운데 값(0.5)이며, 200점 나누기도 기존 그대로다. 새 공식은 없다.
   - S01·S02(근력·지구력)는 몸을 쓰는 활동 전체를 묻는다. 기존 은행의 규칙(운동 종류를 가릴 수 없는 습관 문항은 근력과 지구력 둘 다에 같은 값으로 들어간다: B01 의 "종목 무관 → 근력·지구력 둘 다")을 그대로 쓴다.
     그래서 새로 시작한 사람의 근력과 지구력 습관 값은 같다. 운동 종류를 묻는 R01 은 새 흐름에 없다(기존 게임은 R01 이 없으면 "둘 다"로 읽는다).
   - 기존 문항(R · B · Q · A)의 번호와 겹치지 않는다. 예전 방식으로 설문을 하던 사람은 예전 문항으로 마친다(ui_v3.js). */
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var SC = NODE ? require("../src/survey/scoring.js") : root.DT_SURVEY_SCORING;
  var api = factory(SC);
  if (NODE) module.exports = api; else root.DT_V3_S20 = api;
})(this, function (SC) {
  "use strict";
  var AREA = [["STR", "END"], ["FOC"], ["WIL"], ["REC"], ["INT"], ["CRE"], ["EMP"], ["CHA"], ["SEF"], ["DIV"]];
  var Q = [];
  for (var i = 0; i < 20; i++) {
    var odd = i % 2 === 0, id = "S" + (i < 9 ? "0" : "") + (i + 1), ch = [];
    for (var j = 0; j < 5; j++) ch.push({ text: "", score: odd ? 4 - j : j, na: false });
    Q.push({ id: id, stage: "baseline", categories: AREA[i >> 1], reverse: !odd, situation: "", window: "지난 2주", choices: ch });
  }
  var IDS = Q.map(function (q) { return q.id; });
  function isComplete(a) { return IDS.every(function (id) { return Number.isInteger(a[id]) && a[id] >= 0 && a[id] < 5; }); }
  function compute(answers) {
    if (!isComplete(answers)) throw new Error("SURVEY_INCOMPLETE");   // 답하지 않은 문항을 0점으로 치지 않는다: 스무 문항을 모두 답해야 능력치를 낸다
    var r = SC.compute({ version: "dreamtree_s20_2026-12-20", choiceBudget: 5, mix: { habit: 0.7, scenario: 0.3 }, questions: Q }, answers);
    r.mode = "s20"; r.asked = IDS.slice();
    return r;
  }
  // 영역별 0~8점 (문서의 표기, 보기용)
  function areas(answers) {
    var out = [];
    for (var k = 0; k < 10; k++) { var a = Q[2 * k], b = Q[2 * k + 1]; out.push({ stats: AREA[k], score: a.choices[answers[a.id]].score + b.choices[answers[b.id]].score }); }
    return out;
  }
  return { questions: Q, IDS: IDS, isComplete: isComplete, compute: compute, areas: areas };
});
