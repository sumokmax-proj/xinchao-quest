import { describe, expect, it } from 'vitest';
import shopJson from '../src/data/shop.json';
import villageJson from '../src/data/village.json';
import { buy, canBuy, emptyInventory, gearEffects, sanitizeInventory, type ShopItem } from '../src/core/Shop';
import { freshQuestion, questionsFor, touchAt, type VillageData } from '../src/core/Village';
import { pathEnd } from '../src/core/Errand';
import { DECOR_IDS } from '../src/render/decor';

const SHOP = shopJson as ShopItem[];
const V = villageJson as unknown as VillageData;
const decor = SHOP.filter((x) => x.shop === 'decor');
const ids = decor.map((x) => x.id);
const key = (c: number, r: number) => `${c},${r}`;

describe('마을 꾸미기', () => {
  it('파는 것마다 모양과 놓을 칸이 있다', () => {
    expect([...ids].sort()).toEqual(V.decor.map((d) => d.id).sort());
    expect([...ids].sort()).toEqual([...DECOR_IDS].sort());
  });
  it('사면 내 것이 되고 두 번은 못 사고, 능력치는 그대로다', () => {
    const r = buy(decor[0], emptyInventory(), 1e7, SHOP);
    expect(r.ok).toBe(true);
    expect(r.gold).toBe(1e7 - decor[0].price);
    expect(canBuy(decor[0], r.inv, 1e7, SHOP)).toBe('owned');
    const all = { ...emptyInventory(), gear: ids };
    expect(gearEffects(SHOP, all)).toEqual(gearEffects(SHOP, emptyInventory()));
    expect(sanitizeInventory(JSON.parse(JSON.stringify(all))).gear).toEqual(ids);
  });
  it('사기 전에는 빈 칸이고, 산 뒤에는 부딪힌다', () => {
    const at = V.decor[0].at[0];
    expect(touchAt(V, V.npcs, at.c, at.r).kind).toBe('none');
    expect(touchAt(V, V.npcs, at.c, at.r, ids)).toMatchObject({ kind: 'decor', id: V.decor[0].id });
  });
  it('산 물건은 곁의 사람이 알아보고, 안 산 물건 이야기는 아무도 하지 않는다', () => {
    const askers = V.npcs.filter((n) => n.role === 'question').map((n) => n.id);
    for (const n of askers) expect(questionsFor(V, n, []).some((q) => q.about)).toBe(false);
    for (const id of ids) {
      const who = askers.filter((n) => questionsFor(V, n, [id]).some((q) => q.about === id));
      expect(who, id).toHaveLength(1);
      expect(freshQuestion(V, who[0], new Set([id]))?.about).toBe(id);
      expect(freshQuestion(V, who[0], new Set())).toBeNull();
    }
  });
  it('다 사도 길이 막히지 않는다: 모든 사람·성문·심부름 칸에 갈 수 있다', () => {
    const solid = new Set([...V.decor.flatMap((d) => d.at), ...V.npcs.map((n) => n.at)].map((a) => key(a.c, a.r)));
    expect(solid.size).toBe(V.decor.flatMap((d) => d.at).length + V.npcs.length); // 겹치지 않음
    V.decor.flatMap((d) => d.at).forEach((a) => expect(V.rows[a.r][a.c]).toBe('.'));
    const seen = new Set([key(V.start.c, V.start.r)]);
    const todo = [V.start];
    while (todo.length) {
      const p = todo.pop()!;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [c, r] = [p.c + dc, p.r + dr];
        if (seen.has(key(c, r)) || V.rows[r]?.[c] !== '.' || solid.has(key(c, r))) continue;
        seen.add(key(c, r));
        todo.push({ c, r });
      }
    }
    const beside = (c: number, r: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => seen.has(key(c + dc, r + dr)));
    V.npcs.forEach((n) => expect(beside(n.at.c, n.at.r), n.id).toBe(true));
    V.rows.forEach((row, r) => [...row].forEach((ch, c) => ch === '.' && !solid.has(key(c, r)) && expect(seen.has(key(c, r)), key(c, r)).toBe(true)));
    for (const e of V.errands.filter((x) => x.path)) {
      const p = e.path!;
      const end = pathEnd(V.arrow, p);
      for (const s of [end, ...p.decoys]) expect(seen.has(key(s.c, s.r)), e.id).toBe(true);
      // 들은 길 그대로 걸을 수 있다
      for (let i = 0; i <= p.go; i++) expect(solid.has(key(V.arrow.c, V.arrow.r - i)), e.id).toBe(false);
      for (let i = 1; i <= p.then; i++) expect(solid.has(key(V.arrow.c + (p.turn === 'left' ? -i : i), end.r)), e.id).toBe(false);
    }
  });
});
