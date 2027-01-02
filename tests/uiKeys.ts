// @ts-expect-error node 타입 패키지를 따로 깔지 않아서
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';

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

/** index.html에 적혀 있는 한국어 (글자와 aria-label·placeholder·title) */
export function pageKeys(): Set<string> {
  const html = readFileSync('index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const body = html.slice(html.indexOf('<body'));
  const keys = new Set<string>();
  for (const m of body.matchAll(/>([^<]+)</g)) if (HANGUL.test(m[1])) keys.add(m[1].trim());
  for (const m of body.matchAll(/(?:aria-label|placeholder|title)="([^"]*)"/g)) if (HANGUL.test(m[1])) keys.add(m[1]);
  return keys;
}
