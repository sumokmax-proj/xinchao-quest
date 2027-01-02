import { describe, expect, it } from 'vitest';
import shopJson from '../src/data/shop.json';
import { CONFIG } from '../src/config';
import { pierceHp, styleOf, weaponFeel } from '../src/combat/Weapon';
import { crossedPhase } from '../src/combat/BossPhases';
import { buy, emptyInventory, equip, gearEffects, sanitizeInventory, type ShopItem } from '../src/core/Shop';

const ITEMS = shopJson as ShopItem[];
const item = (id: string) => ITEMS.find((x) => x.id === id)!;

describe('무기 종류', () => {
  it('처음에는 검. 사면 바로 들고, 든 것을 다시 누르면 검으로', () => {
    let inv = emptyInventory();
    expect(styleOf(ITEMS, inv)).toBe('sword');
    inv = buy(item('spear'), inv, 1e9, ITEMS).inv;
    expect(styleOf(ITEMS, inv)).toBe('spear');
    inv = buy(item('hammer'), inv, 1e9, ITEMS).inv;
    expect(styleOf(ITEMS, inv)).toBe('hammer');
    inv = equip(ITEMS, inv, 'spear');
    expect(styleOf(ITEMS, inv)).toBe('spear');
    expect(styleOf(ITEMS, equip(ITEMS, inv, 'spear'))).toBe('sword');
  });
  it('장신구와 공격력은 그대로', () => {
    const before = { bag: [], gear: ['sword1', 'charm'], trinket: 'charm' };
    const after = buy(item('spear'), before, 1e9, ITEMS).inv;
    expect(after.trinket).toBe('charm');
    expect(gearEffects(ITEMS, after)).toEqual(gearEffects(ITEMS, before));
  });
  it('없는 무기는 들 수 없고, 저장에서도 걸러진다', () => {
    expect(styleOf(ITEMS, equip(ITEMS, emptyInventory(), 'spear'))).toBe('sword');
    expect(sanitizeInventory({ gear: [], style: 'spear' }).style).toBeUndefined();
    expect(sanitizeInventory({ gear: ['spear'], style: 'spear' }).style).toBe('spear');
  });
  it('한 적만 때리는 시간당 피해는 검이 가장 높다 (다른 무기는 쓸 때가 따로 있다)', () => {
    const dps = (s: 'sword' | 'spear' | 'hammer') => weaponFeel(s).power / weaponFeel(s).cooldown;
    expect(dps('spear')).toBeLessThan(dps('sword'));
    expect(dps('hammer')).toBeLessThan(dps('sword'));
    expect(weaponFeel('sword')).toMatchObject({ power: 1, cooldown: CONFIG.player.attackCooldown });
  });
});

describe('창이 꿰뚫은 뒤쪽 적', () => {
  it('피해는 받지만 쓰러지지 않는다', () => {
    expect(pierceHp(30, 30, 8, [], 0)).toBe(22);
    expect(pierceHp(5, 30, 8, [], 0)).toBe(1);
    expect(pierceHp(1, 30, 8, [], 0)).toBe(1);
  });
  it('대장의 단계 퀴즈를 건너뛰지 않는다', () => {
    const phases = [0.66, 0.33];
    const hp = pierceHp(70, 100, 50, phases, 0);
    expect(hp).toBeGreaterThan(66);
    expect(crossedPhase(hp, hp - 10, 100, phases, 0)).toBe(0); // 다음에 직접 때리면 퀴즈가 나온다
    expect(pierceHp(60, 100, 50, phases, 1)).toBe(34);
    expect(pierceHp(30, 100, 50, phases, 2)).toBe(1);
  });
});
