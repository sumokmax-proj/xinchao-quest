import { describe, expect, it } from 'vitest';
import { CONFIG, type EnemyKind } from '../src/config';
import { attackCells, advanceTelegraph, canPounce, sealsPlayer, escapeSteps, fairAttack, hasEscape, telegraphTime, trimAtOccupied, type AttackPattern } from '../src/combat/Telegraph';
import type { Cell } from '../src/world/Grid';

/**
 * 핵심 규칙: "모든 공격은 빨간 예고 → 피할 수 있어야 한다".
 * 모든 몬스터의 모든 공격 모양을, 넓은 들판과 벽 옆에서 플레이어가 피할 수 있는지 확인한다.
 * 새 몬스터를 CONFIG.enemies에 넣으면 자동으로 여기서 검사된다.
 */

const W = 15; // 사거리 6인 궁수도 들어가게
const H = 11;
const field = (walls: Cell[] = []) => (c: number, r: number) =>
  c < 0 || r < 0 || c >= W || r >= H || walls.some((w) => w.c === c && w.r === r);

/** 몬스터가 쓰는 공격 모양 전부 */
function patternsOf(kind: EnemyKind): AttackPattern[] {
  const s = CONFIG.enemies[kind] as { pattern: AttackPattern; ai?: string };
  const out: AttackPattern[] = [s.pattern];
  if (s.pattern === 'slam') out.push('wide'); // 고블린 왕은 휘두르기와 번갈아
  if (s.ai === 'pack') out.push('pounce');
  if (s.ai === 'ogre' || s.ai === 'ram') out.push('charge');
  return out;
}

/** 그 모양을 쓸 때 몬스터와 플레이어의 자리 (오른쪽을 노림) */
function setups(pattern: AttackPattern, range: number): { me: Cell; player: Cell }[] {
  const me = { c: 5, r: 5 };
  if (pattern === 'pounce') return [{ me, player: { c: 7, r: 5 } }];
  if (pattern === 'charge') return [3, 4, 5].filter((d) => d <= range).map((d) => ({ me, player: { c: 5 + d, r: 5 } }));
  if (pattern === 'ranged') return Array.from({ length: range }, (_, i) => ({ me, player: { c: 5 + i + 1, r: 5 } }));
  if (pattern === 'cross') return [1, 2, 3].map((d) => ({ me, player: { c: 5 + d, r: 5 } }));
  if (pattern === 'sides') return [1, 2].map((d) => ({ me, player: { c: 5 + d, r: 5 } }));
  return [{ me, player: { c: 6, r: 5 } }];
}

// 용은 공격 칸을 dragonBrain이 따로 계산하므로 tests/dragon.test.ts에서 같은 검사를 한다
const kinds = (Object.keys(CONFIG.enemies) as EnemyKind[]).filter((k) => CONFIG.enemies[k].damage > 0 && (CONFIG.enemies[k] as { ai?: string }).ai !== 'dragon');

describe('모든 공격에는 피할 칸이 있다', () => {
  for (const kind of kinds) {
    const st = CONFIG.enemies[kind];
    for (const pattern of patternsOf(kind)) {
      it(`${st.name} — ${pattern}`, () => {
        const steps = escapeSteps(telegraphTime(pattern, st.telegraph), CONFIG.player.moveDuration);
        expect(steps).toBeGreaterThanOrEqual(1);
        for (const { me, player } of setups(pattern, st.range)) {
          // 넓은 들판, 위쪽 벽에 붙음, 오른쪽 위 구석 근처
          const wallSets: Cell[][] = [[], Array.from({ length: W }, (_, c) => ({ c, r: 4 })), [{ c: player.c, r: 4 }, { c: player.c + 1, r: 5 }]];
          for (const walls of wallSets) {
            const blocked = field(walls);
            const cells = attackCells(pattern, me, player, blocked, st.range);
            expect(cells.some((c) => c.c === player.c && c.r === player.r)).toBe(true); // 노린 칸은 빨갛다
            const open = (c: number, r: number) => !blocked(c, r) && !(c === me.c && r === me.r);
            expect(hasEscape(cells, player, open, steps)).toBe(true);
          }
        }
      });
    }
  }
});

