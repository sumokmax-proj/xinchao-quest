import { KNOWN, LEARN, L } from '../core/Lang';
import type { Question } from '../combat/QuizSystem';
import type { QuizResultLine } from '../combat/quizResult';
import { el } from './dom';

/** 빈사 고블린 머리 위 말풍선 퀴즈 */
export class QuizBubble {
  private root = el('quiz');
  private kind = el('qKind');
  private text = el('qText');
  private btns = [el<HTMLButtonElement>('ansL'), el<HTMLButtonElement>('ansR')] as const;
  private btnTexts = [el('ansLText'), el('ansRText')] as const;
  private timer = el('qTimer');
  private dim = el('dim');
  private dpad = el('dpad');
  private phaseHead = el('qPhase');

  constructor(onAnswer: (side: 0 | 1) => void, onReplay: () => void) {
    this.text.addEventListener('click', onReplay);
    this.btns[0].addEventListener('click', () => onAnswer(0));
    this.btns[1].addEventListener('click', () => onAnswer(1));
  }

  show(): void {
    // 퀴즈 중에는 HUD를 흐리게 하고 말풍선을 그 위로 (화면 위쪽 몬스터의 말풍선이 HUD에 가리지 않게)
    document.body.classList.add('quizzing');
    this.root.hidden = false;
    this.dim.classList.add('on');
    this.dpad.classList.add('quizmode');
  }

  hide(): void {
    document.body.classList.remove('quizzing');
    this.root.hidden = true;
    this.dim.classList.remove('on');
    this.dpad.classList.remove('quizmode');
  }

  /**
   * 말풍선 머리띠 한 줄 (따로 띄우면 문제를 가림).
   * phase: 지역 보스의 HP 단계 퀴즈, revive: 부활한 복습 단어, talk·king: 용·고블린 왕의 마지막 대화
   */
  setHead(kind: 'phase' | 'revive' | 'talk' | 'king' | null): void {
    this.phaseHead.hidden = !kind;
    this.phaseHead.classList.toggle('revive', kind === 'revive');
    if (kind) this.phaseHead.textContent = { phase: L('왕이 비틀거린다! 맞히면 큰 피해'), revive: L('부활한 단어! 맞히면 보너스'), talk: L('용이 말을 걸어온다'), king: L('배고픈 왕이 말을 걸어온다') }[kind];
  }

  /** 처음 퀴즈를 만난 사람에게 ←/→ 답 버튼을 깜빡여 보여준다 */
  setTeach(on: boolean): void {
    this.root.classList.toggle('teach', on);
  }

  setQuestion(q: Question, remaining: number, isBoss: boolean): void {
    this.kind.textContent = isBoss && remaining > 1 ? L`${q.kindLabel} · ${remaining}문제 남음` : q.kindLabel;
    this.root.classList.remove('result', 'good', 'bad', 'meet');
    this.text.textContent = q.prompt;
    this.root.classList.toggle('hear', q.kind === 'hear');
    this.root.classList.toggle('blank', q.kind === 'blank');
    if (q.around) {
      // 뜻 한 줄 + 빈칸이 있는 베트남어 한 줄
      const line = document.createElement('span');
      line.lang = LEARN;
      line.append(q.around[0], document.createElement('i'), q.around[1]);
      this.text.append(line);
    }
    this.root.classList.toggle('tone', q.kind === 'tone');
    this.root.classList.toggle('read', !!q.word.read);
    this.root.classList.toggle('reply', q.kind === 'reply');
    this.text.lang = q.viToKo || q.kind === 'reply' ? LEARN : KNOWN;
    q.options.forEach((opt, i) => {
      this.btnTexts[i].textContent = opt;
      this.btns[i].className = '';
      this.btns[i].lang = q.viToKo ? KNOWN : LEARN;
    });
  }

  /** 듣기 문제: 글자가 나타난다 */
  reveal(): void {
    this.root.classList.remove('hear');
  }

  /** 답한 뒤: 문제 줄 자리에 결과 한 줄 ("정답! ốm = 아프다" / "오답 · 정답은 ốm") */
  showResult(r: QuizResultLine): void {
    this.reveal();
    this.root.classList.add('result', r.good ? 'good' : 'bad');
    const b = document.createElement('b');
    b.textContent = r.strong;
    this.text.lang = '';
    this.text.replaceChildren(r.before, b, r.after);
  }

  /** 정답 칸은 초록, 고른 오답은 빨강 */
  markResult(q: Question, side: 0 | 1 | null): void {
    q.options.forEach((opt, i) => {
      if (opt === q.answer) this.btns[i].classList.add('right');
      else if (i === side) this.btns[i].classList.add('wrong');
    });
  }

  /** 처음 만난 말을 틀렸을 때: 문제 자리에 "말 = 뜻" */
  showPair(word: string, meaning: string): void {
    this.kind.textContent = L('처음 만난 말');
    this.root.classList.remove('hear', 'blank');
    this.root.classList.add('meet');
    this.text.replaceChildren(Object.assign(document.createElement('b'), { textContent: word, lang: LEARN }), ` = ${meaning}`);
  }

  /** 말풍선을 고블린 머리(px) 위에 두되 화면 밖으로 나가지 않게, 꼬리는 고블린을 가리키게 */
  position(headX: number, headY: number, screenW: number): void {
    const half = this.root.offsetWidth / 2;
    const cx = Math.min(screenW - half - 10, Math.max(half + 10, headX));
    // 위쪽 한계는 화면 맨 위(안전 영역 포함). 퀴즈 중에는 HUD가 흐려지고 말풍선이 그 위에 그려진다
    const cy = Math.max(this.root.offsetHeight + this.topSafe(), headY);
    this.root.style.left = cx + 'px';
    this.root.style.top = cy + 'px';
    this.root.style.setProperty('--tail', Math.min(this.root.offsetWidth - 20, Math.max(20, headX - cx + half)) + 'px');
    this.dim.style.setProperty('--fx', headX + 'px');
    this.dim.style.setProperty('--fy', headY + 40 + 'px');
  }

  private safeTop = -1;
  private topSafe(): number {
    if (this.safeTop < 0) {
      const hud = document.querySelector('.hud');
      this.safeTop = hud ? parseFloat(getComputedStyle(hud).paddingTop) || 10 : 10;
    }
    return this.safeTop;
  }

  /** 남은 시간 막대 (1 → 0) */
  setTimeLeft(ratio: number): void {
    const k = Math.max(0, ratio);
    this.timer.style.width = k * 100 + '%';
    this.timer.classList.toggle('low', k < 0.35);
  }
}
