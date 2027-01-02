/**
 * 심부름 점검: village.json의 심부름을 하나도 빠짐없이, 부탁받기 → (전하기 / 찾아 오기 / 길 듣고 찾기) → 보상까지 직접 해 본다.
 * 중간에 일부러 한 번씩 틀려서 손해가 없는지도 보고, 가장 작은 폰(320×568)에서 대화 글이 넘치지 않는지 잰다.
 *   npm run errands            전부 (1분 안쪽)
 *   npm run errands -- ko      한국어 배우기로 전부
 *   npm run errands -- cafe    카페 일손 돕기만
 *   npm run errands -- candy   하나만. 스크린샷은 playtest-output/errand-*.png
 */
import { skipWho } from './page.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { DIRS } from './bot.mjs';

const json = (f) => JSON.parse(readFileSync(new URL('../src/data/' + f, import.meta.url), 'utf8'));
const STAGES = json('stages.json');
const KO = process.argv.includes('ko'); // 한국어 배우기(베트남인 캐릭터)로
const only = process.argv.slice(2).filter((x) => x !== 'ko');
const todo = json('village.json').errands.filter((e) => !only.length || only.includes(e.id));
mkdirSync('playtest-output', { recursive: true });

const server = await createServer({ logLevel: 'error', server: { port: 5197, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const problems = [];

async function run(page, e) {
  const t0 = Date.now();
  const snap = () => page.evaluate(() => window.__game.debugSnapshot());
  const need = (ok, what) => {
    if (!ok) throw new Error(what);
  };
  /** 그 칸의 빈 옆 칸으로 옮겨 놓고, 그쪽으로 한 걸음 (먼 길이 이어져 있는지는 단위 테스트가 본다) */
  const stepTo = async (to) => {
    const s = await snap();
    const taken = (c, r) => s.npcs.some((n) => n.c === c && n.r === r) || (s.phrase?.pieces ?? []).some((x) => x.c === c && x.r === r) || s.run.pickups.some((x) => x.c === c && x.r === r);
    const d = DIRS.find((k) => s.map[to.r - k.dr]?.[to.c - k.dc] === '.' && !taken(to.c - k.dc, to.r - k.dr));
    need(d, `${to.c},${to.r} 옆에 설 곳이 없음`);
    await page.evaluate(([c, r]) => window.__game.debugWarp(c, r), [to.c - d.dc, to.r - d.dr]);
    await page.waitForFunction(() => window.__game.debugSnapshot().player.ready);
    await page.keyboard.press(d.key);
    await page.waitForTimeout(250);
  };
  const fits = async (what) => {
    const bad = await page.evaluate(() => {
      const box = document.getElementById('talk').getBoundingClientRect();
      const cut = [...document.querySelectorAll('#talk button')].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).length;
      return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight || cut > 0;
    });
    if (bad) problems.push(`${e.id}: ${what} 대화 글이 넘침`);
  };
  /** 그 사람에게 말을 건다. answer: true 맞히기, false 틀리기, null 듣기만 */
  const talk = async (id, answer, what) => {
    if ((await snap()).dialog.open) await page.evaluate(() => window.__game.dialog.reset());
    const npc = (await snap()).npcs.find((n) => n.id === id);
    need(npc, `${id}이(가) 마을에 없음`);
    await stepTo(npc);
    await fits(what);
    const s = await snap();
    if (answer === null) return;
    need(s.dialog.asking && s.dialog.answer !== null, `${what}: 묻지 않음`);
    await page.waitForTimeout(300); // 질문이 뜨고 0.25초 동안은 실수로 눌린 것으로 보고 답을 받지 않는다
    await page.keyboard.press((s.dialog.answer === 0) === answer ? 'ArrowLeft' : 'ArrowRight');
    need(!(await snap()).dialog.asking, `${what}: 답을 눌렀는데 받지 않음`);
    await page.waitForTimeout(850);
    await fits(what + ' 답 뒤');
  };
  const stepIs = async (n, what) => need((await snap()).errand?.step === n, `${what} 뒤 단계가 ${n}이 아님 (${(await snap()).errand?.step})`);
  try {
    await page.evaluate(
      async ({ id, stages }) => {
        const g = window.__game;
        const { words } = await import(location.pathname + 'src/core/CourseData.ts');
        g.debugStart(stages.length - 1, { answeredQuiz: true, sound: false, music: false, seen: ['village', 'bonus'], villageBuilt: 99, stages: Object.fromEntries(stages.map((s) => [s, { clears: 1, best: 9, stars: 1 }])), dex: Object.fromEntries(words.map((w) => [w.vi, { right: 3, wrong: 0, first: 1 }])) });
        const d = new Date();
        g.save.errand = { day: [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'), id, step: 0 };
        g.enterVillage();
      },
      { id: e.id, stages: STAGES.map((s) => s.id) },
    );
    await page.waitForTimeout(300);
    await talk(e.from, null, '부탁');
    await stepIs(1, '부탁');
    await page.screenshot({ path: `playtest-output/errand-${e.id}.png` });
    if (e.tell) {
      await talk(e.to, false, '전하기(틀림)');
      await stepIs(1, '틀리게 전한');
      await talk(e.to, true, '전하기');
    } else {
      if (e.find) {
        // 그 스테이지로 가서, 구역을 비운 셈 치고 물건이 떨어질 때까지 (싸움은 playtest가 본다)
        await page.evaluate((i) => window.__game.play(i), STAGES.findIndex((s) => s.id === e.find.stage) + (KO ? 1 : 0));
        for (let i = 0; i < 60 && !(await snap()).phrase; i++) {
          const bonus = (await snap()).run.pickups[0]; // 보너스를 먼저 골라야 물건이 떨어진다
          if (bonus) await stepTo(bonus);
          await page.evaluate(() => {
            const g = window.__game;
            g.goblins.forEach((x) => x.dispose());
            g.goblins = [];
          });
          await page.waitForTimeout(150);
        }
      }
      const spots = (await snap()).phrase?.pieces;
      need(spots?.length >= 2, '찾을 곳이 나오지 않음');
      await stepTo(spots[1]);
      await stepIs(1, '엉뚱한 곳을 밟은').catch(async (x) => {
        if (!e.find) throw x; // 들판에서는 errand가 null로 보인다
      });
      need((await snap()).phrase?.got === 0, '엉뚱한 곳이 맞은 것으로 됨');
      await stepTo(spots[0]);
      await page.waitForFunction(() => window.__game.save.errand.step === 2);
      if (e.find) await page.evaluate(() => window.__game.enterVillage());
    }
    await stepIs(2, '다 한');
    await talk(e.from, false, '돌아오기(틀림)');
    await stepIs(2, '틀리게 답한');
    const gold = (await snap()).profile.gold;
    await talk(e.from, true, '돌아오기');
    await stepIs(3, '돌아온');
    need((await snap()).profile.gold > gold, '보상 골드가 없음');
    console.log(`  ${e.id}: 끝까지 됨 (${Math.round((Date.now() - t0) / 1000)}초)`);
  } catch (x) {
    problems.push(`${e.id}: ${x.message.split('\n')[0]}`);
    console.log('  ' + problems.at(-1));
    await page.screenshot({ path: `playtest-output/errand-${e.id}-fail.png` }).catch(() => {});
  }
}

/** 카페 일손 돕기: 수락 → 한 번 틀리게 건네기 → 주문 세 번 → 보상 */
async function runCafe(page) {
  const t0 = Date.now();
  const snap = () => page.evaluate(() => window.__game.debugSnapshot());
  const need = (ok, what) => {
    if (!ok) throw new Error(what);
  };
  const bump = async (to) => {
    const s = await snap();
    const d = DIRS.find((k) => s.map[to.r - k.dr]?.[to.c - k.dc] === '.' && !s.npcs.some((n) => n.c === to.c - k.dc && n.r === to.r - k.dr));
    await page.evaluate(([c, r]) => window.__game.debugWarp(c, r), [to.c - d.dc, to.r - d.dr]);
    await page.waitForFunction(() => window.__game.debugSnapshot().player.ready);
    await page.keyboard.press(d.key);
    await page.waitForTimeout(200);
  };
  const shut = async () => {
    for (let i = 0; i < 4 && (await snap()).dialog.open; i++) {
      await page.waitForTimeout(300);
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(80);
    }
  };
  try {
    await page.evaluate(async (ids) => {
      const g = window.__game;
      const { words } = await import(location.pathname + 'src/core/CourseData.ts');
      g.debugStart(3, { answeredQuiz: true, sound: false, music: false, seen: ['village', 'bonus'], villageBuilt: 99, stages: Object.fromEntries(ids.map((s) => [s, { clears: 1, best: 9, stars: 1 }])), dex: Object.fromEntries(words.slice(0, 40).map((w) => [w.vi, { right: 3, wrong: 0, first: 1 }])) });
      const d = new Date();
      g.save.errand = { day: [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'), id: 'banhmi', step: 3 };
      g.enterVillage();
    }, STAGES.slice(0, 3).map((s) => s.id));
    await page.waitForTimeout(300);
    let s = await snap();
    const host = s.npcs.find((n) => n.id === 'barista');
    need(s.cafe.ready && host, '카페를 도울 수 없음');
    await bump(host);
    s = await snap();
    await page.waitForTimeout(300);
    await page.keyboard.press(s.dialog.answer === 0 ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForFunction(() => window.__game.debugSnapshot().cafe.order);
    await shut();
    const first = (await snap()).cafe.order;
    await bump((await snap()).cafe.stands[first.findIndex((n) => !n)]); // 주문에 없는 음료
    await bump(host);
    need((await snap()).cafe.order.join() === first.join(), '틀리게 건넸는데 넘어감');
    need((await snap()).profile.gold === 0, '틀렸는데 골드를 받음');
    await shut();
    for (let n = 0; n < 3; n++) {
      s = await snap();
      for (const [i, cups] of s.cafe.order.entries()) for (let k = 0; k < cups; k++) await bump(s.cafe.stands[i]);
      need((await snap()).cafe.tray.join() === s.cafe.order.join(), '담은 잔 수가 다름');
      await bump(host);
      await shut();
    }
    s = await snap();
    need(!s.cafe.order && !s.cafe.ready, '끝났는데 또 도울 수 있음');
    need(s.profile.gold === 15000, `보상이 ${s.profile.gold}`);
    console.log(`  카페 일손: 끝까지 됨 (${Math.round((Date.now() - t0) / 1000)}초)`);
  } catch (x) {
    problems.push(`카페 일손: ${x.message.split('\n')[0]}`);
    await page.screenshot({ path: 'playtest-output/errand-cafe-fail.png' }).catch(() => {});
  }
}

const queue = [...todo];
const cafeToo = !only.length || only.includes('cafe');
await Promise.all(
  [0, 1, 2].map(async (lane) => {
    const page = await skipWho(await browser.newPage({ viewport: { width: 320, height: 568 } }));
    page.setDefaultTimeout(15000);
    page.on('pageerror', (x) => problems.push(`오류 ${x.message}`));
    await page.goto(url);
    if (KO) {
      await page.evaluate(() => {
        localStorage.setItem('xinchao-course', 'ko');
        localStorage.setItem('xinchao-3d-ko1', '{"readsHangul":false}');
      });
      await page.reload();
    }
    page.on('console', (m) => /번역 없음/.test(m.text()) && problems.push(m.text()));
    await page.waitForFunction(() => window.__game);
    if (lane === 0 && cafeToo) await runCafe(page);
    while (queue.length) await run(page, queue.shift()); // 저장은 심부름마다 처음부터 다시 정한다
  }),
);
await browser.close();
await server.close();
console.log(problems.length ? problems.map((p) => '- ' + p).join('\n') : `심부름 ${todo.length}개${cafeToo ? '와 카페 일손' : ''} 모두 문제 없음`);
process.exit(problems.length ? 1 : 0);
