import { describe, expect, it } from 'vitest';
import villageJson from '../src/data/village.json';
import stages from '../src/data/stages.json';
import { ERRAND_DONE, errandFind, errandOf, errandTarget, pathEnd, freshErrand, sanitizeErrand } from '../src/core/Errand';
import type { VillageData } from '../src/core/Village';

const V = villageJson as unknown as VillageData;
const all = V.npcs.map((n) => n.id);

describe('마을 심부름', () => {
  it('데이터: id가 겹치지 않고, 두 사람이 실제로 있고 서로 다르며, 보기 둘이 다르고 빈 글이 없음', () => {
    expect(new Set(V.errands.map((e) => e.id)).size).toBe(V.errands.length);
    for (const e of V.errands) {
      expect(all).toContain(e.from);
      // 전하기(to·tell·reply)이거나 찾아 오기(find)이거나 둘 중 하나
      expect(!!e.find !== !!e.path, e.id).toBe(!e.to && !e.tell && !e.reply);
      if (e.to) expect(all).toContain(e.to);
      expect(e.from).not.toBe(e.to);
      if (e.find) {
        expect(stages.map((s) => s.id)).toContain(e.find.stage);
        expect(e.find.item.vi).not.toBe(e.find.decoy.vi);
      }
      for (const q of e.tell ? [e.tell, e.back] : [e.back]) {
        expect(q.right).not.toBe(q.wrong);
        for (const t of [q.q, q.ko, q.right, q.rightKo, q.wrong, q.wrongKo]) expect(t.length, e.id).toBeGreaterThan(0);
      }
      for (const l of [e.ask, e.reply ?? e.ask]) expect(l.vi.length * l.ko.length).toBeGreaterThan(0);
    }
  });
  it('길 듣고 찾기: 들은 말과 길이 같고, 세 곳 모두 걸어갈 수 있고, 가는 길에 다른 곳을 밟지 않는다', () => {
    const num = ['', 'một', 'hai', 'ba', 'bốn', 'năm'];
    const free = (c: number, r: number) => V.rows[r][c] === '.' && !V.npcs.some((n) => n.at.c === c && n.at.r === r);
    for (const e of V.errands.filter((x) => x.path)) {
      const p = e.path!;
      expect(e.ask.vi).toContain(`đi thẳng ${num[p.go]} bước, ${p.turn === 'left' ? 'rẽ trái' : 'rẽ phải'}, đi ${num[p.then]} bước`);
      const end = pathEnd(V.arrow, p);
      const spots = [end, ...p.decoys];
      expect(new Set(spots.map((s) => `${s.c},${s.r}`)).size).toBe(3);
      const side = p.turn === 'left' ? -1 : 1;
      const way = [...Array.from({ length: p.go + 1 }, (_, i) => ({ c: V.arrow.c, r: V.arrow.r - i })), ...Array.from({ length: p.then }, (_, i) => ({ c: V.arrow.c + side * (i + 1), r: end.r }))];
      for (const w of [...way, ...spots]) expect(free(w.c, w.r), `${e.id} ${w.c},${w.r}`).toBe(true);
      for (const d of p.decoys) expect(way).not.toContainEqual(d);
      // 부탁받은 자리에서 바로 밟히지 않게
      const from = V.npcs.find((n) => n.id === e.from)!.at;
      for (const s of spots) expect(Math.abs(s.c - from.c) + Math.abs(s.r - from.r)).toBeGreaterThan(1);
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
    for (let d = 1; d <= 60; d++) {
      const before = s.id;
      const r = errandOf(V.errands, { ...s, step: 3 }, `2027-${d > 30 ? '04' : '06'}-${String(((d - 1) % 30) + 1).padStart(2, '0')}`, all)!;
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
      if (r.errand.to) expect(early).toContain(r.errand.to);
    }
    expect(errandOf(V.errands, freshErrand(), '2027-03-01', ['smith'])).toBeNull();
  });
  it('말을 걸 사람: 부탁한 사람 → 받을 사람 → 부탁한 사람 → 끝', () => {
    const e = V.errands[0];
    expect([0, 1, 2, ERRAND_DONE].map((s) => errandTarget(e, s))).toEqual([e.from, e.to, e.from, null]);
  });
  it('찾아 오기: 깬 스테이지만 나오고, 찾는 동안에는 말을 걸 사람이 없고, 그 스테이지에서만 물건이 나온다', () => {
    const finds = V.errands.filter((e) => e.find);
    for (let d = 1; d <= 20; d++) {
      const day = `2027-05-${String(d).padStart(2, '0')}`;
      expect(errandOf(finds, freshErrand(), day, all, () => false)).toBeNull();
      expect(errandOf(finds, freshErrand(), day, all, (s) => s === 'market')!.errand.id).toBe('hat');
    }
    const e = finds[0];
    expect([0, 1, 2, 3].map((s) => errandTarget(e, s))).toEqual([e.from, null, e.from, null]);
    expect(errandFind(e, 1, e.find!.stage)).toBe(e.find);
    expect(errandFind(e, 1, 'meadow')).toBeNull();
    expect(errandFind(e, 2, e.find!.stage)).toBeNull();
    expect(errandFind(null, 1, 'market')).toBeNull();
  });
  it('하던 심부름은 날이 바뀌어도 이어지고, 시작 전이면 새로 바뀐다', () => {
    const s = { day: '2027-01-05', id: 'hat', step: 1 };
    expect(errandOf(V.errands, s, '2027-01-07', all)!.state).toBe(s);
    expect(errandOf(V.errands, { ...s, step: 0 }, '2027-01-07', all)!.errand.id).not.toBe('hat');
  });
  it('깨진 저장은 처음 상태로', () => {
    expect(sanitizeErrand(null)).toEqual(freshErrand());
    expect(sanitizeErrand({ day: 'x', id: 'a', step: 1 })).toEqual(freshErrand());
    expect(sanitizeErrand({ day: '2027-01-01', id: 'a', step: 9 }).step).toBe(0);
    expect(sanitizeErrand({ day: '2027-01-01', id: 'a', step: 2 }).step).toBe(2);
  });
});
