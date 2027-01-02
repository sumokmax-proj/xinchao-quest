import { LEARN, L } from '../core/Lang';
import type { StatusSummary } from '../core/Status';
import { bonusIcon } from './bonusIcons';
import { el } from './dom';

/** 상태창에 함께 보여 줄 것 (Game이 모아서 넘김) */
export interface StatusExtra {
  bonuses: { id: string; name: string; short: string; color: string }[]; // 이번 판에 주운 보너스 (전투 중에만)
  records: { label: string; value: string; book?: boolean }[]; // 기록 (book: 누르면 단어 도감)
}

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

/**
 * 상태창 (보기 전용). HUD의 Lv·HP 패널을 누르면 열린다.
 * 검사 → 능력치(기본 + 장비) → 장비 3칸 → 가방 → 이번 판 보너스 → 기록
 */
export class StatusView {
  onBook: () => void = () => {};
  onClose: () => void = () => {};

  constructor() {
    el('btnStatusClose').addEventListener('click', () => this.close());
  }

  get isOpen(): boolean {
    return !el('statusOv').hidden;
  }

  close(): void {
    if (!this.isOpen) return;
    el('statusOv').hidden = true;
    this.onClose();
  }

  open(s: StatusSummary, x: StatusExtra): void {
    const list = el('statusList');
    list.replaceChildren();
    list.scrollTop = 0;

    // 검사: Lv, EXP, HP
    const head = node('div', 'sthead');
    head.append(node('b', 'stlv', `Lv ${s.level}`));
    const bars = node('div', 'stbars');
    bars.append(this.bar('HP', s.hp, s.maxHp, 'hp'), this.bar('EXP', s.exp, s.expNext, 'exp', L`다음 레벨까지 ${Math.max(0, s.expNext - s.exp)}`));
    head.append(bars);
    list.append(head);

    // 능력치
    const dl = node('dl', 'ststats');
    for (const st of s.stats) {
      const row = node('div');
      row.append(node('dt', '', st.label), node('dd', '', st.value));
      const why = node('small');
      why.append(document.createTextNode(st.base));
      if (st.gear) why.append(' · ', node('em', '', st.gear));
      row.append(why);
      dl.append(row);
    }
    list.append(dl);

    // 장비 3칸
    list.append(node('h3', 'topic', L('장비')));
    for (const sl of s.slots) {
      const row = node('div', 'wrow strow' + (sl.item ? '' : ' empty'));
      row.append(node('span', 'sicon ' + (sl.item?.id ?? 'none')));
      const body = node('div', 'stbody');
      if (sl.item) {
        const vi = node('b', '', sl.item.vi);
        vi.lang = LEARN;
        body.append(vi, node('span', '', `${sl.item.ko} · ${sl.item.desc}`));
      } else body.append(node('b', '', sl.label), node('span', '', L('대장간')));
      row.append(body);
      list.append(row);
    }

    // 가방
    list.append(this.topic(L('가방'), `${s.bag.length} / ${s.bagSlots}`));
    const bag = node('div', 'stbag');
    bag.style.gridTemplateColumns = `repeat(${s.bagSlots}, 1fr)`;
    for (let i = 0; i < s.bagSlots; i++) {
      const it = s.bag[i];
      const cell = node('div', 'stcell' + (it ? '' : ' empty'));
      if (it) {
        cell.append(node('span', 'sicon ' + it.id));
        const vi = node('b', '', it.vi);
        vi.lang = LEARN;
        cell.append(vi);
      }
      bag.append(cell);
    }
    list.append(bag);

    // 이번 판 보너스
    if (x.bonuses.length) {
      list.append(node('h3', 'topic', L('이번 판 보너스')));
      const row = node('div', 'stchips');
      for (const b of x.bonuses) {
        const chip = node('span', 'bchip');
        chip.innerHTML = bonusIcon(b.id);
        chip.append(`${b.name} · ${b.short}`);
        chip.style.setProperty('--c', b.color);
        row.append(chip);
      }
      list.append(row);
    }

    // 기록
    list.append(node('h3', 'topic', L('기록')));
    const rec = node('dl', 'strecords');
    for (const r of x.records) {
      const box = r.book ? node('button', 'strec book') : node('div', 'strec');
      if (r.book) {
        (box as HTMLButtonElement).type = 'button';
        box.addEventListener('click', () => this.onBook());
      }
      box.append(node('dt', '', r.label), node('dd', '', r.value));
      rec.append(box);
    }
    list.append(rec);

    el('statusOv').hidden = false;
  }

  private topic(name: string, right: string): HTMLElement {
    const h = node('h3', 'topic');
    h.append(node('span', '', name), node('small', '', right));
    return h;
  }

  private bar(label: string, v: number, max: number, cls: string, note = ''): HTMLElement {
    const wrap = node('div', 'stbar ' + cls);
    const top = node('div', 'stbartop');
    top.append(node('span', '', label), node('b', '', `${v} / ${max}`));
    const track = node('i');
    track.style.setProperty('--p', String(max ? Math.min(1, v / max) : 0));
    wrap.append(top, track);
    if (note) wrap.append(node('small', '', note));
    return wrap;
  }
}
