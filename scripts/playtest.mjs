/**
 * 자동 플레이 점검 (npm run playtest)
 *
 * 개발 서버를 띄우고, 봇이 게임을 플레이한다 (기본: 1스테이지 한 번, --campaign: 끝까지).
 * 결과(클리어 여부, 걸린 시간, 맞은 횟수, 퀴즈 정답률, 오류, 프레임)와 장면별 스크린샷을
 * playtest-output/<날짜시간>/ 에 남긴다. Claude가 스스로 점검할 때 쓰는 도구.
 *
 * 옵션
 *   --runs 3           몇 판 돌릴지 (기본 1)
 *   --wrong-rate 0.2   봇이 퀴즈를 일부러 틀리는 비율 (기본 0.2 = 학습자가 5문제 중 1개 틀림)
 *   --dodge 0.7        빨간 예고를 보고 피하는 확률 (기본 0.7. 1이면 완벽한 고수, 0이면 전혀 안 피함)
 *   --timeout 360      한 판 최대 시간(초). 넘기면 "시간 초과"로 기록 (기본 360)
 *   --headed           브라우저 창을 띄워서 보기
 *   --review 8         어제 틀려서 오늘 부활한 단어 N개가 있는 저장으로 시작 (간격 복습 확인용. --stage 2 이상과 함께)
 *   --keep-save        판마다 저장을 지우지 않고 이어서 플레이 (진행 저장 확인용. 기본은 매 판 새로 시작)
 *   --stage 3          3스테이지부터 (앞 스테이지는 깬 것으로, 레벨은 --level 또는 스테이지에 맞는 추정값)
 *   --level 6          시작 레벨 (--stage와 함께)
 *   --campaign         이기면 다음 스테이지, 지면 같은 스테이지를 다시 (마지막 스테이지를 깨거나 --max-plays까지)
 *   --max-plays 20     --campaign에서 최대 몇 번 플레이할지 (기본 20)
 *   --no-shop          마을에서 상점에 들르지 않고 성문으로만 간다 (장비·음식 없이 막히는 곳이 있는지 확인)
 *   --golden           판을 시작하자마자 황금 고블린을 내보낸다 (도망·잡기 확인용)
 *   --continue-hp 0.6  캠페인에서 이겼을 때 HP가 이 비율 이상이면 마을에 안 들르고 다음 스테이지로 (2면 늘 마을에 들름)
 *   --gallery          플레이하지 않고 모든 몬스터를 한 화면에 세워 스크린샷만 (모델 확인용)
 *   --human            사람 속도: 컷 글을 읽고(글자 수만큼), 퀴즈는 1.2~2.8초 생각한 뒤 답, 결과 화면을 3초 봄 (사람 플레이 시간 추정용)
 *
 * 처음 한 번은 브라우저 설치가 필요할 수 있다: npx playwright install chromium
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const RUNS = Number(opt('runs', 1));
const WRONG_RATE = Number(opt('wrong-rate', 0.2));
const DODGE = Number(opt('dodge', 0.7));
const HUMAN = args.includes('--human');
const TIMEOUT = Number(opt('timeout', 360)) * 1000;
const HEADED = args.includes('--headed');
const KEEP_SAVE = args.includes('--keep-save');
const START_STAGE = Number(opt('stage', 1));
const START_LEVEL = opt('level', null);
const CAMPAIGN = args.includes('--campaign');
const MAX_PLAYS = Number(opt('max-plays', 20));
const GALLERY = args.includes('--gallery');
const REVIEW = Number(opt('review', 0));
const NO_SHOP = args.includes('--no-shop');
const GOLDEN = args.includes('--golden');
const WORDS = JSON.parse(readFileSync('src/data/words.json', 'utf8'));
const STAGES = JSON.parse(readFileSync('src/data/stages.json', 'utf8'));
/** --stage로 건너뛸 때 시작 레벨 추정 (캠페인 점검 결과로 맞춤) */
const LEVEL_GUESS = [1, 3, 5, 7, 9, 11, 13];

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT = join('playtest-output', stamp);
mkdirSync(OUT, { recursive: true });

/* ---------- 봇의 길찾기 (격자 BFS) ---------- */
const DIRS = [
  { key: 'ArrowUp', dc: 0, dr: -1 },
  { key: 'ArrowDown', dc: 0, dr: 1 },
  { key: 'ArrowLeft', dc: -1, dr: 0 },
  { key: 'ArrowRight', dc: 1, dr: 0 },
];
const k = (c, r) => c + ',' + r;

