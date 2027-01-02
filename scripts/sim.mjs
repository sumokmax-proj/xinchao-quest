/**
 * 빠른 모의 플레이 (npm run sim). 화면을 그리지 않고 가짜 시계로 게임을 돌려, 클리어율·맞은 횟수·시간을 많이 잰다.
 * 게임 규칙은 진짜 그대로다 (Game.update를 그대로 부른다). 스크린샷·프레임·사람 눈으로 볼 것은 playtest로 본다.
 *   node scripts/sim.mjs --stage 1,2,3 --runs 20 --dodge 0.7 --wrong-rate 0.2 --react 0.2
 *   --level 5   시작 레벨 (없으면 스테이지마다 보통 도착 상태: 레벨·장비·강화, scripts/arrival.mjs)   --bare 장비·강화 없이   --gear sword1,armor1   장비   --bag banhmi,pho   음식
 *   --campaign  처음부터 엔딩까지 저장을 이어 가며 (지면 마을에 들렀다 재도전). --no-shop이면 장비·강화 없이
 *   --hard       심화 버전으로 (그 스테이지를 깬 저장으로)
 *   --twist fog   오늘의 변형으로 (fog·mirror·golden·tone·pieces)
 *   --week       이번 주의 대장 (--stage 5,8 = 그 스테이지까지 온 상태로, 대장은 돌아가며)
 *   --hunt       끝없는 사냥터 (몇 웨이브까지 가나)
 *   --sounds     한 판에 어떤 효과음이 몇 번 났는지도 찍는다 (안 들리는 거리의 함정 소리는 빼고)
 *   --forge 2,1  무기 +2, 갑옷 +1로 시작
 *   --set waveHpRamp=0,replay.hardDamage=1.5   config 숫자를 이번 측정에서만 바꿔 비교 (적용한 값을 첫 줄에 찍는다)
 *   --damage 1.2   스테이지의 몬스터·함정 피해를 이번 측정에서만 1.2배로
 * 끝나지 않은 판(멈춤)이 있으면 그 마지막 상태와 맵을 늘 찍는다
 * 시간은 사람 속도(퀴즈 생각 시간 포함)
 */
import { skipWho } from './page.mjs';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { ARRIVAL } from './arrival.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : def);
const STAGES = JSON.parse(readFileSync('src/data/stages.json', 'utf8'));
const HUNT = args.includes('--hunt');
const list = HUNT ? [0, 1, 2] : opt('stage', 'all') === 'all' ? STAGES.map((_, i) => i) : opt('stage').split(',').map((n) => Number(n) - 1);
const RUNS = Number(opt('runs', 12));
// 장비·강화·가방을 하나라도 직접 정했으면 그대로, 아니면 그 스테이지에 도착할 때의 보통 장비·강화
const OWN = ['gear', 'forge', 'bag', 'bare'].some((n) => args.includes('--' + n));
// 사냥터는 엔딩을 본 사람이 하므로 10스테이지 도착 때의 장비로
const arrive = (n, i = HUNT ? ARRIVAL.length - 1 : n) => (OWN ? {} : { gear: ARRIVAL[i].gear, forge: ARRIVAL[i].forge, bag: ARRIVAL[i].bag });
const base = {
  dodge: Number(opt('dodge', 0.7)),
  wrongRate: Number(opt('wrong-rate', 0.2)),
  react: Number(opt('react', 0.2)),
  gear: opt('gear', '').split(',').filter(Boolean),
  style: opt('style', undefined), // spear·hammer (무기 종류)
  bag: opt('bag', '').split(',').filter(Boolean),
  forge: opt('forge', '').split(',').filter(Boolean).map(Number), // --forge 2,1 = 무기 +2, 갑옷 +1
  ids: STAGES.map((s) => s.id),
  hunt: HUNT,
  week: args.includes('--week'),
  hard: args.includes('--hard'), // 심화 버전
  twist: opt('twist', undefined), // 오늘의 변형: fog·mirror·golden·tone·pieces
};

