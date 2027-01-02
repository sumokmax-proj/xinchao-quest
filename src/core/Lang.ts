import dict from '../data/ui-vi.json';

/**
 * 화면 글자의 언어 (결정 #54, docs/korean-course.md).
 * 코드에는 한국어 원문을 그대로 쓰고 L('…') 또는 L`…${값}…`으로 감싼다.
 * - 한국인 캐릭터(베트남어 배우기): 원문을 그대로 돌려준다 → 화면이 바뀌지 않는다
 * - 베트남인 캐릭터(한국어 배우기): data/ui-vi.json에서 "한국어 원문 → 베트남어"를 찾는다. 값이 들어갈 자리는 {0} {1}
 * 번역이 빠지면 tests/lang.test.ts가 실패한다.
 * 언어는 페이지를 열 때 한 번 정하고, 캐릭터를 바꾸면 페이지를 새로 연다.
 */
export type Course = 'vi' | 'ko'; // 배우는 말

const KEY = 'xinchao-course';

/** 고른 캐릭터. 아직 고른 적이 없으면 null */
export function chosenCourse(): Course | null {
  try {
    const c = localStorage.getItem(KEY);
    return c === 'ko' || c === 'vi' ? c : null;
  } catch {
    return null; // 저장을 막아 둔 브라우저, 단위 테스트
  }
}

export function saveCourse(c: Course): void {
  try {
    localStorage.setItem(KEY, c);
  } catch {
    /* 저장을 못 하면 다음에 다시 고른다 */
  }
}

export const course: Course = chosenCourse() ?? 'vi';
/** 배우는 말과 아는 말 (글꼴·읽어 주기용 lang 속성) */
export const LEARN = course;
export const KNOWN: Course = course === 'ko' ? 'vi' : 'ko';
const VI = dict as Record<string, string>;

/** 원문의 번역. 없으면 원문 (개발 중에는 콘솔에 알림) */
function find(key: string): string {
  const hit = VI[key];
  if (hit === undefined && import.meta.env.DEV) console.warn('번역 없음:', key);
  return hit ?? key;
}

/** 값이 끼는 문구의 열쇠: ['정답 ', '개'] → "정답 {0}개" */
export const keyOf = (parts: readonly string[]): string => parts.reduce((s, p, i) => s + (i ? `{${i - 1}}` : '') + p, '');

export const fill = (text: string, values: readonly unknown[]): string => text.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)]));

export function L(text: string | TemplateStringsArray, ...values: unknown[]): string {
  const key = typeof text === 'string' ? text : keyOf(text);
  return fill(course === 'ko' ? find(key) : key, values);
}

const HANGUL = /[가-힣]/;

/** index.html에 적어 둔 글자를 바꾼다 (한국어 화면이면 아무것도 안 함) */
export function localizePage(root: Element): void {
  if (course !== 'ko') return;
  document.documentElement.lang = 'vi';
  document.documentElement.dataset.course = course;
  for (const e of root.querySelectorAll<HTMLElement>('[lang=vi]:not([data-keep]):not(.sub)')) e.lang = LEARN;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.nodeValue ?? '';
    // data-keep: 어느 화면에서나 그대로 둘 글자 (캐릭터 고르기)
    if (HANGUL.test(text) && !n.parentElement?.closest('[data-keep]')) n.nodeValue = text.replace(text.trim(), find(text.trim()));
  }
  for (const attr of ['aria-label', 'placeholder', 'title']) {
    for (const e of root.querySelectorAll(`[${attr}]`)) {
      const v = e.getAttribute(attr)!;
      if (HANGUL.test(v)) e.setAttribute(attr, find(v));
    }
  }
}
