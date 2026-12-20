// Dream Tree 통합 데모 v3 — 설정값.
// LOCKED: 기준서(2026-12-13, 퀘스트 v3)에서 확정된 값. 바꾸지 않는다.
// TEMP  : 원본 미확인/미확정 → 데모 임시값. 제품 기준이 아니다. 화면에 "임시"로 표시한다.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.DT_CFG = f(); })(this, function () {
  var STATS = [
    // 일반 9종 (STEP 37 LOCKED). 색: 기존 원본 §3.3. 집중력 색은 미확정(TEMP).
    { id: "STR", ko: "체력", hex: "#ED4656" }, { id: "INT", ko: "지능", hex: "#398CF5" },
    { id: "CRE", ko: "창조력", hex: "#A469F5" }, { id: "ECO", ko: "경제력", hex: "#F39A35" },
    { id: "CHR", ko: "인격력", hex: "#30C4B9" }, { id: "LED", ko: "지도력", hex: "#E5BC55" },
    { id: "WIL", ko: "절제력", hex: "#AAB5C4" }, { id: "REC", ko: "회복력", hex: "#58C67A" },
    { id: "FOC", ko: "집중력", hex: "#7FD6F2", temp: true },
    // 희귀 3종
    { id: "CHA", ko: "매력", hex: "#F17EAF", rare: true }, { id: "DIV", ko: "신성력", hex: "#FFFFFF", rare: true },
    { id: "SEF", ko: "자존감", hex: "#2B2B33", rare: true }
  ];
  // 기본 퀘스트 10개 (기존 원본 §3.1의 이름·종류). kind: cum 누적형 / single 단일형 / sleep 수면.
  // exp·target·dist·rare 는 TEMP (10점 모델 제안 ×10, 분배는 STEP 37 유형 100/95:5/90:7:3 에 맞춘 임시값).
  var BASIC = [
    { id: "BED_AM", name: "침구 정리", cat: "잠자리 정비", desc: "일어나서 이불을 정리해요.", icon: "bed", kind: "single", exp: 6, dist: { WIL: 100 }, rare: { SEF: 0.02 } },
    { id: "BRUSH_AM", name: "아침 양치", cat: "아침 방어 준비", desc: "아침 양치를 해요.", icon: "tooth", kind: "single", exp: 2, dist: { WIL: 100 }, rare: { CHA: 0.01 } },
    { id: "WASH_FACE", name: "세수", cat: "정신 각성", desc: "세수로 하루를 깨워요.", icon: "drop", kind: "single", exp: 2, dist: { WIL: 100 }, rare: { CHA: 0.01 } },
    { id: "EXERCISE", name: "운동하기", cat: "기초 신체 단련", desc: "가벼운 운동으로 몸을 움직여요.", icon: "dumbbell", kind: "cum", target: 30, exp: 30, dist: { STR: 90, WIL: 7, REC: 3 }, rare: { CHA: 0.03 } },
    { id: "CLEAN", name: "주변 정리", cat: "거점 정비", desc: "내 주변을 정리하고 청소해요.", icon: "broom", kind: "cum", target: 10, exp: 10, dist: { WIL: 100 }, rare: { SEF: 0.02 } },
    { id: "MEALS", name: "규칙적인 식사", cat: "보급", desc: "끼니를 챙겨 먹어요.", icon: "bowl", kind: "single", exp: 8, dist: { REC: 95, WIL: 5 } },
    { id: "SHOWER", name: "샤워", cat: "정화", desc: "샤워로 몸을 씻어요.", icon: "shower", kind: "single", exp: 4, dist: { WIL: 100 }, rare: { CHA: 0.02 } },
    { id: "BRUSH_PM", name: "저녁 양치", cat: "저녁 방어 준비", desc: "자기 전 양치를 해요.", icon: "tooth", kind: "single", exp: 2, dist: { WIL: 100 }, rare: { CHA: 0.01 } },
    { id: "REFLECT", name: "하루 돌아보기", cat: "성찰", desc: "오늘 하루를 잠깐 돌아봐요.", icon: "book", kind: "single", exp: 6, dist: { INT: 95, WIL: 5 }, rare: { SEF: 0.02 } },
    { id: "SLEEP", name: "충분한 수면", cat: "회복", desc: "잠들기 전에 시작, 일어나서 정지해요.", icon: "moon", kind: "sleep", target: 420, exp: 30, dist: { REC: 100 } }
  ];
  // 추가 퀘스트 활동 목록. 분배는 기준서의 "활동 배점 초기안 (검증 전)" 그대로. baseExpPerMin·기본 목표는 TEMP.
  var ACTS = [
    { id: "strength", name: "근력 운동", icon: "dumbbell", dist: { STR: 90, WIL: 7, REC: 3 } },
    { id: "language", name: "외국어", icon: "globe", dist: { INT: 95, FOC: 5 } },
    { id: "reading", name: "독서", icon: "book", dist: { INT: 95, FOC: 5 } },
    { id: "instrument", name: "악기", icon: "note", dist: { CRE: 90, FOC: 7, WIL: 3 } },
    { id: "compose", name: "작곡", icon: "note", dist: { CRE: 95, INT: 5 } },
    { id: "coding", name: "프로그래밍", icon: "code", dist: { INT: 90, CRE: 7, FOC: 3 } },
    { id: "focus", name: "집중력 훈련", icon: "target", dist: { FOC: 95, WIL: 5 } },
    { id: "meditate", name: "명상", icon: "lotus", dist: { REC: 90, FOC: 7, WIL: 3 } }
  ];
  return {
    VERSION: "demo-v3/0.1",
    LOCKED: {
      resetHour: 4,                        // STEP 03
      overRate: 0.5,                       // STEP 08 (실시간만)
      sleepLo: 6, sleepHi: 9, sleepSpan: 6, sleepBase: 1.3,   // STEP 26: S = 2 - 1.3^(d/6)
      sleepMiss: 0.85,                     // STEP 28
      extraMax: 8, extraUnlock: [5, 10, 15, 20, 30, 40, 50, 60],  // STEP 38 (초기 테스트용)
      mainQuestSlots: 3,                   // 메인 퀘스트를 수락하면 바로 열리는 일일 행동 칸 (사용자 2026-12-20: "2~3칸을 바로" → 3)
      lockDays: 7,                         // STEP 40-42
      timeRatio: 7,                        // 현실:게임 1:7
      fruitPerDay: 3                       // 하루 열매 수: 완료한 퀘스트마다 하나, 이만큼까지 (사용자 2026-12-13 "일단 하루 3개로"; 기준서의 기본값은 1)
    },
    TEMP: {
      firstSleepFactor: 1,                 // 첫 수면 이전 보정 (미확정)
      levelCoef: 18.2, levelPow: 1.5,      // 기존 앱 규칙(결정 93) 그대로 사용
      reviewHour: 21,                      // 이 시각부터 하루 마무리(하루 돌아보기)를 알린다 (임시값, 사용자 미정)
      obsWindowMin: 60,                    // 시간별 짧은 대화(D01~D06): 정해진 현실 시각부터 이만큼 안에 세계를 보고 있을 때만 한 번 건넨다. 지나면 그날은 건너뛴다(몰아서 띄우지 않음). 임시값, 사용자 미정
      mainQuestAfterDays: 1,               // [2026-12-20 v4 부터 쓰지 않는다: 이상 연출은 첫 하루 돌아보기를 열 때 온다. 값은 기록으로 남긴다] 시험판 값 1 (사용자 2026-12-20: 본인 적용용 시험판은 1일 — 오늘 탐색, 내일 통합. 정식판은 7). 끝난 날만 센다(오늘은 빼고). 이전 설명 → 시스템 이상(SYSTEM ERROR → MAIN QUEST)이 오기까지 기본 퀘스트를 수행한 날 수 (사용자 2026-12-13: "일주일 기본 수행을 하고 나서"; 하루의 기준 = 기본 퀘스트를 하나라도 수행, 임시)
      extraExpPerMin: 0.5,                 // 추가 퀘스트 목표 1분당 기본 EXP (원본 미확인)
      extraTargetBase: 30,                 // 추가 퀘스트 최대 목표(분) 기본
      extraTargetPerStat: 6,               // 주 능력치 1당 최대 목표 증가(분) — 연속 증가 함수 미확정
      statPerExp: 0.01,                    // EXP 1 → 능력치 0.01 (분배 비율대로)
      fruitRipenSec: 40,                   // 열매 완숙까지(데모용, 현실 초)
      fruitP: 1,                           // 열매 1개 섭취 시 P
      sleepQuestion: "오늘 하루, 기억에 남는 순간이 있었나요?",   // 일일 질문 원문 미확보 → 임시 문장
      fortuneMock: true                    // 오늘의 운세: Core 미연결, 모의 데이터
    },
    /* v5 (사용자 2026-12-20, "현실 목표와 방향 점검, 다시 시작하기"): 방향을 물어볼 시점을 정하는 값. 첫 플레이 테스트용 제안값이고 여기 한 곳에서 고친다.
       기록은 말을 걸 시점을 정하는 데만 쓴다. 보상 · 벌점 · 경험치 · 능력치 · 나무에는 쓰지 않는다. */
    DIRECTION: {
      missDays: 3,                         // 마감된 날 연속 N일, 계획이 있었고 매일 핵심 행동을 하나도 못 했다고 직접 확인함
      postponeTimes: 3,                    // 같은 행동을 서로 다른 날짜에 N회 직접 미룸
      basicOnlyDays: 7,                    // 최근 N일 동안 기록한 활동이 기초 수련뿐이고 목표 쪽 진전 기록이 없음
      avoidWindowDays: 7, avoidDays: 2,    // 최근 7일 중 서로 다른 2일 이상 D03 에서 '피하고 싶은 하루'를 고름
      gapDays: 7,                          // 목표를 정한 지 N일 이상이고 최근 N일 진전 기록이 없음 (자동 질문 없음. 회고에서 미기록 진전을 남길 선택지만)
      awayDays: 7,                         // 마지막 접속 뒤 현실 시간 N일 이상 지나 다시 접속 (환영 대화만 한 번)
      shortAwayDays: 3,                    // 마지막 기록 뒤 N일 이상(awayDays 미만)이면 v4 의 "왔구나…" 한마디 (임시값)
      suggestEveryDays: 3,                 // 자동 제안 사이의 간격(일). 하루 한 번 이내
      actsMax: 3                           // v5.2 4장: 하루 핵심 행동 상한 3 (1개부터 저장, 2~3개 권장). 오늘 직접 · 내일 예약 · 이어 하기 모두 같다. 기초 수련 · 추가 퀘스트는 세지 않는다
    },
    STATS: STATS, BASIC: BASIC, ACTS: ACTS,
    WEEK: ["일", "월", "화", "수", "목", "금", "토"]
  };
});
