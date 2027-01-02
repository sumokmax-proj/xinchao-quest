/**
 * 메뉴 돌아다니기 점검 (npm run tour). 설정·캐릭터·한글 표를 중간에 마구 바꾸는 사람을 흉내 낸다.
 * 마구 누르기(fuzz)와 다른 점: 진짜 화면에서 진짜 위치를 누르고, 새로고침·화면 크기·탭 내리기까지 한다.
 *   node scripts/tour.mjs --runs 6 --seed 1 --steps 120
 * 약속: 오류 0 · 멈춘 채 나갈 단추가 없는 화면 없음 · 단추가 화면 밖에 없음 · 베트남어 화면에 번역 안 된 한국어 없음 · 새로고침해도 진행이 그대로
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { seeded } from './bot.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => Number(args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : def);
const RUNS = opt('runs', 6);
const SEED = opt('seed', 1);
const STEPS = opt('steps', 120);
const SIZES = [[320, 568], [360, 740], [390, 844], [430, 932]];
const IDS = ['meadow', 'bamboo', 'river', 'market'];

/** 지금 손가락으로 누를 수 있는 것과 어긴 약속 (페이지 안에서 실행) */
function look() {
  const g = window.__game;
  const s = g.debugSnapshot();
  const bad = [];
  const spots = [];
  for (const e of document.querySelectorAll('button, select, textarea, input, [role=button]')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || e.disabled || getComputedStyle(e).visibility === 'hidden') continue;
    const name = e.id || e.getAttribute('data-dir') || e.textContent.trim().slice(0, 16) || e.className;
    const scroller = e.closest('.list, .panel, .overlay, .sbody, .tabs');
    if (!scroller && (r.left < -1 || r.right > innerWidth + 1)) bad.push('단추가 화면 밖: ' + name);
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
    const top = document.elementFromPoint(x, y);
    if (top && (top === e || e.contains(top))) spots.push({ x, y, name, dir: !!e.dataset.dir });
  }
  const open = [...document.querySelectorAll('.overlay')].filter((o) => !o.hidden && o.getClientRects().length).map((o) => o.id);
  if (!spots.length && !s.cutscene) bad.push('누를 것이 하나도 없음: ' + (open.join(',') || s.mode));
  if (open.length && !spots.some((b) => !b.dir) && !s.cutscene) bad.push('창이 떴는데 나갈 단추가 없음: ' + open.join(','));
  if (g.paused && !open.length) bad.push('창이 없는데 멈춰 있음');
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('화면이 옆으로 넘침');
  if (document.documentElement.dataset.course === 'ko') {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      if (!/[가-힣]/.test(n.nodeValue) || !p?.getClientRects().length || p.closest('script,style,[data-keep],[lang=ko],.toast,.tbadge')) continue; // 알림·보상에는 배우는 말이 섞여 나온다
      bad.push(`lang=ko가 아닌 한국어: "${n.nodeValue.trim().slice(0, 30)}" (${p.className || p.parentElement?.className || p.tagName})`);
    }
  }
  return { bad, spots, open, save: JSON.stringify({ lv: g.settings.profile.level, gold: g.settings.profile.gold, dex: Object.keys(g.settings.dex).length, st: Object.keys(g.settings.stages).length }), mode: s.mode, quiz: !!s.quiz };
}

