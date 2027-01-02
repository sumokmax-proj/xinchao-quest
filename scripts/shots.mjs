/** 구역 첫 화면을 나란히 찍는다: node scripts/shots.mjs --stage 1,2,3 [--wait 2.2] [--row 5]  → playtest-output/zones-<번호>.png (구역 1·2·3, 그리기 횟수도 출력) */
import { skipWho } from './page.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d);
const STAGES = JSON.parse(readFileSync('src/data/stages.json', 'utf8'));
const WAIT = Number(opt('wait', 2.2));
const list = opt('stage', 'all') === 'all' ? STAGES.map((_, i) => i) : opt('stage').split(',').map((n) => Number(n) - 1);
mkdirSync('playtest-output', { recursive: true });
const server = await createServer({ logLevel: 'error', server: { port: 5197, strictPort: false, hmr: false } });
await server.listen();
const browser = await chromium.launch();
const page = await skipWho(await browser.newPage({ viewport: { width: 390, height: 844 } }));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.__game !== undefined);
const tiles = [];
for (const i of list) {
  const map = JSON.parse(readFileSync(`src/data/maps/${STAGES[i].map}.json`, 'utf8'));
  const info = [];
  await page.evaluate(([stage, ids]) => window.__game.debugStart(stage, { answeredQuiz: true, sound: false, music: false, seen: ['village', 'bonus'], stages: Object.fromEntries(ids.map((id) => [id, { clears: 1, best: 0, stars: 1 }])), profile: { ...window.__game.settings.profile, level: 30, runs: 1 } }), [i, STAGES.slice(0, i).map((s) => s.id)]);
  for (const z of map.zones ?? [{ minR: 0, maxR: map.rows.length - 1 }]) {
    // 구역 아래쪽에서 3칸 들어간 곳 (--row로 바꿈)의 첫 빈 칸
    const r0 = Math.min(z.maxR, map.rows.length - 2) - Number(opt('row', 3));
    let at = null;
    for (let d = 0; d < 6 && !at; d++) for (const r of [r0 - d, r0 + d]) { const c = [5, 4, 6, 3, 7, 2, 8, 1, 9].find((x) => map.rows[r]?.[x] === '.'); if (c !== undefined) { at = { c, r }; break; } }
    await page.evaluate((p) => window.__game.debugWarp(p.c, p.r), at);
    await page.waitForTimeout(WAIT * 1000);
    tiles.push((await page.screenshot()).toString('base64'));
    info.push(await page.evaluate(() => window.__renderInfo()));
  }
  console.log(`${i + 1} ${STAGES[i].name}: ` + info.map((x) => `그리기 ${x.calls} · 삼각형 ${x.triangles}`).join(' / '));
}
const w = 220;
await page.close();
const sheet = await browser.newPage({ viewport: { width: w * Math.min(9, tiles.length), height: 100 } });
await sheet.setContent(`<body style="margin:0;line-height:0">${tiles.map((t) => `<img width=${w} src="data:image/png;base64,${t}">`).join('')}`);
const out = `playtest-output/zones-${list.map((i) => i + 1).join('_')}.png`;
writeFileSync(out, await sheet.screenshot({ fullPage: true }));
console.log(out, errors.length ? '오류: ' + [...new Set(errors)].join('\n') : '오류 0');
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
