import { L } from '../core/Lang';
import { CONFIG } from '../config';
import { buildDex, buildWrongList, isCollected, type BookEntry, type Dex, type WrongEntry } from '../core/Progress';
import { hasVietnameseVoice, speak } from '../audio/Voice';
import { toneSiblings } from '../combat/QuizSystem';
import { el } from './dom';
import { pairNote } from './Overlays';

type Tab = 'dex' | 'wrong' | 'talk';
/** 마을 대화 모음: 모든 질문과, 맞게 대답해 본 질문 */
export interface TalkBook {
  all: readonly { q: string; ko: string; right: string; rightKo: string }[];
  got: readonly string[];
}
interface WordLike {
  vi: string;
  ko: string;
  topic?: string;
}

/**
 * 단어 도감: 도감 탭(처음 맞힌 단어 모음, 주제별) + 오답노트(아직 덜 익힌 단어).
 * 줄을 누르면 베트남어 발음을 들려준다 (기기에 베트남어 음성이 있을 때).
 */
export class WordBook {
  private tab: Tab = 'dex';
  private words: readonly WordLike[] = [];
  private dex: Dex = {};
  private note: Record<string, number> = {};
  private talks: TalkBook = { all: [], got: [] };

  constructor() {
    el('tabDex').addEventListener('click', () => this.show('dex'));
    el('tabWrong').addEventListener('click', () => this.show('wrong'));
    el('tabTalk').addEventListener('click', () => this.show('talk'));
    el('btnBookClose').addEventListener('click', () => this.close());
  }

  /** goal: 도감 위에 띄울 한 줄 (다음 마을 재건까지 남은 수). 없으면 숨김 */
  open(words: readonly WordLike[], dex: Dex, note: Record<string, number>, tab?: Tab, goal = '', talks?: TalkBook): void {
    this.talks = talks ?? { all: [], got: [] };
    el('tabTalk').hidden = !talks; // 마을 사람과 한 번이라도 이야기해 본 뒤에 나타난다
    if (!talks && this.tab === 'talk') this.tab = 'dex';
    el('bookGoal').textContent = goal;
    el('bookGoal').hidden = !goal;
    this.words = words;
    this.dex = dex;
    this.note = note;
    el('bookOv').hidden = false;
    this.show(tab ?? (Object.keys(note).length || this.tab === 'talk' ? this.tab : 'dex'));
    // 재건 목표를 보여 줄 때는 아직 비어 있는(? ? ?) 단어가 있는 첫 주제로 내려 준다 → "여기를 채우면 되는구나"
    if (goal && this.tab === 'dex') {
      const list = el('bookList');
      const locked = list.querySelector('.wrow.locked');
      let head = locked?.previousElementSibling ?? null;
      while (head && head.tagName !== 'H3') head = head.previousElementSibling;
      if (head) list.scrollTop = (head as HTMLElement).offsetTop - list.offsetTop;
    }
  }

  close(): void {
    el('bookOv').hidden = true;
  }

  private show(tab: Tab): void {
    this.tab = tab;
    const topics = buildDex(this.words, this.dex);
    const wrong = buildWrongList(this.words, this.note);
    const collected = topics.reduce((n, t) => n + t.collected, 0);
    el('tabDexN').textContent = `${collected} / ${this.words.length}`;
    el('tabWrongN').textContent = String(wrong.length);
    el('tabDex').classList.toggle('on', tab === 'dex');
    el('tabWrong').classList.toggle('on', tab === 'wrong');
    el('tabTalk').classList.toggle('on', tab === 'talk');
    el('tabTalkN').textContent = `${this.talks.got.length} / ${this.talks.all.length}`;
    const list = el('bookList');
    list.replaceChildren();
    list.scrollTop = 0;
    if (tab === 'dex') {
      for (const t of topics) {
        const h = document.createElement('h3');
        h.className = 'topic';
        h.innerHTML = `<span></span><small>${t.collected} / ${t.total}</small>`;
        (h.firstChild as HTMLElement).textContent = t.topic;
        const bar = document.createElement('i');
        bar.className = 'tbar';
        bar.style.setProperty('--p', String(t.total ? t.collected / t.total : 0));
        h.appendChild(bar);
        list.appendChild(h);
        t.entries.forEach((e) => list.appendChild(this.row(e)));
      }
    } else if (tab === 'talk') {
      const got = (q: string) => this.talks.got.includes(q);
      for (const t of [...this.talks.all].sort((a, b) => Number(got(b.q)) - Number(got(a.q)))) list.appendChild(this.talkRow(t, got(t.q)));
    } else if (wrong.length) {
      wrong.forEach((w) => list.appendChild(this.wrongRow(w)));
    } else {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = L('틀린 단어가 없어요');
      list.appendChild(p);
    }
  }

  /** 도감 한 줄. 아직 못 맞힌 단어는 뜻만 보이고 베트남어는 가려진다 */
  private row(e: BookEntry): HTMLElement {
    const b = this.speakRow(e.collected ? e.vi : null);
    b.classList.toggle('locked', !e.collected);
    const vi = document.createElement('b');
    vi.lang = 'vi';
    vi.textContent = e.collected ? e.vi : '? ? ?';
    const ko = document.createElement('span');
    ko.textContent = e.ko;
    b.append(vi, ko);
    return b;
  }

  /** 마을 대화 한 줄: 질문과 대답. 누르면 이어서 들려준다. 아직이면 질문의 뜻만 */
  private talkRow(t: TalkBook['all'][number], got: boolean): HTMLElement {
    const b = got ? this.speakRow(t.q, t.right) : this.speakRow(null);
    b.classList.add('talkrow');
    b.classList.toggle('locked', !got);
    const body = document.createElement('div');
    const line = (vi: string, ko: string) => {
      const v = document.createElement('b');
      v.lang = 'vi';
      v.textContent = vi;
      const k = document.createElement('span');
      k.textContent = ko;
      body.append(v, k);
    };
    line(got ? t.q : '? ? ?', t.ko);
    if (got) line(t.right, t.rightKo);
    b.append(body);
    return b;
  }

  /** 오답노트 한 줄: 점(●)은 오답노트에서 빠지기까지 맞힌 횟수 */
  private wrongRow(w: WrongEntry): HTMLElement {
    // 이미 배운 말 중 성조만 다른 짝 (아직 못 맞힌 말은 도감에서 가려져 있으므로 보여 주지 않음). 누르면 짝까지 이어서 들려준다
    const pairs = toneSiblings(this.words, w).filter((x) => isCollected(this.dex, x.vi));
    const b = this.speakRow(w.vi, ...pairs.map((x) => x.vi));
    const vi = document.createElement('b');
    vi.lang = 'vi';
    vi.textContent = w.vi;
    const ko = document.createElement('span');
    ko.textContent = w.ko;
    const need = CONFIG.quiz.reviewClearAt - 1;
    const dots = document.createElement('em');
    dots.className = 'dots';
    dots.textContent = '●'.repeat(w.score - 1) + '○'.repeat(Math.max(0, need - (w.score - 1)));
    b.append(vi, ko, dots);
    if (pairs.length) b.append(pairNote(pairs));
    return b;
  }

  private speakRow(vi: string | null, ...then: string[]): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wrow';
    if (vi && hasVietnameseVoice()) {
      b.classList.add('speak');
      b.addEventListener('click', () => speak(vi, ...then));
    } else {
      b.disabled = true;
    }
    return b;
  }
}
