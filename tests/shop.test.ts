import { describe, expect, it } from 'vitest';
import shopJson from '../src/data/shop.json';
import { bagSize, buy, canBuy, emptyInventory, equip, gearEffects, guardedDamage, sanitizeInventory, suggestPurchase, takeFromBag, type Inventory, type ShopItem } from '../src/core/Shop';

const ITEMS = shopJson as ShopItem[];
const item = (id: string) => ITEMS.find((x) => x.id === id)!;

describe('shop.json', () => {
  it('id가 겹치지 않고, 가격은 양수, requires는 있는 장비', () => {
    expect(new Set(ITEMS.map((x) => x.id)).size).toBe(ITEMS.length);
    ITEMS.forEach((x) => {
      expect(x.price).toBeGreaterThan(0);
      if (x.requires) expect(ITEMS.some((y) => y.id === x.requires)).toBe(true);
    });
  });
});

const inv = (o: Partial<Inventory> = {}): Inventory => ({ ...emptyInventory(), ...o });

describe('사기', () => {
  it('골드가 모자라면 못 삼', () => {
    expect(canBuy(item('banhmi'), emptyInventory(), 10000, ITEMS)).toBe('gold');
  });
  it('음식을 사면 가방 끝 칸에, 골드 차감', () => {
    const r = buy(item('banhmi'), inv({ bag: ['pho'] }), 50000, ITEMS);
    expect(r.ok).toBe(true);
    expect(r.inv.bag).toEqual(['pho', 'banhmi']);
    expect(r.gold).toBe(35000);
  });
  it('가방은 3칸: 가득이면 못 삼', () => {
    expect(canBuy(item('banhmi'), inv({ bag: ['banhmi', 'pho', 'bunCha'] }), 1e9, ITEMS)).toBe('full');
  });
  it('도시락통을 차면 가방 +1칸, 다른 장신구로 바꾸면 다시 3칸', () => {
    const full = inv({ bag: ['banhmi', 'pho', 'bunCha'], gear: ['lunchbox', 'hourglass'], trinket: 'lunchbox' });
    expect(bagSize(ITEMS, full)).toBe(4);
    expect(canBuy(item('banhmi'), full, 1e9, ITEMS)).toBe('ok');
    expect(bagSize(ITEMS, equip(ITEMS, full, 'hourglass'))).toBe(3);
  });
  it('장비는 한 번만', () => {
    const r = buy(item('sword1'), emptyInventory(), 1e9, ITEMS);
    expect(canBuy(item('sword1'), r.inv, 1e9, ITEMS)).toBe('owned');
  });
  it('황금 검은 강철 검이 있어야', () => {
    expect(canBuy(item('sword2'), emptyInventory(), 1e9, ITEMS)).toBe('requires');
    const r = buy(item('sword1'), emptyInventory(), 1e9, ITEMS);
    expect(canBuy(item('sword2'), r.inv, 1e9, ITEMS)).toBe('ok');
  });
  it('못 사면 그대로', () => {
    const before = emptyInventory();
    const r = buy(item('sword1'), before, 0, ITEMS);
    expect(r).toEqual({ inv: before, gold: 0, ok: false });
  });
});

describe('장신구는 하나만', () => {
  it('처음 산 장신구는 바로 착용, 두 번째는 착용하지 않음', () => {
    let r = buy(item('hourglass'), emptyInventory(), 1e9, ITEMS);
    expect(r.inv.trinket).toBe('hourglass');
    r = buy(item('charm'), r.inv, 1e9, ITEMS);
    expect(r.inv.trinket).toBe('hourglass');
  });
  it('효과는 착용 중인 것만', () => {
    const both = inv({ gear: ['hourglass', 'charm'], trinket: 'hourglass' });
    expect(gearEffects(ITEMS, both)).toMatchObject({ quizTime: 2, charms: 0 });
    expect(gearEffects(ITEMS, equip(ITEMS, both, 'charm'))).toMatchObject({ quizTime: 0, charms: 1 });
  });
  it('가지지 않은 장신구나 무기는 착용할 수 없음', () => {
    const a = inv({ gear: ['hourglass', 'sword1'], trinket: 'hourglass' });
    expect(equip(ITEMS, a, 'charm')).toBe(a);
    expect(equip(ITEMS, a, 'sword1')).toBe(a);
  });
  it('장비는 모두 무기·갑옷·장신구·무기 종류 칸 중 하나', () => {
    ITEMS.filter((x) => x.kind === 'gear').forEach((x) => expect(['weapon', 'armor', 'trinket', 'style']).toContain(x.slot));
  });
});

