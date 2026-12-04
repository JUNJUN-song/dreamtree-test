// Start flow logic (U5-3). Pure state machine, no DOM: the UI (app/ui.js) renders the step and calls these functions.
// Flow (v3 12.1, decision 133): intro -> origin -> survey -> missions -> worldgen -> ready -> staged_error -> main_quest
//   -> accepted -> home. The personal origin and the survey answers are separate inputs, saved under separate keys.
// Origin modes (decision 124 Q11, 133): "eight" (사주팔자: date, time, city), "six" (삼주육자: no birth time),
// "none" (미입력: common base map, five elements 1:1:1:1:1). Nothing missing is filled in. The 0.7.0 Core computes a
// root only for "eight"; for "six" and "none" the input is stored and the root waits for a later law version.
// The staged SYSTEM ERROR is a story screen: it never touches saved data. The first quest's reject is a one-time story
// beat: the red line shows, the reject button goes, only accept stays.
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DT_FLOW = api;
})(this, function () {
  "use strict";
  var STEPS = ["intro", "origin", "survey", "missions", "worldgen", "ready", "staged_error", "main_quest", "accepted", "home"];
  var KEYS = { flow: "dreamtree.v1.flow", origin: "dreamtree.v1.origin", survey: "dreamtree.v1.survey", missions: "dreamtree.v1.missions", world: "dreamtree.v1.world" };
  var BASIC_MISSIONS = ["침구 정리", "아침 양치", "세수", "운동", "청소", "식사", "샤워", "저녁 양치", "하루 돌아보기", "수면"];   // decision 124 Q8

  function initial() { return { step: "intro", rejectShown: false, accepted: false }; }

  // origin input -> {mode, birth|null, elements} ; throws on missing fields of the chosen mode (never fills them in)
  function makeOrigin(form) {
    if (!form || ["eight", "six", "none"].indexOf(form.mode) < 0) throw new Error("ORIGIN_MODE_REQUIRED");
    if (!form.consent) throw new Error("ORIGIN_CONSENT_REQUIRED");
    if (form.mode === "none") return { mode: "none", birth: null, elements: { wood: 1, fire: 1, earth: 1, metal: 1, water: 1 }, base: 5 };
    ["calendar", "date", "city", "sex_rule"].forEach(function (k) { if (!form[k]) throw new Error("ORIGIN_FIELD_REQUIRED " + k); });
    if (form.calendar !== "solar" && form.calendar !== "korean_lunar") throw new Error("ORIGIN_CALENDAR");
    if (form.calendar === "korean_lunar" && typeof form.leap !== "boolean") throw new Error("ORIGIN_LEAP_REQUIRED");
    if (form.mode === "eight" && !form.time) throw new Error("ORIGIN_FIELD_REQUIRED time");
    if (form.mode === "six" && form.time) throw new Error("ORIGIN_SIX_HAS_NO_TIME");
    var b = { calendar: form.calendar, date: form.date, city: form.city, sex_rule: form.sex_rule };
    if (form.calendar === "korean_lunar") b.leap = form.leap;
    if (form.mode === "eight") b.time = form.time;
    return { mode: form.mode, birth: b, base: form.mode === "eight" ? 8 : 6 };
  }

  function next(state, event) {
    var s = Object.assign({}, state), i = STEPS.indexOf(s.step);
    if (event === "reject") {
      if (s.step !== "main_quest") throw new Error("FLOW_REJECT_OUTSIDE_MAIN_QUEST");
      s.rejectShown = true;            // stays on the same screen, red line, reject button removed
      return s;
    }
    if (event === "accept") {
      if (s.step !== "main_quest") throw new Error("FLOW_ACCEPT_OUTSIDE_MAIN_QUEST");
      s.accepted = true; s.step = "accepted"; return s;
    }
    if (event !== "continue") throw new Error("FLOW_UNKNOWN_EVENT");
    if (s.step === "main_quest") throw new Error("FLOW_MAIN_QUEST_NEEDS_ACCEPT");
    if (i < 0 || i >= STEPS.length - 1) return s;
    s.step = STEPS[i + 1];
    return s;
  }

  // Where to resume after a restart: never before what was saved; the story screens after worldgen replay from
  // "ready" until the quest is accepted (decision: re-entry before acceptance shows the same screen).
  function resume(saved) {
    if (!saved.flow) return initial();
    var f = saved.flow;
    if (f.accepted) return Object.assign({}, f, { step: "home" });
    if (saved.world && STEPS.indexOf(f.step) >= STEPS.indexOf("ready")) return Object.assign({}, f, { step: f.step === "accepted" ? "home" : f.step });
    return f;
  }

  return { STEPS: STEPS, KEYS: KEYS, BASIC_MISSIONS: BASIC_MISSIONS, initial: initial, makeOrigin: makeOrigin, next: next, resume: resume };
});
