/** 오프라인 점검 (npm run offline): 빌드한 게임을 한 번 연 뒤, 인터넷을 끊고 다시 열어도 시작되는지 본다. 먼저 npm run build */
import { skipWho } from './page.mjs';
import { mkdirSync, readdirSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright';
mkdirSync('playtest-output', { recursive: true });
const server = await preview({ logLevel: 'error', preview: { port: 5198 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: [] });
const page = await skipWho(await context.newPage());
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ready = () => page.waitForFunction(() => document.querySelector('canvas') && !document.getElementById('startOv').hidden, null, { timeout: 15000 });
let bad = '';
try {
  await page.goto(url);
  await ready();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(8000); // 모델·글꼴을 담을 시간
  const kept = await page.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).map((r) => r.url.replace(/^.*\/(?=[^/]+\/[^/]*$)/, ''))]))));
  for (const [k, v] of Object.entries(kept)) console.log(`${k}: ${v.length}개`);
  const models = readdirSync('public/models').filter((f) => f.endsWith('.glb'));
  const lost = models.filter((f) => !Object.values(kept).flat().some((u) => u.endsWith(f)));
  if (lost.length) throw new Error('담기지 않은 모델: ' + lost.join(', '));
  await context.setOffline(true);
  await server.close(); // 서버까지 끈다
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  await page.reload();
  await ready();
  const font = await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Jua')));
  await page.click('#btnStart');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'playtest-output/offline.png' });
  const started = await page.evaluate(() => document.getElementById('startOv').hidden);
  failed.splice(0, failed.length, ...failed.filter((u) => !u.includes('fonts.gstatic'))); // 글꼴 조각은 만난 글자만 담긴다 (없으면 기본 글꼴)
  console.log(`끊긴 채 다시 열기: 됨 · 시작 ${started ? '됨' : '안 됨'} · 글꼴 ${font ? '있음' : '없음'} · 못 받은 것 ${failed.length}개`, failed.slice(0, 5).join(' '));
  if (!started || failed.length) bad = '오프라인에서 모자란 것이 있음';
} catch (e) {
  bad = e.message.split('\n')[0];
}
if (errors.length) bad ||= '오류: ' + errors[0];
if (bad) console.log('화면:', await page.evaluate(() => document.body?.innerText.slice(0, 200)).catch((x) => x.message));
console.log(bad || '오프라인 문제 없음');
await browser.close();
process.exit(bad ? 1 : 0);