describe('피할 칸 확인 도구', () => {
  it('갇혀서 모든 칸이 빨가면 false', () => {
    const blocked = field([{ c: 0, r: 1 }, { c: 1, r: 0 }]);
    const open = (c: number, r: number) => !blocked(c, r);
    expect(hasEscape([{ c: 0, r: 0 }], { c: 0, r: 0 }, open, 3)).toBe(false);
  });
  it('혼자면 피할 수 있어도, 다른 몬스터의 빨간 칸과 합쳐 갇히면 공격하지 않는다', () => {
    // 가로로 난 골목(위아래 벽): 왼쪽 들개가 앞 칸을, 오른쪽 들개가 반대쪽을 물려고 함
    const open = (c: number, r: number) => r === 3 && c >= 2 && c <= 4;
    const player = { c: 3, r: 3 };
    const mine = [{ c: 3, r: 3 }, { c: 2, r: 3 }];
    const other = [{ c: 4, r: 3 }];
    expect(fairAttack(mine, [], player, open, 3)).toBe(true);
    expect(fairAttack(mine, other, player, open, 3)).toBe(false);
    expect(fairAttack([], [], player, open, 3)).toBe(false);
  });
  it('예고가 뜬 뒤 마지막 퇴로로는 걸어 들어가지 않는다', () => {
    const open = (c: number, r: number) => r === 3 && c >= 2 && c <= 4;
    const player = { c: 3, r: 3 };
    const red = [{ c: 3, r: 3 }, { c: 2, r: 3 }];
    expect(sealsPlayer({ c: 4, r: 3 }, red, player, open)).toBe(true);
    expect(sealsPlayer({ c: 2, r: 3 }, red, player, open)).toBe(false); // 다른 길이 남음
    expect(sealsPlayer({ c: 4, r: 3 }, [], player, open)).toBe(false); // 빨간 칸이 아니면 막아도 됨
  });
  it('퀴즈 중에는 예고가 끝나지 않고, 끝난 뒤 피할 시간이 남는다', () => {
    const grace = CONFIG.quiz.strikeGrace;
    expect(advanceTelegraph(0.1, 0.1, 0.78, false, grace)).toBeCloseTo(0.2);
    expect(advanceTelegraph(0.7, 5, 0.78, true, grace)).toBeCloseTo(0.78 - grace);
    expect(advanceTelegraph(0.1, 0.1, 0.4, true, grace)).toBe(0);
    expect(escapeSteps(grace, CONFIG.player.moveDuration)).toBeGreaterThanOrEqual(2);
  });
  it('한 걸음 옆이 안전하면 true', () => {
    expect(hasEscape([{ c: 3, r: 3 }], { c: 3, r: 3 }, (c, r) => !field()(c, r), 1)).toBe(true);
  });
  it('두 칸 걸어야 하는데 한 걸음뿐이면 false', () => {
    const cells = [{ c: 3, r: 3 }, { c: 2, r: 3 }, { c: 4, r: 3 }, { c: 3, r: 2 }, { c: 3, r: 4 }];
    const open = (c: number, r: number) => !field()(c, r);
    expect(hasEscape(cells, { c: 3, r: 3 }, open, 1)).toBe(false);
    expect(hasEscape(cells, { c: 3, r: 3 }, open, 2)).toBe(true);
  });
  it('예고 시간 → 걸음 수 (반응 0.25초 빼고 한 칸 0.15초)', () => {
    expect(escapeSteps(0.78, 0.15)).toBe(3);
    expect(escapeSteps(0.4, 0.15)).toBe(1);
  });
});

