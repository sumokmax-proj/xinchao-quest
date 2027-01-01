import { describe, expect, it } from 'vitest';
import stagesJson from '../src/data/stages.json';
import words from '../src/data/words.json';
import { CONFIG } from '../src/config';
import { finaleText, isUnlocked, lastUnlocked, pickPool, recordClear, sanitizeStageRecords, starsFor, scaleEnemy, waveHp, stageWords, type StageData } from '../src/core/Stages';
import { MAPS } from '../src/world/maps';
import { Grid } from '../src/world/Grid';
import { WALK_TILES, zonesOf } from '../src/world/devices';
import { seq } from './helpers';

const STAGES = stagesJson as StageData[];

describe('stages.json', () => {
  it('스테이지 5개 이상, id가 겹치지 않음', () => {
    expect(STAGES.length).toBeGreaterThanOrEqual(5);
    expect(new Set(STAGES.map((s) => s.id)).size).toBe(STAGES.length);
  });
  it('모든 스테이지: 맵이 있고, 웨이브가 있고, 적 종류가 config에 있음', () => {
    for (const st of STAGES) {
      expect(MAPS[st.map], st.map).toBeDefined();
      expect(st.waves.length).toBeGreaterThan(0);
      st.waves.forEach((w) => w.enemies.forEach((k) => expect(Object.keys(CONFIG.enemies)).toContain(k)));
      expect(st.power).toBeGreaterThan(0);
    }
  });
  it('뒤 스테이지일수록 배율이 커짐', () => {
    const sapa = STAGES.findIndex((s) => s.id === 'sapa');
    expect(STAGES[sapa].power).toBeLessThan(STAGES[sapa - 1].power); // 톱니: 왕을 이긴 다음 스테이지는 숨 돌리기
    for (let i = 1; i < STAGES.length; i++) {
      if (i === sapa) continue;
      expect(STAGES[i].power).toBeGreaterThan(STAGES[i - 1].power);
    }
    // 피해 배율은 몬스터 조합에 맞춰 스테이지마다 조정한다(실제 난이도는 npm run sim으로 확인). 다만 묶음(1~3, 4~6, 7~10)끼리는 커져야 한다
    const acts = [STAGES.slice(0, 3), STAGES.slice(3, 6), STAGES.slice(6)].map((l) => l.map((x) => x.damage));
    expect(Math.min(...acts[1])).toBeGreaterThan(Math.max(...acts[0]));
    expect(Math.min(...acts[2])).toBeGreaterThan(Math.max(...acts[1]));
  });
  it('스테이지 주제마다 단어가 6개 이상 (2지선다 보기가 다양하게)', () => {
    STAGES.forEach((_, i) => expect(stageWords(words, STAGES, i).main.length).toBeGreaterThanOrEqual(6));
  });
  it('마지막 스테이지 마지막 웨이브에 최종 보스(용), 고블린 요새 마지막 웨이브에 고블린 왕 (M6)', () => {
    const last = STAGES[STAGES.length - 1];
    expect(last.waves[last.waves.length - 1].enemies).toEqual(['dragon']);
    const fort = STAGES.find((st) => st.id === 'fort')!;
    expect(fort.waves[fort.waves.length - 1].enemies).toContain('king');
    expect(fort.boss && last.boss).toBe(true);
  });
  it('스테이지마다 그 스테이지에서 처음 나오는 몬스터가 있음 (1스테이지 제외)', () => {
    const seen = new Set<string>();
    STAGES.forEach((st, i) => {
      const kinds = new Set(st.waves.flatMap((w) => w.enemies));
      if (i > 0) expect([...kinds].some((k) => !seen.has(k)), st.id).toBe(true);
      kinds.forEach((k) => seen.add(k));
    });
  });
  it('모든 단어 주제가 어느 스테이지엔가 나옴', () => {
    const topics = new Set(STAGES.flatMap((s) => s.topics));
    words.forEach((w) => expect(topics.has(w.topic), w.topic).toBe(true));
  });
});