function firstStep(s, from, goalTest, avoid) {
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

/** 봇이 이번에 누를 키. 우선순위: 퀴즈 → 빨간 칸 피하기 → 고블린 공격 → 고블린에게 다가가기 → 바닥의 판 보너스 줍기 */
// 예고 하나마다 "이번엔 피할지"를 한 번만 정한다 (사람처럼 가끔 놓치게)
const dodgeChoice = new Map();
function willDodge(key, rng) {
  if (!dodgeChoice.has(key)) dodgeChoice.set(key, rng() < DODGE);
  return dodgeChoice.get(key);
}

const thinkTime = new Map();
const shieldChoice = new Map();
function flankChoice(key, rng) {
  if (!shieldChoice.has(key)) shieldChoice.set(key, rng() < DODGE);
  return shieldChoice.get(key);
}

function decide(s, rng) {
  if (s.quiz) {
    if (!s.quiz.acceptsInput) return null;
    // 사람 속도: 문제마다 1.2~2.8초 읽고 생각한 뒤 답한다
    if (HUMAN) {
      const key = s.quiz.prompt + '#' + s.stats.quiz;
      if (!thinkTime.has(key)) thinkTime.set(key, 1.2 + rng() * 1.6);
      if (s.quiz.limit - s.quiz.timeLeft < thinkTime.get(key)) return null;
    }
    const side = rng() < WRONG_RATE ? 1 - s.quiz.answerSide : s.quiz.answerSide;
    return side === 0 ? 'ArrowLeft' : 'ArrowRight';
  }
  if (!s.player.ready) return null;
  // 음식 가방 (칸마다 숫자 키 1~4): 위급하면 반미 → 쌀국수 → 분짜, 대장이 나오면 분짜, 몬스터가 없을 때 HP가 줄었으면 쌀국수
  const bag = s.bag ?? [];
  const slotKey = (id) => (bag.indexOf(id) >= 0 ? String(bag.indexOf(id) + 1) : null);
  const hpRatio = s.player.hp / s.player.maxHp;
  if (hpRatio < 0.35) {
    const k = slotKey('banhmi') ?? slotKey('pho') ?? slotKey('bunCha');
    if (k) return k;
  }
  const idleNow = s.goblins.filter((g) => g.state === 'idle');
  if (!idleNow.length && hpRatio < 0.7 && slotKey('pho')) return slotKey('pho');
  if (idleNow.some((g) => g.boss) && slotKey('bunCha')) return slotKey('bunCha');
  const danger = new Set(s.goblins.flatMap((g) => g.telegraph.map((t) => k(t.c, t.r))));
  // 예고가 끝나면 기록을 지워서, 같은 칸의 다음 예고는 새로 정함
  for (const key of [...dodgeChoice.keys()]) if (!danger.has(key.split('#')[0])) dodgeChoice.delete(key);
  const p = s.player;
  const here = k(p.c, p.r);
  if (danger.has(here) && willDodge(here + '#' + s.stats.hurt, rng)) {
    // 위험 칸을 지나가도 되지만 멈추는 곳은 안전한 칸 (8칸 내려찍기는 두 칸 물러나야 함)
    const d = firstStep(s, p, (n) => !danger.has(k(n.c, n.r)), new Set());
    return d ? d.key : null;
  }
  // 황금 고블린이 있으면 먼저 쫓는다 (사람도 반짝이는 쪽을 쫓아갈 것이므로)
  const idle = s.goblins.filter((g) => g.state === 'idle');
  const golden = idle.filter((g) => g.kind === 'golden');
  const targets = golden.length ? golden : idle;
  // 스켈레톤 전사의 방패 앞이면: 방패가 없는 옆·뒤 칸으로 돌아간다 (사람도 "탱" 소리를 듣고 배움)
  const inFront = (g) => g.shield && p.c === g.c + g.shield.dc && p.r === g.r + g.shield.dr;
  for (const g of targets) {
    if (Math.abs(g.c - p.c) + Math.abs(g.r - p.r) !== 1) continue;
    // 서툰 사람은 가끔 그냥 방패를 때린다 (돌아갈지는 dodge 확률로, 전사의 자리마다 한 번 정함)
    if (inFront(g) && flankChoice(`${g.c},${g.r}`, rng)) {
      const flank = (n) => Math.abs(n.c - g.c) + Math.abs(n.r - g.r) === 1 && !(n.c === g.c + g.shield.dc && n.r === g.r + g.shield.dr);
      const d = firstStep(s, p, flank, danger);
      if (d) return d.key;
    }
    return DIRS.find((d) => p.c + d.dc === g.c && p.r + d.dr === g.r).key;
  }
  if (!targets.length) {
    // 웨이브를 깨면 물건 2개가 떨어진다: 첫 번째 물건(순서는 게임이 섞음)으로 걸어간다
    const pk = s.run?.pickups?.[0];
    if (!pk) return null;
    const d = firstStep(s, p, (n) => n.c === pk.c && n.r === pk.r, danger);
    return d ? d.key : null;
  }
  const d = firstStep(s, p, (n) => targets.some((g) => Math.abs(g.c - n.c) + Math.abs(g.r - n.r) === 1), danger);
  return d ? d.key : null;
}

/* ---------- 실행 ---------- */
function seeded(seed) {
  let x = seed >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

async function launch() {
  try {
    return await chromium.launch({ headless: !HEADED });
  } catch (e) {
    console.error('\n브라우저를 띄우지 못했어요. 처음이라면 아래 명령을 한 번 실행하세요:\n  npx playwright install chromium\n');
    throw e;
  }
}

const snap = (page) => page.evaluate(() => window.__game.debugSnapshot());

/* ---------- 마을 ---------- */
/** 대장간에서 살 순서 (살 수 있는 것만) */
const GEAR_ORDER = ['sword1', 'armor1', 'hourglass', 'sword2', 'armor2'];
/** 가방(3칸)에 챙길 음식: 쌀국수 1, 분짜 1, 남는 칸은 반미 */
const FOOD_WANT = { pho: 1, bunCha: 1, banhmi: 2 };
/** 캠페인에서 이겼을 때 HP가 이 비율 이상이면 마을에 들르지 않고 다음 스테이지로 (HP가 이어지는지 확인) */
const CONTINUE_HP = Number(opt('continue-hp', 0.6));

/** 카툰 컷이 떠 있으면 넘긴다. 넘겼으면 true */
async function skipCut(page, s, shot, flags) {
  if (!s.cutscene) return false;
  const key = 'cut-' + (await page.textContent('#cutText')).slice(0, 12);
  if (!flags.cutShots.has(key) && flags.cutShots.size < 12) {
    flags.cutShots.add(key);
    await page.waitForTimeout(400);
    await shot('story');
  }
  // 사람 속도: 한 컷을 1.2초 + 글자당 0.06초 읽는다
  await page.waitForTimeout(HUMAN ? 1200 + (await page.textContent('#cutText')).length * 60 : 400);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  return true;
}

async function shopBuy(page, ids, wants) {
  for (const id of ids) {
    for (let n = 0; n < (wants?.[id] ?? 1); n++) {
      const sel = `#shopList .buy[data-id="${id}"]:not([disabled])`;
      if (!(await page.locator(sel).count())) break;
      await page.click(sel);
      await page.waitForTimeout(120);
    }
  }
}

/**
 * 마을에서 할 일: 반미 가게 → 대장간 → 마을 사람 한 명과 대화 → 성문 → 열린 마지막 스테이지.
 * 결과 화면에서 "마을" 버튼을 누른 직후 부른다.
 */
async function villageRoutine(page, rng, shot, flags) {
  const plan = NO_SHOP ? ['gate'] : ['food', 'gear', 'question', 'gate'];
  const t0 = Date.now();
  let step = 0;
  while (Date.now() - t0 < 60000 && step < plan.length) {
    const s = await snap(page);
    if (await skipCut(page, s, shot, flags)) continue;
    if (s.dialog.open) {
      if (s.dialog.asking && s.dialog.answer !== null) {
        if (!flags.talkShot) {
          await shot('village-question');
          flags.talkShot = true;
        }
        const side = rng() < WRONG_RATE ? 1 - s.dialog.answer : s.dialog.answer;
        await page.waitForTimeout(300);
        await page.keyboard.press(side === 0 ? 'ArrowLeft' : 'ArrowRight');
        await page.waitForTimeout(900);
      } else {
        await page.waitForTimeout(300);
        await page.keyboard.press('ArrowDown');
        if (plan[step] === 'question') step++;
      }
      continue;
    }
    if (s.overlay === 'shopOv') {
      if (!flags.shopShots.has(plan[step])) {
        flags.shopShots.add(plan[step]);
        await shot('shop-' + plan[step]);
        if (plan[step] === 'food') await shot.small('shop');
      }
      if (plan[step] === 'food') await shopBuy(page, Object.keys(FOOD_WANT), FOOD_WANT);
      else await shopBuy(page, GEAR_ORDER);
      await page.click('#btnShopClose');
      step++;
      continue;
    }
    if (s.overlay === 'stageOv') {
      if (!flags.selectShot) {
        await shot('stage-select');
        await shot.small('stage-select');
        flags.selectShot = true;
      }
      const cards = page.locator('#stageList .stage:not(.locked)');
      await cards.nth((await cards.count()) - 1).click();
      await page.waitForTimeout(1200);
      return true;
    }
    if (s.overlay) {
      await page.waitForTimeout(200);
      continue;
    }
    if (s.mode !== 'village') {
      await page.waitForTimeout(200);
      continue;
    }
    if (!flags.villageShot) {
      await page.waitForTimeout(1200);
      await shot('village');
      flags.villageShot = true;
    }
    // 목표 칸: NPC 또는 성문(G)
    let target = null;
    if (plan[step] === 'gate') {
      s.map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'G' && !target && s.map[r - 1]?.[c] === '.') target = { c, r }; }));
    } else {
      const want = plan[step];
      const list = s.npcs.filter((n) => n.role === want);
      target = list.length ? list[Math.floor(rng() * list.length)] : null;
      if (!target) { step++; continue; }
    }
    if (!s.player.ready) { await page.waitForTimeout(60); continue; }
    const p = s.player;
    if (Math.abs(target.c - p.c) + Math.abs(target.r - p.r) === 1) {
      await page.keyboard.press(DIRS.find((d) => p.c + d.dc === target.c && p.r + d.dr === target.r).key);
      await page.waitForTimeout(400);
      continue;
    }
    const d = firstStep(s, p, (n) => Math.abs(target.c - n.c) + Math.abs(target.r - n.r) === 1, new Set());
    if (!d) { step++; continue; }
    await page.keyboard.press(d.key);
    await page.waitForTimeout(60);
  }
  return false;
}


