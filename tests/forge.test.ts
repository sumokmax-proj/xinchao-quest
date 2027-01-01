import heroFile from '../public/models/hero.glb?raw';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import materials from '../src/data/materials.json';
import stages from '../src/data/stages.json';
import { addMaterial, freshForge, materialOf, nextUpgrade, rollDrop, sanitizeForge, shieldLook, swingLook, upgrade, withForge } from '../src/core/Forge';
import { parseSave } from '../src/core/Save';

const c = CONFIG.forge;

describe('재료 드롭', () => {
  it('연속 정답이 길수록 잘 나온다', () => {
    const rng = () => c.dropBase + 0.01;
    expect(rollDrop({ streak: 1, sure: false, dry: 0 }, rng).n).toBe(0);
    expect(rollDrop({ streak: 3, sure: false, dry: 0 }, rng).n).toBe(1);
  });
  it('연속 정답이 doubleStreak 이상이면 2개, 대장·부활 단어는 반드시 나오고 하나 더', () => {
    expect(rollDrop({ streak: c.doubleStreak, sure: false, dry: 0 }, () => 0).n).toBe(2);
    expect(rollDrop({ streak: 1, sure: true, dry: 0 }, () => 0.999).n).toBe(2);
  });
  it('불운 보정: 계속 꽝이어도 pity번 뒤에는 반드시 나온다', () => {
    let dry = 0;
    const got: number[] = [];
    for (let i = 0; i <= c.pity; i++) {
      const r = rollDrop({ streak: 1, sure: false, dry }, () => 0.999);
      got.push(r.n);
      dry = r.dry;
    }
    expect(got).toEqual([...Array(c.pity).fill(0), 1]);
    expect(dry).toBe(0);
  });
});

describe('강화', () => {
  it('모든 스테이지에 재료가 하나씩 있고, 단계마다 드는 재료가 실제로 있다', () => {
    for (const s of stages) expect(materials.filter((m) => m.stages.includes(s.id)), s.id).toHaveLength(1);
    expect(materialOf(materials, 'nowhere')).toBeNull();
    c.cost.forEach((step, i) => (step.kinds ?? [i]).forEach((k) => expect(materials[k], `+${i + 1}`).toBeDefined()));
    // 처음 지나가는 길(+1~+6)은 재료 하나씩, 단련부터는 여러 스테이지를 다시 가야 한다
    expect(c.cost.findIndex((s) => s.kinds)).toBe(materials.length);
  });
  it('재료와 골드가 모두 있어야 되고, 쓴 만큼 줄어든다', () => {
    const s = addMaterial(freshForge(), 'tre', c.cost[0].mats + 1);
    expect(upgrade(materials, s, 'weapon', c.cost[0].gold - 1).ok).toBe(false);
    expect(upgrade(materials, freshForge(), 'weapon', 1e9).ok).toBe(false);
    const r = upgrade(materials, s, 'weapon', c.cost[0].gold + 5);
    expect(r).toEqual({ ok: true, gold: 5, state: { mats: { tre: 1 }, weapon: 1, armor: 0, dry: 0 } });
    expect(s.weapon).toBe(0); // 원본은 그대로
  });
  it('단련: 재료가 모두 있어야 하고, 모두에서 빠진다', () => {
    const at = materials.length;
    const step = c.cost[at];
    const ids = step.kinds!.map((k) => materials[k].id);
    let s = { ...freshForge(), weapon: at };
    for (const id of ids.slice(1)) s = addMaterial(s, id, step.mats);
    expect(upgrade(materials, s, 'weapon', 1e9).ok).toBe(false);
    s = addMaterial(s, ids[0], step.mats + 3);
    const r = upgrade(materials, s, 'weapon', 1e9);
    expect(r.ok).toBe(true);
    expect(r.state.weapon).toBe(at + 1);
    expect(ids.map((id) => r.state.mats[id])).toEqual([3, ...ids.slice(1).map(() => 0)]);
  });
  it('끝 단계에서는 더 올릴 수 없다', () => {
    const s = { ...freshForge(), armor: c.cost.length };
    expect(nextUpgrade(materials, s, 'armor', 1e9).max).toBe(true);
    expect(upgrade(materials, s, 'armor', 1e9).ok).toBe(false);
  });
  it('효과: 공격력은 더하고, 방어는 남은 피해에 곱한다 (다 올려도 절반 넘게 막지 않음)', () => {
    const full = withForge({ attack: 14, guard: 0.3 }, { ...freshForge(), weapon: c.cost.length, armor: c.cost.length });
    expect(full.attack).toBe(14 + c.cost.length * c.attackPerLevel);
    expect(full.guard).toBeGreaterThan(0.3);
    expect(full.guard).toBeLessThan(0.55);
  });
  it('베기 궤적: 단계마다 색이 다르고, 단련부터 커지고, 빨강(위험 예고 색)은 없다', () => {
    const looks = Array.from({ length: c.cost.length + 1 }, (_, i) => swingLook(i));
    expect(new Set(looks.slice(0, 8).map((l) => l.color)).size).toBe(8);
    expect(looks.slice(0, 7).every((l) => l.scale === 1)).toBe(true);
    for (let i = 7; i < looks.length; i++) expect(looks[i].scale).toBeGreaterThan(looks[i - 1].scale);
    for (const l of looks) {
      const [r, g] = [1, 3].map((k) => parseInt(l.color.slice(k, k + 2), 16));
      expect(g, l.color).toBeGreaterThan(r * 0.6);
    }
  });
  it('갑옷 강화: 강화 전에는 방패가 없고, 단계마다 모양이나 색·크기가 달라진다', () => {
    expect(shieldLook(0)).toBeNull();
    const looks = Array.from({ length: c.cost.length }, (_, i) => JSON.stringify(shieldLook(i + 1)));
    expect(new Set(looks).size).toBe(c.cost.length);
    expect(shieldLook(4)!.part).toBe('Badge_Shield');
  });
  it('방패 부품 이름이 주인공 모델 안에 있다', () => {
    for (const s of c.shields) expect(heroFile).toContain(`"${s.part}"`);
  });
  it('저장: 예전 저장에는 없고, 깨진 값은 고친다', () => {
    expect(parseSave('{"profile":{"level":5}}').forge).toEqual(freshForge());
    expect(sanitizeForge({ weapon: 99, armor: -2, dry: 'x', mats: { tre: 3, thep: 'a' } })).toEqual({ weapon: c.cost.length, armor: 0, dry: 0, mats: { tre: 3 } });
  });
});