describe('맵 파일 (src/data/maps)', () => {
  for (const [name, map] of Object.entries(MAPS)) {
    it(`${name}: 직사각형, 테두리 막힘, 시작 칸이 바닥, 모든 바닥이 이어져 있음`, () => {
      const g = new Grid(map.rows);
      for (let c = 0; c < g.width; c++) expect(g.isBlocked(c, 0) && g.isBlocked(c, g.height - 1)).toBe(true);
      for (let r = 0; r < g.height; r++) expect(g.isBlocked(0, r) && g.isBlocked(g.width - 1, r)).toBe(true);
      expect(g.isBlocked(map.start.c, map.start.r)).toBe(false);
      // 시작 칸에서 너비 우선 탐색으로 (문·장치를 다 연 상태) 모든 바닥에 갈 수 있다
      const pass = WALK_TILES + 'obCwg=r';
      const seen = new Set([`${map.start.c},${map.start.r}`]);
      const queue = [map.start];
      while (queue.length) {
        const { c, r } = queue.shift()!;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = `${c + dc},${r + dr}`;
          const ch = g.tileAt(c + dc, r + dr);
          if (!seen.has(k) && ch !== null && pass.includes(ch)) {
            seen.add(k);
            queue.push({ c: c + dc, r: r + dr });
          }
        }
      }
      map.rows.forEach((row, r) => [...row].forEach((ch, c) => WALK_TILES.includes(ch) && expect(seen.has(`${c},${r}`), `${c},${r}`).toBe(true)));
      // 등장 구역에 바닥이 충분
      for (const z of zonesOf(map)) {
        let spawnFloors = 0;
        for (let r = z.spawn.minR; r <= z.spawn.maxR; r++) for (let c = z.spawn.minC; c <= z.spawn.maxC; c++) if (!g.isBlocked(c, r)) spawnFloors++;
        expect(spawnFloors).toBeGreaterThanOrEqual(12);
      }
    });
  }
});

describe('스테이지 해금', () => {
  it('처음엔 1스테이지만', () => {
    expect(isUnlocked(STAGES, {}, 0)).toBe(true);
    expect(isUnlocked(STAGES, {}, 1)).toBe(false);
    expect(lastUnlocked(STAGES, {})).toBe(0);
  });
  it('앞 스테이지를 깨면 다음이 열림', () => {
    const rec = recordClear({}, STAGES[0].id, 120);
    expect(isUnlocked(STAGES, rec, 1)).toBe(true);
    expect(isUnlocked(STAGES, rec, 2)).toBe(false);
    expect(lastUnlocked(STAGES, rec)).toBe(1);
  });
  it('범위 밖은 잠김', () => {
    expect(isUnlocked(STAGES, {}, STAGES.length)).toBe(false);
  });
  it('클리어 기록: 횟수와 가장 빠른 시간', () => {
    let rec = recordClear({}, 'a', 120);
    rec = recordClear(rec, 'a', 90);
    rec = recordClear(rec, 'a', 150);
    expect(rec.a).toEqual({ clears: 3, best: 90, stars: 1 });
  });
  it('예전에 깬 스테이지는 사이에 새 스테이지가 생겨도 열려 있다', () => {
    const last = STAGES.length - 1;
    expect(isUnlocked(STAGES, recordClear({}, STAGES[last].id, 99), last)).toBe(true);
    expect(isUnlocked(STAGES, recordClear({}, STAGES[last].id, 99), last - 1)).toBe(false);
  });
  it('웨이브가 지날수록 HP 배율이 커지고, 첫 웨이브는 그대로 (1스테이지 고블린 HP 30 유지)', () => {
    expect(waveHp(undefined, 0, 0.15)).toBe(1);
    expect(scaleEnemy(CONFIG.enemies.goblin, 1, 1, waveHp(STAGES[0].hp, 0, CONFIG.waveHpRamp)).hp).toBe(30);
    expect(waveHp(1.4, 2, 0.15)).toBeCloseTo(1.82);
  });
  it('깨진 저장 값은 고침', () => {
    expect(sanitizeStageRecords({ a: { clears: -1, best: 'x' }, b: 5 })).toEqual({ a: { clears: 0, best: 0, stars: 0 } });
  });
});

