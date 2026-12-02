import { describe, expect, it } from 'vitest';
import { quizResultLine } from '../src/combat/quizResult';

const base = { vi: 'tối', ko: '저녁', answer: 'tối' };
const text = (r: ReturnType<typeof quizResultLine>) => r.before + r.strong + r.after;

describe('퀴즈 결과 한 줄 (말풍선·알림 공통)', () => {
  it('정답 처치: "정답! tối = 저녁"', () => {
    const r = quizResultLine({ ...base, kind: 'kill' });
    expect(r.good).toBe(true);
    expect(r.strong).toBe('정답!');
    expect(text(r)).toBe('정답! tối = 저녁');
  });
  it('대장 한 문제 더, 보스 큰 피해', () => {
    expect(text(quizResultLine({ ...base, kind: 'next' }))).toBe('정답! tối = 저녁 · 한 문제 더');
    expect(text(quizResultLine({ ...base, kind: 'phase', bossName: '고블린 왕' }))).toBe('정답! tối = 저녁 · 고블린 왕에게 큰 피해');
  });
  it('오답·시간 초과: 정답 단어만 굵게, 짝은 괄호', () => {
    const r = quizResultLine({ ...base, kind: 'wrong', shown: '저녁' });
    expect(r.good).toBe(false);
    expect(r.strong).toBe('tối');
    expect(text(r)).toBe('오답 · 정답은 tối (저녁)');
    expect(text(quizResultLine({ ...base, kind: 'wrong', timeout: true }))).toBe('시간 초과 · 정답은 tối');
  });
  it('부적', () => {
    expect(text(quizResultLine({ ...base, kind: 'charm' }))).toBe('부적이 지켜줬어요 · 정답은 tối');
  });
});