const server = await createServer({ logLevel: 'error', server: { port: 5196, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const found = new Map();
const seenOpen = new Set();
mkdirSync('playtest-output', { recursive: true });

for (let run = 0; run < RUNS; run++) {
  const rng = seeded((SEED + run) * 7919);
  for (let i = 0; i < 5; i++) rng(); // 비슷한 씨앗은 처음 몇 개가 거의 같다
  const some = (l) => l[Math.floor(rng() * l.length)];
  const [width, height] = some(SIZES);
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true })).newPage();
  const log = [];
  const report = async (what) => {
    if (found.has(what)) return void found.get(what).n++;
    found.set(what, { n: 1, where: `씨앗 ${SEED + run}, ${width}px · ${log.slice(-7).join(' > ')}` });
    await page.screenshot({ path: `playtest-output/tour-${found.size}.png` }).catch(() => {});
  };
  page.on('pageerror', (e) => void report('예외: ' + e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && /번역 없음|Error|error/.test(m.text()) && !/ERR_|GL Driver/.test(m.text()) && void report('콘솔: ' + m.text().slice(0, 120)));
  page.on('dialog', (d) => void d.accept());
  await page.goto(url);
  const course = some(['vi', 'ko', null]);
  const stages = Object.fromEntries(IDS.slice(0, Math.floor(rng() * 5)).map((id) => [id, { clears: 1, best: 60, stars: 2 }]));
  await page.evaluate(([course, stages]) => {
    const n = Object.keys(stages).length;
    const save = JSON.stringify({ stages, seen: n ? ['village'] : [], profile: { level: 1 + n * 2, exp: 0, gold: n * 40000, runs: n } });
    if (course) localStorage.setItem('xinchao-course', course);
    if (course && n) localStorage.setItem(course === 'ko' ? 'xinchao-3d-ko1' : 'xinchao-3d-v1', save);
  }, [course, stages]);
  const load = async () => {
    await page.reload();
    await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 30000 });
  };
  await load();
  log.push(`시작 ${course ?? '안 고름'} 깬 것 ${Object.keys(stages).length}`);
  for (let i = 0; i < STEPS; i++) {
    let v;
    try {
      await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 15000 });
      v = await page.evaluate(look);
    } catch {
      await page.waitForTimeout(500); // 마침 새로고침하는 중
      continue;
    }
    v.open.forEach((o) => seenOpen.add(o));
    for (const b of v.bad) {
      await page.waitForTimeout(700); // 바뀌는 중일 수 있으니 한 번 더 본다
      if ((await page.evaluate(look).catch(() => null))?.bad.includes(b)) await report(b);
    }
    const r = rng();
    if (r < 0.03) {
      log.push('새로고침');
      await page.waitForTimeout(1200); // 방금 답했으면 보상이 들어올 때까지
      const before = (await page.evaluate(look)).save;
      await load();
      const after = (await page.evaluate(look)).save;
      if (before !== after) await report(`새로고침하니 진행이 달라짐: ${before} → ${after}`);
    } else if (r < 0.05) {
      log.push('화면 크기');
      const [w, h] = some([...SIZES, [740, 360]]);
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(200);
      if (w > h) await page.setViewportSize({ width, height });
    } else if (r < 0.07) {
      log.push('Escape');
      await page.keyboard.press('Escape');
    } else if (r < 0.09 && !v.open.length) {
      log.push('설정');
      await page.evaluate(() => document.getElementById('btnSettings').click());
    } else if (v.mode === 'village' && !v.open.length && rng() < 0.3) {
      // 가게까지 걸어가는 데 너무 오래 걸리므로 주인 앞으로 데려다 놓고 말을 건다
      log.push('가게');
      await page.evaluate((i) => {
        const g = window.__game;
        const list = g.debugSnapshot().npcs.filter((n) => g.grid.tileAt(n.c, n.r + 1) === '.');
        const n = list[i % list.length];
        if (!n) return;
        g.player.warp({ c: n.c, r: n.r + 1 });
        g.press('up');
        setTimeout(() => g.release('up'), 250);
      }, Math.floor(rng() * 20));
      await page.waitForTimeout(500);
    } else if (v.spots.length) {
      const menu = v.spots.filter((b) => !b.dir);
      const exit = menu.filter((m) => /Close|btnStart|btnRetry/.test(m.name)); // 한 창에서만 헤매지 않게
      const b = exit.length && rng() < 0.3 ? some(exit) : some(menu.length && (v.open.length || rng() < 0.3) ? menu : v.spots);
      log.push(b.name);
      if (b.dir) {
        await page.keyboard.down({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[b.name] ?? 'ArrowUp');
        await page.waitForTimeout(200 + rng() * 700);
        for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) await page.keyboard.up(k).catch(() => {});
      } else await page.mouse.click(b.x, b.y).catch(() => {});
    }
    await page.waitForTimeout(80);
  }
  console.log(`  ${SEED + run}: ${width}px, 끝 화면 ${(await page.evaluate(look).catch(() => ({ open: ['?'] }))).open.join(',') || '게임'}`);
  await page.context().close();
}
console.log('들른 창:', [...seenOpen].join(' '));
for (const [what, { n, where }] of found) console.log(`✗ ${what} (${n}번)\n    ${where}`);
if (!found.size) console.log('어긴 약속 없음');
await browser.close();
await server.close();
process.exit(found.size ? 1 : 0);