describe('스테이지 단어', () => {
  const S: StageData[] = [
    { id: 'a', name: 'A', map: 'm', topics: ['인사'], power: 1, damage: 1, waves: [] },
    { id: 'b', name: 'B', map: 'm', topics: ['숫자'], power: 1, damage: 1, waves: [] },
    { id: 'c', name: 'C', map: 'm', topics: [], power: 1, damage: 1, waves: [] },
  ];
  const W = [
    { vi: 'xin chào', topic: '인사' },
    { vi: 'một', topic: '숫자' },
    { vi: 'hai', topic: '숫자' },
  ];
  it('이 스테이지 주제는 main, 앞 스테이지 주제는 older', () => {
    const p = stageWords(W, S, 1);
    expect(p.main.map((w) => w.vi)).toEqual(['một', 'hai']);
    expect(p.older.map((w) => w.vi)).toEqual(['xin chào']);
  });
  it('주제가 비어 있으면 모든 단어', () => {
    expect(stageWords(W, S, 2).main.length).toBe(3);
  });
  it('확률에 걸리면 앞 단어까지 섞음', () => {
    const p = stageWords(W, S, 1);
    expect(pickPool(p, seq(0.1), 0.3).length).toBe(3);
    expect(pickPool(p, seq(0.9), 0.3).length).toBe(2);
  });
});

describe('적 배율', () => {
  it('피해 배율을 따로 줄 수 있음', () => {
    const s = scaleEnemy(CONFIG.enemies.goblin, 2, 1.5);
    expect(s.hp).toBe(60);
    expect(s.damage).toBe(12);
  });
  it('HP·피해·EXP는 반올림, 골드는 500동 단위', () => {
    const tough = scaleEnemy(CONFIG.enemies.goblin, 2, 1.5, 1.5); // HP 전용 배율은 EXP·골드를 안 건드린다
    expect(tough).toEqual({ ...scaleEnemy(CONFIG.enemies.goblin, 2, 1.5), hp: 90 });
    const s = scaleEnemy(CONFIG.enemies.goblin, 1.25);
    expect(s.hp).toBe(38);
    expect(s.damage).toBe(10);
    expect(s.exp).toBe(13); // 12 × √1.25
    expect(s.gold).toBe(4000);
    expect(s.telegraph).toBe(CONFIG.enemies.goblin.telegraph);
  });
});

describe('스테이지 별 (퀴즈 정답률)', () => {
  const rule = CONFIG.stars;
  it('졌으면 0, 클리어하면 최소 1', () => {
    expect(starsFor(false, 10, 10, rule)).toBe(0);
    expect(starsFor(true, 0, 10, rule)).toBe(1);
    expect(starsFor(true, 0, 0, rule)).toBe(1);
  });
  it('정답률 80% 이상 2개, 95% 이상 3개', () => {
    expect(starsFor(true, 15, 20, rule)).toBe(1);
    expect(starsFor(true, 16, 20, rule)).toBe(2);
    expect(starsFor(true, 18, 20, rule)).toBe(2);
    expect(starsFor(true, 19, 20, rule)).toBe(3);
  });
  it('가장 좋았던 별이 남는다', () => {
    let rec = recordClear({}, 'a', 100, 3);
    rec = recordClear(rec, 'a', 90, 1);
    expect(rec.a.stars).toBe(3);
  });
  it('별이 생기기 전의 저장은 깬 스테이지에 별 1개', () => {
    expect(sanitizeStageRecords({ a: { clears: 2, best: 50 }, b: { clears: 0, best: 0 }, c: { clears: 1, stars: 9 } })).toMatchObject({
      a: { stars: 1 },
      b: { stars: 0 },
      c: { stars: 3 },
    });
  });
  it('엔딩 제목은 최종 보스·마지막 장소에서 (용·탕롱 성채)', () => {
    const t = finaleText(STAGES, (k) => CONFIG.enemies[k as keyof typeof CONFIG.enemies]?.name ?? k);
    expect(t.title).toBe('용을 물리쳤어요!');
    expect(t.sub).toBe('마을 앞부터 탕롱 성채까지, 베트남어로 길을 열었어요');
  });
});