/** --set: 게임이 쓰는 CONFIG를 페이지 안에서 바꾼다. 없는 이름이면 멈춘다 (조용히 무시되면 비교가 거짓이 됨) */
const SETS = opt('set', '').split(',').filter(Boolean).map((x) => [x.split('=')[0], Number(x.split('=')[1])]);
if (SETS.length) console.log('바꾼 값:', SETS.map((x) => x.join('=')).join(', '));
const DAMAGE = Number(opt('damage', 1));
if (DAMAGE !== 1) console.log('스테이지 피해 배율:', DAMAGE);
async function applySets(page) {
  if (DAMAGE !== 1) {
    // 게임이 불러온 것과 같은 JSON(?import까지 같은 주소)을 바꾸고, 게임에 정말 적용됐는지 확인한다
    const [want, got] = await page.evaluate(async (k) => {
      const { default: list } = await import(/* @vite-ignore */ location.pathname + 'src/data/stages.json?import');
      for (const s of list) s.damage *= k;
      return [list[0].damage, window.__game.stage.damage];
    }, DAMAGE);
    if (want !== got) throw new Error(`피해 배율이 적용되지 않음: ${want} ≠ ${got}`);
  }
  if (!SETS.length) return;
  await page.evaluate(async (sets) => {
    const { CONFIG } = await import(/* @vite-ignore */ location.pathname + 'src/config.ts');
    for (const [path, v] of sets) {
      const keys = path.split('.');
      const last = keys.pop();
      const at = keys.reduce((o, k) => o?.[k], CONFIG);
      if (typeof at?.[last] !== 'number' || Number.isNaN(v)) throw new Error('config에 없는 숫자: ' + path);
      at[last] = v;
    }
  }, SETS);
}

/** 마을에 들르기: 장비 → 강화 → 반미 (사람처럼 살 수 있으면 산다). shop=false면 쉬기만 */
function villageInPage({ save, shop }) {
  const game = window.__game;
  game.save = { ...game.save, ...save, profile: { ...save.profile, hpLost: 0 } };
  if (shop) {
    for (const id of ['armor1', 'sword1', 'armor2', 'sword2']) game.buyItem(id);
    for (let i = 0; i < 3; i++) for (const slot of ['armor', 'weapon']) game.upgradeGear(slot);
    for (let i = 0; i < 2; i++) game.buyItem('banhmi');
  }
  return JSON.parse(JSON.stringify(game.save));
}

/** 처음부터 엔딩까지 (--campaign): 저장을 이어 가며, 지면 마을에 들렀다 다시. 스테이지마다 몇 번 만에 깼는지 */
async function campaign(page, seed, o, shop) {
  let save = { answeredQuiz: true, sound: false, music: false, stages: {}, seen: ['village', 'bonus', 'king', 'kingFall', 'finale', 'dragon', 'intro'] };
  const rows = [];
  for (let i = 0; i < STAGES.length; i++) {
    let tries = 0;
    let r;
    let seconds = 0;
    do {
      r = await page.evaluate(playInPage, { ...o, stage: i, seed: seed + i * 31 + tries * 977, save });
      seconds += r.seconds;
      tries++;
      save = await page.evaluate(villageInPage, { save: r.save, shop });
    } while (r.result !== 'win' && tries < 8);
    rows.push({ minHp: r.minHp, mats: r.mats, tries, seconds, level: r.level, won: r.result === 'win', w: save.forge.weapon, a: save.forge.armor, gear: save.inventory.gear.length, gold: save.profile.gold });
    if (r.result !== 'win') break;
  }
  return rows;
}

