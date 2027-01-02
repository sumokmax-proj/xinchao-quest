import { describe, expect, it } from 'vitest';
import stagesJson from '../src/data/stages.json';
import { CONFIG, type EnemyKind } from '../src/config';
import { dayKey } from '../src/core/Daily';
import { sanitizeProfile } from '../src/core/Progress';
import { hardStage, refStage } from '../src/core/Replay';
import { hasBegun, lastUnlocked, scaleEnemy, type StageData } from '../src/core/Stages';
import { daysLeft, giant, weekBoss, weekKey, weekStage } from '../src/core/Week';
import { getMap } from '../src/world/maps';

const S = stagesJson as StageData[];
const c = CONFIG.week;
const rec = (n: number) => Object.fromEntries(S.slice(0, n).map((s) => [s.id, { clears: 1, best: 0, stars: 1 }]));
const days = Array.from({ length: 400 }, (_, i) => dayKey(new Date(2026, 11, 20 + i, 12)));
const hangul = { ...S[0], id: 'hangul' };

describe('이번 주의 대장', () => {
  it('월요일마다 바뀌고 한 주 동안 같다 (해가 바뀌어도)', () => {
    expect(weekKey('2027-01-02')).toBe('2026-12-28');
    expect(weekKey('2027-01-03')).toBe('2026-12-28');
    expect(weekKey('2027-01-04')).toBe('2027-01-04');
    expect([daysLeft('2027-01-04'), daysLeft('2027-01-02'), daysLeft('2027-01-03')]).toEqual([7, 2, 1]);
    const byWeek = new Map<string, Set<string>>();
    for (const d of days) byWeek.set(weekKey(d), (byWeek.get(weekKey(d)) ?? new Set()).add(weekBoss(d, rec(10))!.kind));
    expect([...byWeek.values()].every((s) => s.size === 1)).toBe(true);
    const order = [...byWeek.values()].map((s) => [...s][0]);
    order.slice(1).forEach((k, i) => expect(k).not.toBe(order[i]));
    expect(new Set(order).size).toBe(c.bosses.length);
  });
  it('네 번째 스테이지를 깬 뒤 열리고, 만나 본 몬스터만 나온다', () => {
    for (const d of days) {
      expect(weekBoss(d, rec(3))).toBeNull();
      const b = weekBoss(d, rec(4))!;
      expect(rec(4)[b.from]).toBeDefined();
    }
    for (const b of c.bosses) {
      const met = S.slice(0, S.findIndex((s) => s.id === b.from) + 1).flatMap((s) => s.waves.flatMap((w) => w.enemies));
      expect(met).toContain(b.kind);
      expect(met).toContain(b.helper);
      expect(getMap(b.map).rows.length).toBeGreaterThan(0);
    }
  });
  it('세기는 레벨을 따르고, 거대 몬스터는 더 크고 퀴즈가 더 많다', () => {
    const at = (lv: number) => weekStage(c.bosses[0], S, lv);
    expect(at(16).power).toBeGreaterThan(at(7).power);
    for (const b of c.bosses) {
      const kind = b.kind as EnemyKind;
      const st = weekStage(b, S, 9);
      expect(st.waves.at(-1)!.enemies.at(-1)).toBe(kind);
      const base = scaleEnemy(CONFIG.enemies[kind], st.power, st.damage, st.hp);
      const g = giant(kind, base, st.power * st.hp!);
      expect(g.hp).toBeGreaterThan(base.hp * 1.8);
      expect([g.quizCount, g.phases.length]).toEqual([3, 2]);
      expect(g.scale).toBeLessThanOrEqual(1.85);
    }
  });
  it('저장이 깨져도 안전하다', () => {
    expect(sanitizeProfile({ week: 'x', weeks: -3 })).toMatchObject({ week: '', weeks: 0 });
    expect(sanitizeProfile({ week: '2027-01-04', weeks: 2 })).toMatchObject({ week: '2027-01-04', weeks: 2 });
  });
});

describe('자음·모음 스테이지가 앞에 있어도 세기가 같다', () => {
  it('한글 표를 나중에 켜도 이미 시작한 사람이다', () => {
    expect(hasBegun({})).toBe(false);
    expect(hasBegun(rec(1))).toBe(true);
    expect(lastUnlocked([hangul, ...S], rec(4))).toBe(5);
  });
  it('심화와 기준 스테이지에 NaN이 없다', () => {
    const shifted = [hangul, ...S];
    for (const lv of [1, 9, 19, 30])
      for (let i = 0; i < S.length; i++) {
        const a = hardStage(S, i, lv);
        expect(hardStage(shifted, i + 1, lv)).toMatchObject({ hp: a.hp, damage: a.damage, power: a.power });
      }
    expect(Number.isFinite(hardStage(shifted, 0, 30).hp)).toBe(true);
    expect(refStage(shifted, 1)).toBe(S[0]);
  });
});
