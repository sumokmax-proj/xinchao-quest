/**
 * 마구 누르기 점검 (npm run fuzz). 사람이 절대 안 할 순서까지 아무렇게나 눌러 보며 숨은 오류를 찾는다.
 * 화면을 그리지 않고 가짜 시계로 돌린다 (sim과 같은 방식). 같은 씨앗이면 같은 순서라 다시 볼 수 있다.
 *   node scripts/fuzz.mjs --runs 40 --seed 1 --seconds 240
 *   --hunt       끝없는 사냥터를 주로
 *   --stage 10   그 스테이지를 처음 깨는 저장으로, 강한 장비로 (엔딩까지 가 보기)
 * 매 순간 지켜야 할 약속(체력 범위, 칸 겹침, 퀴즈 보기, 남은 이름표, 저장 왕복 등)을 검사하고, 어긴 것을 종류별로 모아 찍는다.
 * 어긴 것이 하나라도 있으면 종료 코드 1
 */
import { skipWho } from './page.mjs';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => Number(args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : def);
const RUNS = opt('runs', 40);
const SEED = opt('seed', 1);
const SECONDS = opt('seconds', 240);
const ids = JSON.parse(readFileSync('src/data/stages.json', 'utf8')).map((s) => s.id);

async function fuzzInPage({ seed, seconds, ids, botUrl, only, hunted }) {
  const { makeBot, seeded } = await import(/* @vite-ignore */ botUrl);
  const { parseSave } = await import(/* @vite-ignore */ location.pathname + 'src/core/Save.ts');
  window.__halt = true;
  const g = window.__game;
  const rng = seeded(seed);
  Math.random = seeded(seed * 7919 + 13);
  const int = (n) => Math.floor(rng() * n);
  const some = (list) => list[int(list.length)];
  const bad = new Map();
  const log = [];
  const report = (what, more = '') => {
    if (!bad.has(what)) bad.set(what, { n: 0, seed, first: `${more} · 마지막 행동: ${log.slice(-6).join(' > ')}` });
    bad.get(what).n++;
  };
  const act = (name, fn) => {
    log.push(name);
    try {
      fn();
    } catch (e) {
      report('예외: ' + e.message, name + ' ' + String(e.stack).split('\n')[1]?.trim().replace(/\?t=\d+/, ''));
    }
  };
  // 시작 상태도 아무렇게나: 어디까지 깼는지, 장비, 강화, 오답노트
  const cleared = only ? only - 1 : hunted ? ids.length : int(ids.length + 1);
  const twist = rng() < 0.3 ? some(['fog', 'mirror', 'golden', 'tone', 'pieces']) : undefined;
  const stage = only ? only - 1 : Math.min(ids.length - 1, int(cleared + 1));
  const hard = stage < cleared && rng() < 0.3;
  const fresh = cleared === 0 && rng() < 0.5;
  const hunt = !only && cleared === ids.length && rng() < 0.7;
  const week = !only && !hunted && cleared >= 4 && rng() < 0.25;
  const start = (save) => (week ? g.debugWeek(save) : hunt ? g.debugHunt(save) : g.debugStart(stage, save, hard, twist));
  act(`시작 ${week ? '주간대장' : hunt ? '사냥터' : ids[stage]}${hard ? ' 심화' : ''} ${twist ?? ''}`, () =>
    start({
      answeredQuiz: !fresh, sound: false, music: false, seen: fresh ? [] : ['village', 'bonus', 'intro', 'king', 'kingFall', 'dragon', 'finale'].filter(() => rng() < 0.8),
      stages: Object.fromEntries(ids.slice(0, cleared).map((id) => [id, { clears: 1, best: 0, stars: 1 + int(3) }])),
      wrong: rng() < 0.5 ? { 'xin chào': 1, 'cảm ơn': 1, mẹ: 1 } : {},
      forge: { mats: Object.fromEntries(['tre', 'vayca', 'thep', 'phale', 'ngoctrai', 'vayrong'].map((m) => [m, int(80)])), weapon: only ? 10 : int(11), armor: only ? 10 : int(11), dry: 0 },
      profile: { ...g.settings.profile, level: only ? 25 : 1 + int(22), exp: 0, gold: int(3e6), runs: fresh ? 0 : 3, hpLost: int(60) },
      inventory: { bag: ['banhmi', 'pho'].slice(0, int(3)), gear: ['spear', 'hammer', ...['sword1', 'armor1', 'armor2'].slice(0, int(4))], trinket: null, style: [undefined, 'spear', 'hammer'][int(3)] },
    }));
  const bot = makeBot({ dodge: 0.6, wrongRate: 0.3, human: false, react: 0.1, rng });
  const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const visible = (e) => e.getClientRects().length > 0 && !e.disabled;
  const dt = 1 / 30;
  let t = (window.__fzT ?? performance.now() / 1000) + 5;
  const end = t + seconds;
  let next = 0;
  const modes = new Set();
  const did = { 처치: 0, 퀴즈: 0, 승리: 0, 패배: 0, 상자: 0, 말조각: 0, 엔딩: 0, 멈춰있음: 0, 판단: 0 };
  let last = null;
  const since = new Map();
  const cells = (c, r) => c + ',' + r;
  while (t < end) {
    t += dt;
    try {
      g.update(dt, t * 1000);
    } catch (e) {
      report('예외(update): ' + e.message, String(e.stack).split('\n')[1]?.trim().replace(/\?t=\d+/, ''));
    }
    if (t < next) continue;
    next = t + 0.05 + rng() * 0.12;
    const s = g.debugSnapshot();
    modes.add(s.mode + (s.stage.id === 'hunt' ? '·사냥터' : s.stage.id === 'week' ? '·주간대장' : '') + (s.hard ? '·심화' : '') + (s.twist ? '·' + s.twist : ''));

    did.판단++;
    if (g.paused) did.멈춰있음++;
    if (last && last.stats.kills < s.stats.kills) did.처치 += s.stats.kills - last.stats.kills;
    if (last && !last.quiz && s.quiz) did.퀴즈++;
    if (last && !last.result && s.result) did[s.result === 'win' ? '승리' : '패배']++;
    if (last && last.device.chests < s.device.chests) did.상자++;
    if ((last?.phrase?.got ?? 0) < (s.phrase?.got ?? 0)) did.말조각++;
    if (s.quiz?.kind === 'reply' && last?.quiz?.kind !== s.quiz.kind) did.대답 = (did.대답 ?? 0) + 1;
    if (s.quiz?.kind === 'hear' && last?.quiz?.kind !== s.quiz.kind) did.듣기 = (did.듣기 ?? 0) + 1;
    if (!last?.ending && s.ending) did.엔딩++;
    last = s;

    // ---- 지켜야 할 약속 ----
    const p = s.player;
    if (![p.hp, p.maxHp, p.gold, p.level].every(Number.isFinite)) report('숫자가 아님', JSON.stringify(p));
    if (p.hp < 0 || p.hp > p.maxHp) report('체력이 범위 밖', `${p.hp}/${p.maxHp}`);
    if (p.gold < 0) report('골드가 음수', String(p.gold));
    if (s.map[p.r]?.[p.c] === undefined) report('플레이어가 맵 밖', cells(p.c, p.r));
    const at = new Set();
    for (const m of s.goblins) {
      const k = cells(m.c, m.r);
      if (at.has(k)) report('몬스터 둘이 한 칸에', `${m.kind} ${k} ${s.stage.id}`);
      at.add(k);
      if (k === cells(p.c, p.r)) report('몬스터가 플레이어 칸에', `${m.kind} ${k} ${s.stage.id}`);
      if (!Number.isFinite(m.hp) || m.hp < 0 || m.hp > m.maxHp) report('몬스터 체력이 범위 밖', `${m.kind} ${m.hp}/${m.maxHp}`);
      if (s.map[m.r]?.[m.c] === undefined) report('몬스터가 맵 밖', `${m.kind} ${k}`);
    }
    if (g.quiz) {
      const q = g.quiz.question;
      if (q.options[0] === q.options[1]) report('퀴즈 보기 둘이 같음', q.prompt);
      if (!q.options.includes(q.answer)) report('퀴즈에 정답이 없음', q.prompt);
      if (!s.running) report('판이 끝났는데 퀴즈가 떠 있음', s.stage.id);
    }
    // 어떤 상태가 sec초 넘게 이어지면 갇힌 것
    const stay = (what, on, sec, more) => {
      if (!on || g.paused) since.delete(what);
      else if (!since.has(what)) since.set(what, t);
      else if (t - since.get(what) > sec) report('갇힘: ' + what, more);
    };
    const field = s.mode === 'field';
    stay('판이 끝났는데 창이 없음', field && !s.running && !s.overlay && !s.cutscene && !s.dialog.open, 10, `${s.stage.id} ${s.result}`);
    stay('설 수 없는 칸에 서 있음', field && s.running && !s.quiz && p.ready && s.map[p.r]?.[p.c] !== '.', 3, `${s.stage.id} ${cells(p.c, p.r)} '${g.grid.tileAt(p.c, p.r)}'`);
    stay('퀴즈가 닫히지 않음', !!s.quiz && s.quiz.timeLeft <= 0, 6, s.stage.id);
    stay('체력 0인데 계속함', field && s.running && p.hp <= 0, 4, s.stage.id);
    const names = document.querySelectorAll('.pickname').length;
    const want = s.run.pickups.length + (s.phrase?.pieces.length ?? 0);
    if (names !== want) report('이름표가 남거나 모자람', `${names}개, 있어야 할 것 ${want} (${s.mode})`);
    if (s.mode === 'village' && (s.goblins.length || (s.phrase && s.errand?.step !== 1) || s.run.pickups.length)) report('마을에 전투 물건이 남음');
    if (rng() < 0.01) {
      const now = g.settings;
      const mats = Object.fromEntries(Object.entries(now.forge.mats).filter(([, n]) => n)); // 0개는 저장하지 않아도 같은 뜻
      const a = JSON.stringify({ ...now, forge: { ...now.forge, mats } });
      const b = JSON.stringify(parseSave(a));
      const A = JSON.parse(a);
      const B = JSON.parse(b);
      for (const k of Object.keys(A)) if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) report('저장했다 읽으면 달라짐: ' + k, `${JSON.stringify(A[k])?.slice(0, 160)} → ${JSON.stringify(B[k])?.slice(0, 160)}`);
    }

    // ---- 아무 행동 ----
    const x = rng();
    const open = [...document.querySelectorAll('button')].filter(visible).filter((b) => !b.matches('#btnReset,#btnJamo,[data-course]')); // 페이지를 새로 여는 버튼은 빼고
    if (g.paused || s.overlay || s.dialog.open) {
      // 창이 떠 있으면 그 창의 버튼을 아무거나 (닫기도 그중 하나). 가끔은 창을 둔 채 움직여 본다
      if (x < 0.5 && open.length) {
        const b = some(open);
        act('창 버튼 ' + (b.id || b.className || b.textContent).slice(0, 24), () => b.click());
      } else if (x < 0.6) {
        const d = some(['up', 'down', 'left', 'right']);
        act('누름 ' + d, () => g.press(d));
        act('뗌', () => g.release(d));
      }
    } else if (x < 0.86) {
      const key = bot(s, t);
      if (key && keys[key]) {
        act(key, () => g.press(keys[key]));
        act('뗌', () => g.release(keys[key]));
      } else if (key) act('음식 ' + key, () => g.eat(Number(key) - 1));
      else if (s.mode === 'village' && x < 0.1) act('스테이지 목록', () => g.openSelect());
    } else if (x < 0.96) {
      const d = some(['up', 'down', 'left', 'right']);
      act('누름 ' + d, () => g.press(d));
      if (rng() < 0.8) act('뗌 ' + d, () => g.release(d));
    } else if (x < 0.975) act('답', () => g.answer(int(2)));
    else if (x < 0.98) act('음식', () => g.eat(int(4)));
    else if (only && field && s.running) {
      // 끝까지 가 보려는 판: 싸우는 중에는 나가지 않는다
    } else if (x < 0.9805) act('마을로', () => g.toMenu());
    else if (x < 0.985 && open.length) {
      const b = some(open);
      act('버튼 ' + (b.id || b.className || b.textContent).slice(0, 24), () => b.click());
    }
    const cut = document.querySelector('.cut');
    if (cut && visible(cut) && rng() < 0.3) act('컷 넘김', () => cut.click());
    if (rng() < 0.05) document.querySelectorAll('.float,.toast,.banner').forEach((e) => e.remove());
  }
  window.__fzT = t;
  act('끝: 마을', () => g.enterVillage());
  let objects = 0;
  g.scene.traverse(() => objects++);
  g.paused = false;
  return { did, bad: [...bad], modes: [...modes], objects, labels: document.querySelectorAll('#labels > *').length };
}

