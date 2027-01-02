import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import stagesJson from '../src/data/stages.json';
import { BADGES, badgesFor, ghostWords, hardStage, recordBadges } from '../src/core/Replay';
import { recordClear, sanitizeStageRecords, type StageData } from '../src/core/Stages';

const STAGES = stagesJson as StageData[];
const c = CONFIG.replay;
const best = { win: true, hurt: 0, maxStreak: c.streakGoal, chests: 1, chestTotal: 1, seconds: c.swiftSeconds };

describe('도전 배지', () => {
  it('모두 이루면 네 개, 지면 없음', () => {
    expect(badgesFor(best)).toHaveLength(BADGES.length);
    expect(badgesFor({ ...best, win: false })).toEqual([]);
  });
  it('조건 하나가 모자라면 그 배지만 빠진다', () => {
    expect(badgesFor({ ...best, hurt: 1 })).not.toContain('nohit');
    expect(badgesFor({ ...best, seconds: c.swiftSeconds + 1 })).not.toContain('swift');
    expect(badgesFor({ ...best, chests: 0 })).not.toContain('treasure');
    expect(badgesFor({ ...best, maxStreak: c.streakGoal - 1 })).not.toContain('streak');
  });
  it('재료를 주는 배지는 퀴즈로 얻는 것뿐 (결정 #15)', () => {
    expect(BADGES.filter((b) => b.learn).map((b) => b.id).sort()).toEqual(['streak', 'treasure']);
  });
  it('이미 얻은 배지는 다시 새것이 아니고, 다시 깨도 사라지지 않는다', () => {
    const a = recordBadges(recordClear({}, 'x', 100, 1), 'x', ['swift'], false);
    expect(a.fresh).toEqual(['swift']);
    const b = recordBadges(recordClear(a.records, 'x', 90, 2), 'x', ['swift', 'nohit'], true);
    expect(b.fresh).toEqual(['nohit']);
    expect(b.records.x).toEqual({ clears: 2, best: 90, stars: 2, badges: ['swift', 'nohit'], hard: 1 });
    expect(sanitizeStageRecords(JSON.parse(JSON.stringify(b.records)))).toEqual(b.records);
  });
});

describe('심화 버전', () => {
  it('어느 스테이지든, 어느 레벨이든 본편보다 세다', () => {
    STAGES.forEach((st, i) => {
      for (const lv of [1, c.arrival[i], 19, 30]) {
        const h = hardStage(STAGES, i, lv);
        expect(h.power * h.hp!).toBeGreaterThan(st.power * (st.hp ?? 1));
        expect(h.damage).toBeGreaterThan(st.damage);
        expect(h.hard && h.related).toBe(true);
      }
    });
  });
  it('본편 피해만 올려도 심화는 기준 피해(refDamage)를 따른다', () => {
    const nest = STAGES.length - 1;
    const list = STAGES.map((s) => ({ ...s, damage: 1 }));
    expect(hardStage(list, nest, 19).damage).toBeCloseTo(STAGES[nest].refDamage! * c.hardDamage);
    // 본편이 더 매워지면 심화도 그보다는 세다
    const fierce = STAGES.map((s) => ({ ...s, damage: 20 }));
    expect(hardStage(fierce, nest, 19).damage).toBeCloseTo(20 * c.hardOver);
  });
  it('레벨이 오르면 1스테이지의 심화도 세진다 (다시 할 때도 할 만하게)', () => {
    const p = [1, 9, 19, 25].map((lv) => hardStage(STAGES, 0, lv));
    for (let i = 1; i < p.length; i++) expect(p[i].power * p[i].hp!).toBeGreaterThan(p[i - 1].power * p[i - 1].hp!);
  });
  it('원본 스테이지는 바뀌지 않는다', () => {
    const before = JSON.stringify(STAGES);
    hardStage(STAGES, 3, 30);
    expect(JSON.stringify(STAGES)).toBe(before);
  });
  it('도착 레벨 표는 스테이지 수 + 1 (엔딩)', () => expect(c.arrival).toHaveLength(STAGES.length + 1));
});

describe('약점 단어 유령', () => {
  const main = ['a', 'b', 'c', 'd', 'e'].map((vi) => ({ vi }));
  it('이 스테이지 단어 중 틀린 것만, 최대 개수까지', () => {
    expect(ghostWords(main, { b: 1, z: 1 }).map((w) => w.vi)).toEqual(['b']);
    expect(ghostWords(main, { a: 1, b: 1, c: 1, d: 1, e: 1 })).toHaveLength(c.ghosts);
    expect(ghostWords(main, {})).toEqual([]);
  });
});
