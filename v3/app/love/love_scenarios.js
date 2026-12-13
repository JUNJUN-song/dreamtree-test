// Inputs of the love reference port: who is there, where they start, what they are like. No rule lives here.
//
//   bond8        the reference's own eight-person experiment (love_sim/scenarios8.py: make8), value for value.
//   six          the six fictional beings of the browser field experiment: same births and start places as field-browser/0.2,
//                every tendency at the reference's default, the third one (iseul) with consent = false.
//   six_consent  the same six, everyone consenting (control).
//
// Every birth is a made-up test value, never a real person. REF holds two labels per birth as the Python reference prints
// them (profile key, innate digest). No rule reads them; they only make the event text byte-identical to Python's.
(function (root) {
  'use strict';
  const L = (typeof module !== 'undefined' && module.exports) ? require('./love_ref.js') : root.DT_LOVE;
  const Q = L.Q, A = L.agent, person = L.person;
  const birth = (date, time, sex) => ({ calendar: 'solar', date, time, city: 'Seoul', sex_rule: sex });

  const BIRTHS8 = {
    hero: birth('1994-03-12', '06:30', 'male'), man_b: birth('1991-07-25', '13:10', 'male'), man_c: birth('1989-12-02', '22:40', 'male'),
    woman_a: birth('1993-05-17', '08:05', 'female'), woman_b: birth('1992-10-30', '16:45', 'female'), woman_c: birth('1995-01-21', '11:20', 'female'),
    child_a: birth('2017-08-09', '10:00', 'female'), child_b: birth('2019-04-03', '15:30', 'male') };
  const HERO_STATS = { STR: 5, END: 6, INT: 5, CRE: 4, EMP: 6, FOC: 6, WIL: 5, REC: 5, CHA: 5, DIV: 3, SEF: 5, LUK: 4 };   // of 10
  const SIX = [['saebom', '1991-04-20', '09:15', 'female', '새봄'], ['haru', '1992-09-08', '14:20', 'male', '하루'], ['iseul', '1993-02-14', '07:45', 'female', '이슬'],
               ['yeoul', '1990-11-06', '18:10', 'male', '여울'], ['noeul', '1994-05-12', '11:30', 'male', '노을'], ['daon', '1995-08-23', '16:45', 'female', '다온']];
  const BIRTHS6 = {}; SIX.forEach(r => { BIRTHS6[r[0]] = birth(r[1], r[2], r[3]); });
  const NAMES = { hero: '용사', man_b: '남자 나', man_c: '남자 다', woman_a: '여자 가', woman_b: '여자 나', woman_c: '여자 다', child_a: '아이 가', child_b: '아이 나' };
  SIX.forEach(r => { NAMES[r[0]] = r[4]; });

  const ref = (k, d) => ({ profile_key: k, innate_digest: d });
  const REF = {
    bond8: {
      source_id: 'adaf380dad4ae1218c1bc60a2f43d58067aa092ea1323cba156e0b49e2327988',
      actors: {
        child_a: ref('2f64d01dc2b33afb4e16b6c1bc8a320c233ee4a92284e98f79e802651bb96b10', '2b9d297e95579a733573b8b1ee14c7b46b47f179d4417c07e4c133d7114b4114'),
        child_b: ref('6f49c9d025b7688ca9fedf20959f05eb196e1fb5723000e7dcf49c716952d92b', '5f1f867c79ac3f74f52f676f2938a78be68a30b3acf76dc6976150ce747e45fc'),
        hero: ref('882d0a2673938d23a80bdac8961e7935934ebde12f6570d7630ce3480341a300', '6f0b06ae98655bd22a57f9775302bc994be411f452d6f1789ad4235f600888f4'),
        man_b: ref('9e2859907154a71596babbb483b53817e0e3cfe0f8f91d89adb969120a5a3959', 'b7873fc4ce53efa00eecf23111b81e70dee44c380de2913a1d63a0e712b5bf98'),
        man_c: ref('9d16873b3fcf7ab934335369f8a91e58ed1121dec42d989911c45e7990ec46cc', '94324ab8d136ae936ce603245a16ecd1dde9bb30659e4ddfc12a9ac7eb12ba96'),
        woman_a: ref('02d9825f46e37612e75c19d975fa89551111912a6e5c5abcc1dc2203b230dfb6', '04d2a9fad2a1f2ac9456524e0c160632cd1775b579ffc8d615557a5974bd1dbf'),
        woman_b: ref('4d321cd5c764a5255de9abb0f9804fce93142658e912afddc707c1ef85899457', 'c3a95241cbfc07d533ad140cbb96627d3bceac41bd3bd2bf59a0b18bc201bc23'),
        woman_c: ref('60cebad6e3996262a5ae43235b3ea830f2402e8f4d48caae14c8217d5d8c4cb0', '24a2165e5037bddbd46d8495bd707812692231aaf5c1e86f71937fccfd025346') } },
    six: {
      source_id: 'b25745a1e34c4e95b437505bf5b9473f63a41e99bb92e985e9e6488d77a1786f',
      actors: {
        daon: ref('e0a5ec7c39d2d7ed13b2424fee6d79ddd2c546e8fb45006ebc03c978a2f26aae', '39662e72f8526ce5f3a71092c2c5f53975342fd0c7b47c43a60735fa2fe8c5a4'),
        haru: ref('83f4373ad4aeca12ed9c7e4acbae917640726962c978141531dafa7a26cf1438', 'daa3bfcc388448b6374fb94b4a1c412854e0c14c005a9d6b43360ffb362b1b68'),
        iseul: ref('a4077af75a3145ab7089d6e0a3adc26f4a64cb6c6a2aa3340a32fbcbe36b1fb2', 'f1e2f0d820c2f43fe68ddcde69e35c37c87009f6454f4c90ea684670dc41f0d4'),
        noeul: ref('37679c142accc056e1e8c05c74fe7a01686b70335eab2be07ada202aff20c1f8', '637c0f968a9a0f619377c9006bd82039e801b13d14e3bceccadd50d4735145a3'),
        saebom: ref('557bd4041aed31eb04c6556ffeb95e0cef8278ba408c6959f25ca6ceada5f351', '9674f2ad47d9a61bdd7879676221fa31716e03221b6eab5c44571d4265690d27'),
        yeoul: ref('dfb30dcfff8689cb6cf832aeed098804238f3f9d7d73d3f77f7190a02f56b39a', '41992884284a1823476e8f1f8ff89b0b12c3d3b1471a0842ff1693085f318d2e') } } };
  REF.six_consent = REF.six;

  // Stats -> behaviour inputs, one way (scenarios8.hero_adapter). EMP -> P, FOC -> R, END + REC -> stamina, CHA -> presence.
  function heroAdapter(a, stats) {
    const u = {}; Object.keys(stats).forEach(k => { u[k] = Math.floor(Math.min(10, Math.max(0, stats[k])) * Q / 10); });
    a.P = u.EMP; a.R = u.FOC;
    return { stamina: Math.floor((u.END + u.REC) / 2) + Q / 2, presence: Q / 2 + Math.floor(u.CHA / 2) };
  }
  function make8(source, o) {
    o = o || {};
    const agents = [
      A('hero', [0, 0], { X: 450000, G: 250000, J: 800000, S: 650000 }),
      A('man_b', [4, 1], { X: 700000, G: 100000, J: 900000, R: 700000, S: 600000, skill: 600000 }),
      A('man_c', [-3, 3], { X: 100000, G: 750000, J: 300000, R: 300000, S: 800000 }),
      A('woman_a', [1, 4], { X: 350000, G: 300000, J: 950000, R: 900000, S: 550000, skill: 800000 }),
      A('woman_b', [5, -2], { X: 650000, G: 150000, J: 850000, R: 650000, S: 700000 }),
      A('woman_c', [-4, -2], { X: 250000, G: 500000, J: 700000, R: 500000, S: 850000 }),
      A('child_a', [2, 2], { X: 300000, G: 400000, J: 600000, R: 400000, S: 500000, food: 1, metabolism: 45000 }),
      A('child_b', [-1, -3], { X: 200000, G: 300000, J: 600000, R: 350000, S: 450000, food: 1, metabolism: 50000 })];
    const people = {
      hero: person('male', { attracted: ['female'], hero: true }), man_b: person('male', { attracted: ['female'] }),
      man_c: person('male', { attracted: ['female'] }), woman_a: person('female', { attracted: ['male'] }),
      woman_b: person('female', { attracted: ['male'] }), woman_c: person('female', { attracted: ['male'] }),
      child_a: person('female', { stage: 'child' }), child_b: person('male', { stage: 'child' }) };
    const stats = Object.assign({}, o.hero_stats || HERO_STATS);
    Object.assign(people.hero, heroAdapter(agents[0], stats)); people.hero.stats = stats;
    const cfg = { learning: o.learning === undefined ? 100000 : o.learning, perception: 6, patch_capacity: 24, replenish: 12 };
    return new L.BondWorld(agents, source, people, cfg, o.bond || { d0: o.d0 === undefined ? 4 : o.d0 }, 'bond8');
  }
  function makeSix(source, o) {
    o = o || {};
    const agents = [], people = {};
    SIX.forEach((r, i) => {
      agents.push(A(r[0], [(i % 3 - 1) * 2, Math.floor(i / 3) * 2 - 1], { consent: !!o.consent_all || i !== 2 }));
      people[r[0]] = person(r[3], { attracted: [r[3] === 'female' ? 'male' : 'female'] });
    });
    return new L.BondWorld(agents, source, people, { perception: 6, patch_capacity: 24, replenish: 12 }, o.bond || { d0: o.d0 === undefined ? 4 : o.d0 },
                           o.consent_all ? 'six_consent' : 'six');
  }
  const SCENARIOS = {
    bond8: { title: '여덟 명 (기준판과 같은 조건)', births: BIRTHS8, ref: REF.bond8, make: make8 },
    six: { title: '여섯 개체 (이슬은 동의하지 않음)', births: BIRTHS6, ref: REF.six, make: makeSix },
    six_consent: { title: '여섯 개체 (모두 동의)', births: BIRTHS6, ref: REF.six_consent, make: (s, o) => makeSix(s, Object.assign({}, o, { consent_all: true })) } };
  // A live world: Core readings through the engine interface, labels of the reference for the scenario's fixed births.
  function live(engine, name, o) {
    const sc = SCENARIOS[name]; if (!sc) throw new Error('SCENARIO');
    const source = new L.CoreSource(engine, sc.births, sc.ref.actors);
    return { source, world: sc.make(source, o), scenario: sc };
  }

  const api = { BIRTHS8, BIRTHS6, HERO_STATS, NAMES, REF, SCENARIOS, heroAdapter, make8, makeSix, live };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DT_LOVE_SCENARIOS = api;
})(this);
