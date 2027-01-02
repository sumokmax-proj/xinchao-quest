import { describe, expect, it } from 'vitest';
import shopJson from '../src/data/shop.json';
import { answerHeal, canEat, foodUse, hurtRegen, tickRegen } from '../src/core/Food';
import { shouldRest, startHp } from '../src/core/Progress';
import type { ShopItem } from '../src/core/Shop';

const ITEMS = shopJson as ShopItem[];
const item = (id: string) => ITEMS.find((x) => x.id === id)!;

describe('음식마다 쓰임새가 다르다', () => {
  it('반미: 바로 조금 (최대 HP 100이면 25)', () => {
    expect(foodUse(item('banhmi'), 100)).toEqual({ heal: 25, regen: null, waveAtk: 0, quizBoost: null });
  });
  it('쌀국수: 즉시 회복 없이 6초 동안 60', () => {
    const u = foodUse(item('pho'), 100);
    expect(u.heal).toBe(0);
    expect(u.regen).toEqual({ left: 60, rate: 10 });
  });
  it('분짜: 조금 회복 + 이번 웨이브 공격력', () => {
    expect(foodUse(item('bunCha'), 100)).toMatchObject({ heal: 10, waveAtk: 0.3, regen: null });
  });
  it('에그커피: 회복 없이 다음 퀴즈 3개 +2초', () => {
    expect(foodUse(item('caPheTrung'), 100)).toEqual({ heal: 0, regen: null, waveAtk: 0, quizBoost: { seconds: 2, count: 3 } });
  });
  it('네 음식의 효과 종류가 서로 겹치지 않음', () => {
    const kind = (id: string) => {
      const u = foodUse(item(id), 100);
      return [u.heal > 0 && !u.waveAtk, !!u.regen, u.waveAtk > 0, !!u.quizBoost].join();
    };
    const kinds = ['banhmi', 'pho', 'bunCha', 'caPheTrung'].map(kind);
    expect(new Set(kinds).size).toBe(4);
  });
});

describe('먹어도 되나', () => {
  it('HP가 가득이면 회복만 하는 음식은 아낀다', () => {
    expect(canEat(item('banhmi'), 100, 100)).toBe(false);
    expect(canEat(item('pho'), 100, 100)).toBe(false);
    expect(canEat(item('banhmi'), 99, 100)).toBe(true);
  });
  it('분짜·에그커피는 HP가 가득이어도 먹을 수 있음', () => {
    expect(canEat(item('bunCha'), 100, 100)).toBe(true);
    expect(canEat(item('caPheTrung'), 100, 100)).toBe(true);
  });
});

describe('천천히 회복 (쌀국수)', () => {
  it('초당 rate만큼, 남은 양을 넘지 않음', () => {
    const a = tickRegen({ left: 60, rate: 10 }, 1);
    expect(a.healed).toBeCloseTo(10);
    expect(a.regen?.left).toBeCloseTo(50);
    const b = tickRegen({ left: 5, rate: 10 }, 1);
    expect(b.healed).toBeCloseTo(5);
    expect(b.regen).toBeNull();
  });
  it('6초면 다 회복', () => {
    let r = foodUse(item('pho'), 140).regen;
    let total = 0;
    for (let i = 0; i < 400 && r; i++) {
      const t = tickRegen(r, 1 / 60);
      r = t.regen;
      total += t.healed;
    }
    expect(total).toBeCloseTo(84);
    expect(r).toBeNull();
  });
  it('맞으면 남은 회복이 반으로', () => {
    expect(hurtRegen({ left: 40, rate: 10 }, 0.5)).toEqual({ left: 20, rate: 10 });
    expect(hurtRegen(null, 0.5)).toBeNull();
  });
  it('없으면 아무 일 없음', () => {
    expect(tickRegen(null, 1)).toEqual({ regen: null, healed: 0 });
  });
});

describe('체력 흐름', () => {
  it('정답 처치 회복: 최대 HP의 비율, 최소 1', () => {
    expect(answerHeal(100, 0.04)).toBe(4);
    expect(answerHeal(140, 0.04)).toBe(6);
    expect(answerHeal(10, 0.04)).toBe(1);
  });
  it('판 시작 HP: 잃은 만큼 빼되 최소 1, 레벨이 올라 최대 HP가 늘면 그만큼 여유', () => {
    expect(startHp(140, 0)).toBe(140);
    expect(startHp(140, 60)).toBe(80);
    expect(startHp(140, 500)).toBe(1);
    expect(startHp(150, 60)).toBe(90);
  });
  it('이겼어도 HP가 적으면 마을에서 쉬라고 알린다', () => {
    expect(shouldRest({ now: 60, max: 100 })).toBe(true);
    expect(shouldRest({ now: 70, max: 100 })).toBe(false);
    expect(shouldRest(null)).toBe(false);
  });
});