describe('가방에서 꺼내기와 장비 효과', () => {
  it('index번 칸을 꺼내면 뒤 칸이 당겨짐', () => {
    const r = takeFromBag(inv({ bag: ['banhmi', 'pho', 'bunCha'] }), 1);
    expect(r).toMatchObject({ ok: true, id: 'pho' });
    expect(r.inv.bag).toEqual(['banhmi', 'bunCha']);
    expect(takeFromBag(emptyInventory(), 0).ok).toBe(false);
  });
  it('무기·갑옷은 가장 높은 단계만', () => {
    const fx = gearEffects(ITEMS, inv({ gear: ['sword1', 'sword2', 'armor1'] }));
    expect(fx).toEqual({ attack: 14, guard: 0.15, quizTime: 0, charms: 0, bagSlots: 0 });
  });
  it('갑옷 피해 감소, 최소 1', () => {
    expect(guardedDamage(20, 0.3)).toBe(14);
    expect(guardedDamage(1, 0.3)).toBe(1);
  });
  it('모든 음식은 반미 가게, 장비는 대장간', () => {
    ITEMS.forEach((x) => expect(x.shop).toBe(x.kind === 'consumable' ? 'food' : x.kind));
  });
});

describe('저장 값 고치기', () => {
  it('깨진 값은 버림', () => {
    expect(sanitizeInventory({ bag: ['banhmi', 3], gear: ['sword1', 3], trinket: 'nope' })).toEqual({ bag: ['banhmi'], gear: ['sword1'], trinket: null });
    expect(sanitizeInventory(null)).toEqual(emptyInventory());
  });
  it('예전 저장(음식 개수): 쌀국수 → 분짜 → 반미 순으로 가방 3칸까지', () => {
    expect(sanitizeInventory({ items: { banhmi: 4, pho: 1, caPheTrung: 2 }, gear: [] }).bag).toEqual(['pho', 'banhmi', 'banhmi']);
  });
  it('예전 저장(장신구 여럿): 부적 하나만 착용', () => {
    expect(sanitizeInventory({ items: {}, gear: ['hourglass', 'charm'] }).trinket).toBe('charm');
    expect(sanitizeInventory({ items: {}, gear: ['hourglass'] }).trinket).toBe('hourglass');
  });
});

describe('쓰러졌을 때 장비 권하기', () => {
  const gearInv = (gear: string[] = []) => ({ ...emptyInventory(), gear });
  const items = shopJson as ShopItem[];

  it('살 수 있으면 갑옷부터', () => {
    expect(suggestPurchase(items, gearInv(), 500000)?.id).toBe('armor1');
  });
  it('가진 것은 건너뛰고 다음 것', () => {
    expect(suggestPurchase(items, gearInv(['armor1']), 500000)?.id).toBe('sword1');
    expect(suggestPurchase(items, gearInv(['armor1', 'sword1']), 500000)?.id).toBe('armor2');
  });
  it('골드가 모자라거나 다 가졌으면 아무것도 권하지 않음', () => {
    expect(suggestPurchase(items, gearInv(), 1000)).toBeNull();
    expect(suggestPurchase(items, gearInv(['armor1', 'sword1', 'armor2', 'sword2']), 9_000_000)).toBeNull();
  });
});
