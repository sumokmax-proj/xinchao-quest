/**
 * 자동 플레이 봇의 판단 (화면 없이, 게임 상태 글자만 보고 누를 키를 정한다).
 * 진짜 브라우저 플레이(playtest.mjs)와 빠른 모의 플레이(sim.mjs)가 같은 봇을 쓴다.
 * 우선순위: 퀴즈 → 음식 → 빨간 칸 피하기 → 몬스터 공격·다가가기 → 물건·상자 → 길 찾아 다음 구역으로
 */
export const DIRS = [
  { key: 'ArrowUp', dir: 'up', dc: 0, dr: -1 },
  { key: 'ArrowDown', dir: 'down', dc: 0, dr: 1 },
  { key: 'ArrowLeft', dir: 'left', dc: -1, dr: 0 },
  { key: 'ArrowRight', dir: 'right', dc: 1, dr: 0 },
];
const k = (c, r) => c + ',' + r;
const near = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);

/** 격자 BFS: goalTest를 만족하는 가장 가까운 칸으로 가는 첫 걸음. avoid: 밟지 않을 칸 */
export function firstStep(s, from, goalTest, avoid) {
  const blocked = new Set([...s.goblins.map((g) => k(g.c, g.r)), ...(s.npcs ?? []).map((n) => k(n.c, n.r))]);
  const seen = new Set([k(from.c, from.r)]);
  let layer = [];
  for (const d of DIRS) layer.push({ c: from.c + d.dc, r: from.r + d.dr, first: d });
  while (layer.length) {
    const next = [];
    for (const n of layer) {
      const key = k(n.c, n.r);
      if (seen.has(key)) continue;
      seen.add(key);
      if (s.map[n.r]?.[n.c] !== '.' || blocked.has(key) || avoid.has(key)) continue;
      if (goalTest(n)) return n.first;
      for (const d of DIRS) next.push({ c: n.c + d.dc, r: n.r + d.dr, first: n.first });
    }
    layer = next;
  }
  return null;
}

const toward = (p, t) => DIRS.find((d) => p.c + d.dc === t.c && p.r + d.dr === t.r);

/**
 * opts: dodge 예고를 피하는 확률, wrongRate 오답 비율, human 사람처럼 생각하는 시간, react 빨간 칸을 알아채는 데 걸리는 시간(초), rng
 * 돌려주는 decide(s, t): t는 지금 시각(초). 누를 키(방향키·숫자) 또는 null
 */
