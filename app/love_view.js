// love_view.js - the screen of the full reference port. It only shows what the worker reports; no rule lives here.
(() => {
  'use strict';
  const $ = id => document.getElementById(id), Q = 1000000, KEY = 'dreamtree.love-browser.v1';
  const COLORS = ['#92d6a0', '#ffcf8c', '#9db9ff', '#dcabff', '#ffadbb', '#7ddbd9', '#f2e38b', '#c8d0de'];
  const view = $('view'), canvas = $('map'), ctx = canvas.getContext('2d');
  let state = null, running = false, busy = true, timer = null, worker = null, shownPos = {}, lastSave = 0;
  const status = t => { $('status').textContent = t; };
  const u = x => (x / Q).toFixed(2);
  const byId = (s, id) => s.people.find(p => p.id === id), nameOf = (s, id) => { const p = byId(s, id); return p ? p.name : id; };

  // ---- words
  const answerWord = a => a === 'accept' ? '반김' : a === 'decline' ? '지금은 사양' : '거절';
  const failWord = r => r === 'target_conflict' ? '상대가 이미 다른 도움을 받는 중' : r === 'target_self_care' ? '상대가 스스로 먹는 중' : '먹이가 모자람';
  function doing(s, p) {
    const a = p.act; if (!a) return '준비 중';
    const t = a.target ? nameOf(s, a.target) : null, miss = a.ok ? '' : ' (이번엔 못 함: ' + failWord(a.reason) + ')';
    switch (a.kind) {
      case 'wait': return '주변을 느끼는 중';
      case 'eat': return '먹는 중' + miss;
      case 'rest': return '쉬는 중';
      case 'forage': return '먹이를 모으는 중' + miss;
      case 'share': return t + '에게 먹이를 나눔' + miss;
      case 'teach': return t + '에게 가르쳐 줌' + miss;
      case 'approach': return t ? t + '에게 다가가는 중' : '먹이터로 가는 중';
      case 'withdraw': return a.uneasy ? t + '이(가) 불편해 물러남' : t + '에게 자리를 비켜 줌';
      case 'greet': return t + '에게 인사 · ' + answerWord(a.answer);
      case 'court': return t + '에게 마음을 전함 · ' + answerWord(a.answer);
      default: return a.kind;
    }
  }
  function line(s, e) {
    const a = nameOf(s, e.actor), b = e.target ? nameOf(s, e.target) : null, seen = e.witnesses ? ' (곁에서 ' + e.witnesses + '명이 봄)' : '';
    if (e.kind === 'share') return e.ok ? a + ' → ' + b + ' 먹이를 나눔' + seen : null;
    if (e.kind === 'teach') return e.ok ? a + ' → ' + b + ' 가르쳐 줌' + seen : null;
    if (e.kind === 'withdraw') return a + ' → ' + b + (e.uneasy ? ' 불편해서 물러남' : ' 자리를 비켜 줌');
    if (e.kind === 'approach' && b) return a + ' → ' + b + ' 다가감';
    if (e.kind === 'greet' || e.kind === 'court')
      return a + ' → ' + b + (e.kind === 'court' ? ' 마음을 전함 · ' : ' 인사 · ') + answerWord(e.answer) + (e.pressure ? ' (거절을 알고도 다시 다가감: 상대에게 부담)' : e.again ? ' (전에 거절이 있었으나 이번엔 받아들여짐)' : '') + (e.bonded ? ' · 서로 선택해 짝이 됨' : '');
    return null;
  }

  // ---- map (top view; x to the right, z downward)
  function size() { const r = devicePixelRatio || 1; canvas.width = view.clientWidth * r; canvas.height = view.clientHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
  new ResizeObserver(size).observe(view); size();
  function frame(s) {
    let x0 = s.patch.pos[0], x1 = x0, z0 = s.patch.pos[1], z1 = z0;
    s.people.forEach(p => { x0 = Math.min(x0, p.pos[0]); x1 = Math.max(x1, p.pos[0]); z0 = Math.min(z0, p.pos[1]); z1 = Math.max(z1, p.pos[1]); });
    x0 -= 2; x1 += 2; z0 -= 2; z1 += 2;
    const w = view.clientWidth, h = view.clientHeight, cell = Math.max(8, Math.min(64, w / (x1 - x0 + 1), h / (z1 - z0 + 1)));
    const ox = w / 2 - (x0 + x1) / 2 * cell, oz = h / 2 - (z0 + z1) / 2 * cell;
    return { cell, at: (x, z) => [ox + x * cell, oz + z * cell], x0, x1, z0, z1 };
  }
  function draw() {
    requestAnimationFrame(draw);
    const w = view.clientWidth, h = view.clientHeight; ctx.clearRect(0, 0, w, h);
    if (!state) return;
    const s = state, f = frame(s), c = f.cell;
    ctx.strokeStyle = 'rgba(160,185,230,.12)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = f.x0; x <= f.x1 + 1; x++) { const a = f.at(x - .5, f.z0 - .5), b = f.at(x - .5, f.z1 + .5); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    for (let z = f.z0; z <= f.z1 + 1; z++) { const a = f.at(f.x0 - .5, z - .5), b = f.at(f.x1 + .5, z - .5); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    const pp = f.at(s.patch.pos[0], s.patch.pos[1]);
    ctx.fillStyle = 'rgba(120,200,130,.35)'; ctx.fillRect(pp[0] - c / 2, pp[1] - c / 2, c, c);
    ctx.fillStyle = '#cfeecb'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('먹이터 ' + s.patch.stock, pp[0], pp[1] + c / 2 + 14);
    // where each being is drawn: its own cell, slightly apart from others on the same cell (display only)
    const groups = {}; s.people.forEach(p => { const k = p.pos.join(','); (groups[k] = groups[k] || []).push(p.id); });
    const spot = {}, side = {};
    s.people.forEach(p => {
      const g = groups[p.pos.join(',')], i = g.indexOf(p.id), n = g.length, r = n > 1 ? .32 : 0, ang = i * 2 * Math.PI / n - Math.PI / 2;
      side[p.id] = n > 1 ? [Math.cos(ang), Math.sin(ang)] : [0, -1];
      const want = f.at(p.pos[0] + r * Math.cos(ang), p.pos[1] + r * Math.sin(ang)), was = shownPos[p.id] || want;
      shownPos[p.id] = spot[p.id] = [was[0] + (want[0] - was[0]) * .2, was[1] + (want[1] - was[1]) * .2];
    });
    const link = (a, b, color, wd, dash) => { ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(spot[a][0], spot[a][1]); ctx.lineTo(spot[b][0], spot[b][1]); ctx.stroke(); ctx.setLineDash([]); };
    s.partners.forEach(pr => link(pr[0], pr[1], '#ffd27a', 3));
    if (s.candidate) Object.keys(s.candidate.people).forEach(k => { const row = s.candidate.people[k];
      row.uneasy.forEach(b => { if (spot[k] && spot[b]) link(k, b, 'rgba(255,120,110,.55)', 1.2, [2, 4]); });
      row.serious.forEach(b => { if (spot[k] && spot[b] && !s.partners.some(pr => pr.indexOf(k) >= 0 && pr.indexOf(b) >= 0)) link(k, b, 'rgba(255,190,220,.7)', 1.5, [6, 3]); }); });
    s.last.forEach(e => {
      if (!e.target || !spot[e.target]) return;
      if (e.kind === 'share' && e.ok) link(e.actor, e.target, '#8fe0a0', 2);
      else if (e.kind === 'teach' && e.ok) link(e.actor, e.target, '#9db9ff', 2);
      else if (e.kind === 'greet' || e.kind === 'court') link(e.actor, e.target, e.pressure ? '#ff8f80' : e.answer === 'accept' ? 'rgba(255,255,255,.75)' : 'rgba(190,200,220,.6)', e.kind === 'court' ? 2.5 : 1.5, e.answer === 'accept' ? null : [5, 5]);
    });
    const rad = Math.max(7, Math.min(16, c * .26));
    s.people.forEach((p, i) => {
      const q = spot[p.id], rr = p.stage === 'child' ? rad * .72 : rad;
      ctx.beginPath(); ctx.arc(q[0], q[1], rr, 0, 7); ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
      if (!p.consent) { ctx.strokeStyle = '#e6ecff'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(q[0], q[1], rr + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      const d = side[p.id]; ctx.fillStyle = '#eef2ff'; ctx.font = '12px system-ui'; ctx.textAlign = d[0] > .3 ? 'left' : d[0] < -.3 ? 'right' : 'center';
      ctx.fillText(p.name, q[0] + d[0] * (rr + 7), q[1] + d[1] * (rr + 9) + 4);
    });
  }
  draw();

  // ---- text
  function show(s) {
    state = s;
    $('time').textContent = (s.tick / 4).toFixed(2) + ' 게임일 · 틱 ' + s.tick + ' · 짝 ' + s.partners.length + '쌍 · 원장 ' + s.head.slice(0, 10);
    const v = s.verified, ck = $('check');
    if (v && v.ok) { ck.className = 'ok'; ck.textContent = v.tick ? '파이썬 기준판 기록과 일치 (틱 ' + v.tick + '까지 대조' + (s.tick > s.reference_ticks ? ', 기준판 기록은 틱 ' + s.reference_ticks + '까지' : '') + ')' : '기준판과 같은 시작 상태'; }
    else if (s.candidate) { ck.className = 'no'; ck.textContent = '후보 규칙 ' + s.candidate.version + ' 실행 중 · 파이썬 기준판과 다름(의도된 차이)'; }
    else { ck.className = 'no'; ck.textContent = '기준판 기록과 대조하지 않는 실행(불러온 기록이 기준판 실행과 다름)'; }
    const c = s.counters;
    $('four').replaceChildren();
    const rows = [['나눔 ' + c.share + '회 · 가르침 ' + c.teach + '회 · 반긴 인사 ' + c.welcomed + '회 · 사양 ' + c.declined + '회 · 거절 ' + c.rejected + '회 · 마음 전함 ' + c.courts + '회 · 맺어진 짝 ' + c.pairs_formed + '쌍'],
      ['거절을 기억하는 동안: ', '다시 다가가고 싶은 마음이 선택지로 떠오름 ' + c.known_no_offered + '회', ' → 실제로 다가감 ' + c.known_no_chosen + '회', ' → 거절을 무시한 접촉(압박) ' + c.pressure + '회']];
    if (s.candidate) rows.push(['후보 규칙: ', '불편해서 물러남 ' + s.candidate.stepped_away + '회', ' · 붉은 점선 = 한계를 넘어 불편한 사이, 분홍 점선 = 진지한 사이(짝이 되기 전)']);
    rows.forEach(r => { const d = document.createElement('div'); r.forEach((t, i) => { const e = document.createElement(i && r.length > 1 ? 'b' : 'span'); e.textContent = t; d.append(e); }); $('four').append(d); });
    $('people').replaceChildren();
    s.people.forEach((p, i) => {
      const n = document.createElement('div'); n.className = 'person';
      const title = document.createElement('b'); title.style.color = COLORS[i % COLORS.length];
      title.textContent = p.name + ' · ' + (p.sex === 'female' ? '여' : '남') + (p.stage === 'child' ? ' · 아이' : '') + (p.consent ? '' : ' · 거리를 둠');
      const detail = document.createElement('div'); detail.textContent = doing(s, p);
      const small = document.createElement('small');
      small.textContent = '배고픔 ' + u(p.hunger) + ' · 피로 ' + u(p.fatigue) + ' · 함께 있고 싶음 ' + u(p.solitude) + ' · 먹이 ' + p.food + (p.mate ? ' · 짝 ' + nameOf(s, p.mate) : '');
      n.append(title, detail, small);
      const cr = s.candidate && s.candidate.people[p.id];
      if (cr && p.stage !== 'child') { const x = document.createElement('small'), felt = Object.keys(cr.felt).map(b => nameOf(s, b) + ' ' + u(cr.felt[b])).join(' · ');
        x.textContent = '불편 한계 ' + u(cr.limit) + (cr.uneasy.length ? ' · 불편한 사람: ' + cr.uneasy.map(b => nameOf(s, b)).join(', ') : ' · 불편한 사람 없음') + (cr.serious.length ? ' · 진지한 사이: ' + cr.serious.map(b => nameOf(s, b)).join(', ') : '') + ' · 불편도 ' + felt;
        n.append(x); }
      $('people').append(n);
    });
    const lines = s.last.map(e => line(s, e)).filter(Boolean);
    $('log').textContent = lines.join(' / ') || '이번 단계에는 서로에게 한 행동이 없습니다.';
  }

  // ---- control
  function schedule() { clearTimeout(timer); if (running && !busy) timer = setTimeout(step, Number($('speed').value)); }
  function step() {
    if (busy || !worker) return;
    busy = true; $('step').disabled = true;
    const fast = Number($('speed').value) === 0 && running, due = state && state.tick - lastSave >= 20;
    worker.postMessage({ type: 'step', n: fast ? 4 : 1, save_out: due || !running });
  }
  function initialize(scenario, save) {
    if (busy) return;
    running = false; clearTimeout(timer); $('play').textContent = '시작'; busy = true; shownPos = {};
    worker.postMessage({ type: 'init', scenario, save, rules: $('rules').value });
  }
  function keep(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); lastSave = save.state.tick; } catch (e) { status('저장하지 못했습니다(브라우저 저장 공간). 기록 내보내기를 사용하세요.'); } }
  $('play').onclick = () => { running = !running; $('play').textContent = running ? '일시정지' : '계속'; if (!running && !busy) { busy = true; worker.postMessage({ type: 'save' }); } schedule(); };
  $('step').onclick = step; $('speed').onchange = schedule;
  $('scenario').onchange = () => { if (busy) { $('scenario').value = state ? state.scenario : 'six'; return; } if (confirm('실험을 바꾸면 지금 실험은 새로 시작됩니다. 필요한 기록은 먼저 내보내세요.')) initialize($('scenario').value, null); else $('scenario').value = state.scenario; };
  $('rules').onchange = () => { if (busy) { $('rules').value = state ? state.rules : 'c2'; return; } if (confirm('규칙을 바꾸면 지금 실험은 새로 시작됩니다. 필요한 기록은 먼저 내보내세요.')) initialize($('scenario').value, null); else $('rules').value = state.rules; };
  $('new').onclick = () => { if (!busy && confirm('현재 실험을 새로 시작할까요? 필요한 기록은 먼저 내보내세요.')) initialize($('scenario').value, null); };
  let pendingExport = false;
  $('export').onclick = () => { if (!state || busy) return; pendingExport = true; busy = true; worker.postMessage({ type: 'save' }); };
  $('import').onchange = async e => {
    const file = e.target.files[0]; if (!file || busy) return;
    if (file.size > 20000000) { status('20MB 이하 기록을 선택하세요.'); return; }
    try { const data = JSON.parse(await file.text()); initialize(null, data.save || data); } catch (error) { status('기록 파일을 읽지 못했습니다.'); }
  };
  function download(save) {
    const blob = new Blob([JSON.stringify({ save }, null, 1)], { type: 'application/json' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'dreamtree-love-record.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; status('저장 데이터를 읽지 못했습니다. 새 실험으로 시작합니다.'); }
  try {
    worker = new Worker('love_worker.js');
    let first = true;
    worker.onmessage = e => {
      busy = false; $('step').disabled = false; $('play').disabled = false;
      if (!e.data.ok) {
        running = false; $('play').textContent = '계속';
        if (first && saved) { first = false; saved = null; status('저장된 실험을 이어갈 수 없어 새 실험으로 시작합니다: ' + e.data.error); busy = true; worker.postMessage({ type: 'init', scenario: 'six', rules: 'c2' }); return; }
        status('계산을 멈췄습니다: ' + e.data.error); return;
      }
      first = false;
      const s = e.data; $('scenario').value = s.scenario; $('rules').value = s.rules;
      if (s.save) { keep(s.save); if (pendingExport) { pendingExport = false; download(s.save); } }
      delete s.save; show(s);
      status(s.title + (s.candidate ? ' · 실제 Core 값과 후보 규칙(기준판 + 불편도·거리 두기)으로 계산 중입니다.' : ' · 실제 Core 값과 기준판 규칙으로 계산 중입니다.'));
      schedule();
    };
    worker.onerror = () => { busy = false; running = false; status('계산을 시작하지 못했습니다.'); };
    worker.postMessage(saved ? { type: 'init', save: saved } : { type: 'init', scenario: 'six', rules: 'c2' });
  } catch (e) { status('이 브라우저에서는 계산을 시작할 수 없습니다.'); }
  window.DT_LOVE_VIEW = { state: () => state };
})();
