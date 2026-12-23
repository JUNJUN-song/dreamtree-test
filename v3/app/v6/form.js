/* 꿈의 나무 v6 — 아래에서 올라오는 작은 입력창(이름 · 출생 정보 · 반려동물 · 적어 보기) (2026-12-23)
   항목 · 검증은 지금 게임의 근원 등록과 같다: DT_FLOW.makeOrigin → DT_ENGINE.createSession. 여기서는 아무것도 저장하지 않고 값을 돌려주기만 한다. */
(function (root) {
  "use strict";
  var box = document.getElementById("sheet");
  function el(t, a, kids) { var e = document.createElement(t); Object.keys(a || {}).forEach(function (k) { if (k === "text") e.textContent = a[k]; else if (k === "on") e.addEventListener("click", a[k]); else e.setAttribute(k, a[k]); }); (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  function open(kind, kids) { box.innerHTML = ""; box.className = kind; kids.forEach(function (k) { if (k) box.appendChild(k); }); box.scrollTop = 0; void box.offsetWidth; box.classList.add("in"); document.body.classList.add("ask"); }
  function close() { var a = document.activeElement; if (a && a.blur) a.blur(); box.classList.remove("in"); document.body.classList.remove("ask"); }
  /* 화면 자판이 올라오면 그 위로 올린다 */
  var vv = root.visualViewport; function kb() { var h = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; box.style.setProperty("--kb", h + "px"); } if (vv) { vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb); }
  function clean(s) { return String(s).replace(/\s+/g, " ").trim(); }
  function name(o, done) {
    var i = el("input", { type: "text", maxlength: "12", placeholder: o.ph, autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": o.label, enterkeyhint: "done" }), b = el("button", { type: "submit", class: "main", text: o.go }), sent = false, f = el("form", { class: "row" }, [i, b]); b.disabled = true;
    i.addEventListener("input", function () { b.disabled = !clean(i.value); });
    f.addEventListener("submit", function (e) { e.preventDefault(); var v = clean(i.value); if (!v || sent) return; sent = true; close(); done(v); });
    open("small", [f]); setTimeout(function () { try { i.focus({ preventScroll: true }); } catch (e) {} }, 350);
  }
  function choose(list, done) { var sent = false; open("bare", [el("div", { class: "btns" }, list.map(function (t, k) { return el("button", { type: "button", class: k ? "" : "main", text: t, on: function () { if (sent) return; sent = true; close(); done(k); } }); }))]); }
  function write(o, done) {
    var a = el("textarea", { rows: "4", maxlength: "1000", placeholder: o.ph, "aria-label": o.ph }), b = el("button", { type: "button", class: "main", text: "남길래", on: function () { var v = a.value.trim(); if (!v || sent) return; sent = true; close(); done(v); } }), sent = false; b.disabled = true; a.value = o.text || ""; b.disabled = !a.value.trim();
    a.addEventListener("input", function () { b.disabled = !a.value.trim(); });
    open("mid", [a, el("p", { class: "note", text: "시연 화면이라 글은 저장되지 않아요." }), el("div", { class: "btns" }, [b, el("button", { type: "button", text: o.no || "안 적을래", on: function () { if (sent) return; sent = true; close(); done(null, a.value); } })])]);
  }
  function seg(label, list, val, cb) { var v = val, bs = list.map(function (o) { return el("button", { type: "button", text: o[1], "aria-pressed": o[0] === v, on: function () { v = o[0]; bs.forEach(function (b, i) { b.setAttribute("aria-pressed", list[i][0] === v); }); if (cb) cb(v); } }); }); return { node: el("div", { class: "seg", role: "group", "aria-label": label }, bs), get: function () { return v; } }; }
  function lab(t, n, id) { return el("div", { class: "f" }, [el(id ? "label" : "span", id ? { class: "l", for: id, text: t } : { class: "l", text: t }), n]); }
  function sel(id, list, val, prefix) { var s = el("select", { id: id }, list.map(function (k) { var o = el("option", { value: k, text: prefix[k] || k }); if (k === val) o.selected = true; return o; })); return s; }

  /* 계산에 필요한 파일은 이름을 묻는 동안 미리 읽는다(지명 목록이 커서) */
  var V = "?v=1209051640", FILES = ["../../vendor/genesis_core070/data/core070_data.js", "../../vendor/genesis_core070/gsm2.js", "../../vendor/genesis_core070/exact.js", "../../vendor/genesis_core070/zeta070.js", "../../vendor/genesis_core070/core070.js", "../../src/engine/genesis_interface.js", "../flow_logic.js"], load = null;
  function ready() { return load || (load = FILES.reduce(function (p, f) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = f + V; s.onload = ok; s.onerror = function () { no(new Error("LOAD " + f)); }; document.head.appendChild(s); }); }); }, Promise.resolve()).then(function () { return import("../natal_bridge.js" + V); }).catch(function (e) { load = null; throw e; })); }
  function ask(code) { return { ORIGIN_CONSENT_REQUIRED: "아래 동의를 눌러 줘야 계산할 수 있어요.", "ORIGIN_FIELD_REQUIRED date": "태어난 날을 골라 주세요.", "ORIGIN_FIELD_REQUIRED time": "태어난 시간을 골라 주세요. 모르면 ‘시간은 몰라’를 눌러 주세요.", "ORIGIN_FIELD_REQUIRED city": "태어난 도시를 골라 주세요.", UNSUPPORTED_CITY: "도시를 목록에서 골라 주세요.", AMBIGUOUS_CITY: "도시를 목록에서 골라 주세요.", BOUNDARY: "이 시각은 절기가 바뀌는 때와 겹쳐서 사주를 정할 수 없어요. 시각을 다시 확인하거나 ‘시간은 몰라’를 눌러 주세요." }[code] || "등록할 수 없어요: " + code; }
  function birth(done) {
    var sent = false, wait = el("p", { class: "note", text: "잠깐만요…" }); open("big", [wait]);
    ready().then(function () {
      var F = root.DT_FLOW, E = root.DT_ENGINE, N = root.DT_NATAL, place = null, names = null; try { names = new Intl.DisplayNames(["ko"], { type: "region" }); } catch (e) {}
      var mode = seg("입력 방식", [["eight", "시간까지 알아"], ["six", "시간은 몰라"], ["none", "말하지 않을래"]], "eight", sync), cal = seg("달력", [["solar", "양력"], ["korean_lunar", "음력"]], "solar", sync), leap = seg("윤달 여부", [["false", "평달"], ["true", "윤달"]], "false"), sex = seg("운의 방향을 정하는 성별 규칙", [["female", "여"], ["male", "남"]], "female");
      var date = el("input", { type: "date", id: "b-date", min: "1900-01-01", max: "2100-12-31" }), time = el("input", { type: "time", id: "b-time" }), ctry = el("select", { id: "b-ctry" }), city = el("select", { id: "b-city" }), find = el("input", { type: "text", id: "b-find", placeholder: "도시 이름으로 찾기", autocomplete: "off" }), rows = [];
      N.listCountries("ko").map(function (c) { var n = ""; try { n = names ? names.of(c.code) : ""; } catch (e) {} return [c.code, n && n !== c.code ? n : c.name]; }).sort(function (a, b) { return a[1].localeCompare(b[1], "ko"); }).forEach(function (c) { var o = el("option", { value: c[0], text: c[1] }); if (c[0] === "KR") o.selected = true; ctry.appendChild(o); });
      function fill(list) { place = null; city.innerHTML = ""; city.appendChild(el("option", { value: "", text: "도시를 골라 주세요" })); rows = list; list.forEach(function (r) { city.appendChild(el("option", { value: r.id, text: r.label })); }); }
      function country() { var all = N.placesOf(ctry.value, "ko"), many = all.length > 400; find.hidden = !many; find.value = ""; fill(many ? [] : all); }
      ctry.addEventListener("change", country); city.addEventListener("change", function () { place = rows.find(function (r) { return r.id === city.value; }) || null; }); find.addEventListener("input", function () { fill(find.value.trim() ? N.searchPlaces(find.value, 30, ctry.value, "ko") : []); }); country();
      var con = el("input", { type: "checkbox" }), err = el("p", { class: "err", role: "alert" }), fTime = lab("태어난 시간", time, "b-time"), fLeap = lab("윤달 여부", leap.node), body = el("div", {}, [el("div", { class: "two" }, [lab("달력", cal.node), fLeap]), el("div", { class: "two" }, [lab("태어난 날", date, "b-date"), fTime]), el("div", { class: "two" }, [lab("나라", ctry, "b-ctry"), lab("도시", el("div", {}, [find, city]))]), lab("운의 방향을 정하는 성별 규칙", sex.node)]);
      var ok = el("label", { class: "ok" }, [con, el("span", { text: "출생 정보를 이 기기 안에서 계산하는 데 동의해요. 시연 화면이라 저장하지 않아요." })]);      // 말하지 않으면 동의할 것도 없다
      function sync() { var m = mode.get(); body.hidden = ok.hidden = m === "none"; go.textContent = m === "none" ? "넘어가기" : "알려 줄게"; fTime.hidden = m !== "eight"; fLeap.hidden = cal.get() !== "korean_lunar"; err.textContent = ""; }
      var go = el("button", { type: "button", class: "main wide", text: "알려 줄게", on: function () {
        if (sent) return; try {
          var m = mode.get(), form = { mode: m, consent: m === "none" || con.checked, calendar: cal.get(), date: date.value, city: place ? place.id : "", sex_rule: sex.get() }; if (form.calendar === "korean_lunar") form.leap = leap.get() === "true"; if (m === "eight") form.time = time.value;
          var o = F.makeOrigin(form); if (o.birth && place && place.zone) { delete o.birth.city; o.birth.zone = place.zone; o.birth.latitude = place.lat; o.birth.longitude = place.lon; o.placeName = place.name; }
          if (m === "eight") { E.createSession({ birth: o.birth, worldBirthUtcMs: Date.now(), firstGeneral: [1, 1, 1, 1, 1, 1, 1, 1], luckAnchor: "current" }); o.engine = "ready"; } else o.engine = "needs_next_core";
          sent = true; close(); done(o);
        } catch (e) { var c = e.code || e.message; if (c === "SAJU_PROGRAM_UNRESOLVED" && /^(TERM_BOUNDARY_UNCERTAIN|RECORDED_TIME_SPANS_PILLARS|PUBLISHED_TERM_DISAGREEMENT)/.test(String(e.reason || ""))) c = "BOUNDARY"; err.textContent = ask(c); err.scrollIntoView({ block: "nearest" }); }
      } });
      open("big", [mode.node, body, ok, err, go]); sync();
    }).catch(function (e) { console.error(e); open("big", [el("p", { class: "note", text: "계산 파일을 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요." }), el("button", { type: "button", class: "main wide", text: "다시 불러오기", on: function () { birth(done); } })]); });
  }
  var BR = { poodle: "푸들", shiba: "시바", corgi: "코기", beagle: "비글", maltese: "말티즈" }, CO = { natural: "원래 색", brown: "갈색", gold: "금색", cream: "크림색", white: "흰색", grey: "회색", black: "검정", orange: "주황" };
  function pets(done) {
    var sent = false, who = seg("함께 온 반려동물", [["none", "없어"], ["dog", "강아지"], ["cat", "고양이"], ["both", "둘 다"]], "none", sync), breed = sel("p-breed", Object.keys(BR), "poodle", BR), dc = sel("p-dc", ["natural", "brown", "gold", "cream", "white", "grey", "black"], "natural", CO), cc = sel("p-cc", ["natural", "orange", "grey", "black", "white", "cream"], "natural", CO);
    var dog = el("div", { class: "two" }, [lab("강아지 종류", breed, "p-breed"), lab("강아지 색", dc, "p-dc")]), cat = lab("고양이 색", cc, "p-cc"), go = el("button", { type: "button", class: "main wide", text: "좋아", on: function () { if (sent) return; sent = true; close(); var w = who.get(), r = []; if (w === "dog" || w === "both") r.push({ kind: "dog", breed: breed.value, coat: dc.value }); if (w === "cat" || w === "both") r.push({ kind: "cat", coat: cc.value }); done(r); } });
    function sync() { var w = who.get(); dog.hidden = w !== "dog" && w !== "both"; cat.hidden = w !== "cat" && w !== "both"; } open("mid", [el("p", { class: "cap", text: "함께 온 반려동물이 있나요?" }), who.node, dog, cat, go]); sync();
  }
  root.DT_V6_FORM = { name: name, choose: choose, write: write, birth: birth, pets: pets, close: close, preload: function () { ready().catch(function () {}); } };
})(window);