export function makeBot({ dodge = 0.7, wrongRate = 0.2, human = false, react = 0, rng = Math.random }) {
  const dodgeChoice = new Map(); // 예고 하나마다 "이번엔 피할지"를 한 번만 정한다 (사람처럼 가끔 놓치게)
  const firstSeen = new Map();
  const shieldChoice = new Map();
  const thinkTime = new Map();
  const jarWish = new Map();
  const phraseWish = new Map();
  let riverWait = 0;
  const once = (map, key, make) => {
    if (!map.has(key)) map.set(key, make());
    return map.get(key);
  };

  return function decide(s, t) {
    if (s.quiz) {
      if (!s.quiz.acceptsInput) return null;
      // 사람 속도: 문제마다 1.2~2.8초 읽고 생각한 뒤 답한다 (회화 문장은 길이만큼 더)
      if (human) {
        const think = once(thinkTime, s.quiz.prompt + '#' + s.stats.quiz, () => 1.2 + rng() * 1.6);
        if (s.quiz.limit - s.quiz.timeLeft < think) return null;
      }
      const side = rng() < wrongRate ? 1 - s.quiz.answerSide : s.quiz.answerSide;
      return side === 0 ? 'ArrowLeft' : 'ArrowRight';
    }
    if (!s.player.ready) return null;
    // 음식 가방 (칸마다 숫자 키 1~4): 위급하면 반미 → 쌀국수 → 분짜, 대장이 나오면 분짜, 몬스터가 없을 때 HP가 줄었으면 쌀국수
    const bag = s.bag ?? [];
    const slotKey = (id) => (bag.indexOf(id) >= 0 ? String(bag.indexOf(id) + 1) : null);
    const hpRatio = s.player.hp / s.player.maxHp;
    if (hpRatio < 0.35) {
      const key = slotKey('banhmi') ?? slotKey('pho') ?? slotKey('bunCha');
      if (key) return key;
    }
    const idle = s.goblins.filter((g) => g.state === 'idle');
    if (!idle.length && hpRatio < 0.7 && slotKey('pho')) return slotKey('pho');
    if (idle.some((g) => g.boss) && slotKey('bunCha')) return slotKey('bunCha');

    const danger = new Set([...s.goblins.flatMap((g) => g.telegraph.map((c) => k(c.c, c.r))), ...(s.hazards ?? []).map((c) => k(c.c, c.r))]);
    // 예고가 끝나면 기록을 지워서, 같은 칸의 다음 예고는 새로 정함
    for (const key of [...dodgeChoice.keys()]) if (!danger.has(key.split('#')[0])) dodgeChoice.delete(key);
    for (const key of [...firstSeen.keys()]) if (!danger.has(key)) firstSeen.delete(key);
    for (const key of danger) if (!firstSeen.has(key)) firstSeen.set(key, t);
    const p = s.player;
    const here = k(p.c, p.r);
    const noticed = (key) => t - (firstSeen.get(key) ?? t) >= react;
    if (danger.has(here) && noticed(here) && once(dodgeChoice, here + '#' + s.stats.hurt, () => rng() < dodge)) {
      // 위험 칸을 지나가도 되지만 멈추는 곳은 안전한 칸 (8칸 내려찍기는 두 칸 물러나야 함)
      const d = firstStep(s, p, (n) => !danger.has(k(n.c, n.r)), new Set());
      if (d) return d.key;
    }
    const avoid = new Set([...danger].filter(noticed));

    // 통나무 위: 길이 이어졌으면 건너가고, 곧 끝으로 밀려나면 가까운 땅으로
    const river = s.river;
    const onLog = river?.cells.some((c) => c.c === p.c && c.r === p.r);

    // 황금 고블린이 있으면 먼저 쫓는다 (사람도 반짝이는 쪽을 쫓아갈 것이므로)
    const golden = idle.filter((g) => g.kind === 'golden');
    const targets = golden.length ? golden : idle;
    // 스켈레톤 전사의 방패 앞이면: 방패가 없는 옆·뒤 칸으로 돌아간다 (사람도 "탱" 소리를 듣고 배움)
    const inFront = (g) => g.shield && p.c === g.c + g.shield.dc && p.r === g.r + g.shield.dr;
    for (const g of targets) {
      if (near(g, p) !== 1) continue;
      // 서툰 사람은 가끔 그냥 방패를 때린다 (돌아갈지는 dodge 확률로, 전사의 자리마다 한 번 정함)
      if (inFront(g) && once(shieldChoice, `${g.c},${g.r}`, () => rng() < dodge)) {
        const flank = (n) => near(n, g) === 1 && !(n.c === g.c + g.shield.dc && n.r === g.r + g.shield.dr);
        const d = firstStep(s, p, flank, avoid);
        if (d) return d.key;
      }
      return toward(p, g).key;
    }
    if (targets.length) {
      const d = firstStep(s, p, (n) => targets.some((g) => near(g, n) === 1), avoid);
      if (d) return d.key;
    }
    // 물건: 첫 번째 물건(순서는 게임이 섞음)으로 걸어간다
    const pk = s.run?.pickups?.[0];
    if (pk) {
      const d = firstStep(s, p, (n) => n.c === pk.c && n.r === pk.r, avoid);
      if (d) return d.key;
    }
    // 말 조각: 넷 중 셋쯤은 순서대로 주워 본다
    if (s.phrase && once(phraseWish, s.phrase.vi, () => rng() < 0.75)) {
      const at = s.phrase.pieces[s.phrase.got];
      const d = firstStep(s, p, (n) => n.c === at.c && n.r === at.r, avoid);
      if (d) return d.key;
    }
    const objs = (s.objects ?? []).filter((o) => o.zone <= s.zone);
    const bump = (list) => {
      for (const o of list) if (near(o, p) === 1) return toward(p, o).key;
      const d = list.length ? firstStep(s, p, (n) => list.some((o) => near(o, n) === 1), avoid) : null;
      return d ? d.key : null;
    };
    // 보물상자는 보이면 연다. 항아리는 셋 중 둘쯤 깨 본다
    const chest = bump(objs.filter((o) => o.kind === 'chest'));
    if (chest) return chest;
    // (가까이서 한 번 본 항아리만. 깨기로 마음먹으면 멀어져도 잊지 않는다 → 왔다 갔다 하지 않게)
    for (const o of objs) if (o.kind === 'jar' && near(o, p) <= 5) once(jarWish, k(o.c, o.r), () => rng() < 0.65);
    const jars = objs.filter((o) => o.kind === 'jar' && o.zone === s.zone && jarWish.get(k(o.c, o.r)));
    const jar = bump(jars);
    if (jar) return jar;
    const sw = bump(objs.filter((o) => o.kind === 'switch' || o.kind === 'lantern'));
    if (sw) return sw;
    if (s.goal) {
      const d = firstStep(s, p, (n) => n.r <= s.goal.row, avoid);
      if (d) {
        riverWait = 0;
        return d.key;
      }
    }
    if (onLog) {
      // 다음 강 줄의 통나무나 땅으로 옮겨 탄다 (위쪽 먼저)
      const up = { c: p.c, r: p.r - 1 };
      if (s.map[up.r]?.[up.c] === '.') return 'ArrowUp';
      if (river.leaving.some((c) => c.c === p.c && c.r === p.r)) {
        const back = DIRS.find((d) => s.map[p.r + d.dr]?.[p.c + d.dc] === '.');
        return back ? back.key : null;
      }
      return null;
    }
    // 빨간 칸만 아니면 갈 수 있는 길: 돌아서지 않고 그 앞에서 기다렸다가 건넌다
    // (예전에는 가시가 빨간 동안 "막혔다"고 보고 지난 구역 항아리를 부수러 내려가, 가시 앞을 끝없이 오르내렸다)
    const todo = [...objs.filter((o) => o.kind === 'chest'), ...objs.filter((o) => o.kind === 'switch' || o.kind === 'lantern')];
    const open = firstStep(s, p, (n) => (s.goal && n.r <= s.goal.row) || todo.some((o) => near(o, n) === 1), new Set());
    if (open) return avoid.has(k(p.c + open.dc, p.r + open.dr)) ? null : open.key;
    // 길이 막혔으면 대나무·남은 항아리를 부순다
    // (지난 구역으로 되돌아와 있으면 막은 것이 앞 구역 것일 수 있으므로 구역을 가리지 않는다)
    const all = s.objects ?? [];
    const wall = bump(all.filter((o) => o.kind === 'bamboo')) ?? bump(all.filter((o) => o.kind === 'jar'));
    if (wall) return wall;
    if (!targets.length && s.goal && river?.cells.length) {
      // 강가까지 가서 기다렸다가 통나무가 오면 올라탄다
      const shore = (n) => river.cells.some((c) => c.r === n.r - 1 && c.c === n.c) && !river.cells.some((c) => c.r === n.r);
      const upLog = river.cells.find((c) => c.c === p.c && c.r === p.r - 1);
      if (upLog && s.map[upLog.r][upLog.c] === '.') return 'ArrowUp';
      if (shore(p) && riverWait++ < 60) return null;
      riverWait = 0;
      const d = firstStep(s, p, (n) => shore(n) && !(n.c === p.c && n.r === p.r), avoid);
      if (d) return d.key;
    }
    return null;
  };
}

/** 정해진 씨앗에서 늘 같은 순서의 무작위 수 */
export function seeded(seed) {
  let x = seed >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}
