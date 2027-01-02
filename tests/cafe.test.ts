import { describe, expect, it } from 'vitest';
import villageJson from '../src/data/village.json';
import wordsJson from '../src/data/words.json';
import { addCup, makeOrders, MAX_CUPS, orderKo, orderVi, sameOrder } from '../src/core/Cafe';
import { pathEnd } from '../src/core/Errand';
import type { VillageData } from '../src/core/Village';
import { parseSave } from '../src/core/Save';
import { seeded } from './helpers';

const v = villageJson as unknown as VillageData;
const { cafe } = v;
const key = (x: { c: number; r: number }) => x.c + ',' + x.r;

describe('카페 일손 돕기', () => {
  it('주문: 첫 주문은 한 가지, 그다음은 두 가지이고 잔 수가 서로 다르다. 잇달아 같은 주문은 없다', () => {
    for (let seed = 0; seed < 200; seed++) {
      const o = makeOrders(3, 3, seeded(seed));
      expect(o.map((x) => x.filter((n) => n > 0).length)).toEqual([1, 2, 2]);
      for (const x of o) {
        const cups = x.filter((n) => n > 0);
        expect(new Set(cups).size).toBe(cups.length);
        expect(Math.max(...cups)).toBeLessThanOrEqual(MAX_CUPS);
      }
      expect(sameOrder(o[1], o[2])).toBe(false);
    }
  });
  it('주문 문장: 베트남어와 뜻', () => {
    expect(orderVi([2, 0, 1], cafe.drinks)).toBe('Cho tôi hai cốc cà phê và một cốc nước nhé.');
    expect(orderKo([2, 0, 1], cafe.drinks)).toBe('커피 두 잔, 물 한 잔 주세요.');
  });
  it('한 잔씩 늘고, 세 잔 다음은 0 (잘못 담아도 되돌릴 수 있게)', () => {
    let t = [0, 0, 0];
    const seen = [1, 2, 3, 4].map(() => (t = addCup(t, 1))[1]);
    expect(seen).toEqual([1, 2, 3, 0]);
  });
  it('주문에 쓰는 말은 모두 3스테이지까지 배운 말', () => {
    const known = new Set((wordsJson as { vi: string; topic: string }[]).filter((w) => ['숫자', '카페'].includes(w.topic)).map((w) => w.vi));
    for (const x of ['một', 'hai', 'ba', 'cốc', 'cho tôi', ...cafe.drinks.map((d) => d.vi)]) expect(known.has(x), x).toBe(true);
  });
  it('음료 탁자는 빈 땅에 있고, 사람·꾸미기 물건·심부름 자리와 겹치지 않는다', () => {
    const used = new Set([...v.npcs.map((n) => n.at), ...v.decor.flatMap((d) => d.at), v.arrow, v.start, ...v.errands.flatMap((e) => (e.path ? [pathEnd(v.arrow, e.path), ...e.path.decoys] : []))].map(key));
    expect(cafe.stands).toHaveLength(cafe.drinks.length);
    for (const s of cafe.stands) {
      expect(v.rows[s.r][s.c]).toBe('.');
      expect(used.has(key(s)), key(s)).toBe(false);
    }
    expect(v.npcs.some((n) => n.id === cafe.host)).toBe(true);
  });
  it('도운 날이 저장된다', () => {
    expect(parseSave('{"cafe":"2027-01-02"}').cafe).toBe('2027-01-02');
    expect(parseSave('{"cafe":3}').cafe).toBe('');
  });
});

describe('카페 주문: 한국어 배우기', () => {
  it('주문은 한국어로, 뜻은 베트남어로', () => {
    const drinks = [{ vi: '커피', ko: 'cà phê', color: '' }, { vi: '물', ko: 'nước', color: '' }];
    expect(orderVi([2, 1], drinks, 'ko')).toBe('커피 두 잔, 물 한 잔 주세요.');
    expect(orderKo([2, 1], drinks, 'ko')).toBe('Cho tôi hai cốc cà phê và một cốc nước nhé.');
  });
});
