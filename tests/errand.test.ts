import { describe, expect, it } from 'vitest';
import villageJson from '../src/data/village.json';
import { ERRAND_DONE, errandOf, errandTarget, freshErrand, sanitizeErrand } from '../src/core/Errand';
import type { VillageData } from '../src/core/Village';

const V = villageJson as unknown as VillageData;
const all = V.npcs.map((n) => n.id);

describe('마을 심부름', () => {
  it('데이터: id가 겹치지 않고, 두 사람이 실제로 있고 서로 다르며, 보기 둘이 다르고 빈 글이 없음', () => {
    expect(new Set(V.errands.map((e) => e.id)).size).toBe(V.errands.length);
    for (const e of V.errands) {
      expect(all).toContain(e.from);
      expect(all).toContain(e.to);
      expect(e.from).not.toBe(e.to);
      for (const q of [e.tell, e.back]) {
        expect(q.right).not.toBe(q.wrong);
        for (const t of [q.q, q.ko, q.right, q.rightKo, q.wrong, q.wrongKo]) expect(t.length, e.id).toBeGreaterThan(0);
      }
      for (const l of [e.ask, e.reply]) expect(l.vi.length * l.ko.length).toBeGreaterThan(0);
    }
  });
  it('같은 날은 같은 심부름이고, 어디까지 했는지 남는다', () => {
    const a = errandOf(V.errands, freshErrand(), '2027-01-05', all)!;
    expect(a.state).toEqual({ day: '2027-01-05', id: a.errand.id, step: 0 });
    const b = errandOf(V.errands, { ...a.state, step: 2 }, '2027-01-05', all)!;
    expect(b.errand).toBe(a.errand);
    expect(b.state.step).toBe(2);
  });
  it('날이 바뀌면 새 심부름이고, 바로 전에 한 것은 나오지 않는다', () => {
    let s = freshErrand();
    const seen = new Set<string>();
    for (let d = 1; d <= 28; d++) {
      const before = s.id;
      const r = errandOf(V.errands, { ...s, step: 3 }, `2027-02-${String(d).padStart(2, '0')}`, all)!;
      expect(r.errand.id).not.toBe(before);
      expect(r.state.step).toBe(0);
      s = r.state;
      seen.add(s.id);
    }
    expect(seen.size).toBe(V.errands.length);
  });
  it('마을에 없는 사람의 심부름은 안 나온다', () => {
    const early = V.npcs.filter((n) => n.building === 'castle' || n.building === 'bakery').map((n) => n.id);
    for (let d = 1; d <= 20; d++) {
      const r = errandOf(V.errands, freshErrand(), `2027-03-${String(d).padStart(2, '0')}`, early)!;
      expect(early).toContain(r.errand.from);
      expect(early).toContain(r.errand.to);
    }
    expect(errandOf(V.errands, freshErrand(), '2027-03-01', ['lord'])).toBeNull();
  });
  it('말을 걸 사람: 부탁한 사람 → 받을 사람 → 부탁한 사람 → 끝', () => {
    const e = V.errands[0];
    expect([0, 1, 2, ERRAND_DONE].map((s) => errandTarget(e, s))).toEqual([e.from, e.to, e.from, null]);
  });
  it('깨진 저장은 처음 상태로', () => {
    expect(sanitizeErrand(null)).toEqual(freshErrand());
    expect(sanitizeErrand({ day: 'x', id: 'a', step: 1 })).toEqual(freshErrand());
    expect(sanitizeErrand({ day: '2027-01-01', id: 'a', step: 9 }).step).toBe(0);
    expect(sanitizeErrand({ day: '2027-01-01', id: 'a', step: 2 }).step).toBe(2);
  });
});
