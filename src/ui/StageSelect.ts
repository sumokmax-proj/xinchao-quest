import { LEARN, L } from '../core/Lang';
import { dexProgress, type Dex } from '../core/Progress';
import { isUnlocked, stageWords, type StageData, type StageRecords } from '../core/Stages';
import type { Material } from '../core/Forge';
import { BADGES, ghostWords } from '../core/Replay';
import { badgeIcon } from './badges';
import { el } from './dom';
import { starRow } from './stars';

/**
 * 스테이지 목록. 깬 스테이지는 별 3칸(퀴즈 정답률), 아직 못 여는 스테이지는 잠김.
 * 카드마다 그 스테이지 주제의 도감 진행(모은 단어 / 전체)을 보여준다.
 */
export class StageSelect {
  constructor(
    private onPick: (index: number, hard: boolean) => void,
    private materials: readonly Material[] = [],
  ) {
    el('btnStageClose').addEventListener('click', () => this.close());
  }

  open(stages: readonly StageData[], records: StageRecords, dex: Dex, words: readonly { vi: string; topic?: string }[], wrong: Record<string, number> = {}, today: { index: number; name: string } | null = null, hunt: { best: number; material: Material | undefined; pick: () => void } | null = null): void {
    const list = el('stageList');
    list.replaceChildren();
    let focus: HTMLButtonElement | null = null;
    stages.forEach((st, i) => {
      const unlocked = isUnlocked(stages, records, i);
      const rec = records[st.id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stage' + (unlocked ? '' : ' locked') + (rec?.clears ? ' cleared' : '');
      b.disabled = !unlocked;
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = !unlocked ? '' : st.id === 'hangul' ? 'ㄱ' : String(i + (stages[0].id === 'hangul' ? 0 : 1));
      const body = document.createElement('span');
      body.className = 'body';
      const name = document.createElement('b');
      name.textContent = st.name;
      const topics = document.createElement('small');
      const { main } = stageWords(words, stages, i);
      const prog = dexProgress(dex, main);
      topics.textContent = (st.topics.length ? st.topics.join(' · ') : st.review ? L('복습 위주 · 모든 단어') : L('모든 단어')) + L` · 단어 ${prog.collected}/${prog.total}`;
      body.append(name, topics);
      b.append(num, body);
      // 깬 스테이지만 별 3칸 (빈 칸이 "다시 하면 더 받을 수 있다"는 표시)
      if (rec?.clears) b.append(starRow(rec.stars));
      if (unlocked) {
        b.addEventListener('click', () => this.onPick(i, false));
        focus = b;
      }
      if (!rec?.clears) {
        list.appendChild(b);
        return;
      }
      // 깬 스테이지: 도전 배지 네 칸 + 유령(틀린 단어) 수 + 옆에 심화 버튼
      // 오늘의 변형: 이 칸만 다른 색 + 이름
      if (today?.index === i) {
        b.classList.add('today');
        const t = document.createElement('em');
        t.className = 'twist';
        t.textContent = L`오늘 · ${today.name}`;
        body.append(t);
      }
      const extra = document.createElement('span');
      extra.className = 'sbadges';
      extra.append(...BADGES.map((x) => badgeIcon(x.id, !!rec.badges?.includes(x.id))));
      // 여기서 나오는 재료
      const mat = this.materials.find((m) => m.stages.includes(st.id));
      if (mat) {
        const chip = document.createElement('small');
        chip.className = 'smat';
        chip.lang = LEARN;
        chip.style.setProperty('--c', mat.color);
        chip.textContent = mat.vi + (today?.index === i ? ' ×2' : '');
        extra.append(chip);
      }
      const ghosts = ghostWords(main, wrong).length;
      if (ghosts) {
        const g = document.createElement('em');
        g.textContent = L`유령 ${ghosts}`;
        extra.append(g);
      }
      body.append(extra);
      const row = document.createElement('div');
      row.className = 'stagerow';
      const h = document.createElement('button');
      h.type = 'button';
      h.className = 'hard' + (rec.hard ? ' done' : '');
      h.dataset.hard = st.id;
      h.textContent = L('심화');
      h.addEventListener('click', () => this.onPick(i, true));
      row.append(b, h);
      list.appendChild(row);
    });
    // 끝없는 사냥터: 엔딩을 본 뒤에만 나타난다
    if (hunt) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stage hunt';
      b.innerHTML = L('<span class="num">∞</span><span class="body"><b>끝없는 사냥터</b><small></small></span>');
      b.querySelector('small')!.textContent = hunt.best ? L`최고 기록 웨이브 ${hunt.best}` : L('어디까지 버틸까');
      if (hunt.material) {
        const chip = document.createElement('small');
        chip.className = 'smat';
        chip.lang = LEARN;
        chip.style.setProperty('--c', hunt.material.color);
        chip.textContent = hunt.material.vi;
        const extra = document.createElement('span');
        extra.className = 'sbadges';
        extra.append(chip);
        b.querySelector('.body')!.append(extra);
      }
      b.addEventListener('click', hunt.pick);
      list.appendChild(b);
      focus = b;
    }
    el('stageOv').hidden = false;
    // 가장 뒤의 열린 스테이지가 보이게
    (focus as HTMLButtonElement | null)?.scrollIntoView({ block: 'nearest' });
  }

  /** 이번 주의 대장: 목록 위에 늘 보이는 한 칸. 잡았으면 체크와 다음 대장까지 남은 날 */
  showWeek(w: { name: string; done: boolean; days: number; prize: number; material: Material | undefined; pick: () => void } | null): void {
    const b = el<HTMLButtonElement>('btnWeek');
    b.hidden = !w;
    if (!w) return;
    b.classList.toggle('done', w.done);
    const num = document.createElement('span');
    num.className = 'num';
    num.append(badgeIcon(w.done ? 'nohit' : 'crown', false).firstElementChild!);
    const body = document.createElement('span');
    body.className = 'body';
    const name = document.createElement('b');
    name.textContent = w.name;
    const sub = document.createElement('small');
    sub.textContent = w.done ? L`다음 대장까지 ${w.days}일` : L`이번 주의 대장 · ${w.days}일 남음`;
    body.append(name, sub);
    b.replaceChildren(num, body);
    if (!w.done && w.material) {
      const chip = document.createElement('small');
      chip.className = 'smat';
      chip.lang = LEARN;
      chip.style.setProperty('--c', w.material.color);
      chip.textContent = `${w.material.vi} ×${w.prize}`;
      b.append(chip);
    }
    b.onclick = w.pick;
  }

  close(): void {
    el('stageOv').hidden = true;
  }
}
