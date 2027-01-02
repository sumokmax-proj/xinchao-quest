// @ts-expect-error node 타입 패키지를 따로 깔지 않아서
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { jamoWords, koreanWords, toKorean } from '../src/core/CourseData';
import bonuses from '../src/data/bonuses.json';
import hangul from '../src/data/hangul.json';
import materials from '../src/data/materials.json';
import shop from '../src/data/shop.json';
import stages from '../src/data/stages.json';
import story from '../src/data/story.json';
import village from '../src/data/village.json';

const HANGUL = /[가-힣]/;
/** 화면에 나오지 않는 것: 개발자용 오류 메시지, 조사("이"/"가")를 고르는 곳 */
const hidden = (x: ts.Node): boolean => ts.isNewExpression(x.parent) || (ts.isCallExpression(x.parent) && x.parent.expression.getText() === 'josa');

/** 코드에서 L('…')·L`…`의 원문을 모두 모은다. bare: 감싸지 않은 한국어 (있으면 안 됨) */
export function codeKeys(): { keys: Set<string>; bare: string[] } {
  const keys = new Set<string>();
  const bare: string[] = [];
  const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts') && !/Lang\.ts$/.test(f));
  for (const f of files) {
    const sf = ts.createSourceFile(f, readFileSync('src/' + f, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (x: ts.Node): void => {
      const parts = ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) ? [x.text] : ts.isTemplateExpression(x) ? [x.head.text, ...x.templateSpans.map((s) => s.literal.text)] : [];
      if (parts.some((p) => HANGUL.test(p)) && !hidden(x)) {
        const p = x.parent;
        const wrapped = (ts.isCallExpression(p) && p.expression.getText() === 'L') || (ts.isTaggedTemplateExpression(p) && p.tag.getText() === 'L');
        if (wrapped) keys.add(parts.reduce((s, t, i) => s + (i ? `{${i - 1}}` : '') + t, ''));
        else bare.push(`${f}:${sf.getLineAndCharacterOfPosition(x.getStart()).line + 1} ${parts.join('…')}`);
      }
      ts.forEachChild(x, visit);
    };
    visit(sf);
  }
  return { keys, bare };
}

/** 데이터 파일에서 번역해 쓰는 한국어 (toKorean이 tr에 넘기는 것 그대로) */
export function dataKeys(): Set<string> {
  const keys = new Set<string>();
  const note = (k: string) => (keys.add(k), k);
  for (const d of [hangul.stage, stages, bonuses, materials, shop, story, village]) toKorean(d, note);
  koreanWords(note);
  jamoWords(note);
  return keys;
}

/** CSS에 적힌 한국어: 베트남어 화면용 규칙이 따로 없는 것 (있으면 안 됨) */
export function bareCss(): string[] {
  const css = readFileSync('src/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/([^{}]+)\{content:"([^"]*)"/g)].filter((m) => HANGUL.test(m[2]) && !css.includes(`[data-course='ko'] ${m[1].trim()}{content:`)).map((m) => m[1].trim());
}

/** index.html에 적혀 있는 한국어 (글자와 aria-label·placeholder·title) */
export function pageKeys(): Set<string> {
  const html = readFileSync('index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const body = html.slice(html.indexOf('<body')).replace(/<(\w+)[^>]*data-keep[^>]*>[\s\S]*?<\/\1>/g, ''); // data-keep은 번역하지 않는 글자
  const keys = new Set<string>();
  for (const m of body.matchAll(/>([^<]+)</g)) if (HANGUL.test(m[1])) keys.add(m[1].trim());
  for (const m of body.matchAll(/(?:aria-label|placeholder|title)="([^"]*)"/g)) if (HANGUL.test(m[1])) keys.add(m[1]);
  return keys;
}
