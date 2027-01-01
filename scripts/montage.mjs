/** 스크린샷 여러 장을 한 장으로 나란히 (구역끼리 모양이 다른지 보기). node scripts/montage.mjs out.png a.png b.png ... */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [out, ...files] = process.argv.slice(2);
const w = Number(process.env.W ?? 260);
const per = Number(process.env.PER ?? 7);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Math.min(per, files.length) * w, height: 100 } });
await p.setContent(`<body style="margin:0;line-height:0;background:#000">${files.map((f) => `<img width=${w} src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}`);
await p.screenshot({ path: out, fullPage: true });
await b.close();
