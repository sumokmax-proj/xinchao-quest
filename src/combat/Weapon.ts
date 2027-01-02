import { CONFIG } from '../config';
import type { Inventory, ShopItem } from '../core/Shop';

/**
 * 무기 종류 (순수 로직, 결정 #53). 공격력·강화는 어느 무기로 바꿔도 그대로이고, **싸우는 방법**만 달라진다.
 * 검: 기본 / 창: 조금 약하지만 바로 뒤의 적까지 꿰뚫음 / 망치: 느리고 묵직함, 방패를 뚫음
 */
export type WeaponStyle = 'sword' | 'spear' | 'hammer';

export const styleOf = (items: readonly ShopItem[], inv: Inventory): WeaponStyle => items.find((x) => x.id === inv.style && inv.gear.includes(x.id))?.style ?? 'sword';

export const weaponFeel = (s: WeaponStyle, c = CONFIG.weapon) => c[s];

/**
 * 창에 꿰뚫린 뒤쪽 적의 남은 HP. 쓰러뜨리지는 않는다: 마지막 일격(퀴즈)은 늘 바로 앞의 적 하나.
 * 대장의 "단계 퀴즈" 선도 넘지 않는다 (넘으면 그 퀴즈를 건너뛰게 되므로)
 */
export function pierceHp(hp: number, maxHp: number, damage: number, phases: readonly number[], done: number): number {
  const line = phases.slice(done).find((p) => hp > maxHp * p);
  const floor = line === undefined ? 1 : Math.floor(maxHp * line) + 1;
  return Math.min(hp, Math.max(floor, hp - damage));
}
