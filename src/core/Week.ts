import { L } from './Lang';
import { CONFIG, type EnemyKind, type EnemyStats } from '../config';
import { refStage } from './Replay';
import { dayKey } from './Daily';
import type { StageData, StageRecords } from './Stages';

/**
 * 이번 주의 대장 (순수 로직, stage-design.md 7절, 결정 #56).
 * 월요일마다 바뀌는 거대 몬스터 하나. 그동안 배운 말 전체에서, 틀렸던 말을 먼저 묻는다.
 * 이미 만나 본 몬스터만 거대해진다 (앞으로 만날 몬스터를 미리 보여 주지 않게).
 */
export const WEEK_ID = 'week';
type Cfg = typeof CONFIG.week;
export type WeekBoss = Cfg['bosses'][number];

const at = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** 그 날이 들어 있는 주의 월요일 "YYYY-MM-DD" */
export function weekKey(day: string): string {
  const d = at(day);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}

/** 다음 대장까지 남은 날 (월요일 7 … 일요일 1) */
export const daysLeft = (day: string): number => 7 - ((at(day).getDay() + 6) % 7);

/** 이번 주의 대장. 아직 열리지 않았으면 null. 차례대로 돌되, 아직 못 만난 몬스터는 건너뛴다 */
export function weekBoss(day: string, records: StageRecords, c: Cfg = CONFIG.week): WeekBoss | null {
  const met = (id: string) => (records[id]?.clears ?? 0) > 0;
  if (!met(c.opens)) return null;
  const n = Math.round(at(weekKey(day)).getTime() / (7 * 86400000));
  for (let i = 0; i < c.bosses.length; i++) {
    const b = c.bosses[(n + i) % c.bosses.length];
    if (met(b.from)) return b;
  }
  return null;
}

/** 대장 한 판을 스테이지 모양으로: 부하 셋 → 대장과 부하 둘. 세기는 지금 레벨에 맞춘다 */
export function weekStage(boss: WeekBoss, stages: readonly StageData[], level: number, c: Cfg = CONFIG.week): StageData {
  const ref = refStage(stages, level);
  const kind = boss.kind as EnemyKind;
  const helper = boss.helper as EnemyKind;
  return {
    id: WEEK_ID, name: L('이번 주의 대장'), map: boss.map, topics: [], power: ref.power, hp: ref.hp, damage: ref.refDamage ?? ref.damage, review: c.review, related: true, phrases: true, boss: true,
    waves: [
      { label: L('대장의 부하들'), enemies: [helper, helper, helper] },
      { label: giantName(kind), enemies: [helper, helper, kind], giant: true },
    ],
  };
}

export const giantName = (kind: EnemyKind): string => L`거대 ${CONFIG.enemies[kind].name}`;

/** 거대 몬스터의 능력치. base는 스테이지 배율을 곱한 것, hp는 그 배율(power × hp) */
export function giant(kind: EnemyKind, base: EnemyStats, scale: number, c: Cfg = CONFIG.week): EnemyStats {
  return {
    ...base,
    name: giantName(kind),
    hp: Math.round(c.bossHp * scale),
    pattern: base.pattern === 'single' ? 'wide' : base.pattern, // 덩치만큼 넓게
    telegraph: base.telegraph * c.telegraph,
    scale: base.scale * c.scale,
    quizCount: c.quizCount,
    phases: c.phases,
    exp: base.exp * c.reward,
    gold: base.gold * c.reward,
  };
}