const server = await createServer({ logLevel: 'error', server: { port: 5197, strictPort: false, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const t0 = Date.now();
const all = new Map();
const modes = new Set();
const sizes = [];
const did = {};
try {
  const todo = Array.from({ length: RUNS }, (_, i) => SEED + i);
  await Promise.all([0, 1, 2].map(async () => {
    const page = await skipWho(await browser.newPage({ viewport: { width: 390, height: 844 } }));
    // 베트남어 음성이 없는 PC에서도 듣기 문제가 나오게, 소리 없는 가짜 음성을 넣는다
    await page.addInitScript(() => {
      speechSynthesis.getVoices = () => [{ lang: localStorage.getItem('xinchao-course') === 'ko' ? 'ko-KR' : 'vi-VN', name: 'fake' }];
      speechSynthesis.speak = () => {};
      window.SpeechSynthesisUtterance = function (text) { return { text }; };
    });
    const note = (what) => all.set(what, { n: (all.get(what)?.n ?? 0) + 1, seed: '?', first: '' });
    page.on('pageerror', (e) => note('페이지 오류: ' + e.message));
    page.on('console', (m) => m.type() === 'error' && note('콘솔 오류: ' + m.text()));
    await page.goto(url);
    if (args.includes('--ko')) {
      await page.evaluate(() => {
        localStorage.setItem('xinchao-course', 'ko'); // 한국어 배우기
        localStorage.setItem('xinchao-3d-ko1', '{"readsHangul":true}');
      });
      await page.reload();
    }
    await page.waitForFunction(() => window.__game);
    const mine = [];
    while (todo.length) {
      const r = await page.evaluate(fuzzInPage, { seed: todo.shift(), seconds: SECONDS, only: opt('stage', 0), hunted: args.includes('--hunt'), ids, botUrl: new URL(url).pathname + 'scripts/bot.mjs' });
      for (const [k, v] of r.bad) all.set(k, all.has(k) ? { ...all.get(k), n: all.get(k).n + v.n } : v);
      for (const [k, n] of Object.entries(r.did)) did[k] = (did[k] ?? 0) + n;
      r.modes.forEach((m) => modes.add(m));
      mine.push(`${r.objects}/${r.labels}`);
    }
    sizes.push(mine);
  }));
} finally {
  await browser.close();
  await server.close();
}
console.log(`마구 누르기 ${RUNS}판 × ${SECONDS}초 (씨앗 ${SEED}~${SEED + RUNS - 1}), ${Math.round((Date.now() - t0) / 1000)}초 걸림`);
console.log('지나간 상태:', [...modes].sort().join(', '));
console.log('한 일:', Object.entries(did).map(([k, n]) => `${k} ${n}`).join(' · '));
console.log('판마다 마을로 돌아왔을 때 물체/라벨 수 (계속 늘면 정리가 새는 것):');
sizes.forEach((m) => console.log('  ' + m.join(' ')));
if (!all.size) console.log('어긴 약속 없음');
for (const [k, v] of [...all].sort((a, b) => b[1].n - a[1].n)) console.log(`- ${k} ×${v.n} (씨앗 ${v.seed}) ${v.first}`);
process.exit(all.size ? 1 : 0);