describe('늑대 뛰어들기', () => {
  const free = (c: number, r: number) => !field()(c, r);
  it('일직선 두 칸, 사이가 비면 뛰어든다', () => {
    expect(canPounce({ c: 2, r: 2 }, { c: 4, r: 2 }, free)).toBe(true);
    expect(canPounce({ c: 2, r: 2 }, { c: 2, r: 0 }, free)).toBe(true);
  });
  it('사이에 무언가 있거나, 대각선·한 칸·세 칸이면 안 뛴다', () => {
    expect(canPounce({ c: 2, r: 2 }, { c: 4, r: 2 }, (c, r) => free(c, r) && !(c === 3 && r === 2))).toBe(false);
    expect(canPounce({ c: 2, r: 2 }, { c: 3, r: 3 }, free)).toBe(false);
    expect(canPounce({ c: 2, r: 2 }, { c: 3, r: 2 }, free)).toBe(false);
    expect(canPounce({ c: 2, r: 2 }, { c: 5, r: 2 }, free)).toBe(false);
  });
  it('예고 칸 = 사이 칸 + 노린 칸', () => {
    expect(attackCells('pounce', { c: 2, r: 2 }, { c: 4, r: 2 }, field())).toEqual([{ c: 3, r: 2 }, { c: 4, r: 2 }]);
  });
});

describe('코드 리뷰에서 찾은 버그 (재발 방지)', () => {
  it('세 옆칸이 막힌 플레이어에게 남은 한 칸으로 뛰어들면 피할 곳이 없다 → Goblin은 이런 예고를 시작하지 않음', () => {
    // 플레이어 (4,4): 위·왼·아래 막힘, 오른쪽(5,4)만 빔, 그 칸의 위·아래도 막힘. 늑대 (6,4)가 뛰어들면 (5,4)+(4,4)가 빨감
    // (사이 칸의 옆이 비어 있으면 사이 칸을 지나 피할 수 있으므로 진짜 갇힌 경우만)
    const walls = [{ c: 4, r: 3 }, { c: 3, r: 4 }, { c: 4, r: 5 }, { c: 5, r: 3 }, { c: 5, r: 5 }];
    const blocked = field(walls);
    const wolf = { c: 6, r: 4 };
    const cells = attackCells('pounce', wolf, { c: 4, r: 4 }, blocked);
    const open = (c: number, r: number) => !blocked(c, r) && !(c === wolf.c && r === wolf.r);
    expect(hasEscape(cells, { c: 4, r: 4 }, open, escapeSteps(telegraphTime('pounce', CONFIG.enemies.wolf.telegraph), CONFIG.player.moveDuration))).toBe(false);
  });
  it('오우거 돌진 예고는 다른 몬스터 앞에서 끊긴다 (뒤에 선 플레이어는 안 맞음)', () => {
    const line = attackCells('charge', { c: 0, r: 0 }, { c: 0, r: 3 }, field(), 5);
    const dog = { c: 0, r: 2 };
    const player = { c: 0, r: 3 };
    const cut = trimAtOccupied(line, player, (c, r) => !(c === dog.c && r === dog.r) && !(c === player.c && r === player.r));
    expect(cut).toEqual([{ c: 0, r: 1 }]);
    // 사이가 비면 플레이어 칸을 지나 끝까지
    expect(trimAtOccupied(line, player, (c, r) => !(c === player.c && r === player.r)).length).toBe(5);
  });
});

it('사이 칸의 옆이 비어 있으면 사이 칸을 지나 피할 수 있다 (그때는 뛰어들어도 됨)', () => {
  const blocked = field([{ c: 4, r: 3 }, { c: 3, r: 4 }, { c: 4, r: 5 }]);
  const wolf = { c: 6, r: 4 };
  const cells = attackCells('pounce', wolf, { c: 4, r: 4 }, blocked);
  const open = (c: number, r: number) => !blocked(c, r) && !(c === wolf.c && r === wolf.r);
  expect(hasEscape(cells, { c: 4, r: 4 }, open, 2)).toBe(true);
});