/**
 * 퀴즈 하나를 일부러 답하지 않고 시간 초과까지의 실제 시간을 잰다.
 * 히트스톱·슬로 모션 같은 연출이 퀴즈 제한시간을 늘리거나 줄이지 않는지 확인하는 검사.
 * 돌려주는 값: { limit, took } (초). 게임이 프레임당 최대 0.05초만 흘리므로 느린 PC에서는 조금 길어질 수 있다
 */
async function timeOneQuiz(page, s) {
  const t0 = Date.now();
  const already = s.quiz.limit - s.quiz.timeLeft;
  while (Date.now() - t0 < 12000) {
    const now = await snap(page);
    if (!now.quiz || now.quiz.locked || now.result) break;
    await page.waitForTimeout(50);
  }
  return { limit: s.quiz.limit, took: Math.round((already + (Date.now() - t0) / 1000) * 100) / 100 };
}

/**
 * 터치 조작 확인 (마우스 포인터 = 손가락): 마을·전투 어디서든 플레이어 옆 빈 칸 쪽으로
 * 1) D-pad 한 버튼을 누른 채 다른 버튼으로 미끄러뜨리면 방향이 바뀌는지
 * 2) 화면을 밀고 손가락을 대고 있으면 계속 걷는지
 * 몬스터가 다가와 길이 막힐 수 있어서, 문제를 찾으면 글로 돌려주고 없으면 빈 배열
 */
