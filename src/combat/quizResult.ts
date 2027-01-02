import { L } from '../core/Lang';
/**
 * 퀴즈 결과 한 줄 (순수 함수). 말풍선 안과 알림(toast)에 같은 문장을 쓴다.
 * strong 부분만 굵게: 맞히면 "정답!", 틀리면 정답 단어.
 */
export type QuizOutcomeKind = 'kill' | 'next' | 'phase' | 'wrong' | 'charm' | 'chest';

export interface QuizResultLine {
  good: boolean;
  before: string;
  strong: string;
  after: string;
}

export interface QuizResultInput {
  kind: QuizOutcomeKind;
  vi: string; // 문제 단어 (베트남어)
  ko: string; // 뜻
  answer: string; // 정답 보기 (문제 방향에 따라 베트남어 또는 한국어)
  shown?: string; // 오답일 때 괄호로 덧붙이는 짝 (정답 보기의 반대편 말)
  timeout?: boolean;
  bossName?: string;
}

export function quizResultLine(r: QuizResultInput): QuizResultLine {
  const pair = ` ${r.vi} = ${r.ko}`;
  switch (r.kind) {
    case 'kill':
      return { good: true, before: '', strong: L('정답!'), after: pair };
    case 'next':
      return { good: true, before: '', strong: L('정답!'), after: L`${pair} · 한 문제 더` };
    case 'phase':
      // "에게"는 받침과 상관없음
      return { good: true, before: '', strong: L('정답!'), after: L`${pair} · ${r.bossName ?? ''}에게 큰 피해` };
    case 'chest':
      return { good: true, before: '', strong: L('정답!'), after: L`${pair} · 보물상자가 열렸어요` };
    case 'charm':
      return { good: false, before: L('부적이 지켜줬어요 · 정답은 '), strong: r.answer, after: '' };
    case 'wrong':
      return { good: false, before: L`${r.timeout ? L('시간 초과') : L('오답')} · 정답은 `, strong: r.answer, after: r.shown ? ` (${r.shown})` : '' };
  }
}