/** 브라우저 안에서 한 판 */
async function playInPage(o) {
  const { makeBot, seeded } = await import(/* @vite-ignore */ o.botUrl);
  window.__halt = true;
  const game = window.__game;
  const rng = seeded(o.seed);
  Math.random = seeded(o.seed * 7919 + 13);
  const stages = Object.fromEntries(o.ids.slice(0, o.hunt ? o.ids.length : o.stage + (o.hard ? 1 : 0)).map((id) => [id, { clears: 1, best: 0, stars: 1 }]));
  const save = o.save ?? {
    answeredQuiz: true, sound: false, music: false, stages, seen: ['village', 'bonus'],
    forge: { mats: {}, weapon: o.forge[0] ?? 0, armor: o.forge[1] ?? 0, dry: 0 },
    profile: { ...game.settings.profile, level: o.level, exp: 0, gold: 0, runs: 1, hpLost: 0 },
    inventory: { bag: o.bag, gear: o.style ? [...o.gear, o.style] : o.gear, trinket: o.gear.find((g) => ['hourglass', 'charm', 'lunchbox'].includes(g)) ?? null, style: o.style },
  };
  if (o.hunt) game.debugHunt(save);
  else if (o.week) game.debugWeek(save);
  else game.debugStart(o.stage, save, o.hard, o.twist);
  if (o.twist && game.debugSnapshot().twist !== o.twist) throw new Error('없는 변형: ' + o.twist);
  // 문제로 나온 단어를 적어 둔다 → 바로 앞 세 문제 안에서 겹친 비율
  const asked = [];
  game.__newQuestion ??= game.newQuestion;
  game.newQuestion = function (...a) {
    const q = game.__newQuestion.apply(game, a);
    asked.push(q.word.vi);
    return q;
  };
  // 효과음 세기: 크기가 0인 것(먼 함정)은 안 들리니 세지 않는다
  const { sfx } = await import(/* @vite-ignore */ location.pathname + 'src/audio/Sfx.ts');
  const real = (window.__sfx ??= { ...sfx });
  const sounds = {};
  for (const k of Object.keys(real)) {
    sfx[k] = (...a) => {
      if (a[0] !== 0) sounds[k] = (sounds[k] ?? 0) + 1;
      return real[k](...a);
    };
  }
  const bot = makeBot({ dodge: o.dodge, wrongRate: o.wrongRate, human: true, react: o.react, rng });
  const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const dt = 1 / 30;
  let t = (window.__simT ?? performance.now() / 1000) + 5;
  const t0 = t;
  let next = 0;
  let quizT = 0;
  let idle = 0;
  let minHp = 1;
  let s = game.debugSnapshot();
  const hitBy = {};
  const marks = [];
  while (t - t0 < (o.hunt ? 2400 : 600)) {
    t += dt;
    game.update(dt, t * 1000);
    if (t < next) continue;
    next = t + 0.09; // 사람 손 속도에 가깝게: 1초에 11번쯤 판단
    const prev = s;
    s = game.debugSnapshot();
    if (s.zone !== prev.zone) marks.push(`${s.zone + 1}구역 ${Math.round(t - t0)}초`);
    if (s.stats.hurt > prev.stats.hurt) {
      const at = (c) => c.c === prev.player.c && c.r === prev.player.r;
      const who = s.device.trapHits > prev.device.trapHits ? ['함정'] : prev.goblins.filter((g) => g.telegraph.some(at)).map((g) => g.kind);
      for (const w of who.length ? who : ['?']) hitBy[w] = (hitBy[w] ?? 0) + 1;
    }
    minHp = Math.min(minHp, s.player.hp / s.player.maxHp);
    if (s.result) break;
    if (s.quiz) quizT += 0.09;
    // 아무 일도 없는 시간: 퀴즈도, 가까운 몬스터(6칸)도, 가까운 장치·함정(4칸)·물건도 없을 때
    else {
      const near = (o2, n) => Math.abs(o2.c - s.player.c) + Math.abs(o2.r - s.player.r) <= n;
      if (!s.goblins.some((g) => near(g, 6)) && !s.objects.some((x) => near(x, 4)) && !s.hazards.some((x) => near(x, 4)) && !(s.river?.cells ?? []).some((x) => near(x, 3)) && !s.run.pickups.length && !s.phrase) idle += 0.09;
    }
    const key = bot(s, t - t0);
    if (key && keys[key]) {
      game.press(keys[key]);
      game.release(keys[key]);
    } else if (key) game.eat(Number(key) - 1);
    if (Math.random() < 0.02) document.querySelectorAll('.float,.toast,.banner').forEach((e) => e.remove());
  }
  window.__simT = t;
  const stuck = s.result ? null : { p: s.player, zone: s.zone, goal: s.goal, wave: s.wave, goblins: s.goblins.map((g) => `${g.kind}@${g.c},${g.r}`), map: s.map, objects: s.objects };
  const again = asked.filter((w, i) => asked.slice(Math.max(0, i - 3), i).includes(w)).length / (asked.length || 1);
  return { maps: game.huntData?.waves.slice(0, s.wave.index + 1).map((w) => w.map), chants: s.chant.fired, sounds, again, uniq: new Set(asked).size, save: JSON.parse(JSON.stringify(game.settings)), mats: s.forge.got, result: s.result ?? 'timeout', seconds: t - t0, quizT, idle, minHp, hurt: s.stats.hurt, hitBy, quiz: s.stats.quiz, correct: s.stats.correct, level: s.player.level, gold: s.player.gold, device: s.device, marks, stuck, wave: s.wave.index + 1 };
}

