import { describe, expect, it } from 'vitest';
import shopJson from '../src/data/shop.json';
import { CONFIG } from '../src/config';
import { freshProfile, heroStatsFor } from '../src/core/Progress';
import { emptyInventory, type ShopItem } from '../src/core/Shop';
import { equipped, statusSummary } from '../src/core/Status';

const ITEMS = ((Array.isArray(shopJson) ? shopJson : (shopJson as { items: unknown[] }).items) as ShopItem[]);
const prof = (level: number) => ({ ...freshProfile(), level });
const stat = (s: ReturnType<typeof statusSummary>, label: string) => s.stats.find((x) => x.label === label)!;

describe('상태창', () => {
  it('장비 없음: 기본 값만, 장비 칸은 비어 있음, 가방 기본 칸', () => {
    const s = statusSummary(prof(13), emptyInventory(), ITEMS, 999);
    const base = heroStatsFor(13, 0);
    expect(stat(s, '공격력').value).toBe(String(base.attack));
    expect(stat(s, '공격력').gear).toBe('');
    expect(stat(s, '받는 피해').value).toBe('0%');
    expect(stat(s, '퀴즈 시간').value).toBe(`${CONFIG.quiz.timeLimit}초`);
    expect(s.slots.every((x) => x.item === null)).toBe(true);
    expect(s.bagSlots).toBe(CONFIG.food.bagSlots);
    expect(s.hp).toBe(base.maxHp); // 최대 HP를 넘지 않음
  });
  it('검·갑옷·모래시계: 합계와 장비 몫이 따로', () => {
    const inv = { bag: ['banhmi'], gear: ['sword1', 'armor1', 'hourglass'], trinket: 'hourglass' };
    const s = statusSummary(prof(1), inv, ITEMS, 50);
    expect(stat(s, '공격력').value).toBe(String(CONFIG.player.attack + 6));
    expect(stat(s, '공격력').gear).toBe('강철 검 +6');
    expect(stat(s, '받는 피해').value).toBe('-15%');
    expect(stat(s, '퀴즈 시간').value).toBe(`${CONFIG.quiz.timeLimit + 2}초`);
    expect(s.bag.map((x) => x.id)).toEqual(['banhmi']);
    expect(s.hp).toBe(50);
  });
  it('무기는 가장 높은 단계만, 장신구는 착용 중인 것만', () => {
    const inv = { bag: [], gear: ['sword1', 'sword2', 'hourglass', 'lunchbox'], trinket: 'lunchbox' };
    const eq = equipped(ITEMS, inv);
    expect(eq.weapon?.id).toBe('sword2');
    expect(eq.trinket?.id).toBe('lunchbox');
    const s = statusSummary(prof(1), inv, ITEMS, 1);
    expect(stat(s, '퀴즈 시간').gear).toBe('');
    expect(s.bagSlots).toBe(CONFIG.food.bagSlots + 1);
  });
});
