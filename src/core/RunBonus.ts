import { L } from './Lang';
import { pick, shuffle, type Rng } from './random';
import type { Cell } from '../world/Grid';

/**
 * 로그라이트 2단계: 판 보너스 (순수 로직).
 * 웨이브를 깰 때마다 바닥에 물건 2개가 떨어지고, 걸어가서 하나를 주우면 그 판(스테이지) 동안만 효과가 있다.
 * 판이 끝나거나 쓰러지면 사라진다. 돈으로 살 수 없고 웨이브를 깨야만 나온다 (결정 #15).
 */

export type BonusEffect = 'dodgeHeal' | 'momentum' | 'crit' | 'gold' | 'freeze' | 'review' | 'counter' | 'opener' | 'chant';

/** src/data/bonuses.json 한 줄 */
export interface BonusDef {
  id: string;
  name: string;
  short: string; // 효과 한 줄 (물건 위 이름표, HUD 칩)
  effect: BonusEffect;
  value: number;
  color: string;
  learn: boolean; // 학습 보조 (퀴즈를 돕는 물건)
}

/**
 * 이번 판에 주운 보너스를 합친 효과.
 * 상점 물건(무기·갑옷·음식·장신구)과 겹치지 않는 것만 (결정 #30): 피하기·연속 정답·크리·골드·퀴즈 중 정지·복습·반격·기습·파동
 */
export interface RunEffects {
  dodgeHeal: number; // 빨간 칸을 피할 때마다 최대 HP의 이 비율만큼 회복
  momentum: number; // 정답마다 쌓이는 공격력 +비율 (틀리면 0으로)
  crit: number; // 크리티컬 확률 +
  gold: number; // 처치 골드 +비율
  freeze: boolean; // 퀴즈 중 다른 몬스터가 멈춤
  review: number; // 오답노트 단어를 맞히면 받는 골드 (0이면 효과 없음)
  counter: number; // 빨간 칸을 피한 다음 한 방의 공격력 +비율
  opener: number; // 다치지 않은 몬스터를 때리는 첫 한 방의 공격력 +비율
  chant: number; // 말의 파동에 필요한 연속 정답 −수
}

export const noEffects = (): RunEffects => ({ dodgeHeal: 0, momentum: 0, crit: 0, gold: 0, freeze: false, review: 0, counter: 0, opener: 0, chant: 0 });

/** 주운 보너스 id 목록 → 효과 합계 */
export function runEffects(defs: readonly BonusDef[], taken: readonly string[]): RunEffects {
  const fx = noEffects();
  for (const id of taken) {
    const d = defs.find((x) => x.id === id);
    if (!d) continue;
    switch (d.effect) {
      case 'dodgeHeal':
        fx.dodgeHeal += d.value;
        break;
      case 'momentum':
        fx.momentum += d.value;
        break;
      case 'crit':
        fx.crit += d.value;
        break;
      case 'gold':
        fx.gold += d.value;
        break;
      case 'freeze':
        fx.freeze = true;
        break;
      case 'review':
        fx.review = Math.max(fx.review, d.value);
        break;
      case 'counter':
      case 'opener':
      case 'chant':
        fx[d.effect] += d.value;
        break;
    }
  }
  return fx;
}

/** 기세: 정답이면 한 칸 더 쌓고(최대 max), 틀리면 0 */
export const nextMomentum = (cur: number, step: number, max: number, correct: boolean): number => (correct ? Math.min(max, cur + step) : 0);

/** 이번 한 방에 붙는 반격·기습. ready: 방금 빨간 칸을 피했나, fresh: 아직 안 다친 몬스터인가 */
export function burst(fx: RunEffects, ready: boolean, fresh: boolean): { add: number; label: string } {
  const counter = ready ? fx.counter : 0;
  const opener = fresh ? fx.opener : 0;
  return { add: counter + opener, label: counter ? L('반격 ') : opener ? L('기습 ') : '' };
}

/** 이번 판 퀴즈가 어려운가: 2문제 이상 풀었고 틀린 비율이 limit 이상 */
export const isStruggling = (correct: number, total: number, limit: number): boolean => total >= 2 && (total - correct) / total >= limit;

export interface OfferContext {
  taken: readonly string[]; // 이번 판에 이미 주운 것
  struggling: boolean; // 퀴즈가 어려우면 학습 보조 물건을 꼭 하나
  hasReview: boolean; // 오답노트에 단어가 있나 (없으면 복습 두루마리는 쓸모없음)
}

/** 바닥에 떨어뜨릴 물건 2개 (서로 다름). 고를 수 있는 게 하나뿐이면 1개 */
export function offerBonuses(defs: readonly BonusDef[], ctx: OfferContext, rng: Rng, count = 2): BonusDef[] {
  const usable = defs.filter((d) => !ctx.taken.includes(d.id) && (d.effect !== 'review' || ctx.hasReview));
  const pool = shuffle(rng, usable);
  const out: BonusDef[] = [];
  if (ctx.struggling) {
    const learn = pool.filter((d) => d.learn);
    if (learn.length) out.push(pick(rng, learn));
  }
  for (const d of pool) {
    if (out.length >= count) break;
    if (!out.includes(d)) out.push(d);
  }
  return shuffle(rng, out);
}

/**
 * 물건을 놓을 칸 2개: 플레이어 양옆(좌우 2칸)을 먼저, 막혀 있으면 가까운 빈 칸.
 * 서로 붙어 있지 않게(2칸 이상 떨어지게) 고른다. isFree는 걸을 수 있고 비어 있는 칸인지.
 */
export function pickupCells(player: Cell, isFree: (c: number, r: number) => boolean, count = 2, maxDist = 5): Cell[] {
  const preferred: Cell[] = [
    { c: player.c - 2, r: player.r },
    { c: player.c + 2, r: player.r },
    { c: player.c, r: player.r - 2 },
    { c: player.c, r: player.r + 2 },
  ];
  const ring: Cell[] = [];
  for (let d = 1; d <= maxDist; d++) {
    for (let dc = -d; dc <= d; dc++) {
      const rest = d - Math.abs(dc);
      for (const dr of rest === 0 ? [0] : [-rest, rest]) ring.push({ c: player.c + dc, r: player.r + dr });
    }
  }
  const out: Cell[] = [];
  const far = (a: Cell) => out.every((b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r) >= 2);
  for (const cell of [...preferred, ...ring]) {
    if (out.length >= count) break;
    if (cell.c === player.c && cell.r === player.r) continue;
    if (isFree(cell.c, cell.r) && far(cell)) out.push(cell);
  }
  return out;
}
