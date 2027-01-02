import { L } from '../core/Lang';
import { expToNext } from '../combat/rules';
import { bonusIcon } from './bonusIcons';
import { el, fmtDong } from './dom';

export interface HudStats {
  level: number;
  hp: number;
  maxHp: number;
  exp: number;
  gold: number;
}

/** 위쪽 HUD: 레벨, HP, EXP, 웨이브, 골드, 도트·소리 버튼 */
export const Hud = {
  update(s: HudStats): void {
    el('lv').textContent = 'Lv ' + s.level;
    el('hpFill').style.width = (s.hp / s.maxHp) * 100 + '%';
    el('hpText').textContent = s.hp + ' / ' + s.maxHp;
    el('hpBar').classList.toggle('low', s.hp / s.maxHp < 0.3);
    el('expFill').style.width = (s.exp / expToNext(s.level)) * 100 + '%';
    el('goldChip').textContent = fmtDong(s.gold);
  },
  /**
   * 음식 가방 칸 버튼 (결정 #30). 칸마다 음식 그림, 빈 칸은 흐린 테두리만.
   * HP가 낮으면 회복 음식 칸이 반짝여서 "먹을 때"를 알려준다. 가방이 비었으면 통째로 숨김
   */
  setBag(bag: readonly string[], size: number, hpRatio: number): void {
    const box = el('bag');
    box.hidden = bag.length === 0;
    const key = bag.join(',') + '|' + size;
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.innerHTML = Array.from({ length: size }, (_, i) =>
        bag[i]
          ? L`<button type="button" class="bagslot" data-slot="${i}" aria-label="${i + 1}번 칸 먹기"><span class="sicon ${bag[i]}"></span></button>`
          : `<span class="bagslot empty"></span>`,
      ).join('');
    }
    box.querySelectorAll<HTMLElement>('.bagslot[data-slot]').forEach((b, i) => b.classList.toggle('urge', hpRatio < 0.35 && (bag[i] === 'banhmi' || bag[i] === 'pho')));
  },
  /** 마을에서는 웨이브 대신 장소 이름 (null이면 웨이브 표시로 돌아감) */
  setPlace(name: string | null): void {
    if (name) el('waveChip').textContent = name;
    el('bag').classList.toggle('away', !!name);
  },
  /** total이 0이면 끝이 없는 판 (끝없는 사냥터) */
  setWave(index: number, total: number): void {
    el('waveChip').textContent = L`웨이브 ${index + 1}` + (total ? ` / ${total}` : '');
  },
  /** 판 보너스: 방금 주운 것만 글로, 나머지는 물건 그림만 (사냥터에서는 아홉 개까지 쌓인다. 전체는 상태 화면에) */
  setBonuses(list: readonly { id: string; short: string; color: string }[]): void {
    const row = el('bonusRow');
    const before = row.children.length;
    row.innerHTML = list.map((b, i) => `<span class="bchip${i >= before ? ' pop' : ''}${i < list.length - 1 ? ' only' : ''}" style="--c:${b.color}">${bonusIcon(b.id)}${i < list.length - 1 ? '' : b.short}</span>`).join('');
  },
  /** 연속 정답 칸. 다 차면 반짝이고, 그 처치에서 말의 파동이 터진다 */
  setChant(n: number, need: number): void {
    const box = el('chantPips');
    const before = box.querySelectorAll('.on').length;
    box.innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < n ? 'on' : ''}${i < n && i >= before ? ' pop' : ''}"></i>`).join('');
    box.classList.toggle('full', n >= need);
  },
  setToggles(pixel: boolean, sound: boolean, music: boolean): void {
    el('btnMusic').innerHTML = L`배경음 <b>${music ? L('켬') : L('끔')}</b>`;
    el('btnPixel').innerHTML = L`도트 모드 <b>${pixel ? L('켬') : L('끔')}</b>`;
    el('btnSound').innerHTML = L`소리 <b>${sound ? L('켬') : L('끔')}</b>`;
  },
};