const server = await createServer({ logLevel: 'error', server: { port: 5198, strictPort: false, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const botUrl = new URL(url).pathname + 'scripts/bot.mjs';
const browser = await chromium.launch();
const t0 = Date.now();
let bad = 0;
try {
  if (args.includes('--campaign')) {
    const seeds = Array.from({ length: Number(opt('runs', 6)) }, (_, n) => 500 + n * 101);
    const all = [];
    await Promise.all([0, 1, 2].map(async () => {
      const page = await skipWho(await browser.newPage({ viewport: { width: 390, height: 844 } }));
      page.on('pageerror', (e) => { bad = 1; console.log('오류:', String(e.stack ?? e.message).slice(0, 400)); });
      await page.goto(url);
      await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30000 });
      await applySets(page);
      while (seeds.length) all.push(await campaign(page, seeds.shift(), { ...base, botUrl }, !args.includes('--no-shop')));
      await page.close();
    }));
    console.log(`처음부터 엔딩까지 ${all.length}번 · 피하기 ${base.dodge}, 오답 ${base.wrongRate}${args.includes('--no-shop') ? ', 상점·강화 안 함' : ''}`);
    console.log('| 스테이지 | 도착 | 평균 도전 | 첫 시도 클리어 | 레벨 | 장비 | 강화(무기/갑옷) | 골드 | 아슬(25%↓) | 재료/판 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    STAGES.forEach((st, i) => {
      const l = all.map((r) => r[i]).filter(Boolean);
      const a = (f) => (l.length ? (l.reduce((x, r) => x + f(r), 0) / l.length).toFixed(1) : '-');
      console.log(`| ${i + 1} ${st.name} | ${l.length} | ${a((r) => r.tries)} | ${l.length ? Math.round((l.filter((r) => r.tries === 1 && r.won).length / l.length) * 100) + '%' : '-'} | ${a((r) => r.level)} | ${a((r) => r.gear)} | ${a((r) => r.w)}/${a((r) => r.a)} | ${l.length ? Math.round(l.reduce((x, r) => x + r.gold, 0) / l.length) : '-'} | ${l.length ? Math.round((l.filter((r) => r.minHp < 0.25).length / l.length) * 100) : '-'}% | ${a((r) => r.mats)} |`);
    });
    const done = all.filter((r) => r.length === STAGES.length && r.at(-1).won);
    console.log(`엔딩 ${done.length}/${all.length} · 전투 시간 평균 ${done.length ? Math.round(done.reduce((x, r) => x + r.reduce((y, q) => y + q.seconds, 0), 0) / done.length / 60) : '-'}분`);
    throw 'done';
  }
  const jobs = list.slice();
  const out = new Map();
  // 창 세 개에 스테이지를 나눠서 (가짜 시계라 서로 느려져도 결과는 같다)
  await Promise.all(
    [0, 1, 2].slice(0, list.length).map(async () => {
      const page = await skipWho(await browser.newPage({ viewport: { width: 390, height: 844 } }));
      const errors = new Set();
      page.on('pageerror', (e) => errors.add(String(e.stack ?? e.message).slice(0, 400)));
      await page.goto(url);
      await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30000 });
      await applySets(page);
      while (jobs.length) {
        const i = jobs.shift();
        const rows = [];
        for (let n = 0; n < RUNS; n++) rows.push(await page.evaluate(playInPage, { ...base, ...arrive(i), botUrl, stage: i, seed: 100 + n * 17 + i, level: Number(opt('level', HUNT ? 19 : ARRIVAL[i].level)) }));
        out.set(i, { rows, errors: [...errors] });
        errors.clear();
      }
      await page.close();
    }),
  );
  console.log(`봇: 피하기 ${base.dodge}, 오답 ${base.wrongRate}, 알아채는 시간 ${base.react}초, ${RUNS}판씩${!OWN ? ', 스테이지마다 보통 도착 상태(장비·강화·반미 2개)' : base.gear.length ? ', 장비 ' + base.gear.join('+') : ', 장비 없음'}`);
  if (HUNT) {
    const rows = list.flatMap((i) => out.get(i).rows).sort((a, b) => a.wave - b.wave);
    const avg = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
    const hits = {};
    rows.forEach((r) => Object.entries(r.hitBy).forEach(([k, n]) => (hits[k] = (hits[k] ?? 0) + n)));
    console.log(`끝없는 사냥터 ${rows.length}판: 웨이브 평균 ${avg((r) => r.wave).toFixed(1)} (가장 낮음 ${rows[0].wave} · 가운데 ${rows[rows.length >> 1].wave} · 가장 높음 ${rows.at(-1).wave}) · ${Math.round(avg((r) => r.seconds))}초 · 퀴즈 비중 ${Math.round(avg((r) => r.quizT / r.seconds) * 100)}% · 재료 ${avg((r) => r.mats).toFixed(0)} · 서로 다른 말 ${avg((r) => r.uniq).toFixed(0)} · 퀴즈 ${avg((r) => r.quiz).toFixed(0)} · 끝 레벨 ${avg((r) => r.level).toFixed(1)} · 골드 ${Math.round(avg((r) => r.gold))}`);
    console.log('맞은 공격: ' + Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}×${(n / rows.length).toFixed(1)}`).join(' '));
    // 마당마다: 그 마당에서 시작한 판의 평균 기록, 들어간 횟수 중 거기서 쓰러진 비율
    const at = {};
    const of = (m) => (at[m] ??= { first: [], in: 0, died: 0 });
    for (const r of rows) {
      of(r.maps[0]).first.push(r.wave);
      r.maps.forEach((m, i) => m !== r.maps[i - 1] && of(m).in++);
      of(r.maps.at(-1)).died++;
    }
    for (const [m, x] of Object.entries(at)) console.log(`   ${m}: 여기서 시작 ${x.first.length}판 평균 ${x.first.length ? (x.first.reduce((a, b) => a + b, 0) / x.first.length).toFixed(1) : '-'} · 들어간 ${x.in}번 중 쓰러짐 ${Math.round((x.died / x.in) * 100)}%`);
    const late = rows.filter((r) => r.result === 'timeout');
    if (late.length) console.log('멈춤 ' + late.length, JSON.stringify(late[0].stuck));
    for (const i of list) for (const e of out.get(i).errors) console.log('오류: ' + e), bad++;
    bad += late.length;
    throw 'done';
  }
  console.log('| 스테이지 | 클리어율 | 시간(초) | 맞음 | 함정 | 물 | 아슬(25%↓) | 퀴즈 시간 | 빈 시간 | 몬스터→함정 | 상자 | 끝 레벨 | 골드 | 퀴즈 정답 | 재료 | 잇달아 겹침 | 서로 다른 말 |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const i of list) {
    const { rows, errors } = out.get(i);
    const won = rows.filter((r) => r.result === 'win');
    const avg = (f, l = rows) => (l.length ? l.reduce((a, r) => a + f(r), 0) / l.length : 0);
    const pc = (x) => Math.round(x * 100) + '%';
    const late = rows.filter((r) => r.result === 'timeout');
    console.log(`| ${i + 1} ${STAGES[i].name} | ${pc(won.length / rows.length)}${late.length ? ` (멈춤 ${late.length})` : ''} | ${Math.round(avg((r) => r.seconds, won))} | ${avg((r) => r.hurt).toFixed(1)} | ${avg((r) => r.device.trapHits).toFixed(1)} | ${avg((r) => r.device.falls).toFixed(1)} | ${pc(won.filter((r) => r.minHp < 0.25).length / (won.length || 1))} | ${pc(avg((r) => r.quizT / r.seconds))} | ${pc(avg((r) => r.idle / r.seconds))} | ${avg((r) => r.device.enemyTrapHits).toFixed(1)} | ${avg((r) => r.device.chests).toFixed(1)}/${rows[0].device.chestTotal} | ${avg((r) => r.level).toFixed(1)} | ${Math.round(avg((r) => r.gold, won))} | ${avg((r) => r.correct).toFixed(1)}/${avg((r) => r.quiz).toFixed(1)} | ${avg((r) => r.mats, won).toFixed(0)} | ${pc(avg((r) => r.again))} | ${avg((r) => r.uniq).toFixed(1)} |`);
    const hits = {};
    rows.forEach((r) => Object.entries(r.hitBy).forEach(([k, n]) => (hits[k] = (hits[k] ?? 0) + n)));
    const waves = {};
    rows.filter((r) => r.result === 'lose').forEach((r) => (waves[r.wave] = (waves[r.wave] ?? 0) + 1));
    if (args.includes('--detail')) console.log(`   맞은 공격: ${Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}×${(n / rows.length).toFixed(1)}`).join(' ')} · 진 웨이브: ${JSON.stringify(waves)} · ${rows[0].marks.join(', ')}`);
    if (args.includes('--detail')) console.log(`   말의 파동: 판마다 ${avg((r) => r.chants).toFixed(1)}번`);
    if (args.includes('--sounds')) {
      const n = {};
      rows.forEach((r) => Object.entries(r.sounds).forEach(([k, v]) => (n[k] = (n[k] ?? 0) + v)));
      console.log('   소리(판마다): ' + Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / rows.length).toFixed(1)}`).join(' · '));
    }
    if (late.length) console.log(JSON.stringify({ ...late[0].stuck, map: undefined }), '\n' + late[0].stuck.map.map((r, n) => String(n).padStart(2) + ' ' + r).join('\n'));
    for (const e of errors) console.log('   오류: ' + e);
    bad += late.length + errors.length;
  }
} catch (e) {
  if (e !== 'done') throw e; // 'done' = 캠페인만 재고 끝
} finally {
  await browser.close();
  await server.close();
}
console.log(`\n${Math.round((Date.now() - t0) / 1000)}초 걸림`);
process.exit(bad ? 1 : 0);