async function checkTouch(page) {
  const problems = [];
  const center = async (dir) => {
    const b = await page.locator(`#dpad [data-dir="${dir}"]`).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const lit = () => page.evaluate(() => [...document.querySelectorAll('#dpad .down-now')].map((b) => b.dataset.dir).join(','));
  const left = await center('left');
  const up = await center('up');
  const before = (await snap(page)).player;
  await page.mouse.move(left.x, left.y);
  await page.mouse.down();
  await page.waitForTimeout(250);
  if ((await lit()) !== 'left') problems.push('D-pad 왼쪽을 눌러도 켜지지 않음');
  await page.mouse.move(up.x, up.y, { steps: 6 });
  await page.waitForTimeout(250);
  if ((await lit()) !== 'up') problems.push('D-pad에서 미끄러뜨려도 방향이 안 바뀜');
  await page.mouse.up();
  if ((await lit()) !== '') problems.push('D-pad에서 손을 떼도 눌린 채로 남음');
  await page.waitForTimeout(250);
  const mid = (await snap(page)).player;
  if (mid.c === before.c && mid.r === before.r) problems.push('D-pad로 움직이지 않음');
  // 스와이프하고 대고 있기: 오른쪽으로 두 칸 이상
  await page.mouse.move(150, 360);
  await page.mouse.down();
  await page.mouse.move(210, 360, { steps: 6 });
  await page.waitForTimeout(500);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = (await snap(page)).player;
  if (after.c - mid.c < 2) problems.push(`스와이프하고 대고 있어도 계속 걷지 않음 (${mid.c} → ${after.c}칸)`);
  await page.waitForTimeout(300);
  if ((await snap(page)).player.c !== after.c) problems.push('스와이프에서 손을 떼도 계속 걸음');
  return problems;
}

/** 스테이지 한 번 플레이. 결과 화면이 뜰 때까지 (또는 시간 초과) */
async function playStage(page, rng, shot, flags) {
  const t0 = Date.now();
  let s = await snap(page);
  const stage = s.stage;
  let lastWave = 0;
  let minHp = Infinity;
  const startHpRatio = Math.round((s.player.hp / s.player.maxHp) * 100) + '%';
  if (!flags.stageShots.has(stage.index)) await shot(`s${stage.index + 1}-wave1`);
  if (GOLDEN) await page.evaluate(() => window.__game.debugGolden());
  const perf = { calls: 0, triangles: 0, geometries: 0 };
  let frames = 0;
  const special = {};
  const hitBy = {};
  let prevSnap = null;
  let prevActs = new Set();
  while (Date.now() - t0 < TIMEOUT) {
    if (frames++ % 20 === 0) {
      const info = await page.evaluate(() => window.__renderInfo());
      for (const key of Object.keys(perf)) perf[key] = Math.max(perf[key], info[key]);
    }
    s = await snap(page);
    minHp = Math.min(minHp, s.player.hp);
    if (s.result) break;
    if (await skipCut(page, s, shot, flags)) continue;
    // M6 몬스터의 특별한 행동(울부짖기·방패·재생 ...)을 세고, 종류마다 한 번 스크린샷
    const acts = new Set(s.goblins.filter((g) => g.act).map((g) => g.kind + ':' + g.act));
    for (const a of acts) {
      if (prevActs.has(a)) continue;
      special[a] = (special[a] ?? 0) + 1;
      if (!flags.teleShots.has(a)) {
        flags.teleShots.add(a);
        await shot('act-' + a.replace(':', '-'));
        // 여러 박자 연출(용의 불덩이 비)은 한 장이 아니라 예고 → 떨어짐 → 뒤까지 이어서
        if (a === 'dragon:meteor') {
          await page.waitForTimeout(700);
          await shot('act-dragon-meteor-2');
          await page.waitForTimeout(700);
          await shot('act-dragon-meteor-3');
        }
      }
    }
    prevActs = acts;
    // 맞았으면: 바로 전 화면에서 플레이어 칸을 빨갛게 칠하던 몬스터가 범인
    if (prevSnap && s.stats.hurt > prevSnap.stats.hurt) {
      const pc = prevSnap.player;
      const who = prevSnap.goblins.filter((g) => g.telegraph.some((t) => t.c === pc.c && t.r === pc.r)).map((g) => g.kind);
      for (const k of who.length ? who : ['?']) hitBy[k] = (hitBy[k] ?? 0) + 1;
    }
    prevSnap = s;
    const tele = s.goblins.find((g) => g.telegraph.length > 1);
    if (tele && !flags.teleShots.has(tele.kind)) {
      flags.teleShots.add(tele.kind);
      await page.waitForTimeout(350);
      await shot('telegraph-' + tele.kind);
    }
    if (s.goblins.some((g) => g.kind === 'golden') && !flags.goldenShot) {
      await page.waitForTimeout(400);
      await shot('golden');
      flags.goldenShot = true;
    }
    if (s.run?.pickups?.length && !flags.bonusShot) {
      await page.waitForTimeout(500);
      await shot('bonus-pickup');
      flags.bonusShot = true;
    }
    if (s.quiz && !flags.quizShot) {
      await shot('first-quiz');
      flags.quizShot = true;
    }
    if (s.quiz?.revive && s.quiz.acceptsInput && !flags.reviveShot) {
      await shot('revive-quiz');
      flags.reviveShot = true;
    }
    if (s.quiz?.phase && !flags.phaseShot && s.quiz.acceptsInput) {
      await shot('boss-phase-quiz');
      flags.phaseShot = true;
    }
    if (s.quiz?.kind === 'tone' && !flags.toneShot && s.quiz.acceptsInput) {
      await shot('tone-quiz');
      flags.toneShot = true;
    }
    // 첫 퀴즈는 스크린샷을 찍었으니, 두 번째 퀴즈부터 한 번만 시간 초과를 잰다
    if (s.quiz && !s.quiz.locked && !s.quiz.phase && flags.quizSeen !== s.quiz.prompt) {
      flags.quizSeen = s.quiz.prompt;
      flags.quizCount++;
      if (flags.quizCount === 2) {
        flags.quizTiming = await timeOneQuiz(page, await snap(page));
        continue;
      }
    }
    // 마무리 일격·쇼크웨이브 장면
    if (s.fx.shockwaves > 0 && !flags.waveShot) {
      await shot('shockwave');
      flags.waveShot = true;
    } else if (s.fx.slowMo && !flags.slowShot) {
      await shot('finisher');
      flags.slowShot = true;
    }
    if (s.wave.index !== lastWave) {
      lastWave = s.wave.index;
      if (!flags.stageShots.has(stage.index) && lastWave === s.wave.total - 1) {
        await page.waitForTimeout(600);
        await shot(`s${stage.index + 1}-wave${lastWave + 1}`);
      }
    }
    const key = decide(s, rng);
    if (key) await page.keyboard.press(key);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  // 엔딩 컷처럼 결과 화면 전에 나오는 컷은 끝까지 넘긴다
  for (let i = 0; i < 12; i++) {
    const c = await snap(page);
    if (!c.cutscene) break;
    await skipCut(page, c, shot, flags);
  }
  await page.waitForTimeout(600);
  const final = await snap(page);
  if (!flags.stageShots.has(stage.index) || final.result !== 'win') {
    await shot(`s${stage.index + 1}-end-${final.result ?? 'timeout'}`);
    if (final.result === 'lose' && !flags.loseShot && (await page.isVisible('#endTip'))) {
      await shot('lose-tip');
      flags.loseShot = true;
    }
    // 결과 화면은 첫 번째와 엔딩
    if (!flags.endSmall || final.ending) await shot.small('end');
    flags.endSmall = true;
  }
  flags.stageShots.add(stage.index);
  return {
    stage: stage.index + 1,
    result: final.result ?? 'timeout',
    seconds: Math.round((Date.now() - t0) / 1000),
    waveReached: `${final.wave.index + 1} / ${final.wave.total}`,
    level: final.player.level,
    kills: final.stats.kills,
    quiz: `${final.stats.correct} / ${final.stats.quiz}`,
    learned: final.stats.learned,
    hurt: final.stats.hurt,
    minHpRatio: Math.round((Math.max(0, minHp) / final.player.maxHp) * 100) + '%',
    startHp: startHpRatio,
    endHp: Math.round((Math.max(0, final.player.hp) / final.player.maxHp) * 100) + '%',
    bonuses: (final.run?.bonuses?.join(' ') || '-') + (final.run && final.run.golden !== 'none' ? ` · 황금 고블린 ${goldenLabel[final.run.golden] ?? final.run.golden}` : ''),
    waves: (final.run?.waves ?? []).map((w) => w.join('+')).join(' / '),
    hitBy: Object.entries(hitBy).map(([k, n]) => `${k}×${n}`).join(' ') || '-',
    special: Object.entries(special).map(([k, n]) => `${k}×${n}`).join(' ') || '-',
    perf,
  };
}

async function playOnce(context, url, run) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shots = [];
  const shot = async (name) => {
    const file = `run${run}-${String(shots.length + 1).padStart(2, '0')}-${name}.png`;
    await page.screenshot({ path: join(OUT, file) });
    shots.push(file);
  };
  /** 주소창 때문에 낮아진 작은 폰 화면(375×640)에서도 찍는다. 화면 밖으로 나간 위쪽 내용이 있으면 오류 */
  const smallShot = async (name) => {
    await page.setViewportSize({ width: 375, height: 640 });
    await page.waitForTimeout(500);
    await shot(name + '-small');
    const clipped = await page.evaluate(() => {
      const ov = [...document.querySelectorAll('.overlay')].find((o) => !o.hidden);
      if (!ov) return null;
      ov.scrollTop = 0;
      const first = [...ov.children].find((c) => !c.hidden && c.getBoundingClientRect().height > 0);
      return first && first.getBoundingClientRect().top < 0 ? ov.id : null;
    });
    if (clipped) errors.push(`작은 화면에서 ${clipped} 위쪽이 잘림 (밀어도 볼 수 없음)`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
  };
  // 첫 판에서만 작은 화면 확인 (장면마다 한 번)
  shot.small = run === 1 ? smallShot : async () => {};

  await page.goto(url);
  await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30000 });
  if (!KEEP_SAVE || run === 1) {
    const level = Number(START_LEVEL ?? LEVEL_GUESS[START_STAGE - 1] ?? 1);
    const stages = Object.fromEntries(STAGES.slice(0, START_STAGE - 1).map((st) => [st.id, { clears: 1, best: 0 }]));
    const review = Object.fromEntries(WORDS.slice(0, REVIEW).map((w) => [w.vi, { step: 0, due: '2000-01-01' }]));
    await page.evaluate(
      ({ level, stages, skip, review }) => {
        try {
          localStorage.clear();
          if (skip) localStorage.setItem('xinchao-3d-v1', JSON.stringify({ answeredQuiz: true, stages, review, profile: { level, exp: 0, gold: 0, runs: 1 } }));
        } catch {}
      },
      { level, stages, skip: START_STAGE > 1, review },
    );
    await page.reload();
    await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30000 });
  }
  if (GALLERY) {
    await page.evaluate(() => window.__game.debugGallery());
    await page.waitForTimeout(1200);
    await shot('gallery');
    await page.evaluate(() => window.__game.togglePixel());
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await page.waitForTimeout(500);
    await shot('gallery-smooth');
    await page.evaluate(() => window.__game.debugZoom(1.5));
    await page.waitForTimeout(900);
    await shot('gallery-zoom');
    await page.evaluate(() => window.__game.debugZoom(1));
    await page.waitForTimeout(600);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    await shot('landscape');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    for (const row of [7, 14]) {
      await page.evaluate((r) => window.__game.debugVillage(r), row);
      await page.waitForTimeout(2500);
      await shot('village-full-r' + row);
    }
    await page.close();
    return { run, rows: [], errors, shots };
  }
  const before = (await snap(page)).profile;
  const tWall = Date.now(); // 게임이 센 시간과 같은 구간을 재는 실제 시간
  const webgl = !(await page.isVisible('#err'));
  await shot('start');
  await shot.small('start');
  if (!webgl) {
    await page.close();
    return { run, rows: [{ result: 'webgl-error' }], errors, shots };
  }
  const rng = seeded(1234 + run);
  const flags = { quizSeen: null, quizCount: 0, quizTiming: null, waveShot: false, slowShot: false, quizShot: false, toneShot: false, stageShots: new Set(), cutShots: new Set(), shopShots: new Set(), teleShots: new Set() };
  await page.click('#btnStart');
  await page.waitForTimeout(600);
  // 1스테이지를 깬 저장이면 마을에서 시작 → 성문으로 나가 열린 마지막 스테이지로
  if ((await snap(page)).mode === 'village') await villageRoutine(page, rng, shot, flags);
  await page.waitForTimeout(600);

  if (run === 1 && (await page.isVisible('#btnSettings'))) {
    await page.click('#btnSettings');
    await page.waitForTimeout(300);
    await shot('settings');
    await shot.small('settings');
    // 개발용 연출 스위치: 평소에는 숨어 있고, 버전 글자를 5번 누르면 열린다
    if (await page.isVisible('#btnFxMenu')) errors.push('연출 스위치 버튼이 처음부터 보임');
    // 3초 안에 5번: 느린 PC에서는 클릭 5번이 3초를 넘길 수 있어 한 번에 누른다
    await page.$eval('#setVersion', (v) => { for (let i = 0; i < 5; i++) v.click(); });
    await page.click('#btnFxMenu');
    await page.click('#btnFxNone');
    await page.waitForTimeout(200);
    if ((await snap(page)).fx.off.length === 0) errors.push('전부 끄기가 동작하지 않음');
    await page.click('#fxList .fxsw[data-fx="shake"]');
    await shot('fx-menu');
    await shot.small('fx-menu');
    await page.click('#btnFxAll');
    if ((await snap(page)).fx.off.length !== 0) errors.push('전부 켜기가 동작하지 않음');
    await page.click('#btnFxClose');
    // 몬스터가 다가오기 전에 터치 조작 확인 (1스테이지 시작 위치는 좌우가 비어 있음)
    if (START_STAGE === 1) errors.push(...(await checkTouch(page)));
  }
  // 프레임 측정 (2초)
  const fps = await page.evaluate(
    () => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); }),
  );
  const gpu = await page.evaluate(() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch { return '?'; }
  });

  const rows = [];
  const tStart = Date.now();
  for (let n = 0; n < (CAMPAIGN ? MAX_PLAYS : 1); n++) {
    const row = await playStage(page, rng, shot, flags);
    rows.push(row);
    console.log(`  스테이지 ${row.stage}: ${label[row.result] ?? row.result}, ${row.seconds}초, 웨이브 ${row.waveReached}, Lv ${row.level}, 맞음 ${row.hurt}회`);
    if (!CAMPAIGN || row.result === 'timeout') break;
    if (row.result === 'win' && row.stage === STAGES.length) break;
    // 이겼고 HP가 넉넉하면 마을에 들르지 않고 다음 스테이지로 (HP가 이어짐)
    const fin = await snap(page);
    if (HUMAN) await page.waitForTimeout(3000); // 결과 화면을 본다
    const bigText = await page.textContent('#btnRetry');
    if (row.result === 'win' && !bigText.includes('마을') && fin.player.hp / fin.player.maxHp >= CONTINUE_HP) {
      await page.click('#btnRetry');
      await page.waitForTimeout(1200);
      continue;
    }
    // 아니면 마을에 들러 쉬고(HP 가득) 장을 보고 성문으로 (졌으면 큰 버튼이 "마을에서 쉬고 다시")
    if (bigText.includes('마을')) await page.click('#btnRetry');
    else await page.click('#btnMenu');
    await page.waitForTimeout(600);
    if (!(await villageRoutine(page, rng, shot, flags))) {
      console.log('  마을에서 성문으로 나가지 못함');
      break;
    }
  }
  const totalSeconds = Math.round((Date.now() - tStart) / 1000);
  if (await page.isVisible('#btnBook2')) {
    await page.click('#btnBook2');
    await page.waitForTimeout(300);
    await page.click('#tabDex');
    await shot('book-dex');
    await shot.small('book');
    await page.click('#tabWrong');
    await shot('book-wrong');
    await page.click('#btnBookClose');
  }
  if (CAMPAIGN && (await page.isVisible('#btnRetry'))) {
    await page.click('#btnRetry');
    await page.waitForTimeout(1500);
    for (let i = 0; i < 20 && (await snap(page)).cutscene; i++) await skipCut(page, await snap(page), shot, flags);
    await page.waitForTimeout(1500);
    await shot('village-after');
  }
  const wallSeconds = Math.round((Date.now() - tWall) / 1000);
  const final = await snap(page);
  await page.close();
  if (flags.quizTiming && Math.abs(flags.quizTiming.took - flags.quizTiming.limit) > 0.8)
    errors.push(`퀴즈 시간 초과가 제한시간과 다름: 제한 ${flags.quizTiming.limit}초, 실제 ${flags.quizTiming.took}초`);
  // 게임이 센 "논 시간"은 봇이 잰 실제 시간과 비슷해야 한다 (마을·컷 포함)
  // 같은 구간(첫 화면 ~ 끝)을 잰 실제 시간과 비교. 설정 창·내려 둔 시간은 게임이 안 세므로 게임 쪽이 더 길면 문제
  if (final.profile.seconds - before.seconds > wallSeconds + 10) errors.push(`게임이 센 플레이 시간 ${final.profile.seconds - before.seconds}초가 실제 ${wallSeconds}초보다 훨씬 김`);
  return { run, rows, quizTiming: flags.quizTiming, totalSeconds, profileBefore: before, profileAfter: final.profile, fps, gpu, errors, shots };
}

