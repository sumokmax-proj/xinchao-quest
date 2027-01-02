import { LEARN } from '../core/Lang';
import { el } from './dom';

/** 대화창 아래에 붙는 버튼 하나 (예: 왕 → 단어 도감) */
export interface DialogLink {
  label: string;
  onClick: () => void;
}

/** 대화창 꾸밈: 제목 옆 한국어 뜻, 오른쪽 배지(보상), 베트남어·뜻 줄들 */
export interface DialogExtra {
  titleKo?: string;
  badge?: string;
  lines?: { vi: string; ko: string; strong?: boolean; picked?: boolean }[];
}

/**
 * 마을 대화창 (화면 아래). NPC에게 부딪히면 뜬다.
 * - 그냥 말: 화면을 누르거나 방향키를 누르면 닫힘
 * - 질문: ← / → (D-pad 좌우, 또는 보기 버튼)로 대답. 퀴즈와 같은 조작
 *   대답하기 싫으면: 대화창 바깥을 누르거나 ↑/↓ (걸어서 떠나기) → 취소. 아무 일도 없고 나중에 다시 물어볼 수 있음
 * - 링크 버튼이 있으면: 버튼을 누르면 대화를 닫고 그 화면을 연다 (나머지 자리는 그냥 닫기)
 */
export class Dialog {
  private onClose: (() => void) | null = null;
  private onAnswer: ((side: 0 | 1) => void) | null = null;
  private onCancel: (() => void) | null = null;
  private link: DialogLink | null = null;
  private shownAt = 0;

  constructor() {
    el('talk').addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const btn = t.closest('button');
      if (btn?.id === 'talkL') this.answer(0);
      else if (btn?.id === 'talkR') this.answer(1);
      else if (btn?.id === 'talkLink') this.follow();
      else this.close();
    });
    // 대화창 바깥을 누르면: 그냥 말은 닫기, 질문은 취소. D-pad는 방향 입력(key)으로 따로 처리
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.isOpen) return;
        const t = e.target as Node;
        if (el('talk').contains(t) || el('dpad').contains(t)) return;
        if (this.onAnswer) this.cancel();
        else this.close();
      },
      true,
    );
  }

  get isOpen(): boolean {
    return !el('talk').hidden;
  }

  get asking(): boolean {
    return this.isOpen && this.onAnswer !== null;
  }

  say(name: string, text: string, sub = '', onClose?: () => void, link?: DialogLink, extra?: DialogExtra): void {
    this.open(name, text, sub);
    if (extra) this.decorate(extra);
    el('talkOpts').hidden = true;
    this.onAnswer = null;
    this.onClose = onClose ?? null;
    this.link = link ?? null;
    el('talkLink').hidden = !link;
    if (link) el('talkLink').textContent = link.label;
  }

  /** 링크 버튼: 대화를 닫고 연결된 화면을 연다 */
  private follow(): void {
    const link = this.link;
    if (!link || performance.now() - this.shownAt < 250) return;
    this.close();
    link.onClick();
  }

  ask(name: string, text: string, sub: string, options: [string, string], onAnswer: (side: 0 | 1) => void, onCancel?: () => void): void {
    this.open(name, text, sub);
    el('talkOpts').hidden = false;
    el('talkLText').textContent = options[0];
    el('talkRText').textContent = options[1];
    for (const id of ['talkL', 'talkR']) el(id).className = '';
    this.onAnswer = onAnswer;
    this.onCancel = onCancel ?? null;
    this.onClose = null;
  }

  /** 질문에 대답하지 않고 닫기 */
  cancel(): void {
    if (!this.onAnswer || performance.now() - this.shownAt < 250) return;
    el('talk').hidden = true;
    this.onAnswer = null;
    this.link = null;
    const cb = this.onCancel;
    this.onCancel = null;
    cb?.();
  }

  /** 정답·오답 표시 (보기 버튼 색) */
  mark(answer: 0 | 1, picked: 0 | 1): void {
    el(answer === 0 ? 'talkL' : 'talkR').className = 'right';
    if (picked !== answer) el(picked === 0 ? 'talkL' : 'talkR').className = 'wrong';
  }

  /** 방향키 입력. 질문 중이면 ←/→가 대답, 아니면 아무 키나 닫기 */
  key(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (this.asking) {
      if (dir === 'left') this.answer(0);
      else if (dir === 'right') this.answer(1);
      else this.cancel(); // ↑/↓ = 걸어서 떠나기
      return;
    }
    this.close();
  }

  answer(side: 0 | 1): void {
    if (!this.onAnswer || performance.now() - this.shownAt < 250) return;
    const cb = this.onAnswer;
    this.onAnswer = null;
    this.onCancel = null;
    cb(side);
  }

  close(): void {
    if (!this.isOpen || this.onAnswer || performance.now() - this.shownAt < 250) return;
    el('talk').hidden = true;
    this.link = null;
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  /** 대화를 강제로 닫기 (마을을 떠날 때) */
  reset(): void {
    el('talk').hidden = true;
    this.link = null;
    this.onAnswer = null;
    this.onCancel = null;
    this.onClose = null;
  }

  private decorate(x: DialogExtra): void {
    el('talkTitleKo').textContent = x.titleKo ?? '';
    el('talkTitleKo').hidden = !x.titleKo;
    el('talkBadge').textContent = x.badge ?? '';
    el('talkBadge').hidden = !x.badge;
    const box = el('talkLines');
    box.replaceChildren();
    for (const line of x.lines ?? []) {
      const row = document.createElement('div');
      row.className = line.strong ? 'tline strong' : line.picked ? 'tline picked' : 'tline';
      const vi = document.createElement('b');
      vi.lang = LEARN;
      vi.textContent = line.vi;
      const ko = document.createElement('span');
      ko.textContent = line.ko;
      row.append(vi, ko);
      box.appendChild(row);
    }
    box.hidden = !x.lines?.length;
  }

  private open(name: string, text: string, sub: string): void {
    this.shownAt = performance.now();
    this.link = null;
    el('talkLink').hidden = true;
    el('talkTitleKo').hidden = true;
    el('talkBadge').hidden = true;
    el('talkLines').hidden = true;
    el('talk').hidden = false;
    el('talkName').textContent = name;
    el('talkText').textContent = text;
    el('talkSub').textContent = sub;
    el('talkSub').hidden = !sub;
  }
}
