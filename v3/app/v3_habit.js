/* 꿈의 나무 v3 시험판 — 최초 습관 기록 (사용자 결정 2026-12-20: 초기 스탯은 (가) 방식).
   - 시작 질문 S01~S20 의 정방향 · 역방향 채점 결과로 전체 습관 수준을 따로 저장한다.  습관 수준 = 전체 원점수 / 80 × 100
     (문항마다 0~4점, 스무 문항 합 0~80. 배점은 app/v3_s20.js 의 문서 배점 그대로: 홀수 문항 4·3·2·1·0, 짝수 문항 0·1·2·3·4)
   - 함께 남기는 것: 영역별 원점수(0~8, S20.areas 그대로) · 최초 응답(문항마다 고른 보기 번호 0~4) · 측정 시각 · 문항 판.
   - 한 번 쓰면 덮어쓰지 않는다. 그 열쇠에 무엇이든 이미 있으면 쓰지 않는다(이후 성장 · 다시 들어오기 · 다시 답하기로 바뀌지 않는다).
     지워지는 때는 이 기기의 기록 전체를 처음부터 다시 시작할 때뿐이다(관리자 초기화 game.js resetAll · 주소의 ?restart=1).
   - 내부 기록이다: 화면 · EXP · 보상 · 성장 속도 · 난이도 · 시작 능력치(200점 상대 배분) · Genesis Engine 어디에도 들어가지 않는다.
   - 사주 십성을 이용한 추가 배분은 하지 않는다.
   - 응답이 없는 기존 사용자는 만들지 않고 '미측정'으로 둔다. 스무 문항을 모두 답해 마친 기록(dreamtree.v1.survey, mode s20)이
     이미 있는 사람만 그 답으로 한 번 만든다(지어낸 값이 아니라 그 사람이 처음 고른 답이다). 예전 문항으로 답한 사람은 미측정이다.
   나중의 쓰임(사용자 2026-12-20): 처음 이 세계에 들어왔던 자신의 모습과 지금의 모습을 견주어, 얼마나 자랐는지 스스로 발견하는 근거. */
(function (root, factory) {
  var NODE = typeof module !== "undefined" && module.exports;
  var S20 = NODE ? require("./v3_s20.js") : root.DT_V3_S20;
  var api = factory(S20);
  if (NODE) module.exports = api; else root.DT_V3_HABIT = api;
})(this, function (S20) {
  "use strict";
  var KEY = "dreamtree.v1.habit0", MAX = 80, V = 1;
  function valid(r) { return !!r && r.v === V && r.set === "S20" && typeof r.raw === "number" && typeof r.level === "number" && !!r.answers && typeof r.answers === "object" && Array.isArray(r.areas); }
  /* 답 → 기록 (시각 · 저장 없음). 스무 문항을 다 답하지 않았으면 null (빈 문항을 0점으로 치지 않는다) */
  function measure(answers) {
    if (!S20 || !answers || !S20.isComplete(answers)) return null;
    var areas = S20.areas(answers), raw = 0, ans = {};
    areas.forEach(function (a) { raw += a.score; });
    S20.IDS.forEach(function (id) { ans[id] = answers[id]; });
    return { v: V, set: "S20", raw: raw, max: MAX, level: raw * 100 / MAX,          // 정수 × 100 / 80: 0.25 단위라 소수가 정확히 남는다
             areas: areas.map(function (a) { return { stats: a.stats.slice(), score: a.score }; }), answers: ans };
  }
  function has(store) { try { return store.getItem(KEY) !== null; } catch (e) { return true; } }   // 읽지 못하면 쓰지도 않는다
  function read(store) {
    var r = null; try { var s = store.getItem(KEY); r = s ? JSON.parse(s) : null; } catch (e) { r = null; }
    return valid(r) ? r : null;
  }
  /* 한 번만 쓴다. src: "start"(시작 질문을 마친 그 자리) · "survey"(이미 마쳐 둔 기존 사용자의 답으로) */
  function record(store, answers, at, src) {
    if (has(store)) return { rec: read(store), wrote: false };
    var m = measure(answers); if (!m) return { rec: null, wrote: false };
    m.src = src === "survey" ? "survey" : "start"; m.at = typeof at === "number" && isFinite(at) ? at : null;
    try { store.setItem(KEY, JSON.stringify(m)); } catch (e) { return { rec: null, wrote: false, error: String(e && e.message || e) }; }
    return { rec: m, wrote: true };
  }
  /* 시작할 때마다 부른다: 기록이 없고, 스무 문항을 마친 설문이 있을 때만 그 답으로 한 번 만든다. 그 밖에는 아무것도 쓰지 않는다 */
  function ensure(store, survey) {
    if (has(store)) { var r0 = read(store); return { rec: r0, wrote: false, state: r0 ? "measured" : "unreadable" }; }
    if (survey && survey.mode === "s20" && survey.points && survey.answers && S20 && S20.isComplete(survey.answers)) {
      var r = record(store, survey.answers, survey.completedAt, "survey");
      return { rec: r.rec, wrote: r.wrote, state: r.rec ? "measured" : "unmeasured" };
    }
    return { rec: null, wrote: false, state: "unmeasured" };
  }
  function state(store) { var r = read(store); return r ? { state: "measured", level: r.level, raw: r.raw, max: r.max, at: r.at, src: r.src } : { state: has(store) ? "unreadable" : "unmeasured" }; }
  return { KEY: KEY, MAX: MAX, measure: measure, read: read, record: record, ensure: ensure, state: state, valid: valid };
});