const goldenLabel = { planned: '안 나옴', out: '남아 있음', caught: '잡음', escaped: '도망감' };
const label = { win: '클리어', lose: '쓰러짐', timeout: '시간 초과', 'webgl-error': 'WebGL 오류' };
const server = await createServer({ logLevel: 'error', server: { port: 5199, strictPort: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const results = [];
try {
  for (let i = 1; i <= RUNS; i++) {
    console.log(`플레이 ${i}/${RUNS} ...`);
    const r = await playOnce(context, url, i);
    console.log(`  → ${r.rows.length}번 플레이, ${r.totalSeconds ?? '-'}초, 오류 ${r.errors.length}개`);
    results.push(r);
  }
} finally {
  await browser.close();
  await server.close();
}

const allRows = results.flatMap((r) => r.rows.map((row) => ({ run: r.run, ...row })));
const md = [
  `# 자동 플레이 점검 ${stamp}`,
  '',
  `봇 설정: 퀴즈 오답률 ${WRONG_RATE * 100}%, 예고 피하는 확률 ${DODGE * 100}%, 한 판 최대 ${TIMEOUT / 1000}초, ${RUNS}번` +
    `${START_STAGE > 1 ? `, ${START_STAGE}스테이지부터` : ''}${CAMPAIGN ? ', 캠페인(이기면 다음 스테이지)' : ''}${NO_SHOP ? ', 상점 안 감' : ''}${KEEP_SAVE ? ', 저장 이어서' : ''}`,
  '',
  '| 회차 | 스테이지 | 결과 | 시간(초) | 웨이브 | 레벨 | 처치 | 퀴즈 정답 | 새 단어 | 맞은 횟수 | 시작 HP | 최저 HP | 끝 HP | 판 보너스 | 최대 드로우콜 | 최대 삼각형 | 최대 도형 수 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...allRows.map((r) => `| ${r.run} | ${r.stage ?? '-'} | ${label[r.result] ?? r.result} | ${r.seconds ?? '-'} | ${r.waveReached ?? '-'} | ${r.level ?? '-'} | ${r.kills ?? '-'} | ${r.quiz ?? '-'} | ${r.learned ?? '-'} | ${r.hurt ?? '-'} | ${r.startHp ?? '-'} | ${r.minHpRatio ?? '-'} | ${r.endHp ?? '-'} | ${r.bonuses ?? '-'} | ${r.perf?.calls ?? '-'} | ${r.perf?.triangles ?? '-'} | ${r.perf?.geometries ?? '-'} |`),
  '',
  '## 이번 판의 웨이브 구성 (판마다 섞임)',
  ...allRows.filter((r) => r.waves).map((r) => `- 회차 ${r.run} 스테이지 ${r.stage}: ${r.waves}`),
  '',
  '## 맞은 공격 (바로 전 화면에서 플레이어 칸을 빨갛게 칠하던 몬스터, ?는 알 수 없음)',
  ...allRows.filter((r) => r.hitBy && r.hitBy !== '-').map((r) => `- 회차 ${r.run} 스테이지 ${r.stage}: ${r.hitBy}`),
  '',
  '## 몬스터의 특별한 행동 (M6: 울부짖기·방패·재생 ... 횟수)',
  ...allRows.filter((r) => r.special && r.special !== '-').map((r) => `- 회차 ${r.run} 스테이지 ${r.stage}: ${r.special}`),
  '',
  '## 회차별',
  ...results.map((r) => `- 회차 ${r.run}: 플레이 ${r.rows.length}번, 총 ${r.totalSeconds ?? '-'}초, FPS ${r.fps ?? '-'}, 오류 ${r.errors.length}` +
    (r.profileAfter ? `, 게임이 센 플레이 시간 ${r.profileAfter.seconds - r.profileBefore.seconds}초` : '') +
    (r.quizTiming ? `, 퀴즈 시간 초과 실측 ${r.quizTiming.took}초 (제한 ${r.quizTiming.limit}초)` : '') +
    (r.profileBefore && r.profileAfter ? ` · Lv ${r.profileBefore.level}→${r.profileAfter.level}, 골드 ${r.profileBefore.gold}→${r.profileAfter.gold}, 도감 ${r.profileBefore.collected}→${r.profileAfter.collected}, 클리어 ${r.profileAfter.clears}` : '')),
  '',
  'FPS는 이 PC 기준. 화면 주사율(보통 60)이 상한이다. headless는 소프트웨어 렌더링(SwiftShader)이라 실제 GPU보다 느리다. 실제 GPU로 재려면 --headed.',
  '',
  `렌더러: ${[...new Set(results.map((r) => r.gpu).filter(Boolean))].join(' / ') || '-'}`,
  '',
  '## 오류',
  ...(results.some((r) => r.errors.length) ? results.flatMap((r) => r.errors.map((e) => `- 회차 ${r.run}: ${e}`)) : ['없음']),
  '',
  '## 스크린샷',
  ...results.flatMap((r) => r.shots.map((f) => `- ${f}`)),
  '',
].join('\n');
writeFileSync(join(OUT, 'report.md'), md);
writeFileSync(join(OUT, 'report.json'), JSON.stringify({ stamp, wrongRate: WRONG_RATE, dodge: DODGE, results }, null, 2));
console.log(`\n리포트: ${join(OUT, 'report.md')}`);
process.exit(results.some((r) => r.errors.length || r.rows.some((x) => x.result === 'webgl-error')) ? 1 : 0);
