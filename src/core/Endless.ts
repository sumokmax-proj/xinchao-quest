import { L } from './Lang';
import { CONFIG, type EnemyKind } from '../config';
import { WALK_TILES } from '../world/devices';
import type { Cell } from '../world/Grid';
import type { Material } from './Forge';
import { pick, shuffle, type Rng } from './random';
import type { StageData } from './Stages';
import type { WaveData } from './Waves';

/**
 * 끝없는 사냥터 (순수 로직, stage-design.md 7절). 엔딩을 본 뒤에 열리고, 쓰러질 때까지 몇 웨이브를 버티나.
 * 시작할 때의 세기는 레벨과 상관없이 늘 같다 → 강해지고 말을 많이 알수록 기록이 늘어난다.
 */
export const HUNT_ID = 'hunt';
type Cfg = typeof CONFIG.hunt;

/** 웨이브 번호(0부터)에 쓸 강함 점수 */
export const huntBudget = (index: number, c: Cfg = CONFIG.hunt): number => c.budget + index * c.budgetPerWave;

/** 웨이브가 지날수록 커지는 배율 (HP, 피해) */
export const huntGrow = (index: number, c: Cfg = CONFIG.hunt): { hp: number; damage: number } => ({ hp: 1 + index * c.hpPerWave, damage: 1 + index * c.damagePerWave });

/** 배경이 바뀌는 묶음 번호 (0부터). every 웨이브마다 하나 */
export const huntLeg = (index: number, c: Cfg = CONFIG.hunt): number => Math.floor(index / c.every);

/** 이번 판에 마당이 나오는 순서: 판마다 섞고, 용의 둥지(마지막)만 늘 끝에 */
export function huntOrder(rng: Rng, c: Cfg = CONFIG.hunt): number[] {
  const ids = c.legs.map((_, i) => i);
  return [...shuffle(rng, ids.slice(0, -1)), ids.length - 1];
}

/**
 * 웨이브 하나의 몬스터: 그 배경의 몬스터로 점수만큼. 묶음의 마지막 웨이브는 대장이 함께.
 * 대장 바로 앞 웨이브는 특별하다: 한 종류만 몰려오는 '떼'이거나, 첫 몬스터가 '정예'.
 */
export function huntWave(index: number, rng: Rng, order: readonly number[], c: Cfg = CONFIG.hunt): WaveData {
  const leg = c.legs[order[huntLeg(index, c) % order.length]];
  const map = leg.map;
  const last = index % c.every === c.every - 1;
  const kinds = leg.enemies as readonly EnemyKind[];
  const low = Math.min(...kinds.map((k) => c.cost[k]!));
  const many = Math.min(c.maxEnemies, Math.floor(huntBudget(index, c) / low + 1e-9));
  // 세 마리가 안 되면 떼가 아니다 → 정예
  const special = index % c.every === c.every - 2 ? (many >= 3 && rng() < 0.5 ? 'pack' : 'elite') : null;
  if (special === 'pack') {
    const k = pick(rng, kinds.filter((x) => c.cost[x] === low));
    return { label: L`${CONFIG.enemies[k].name} 떼!`, enemies: Array.from({ length: many }, () => k), map };
  }
  const enemies: EnemyKind[] = [];
  let left = huntBudget(index, c);
  if (last) left = Math.max(0, left - c.bossCost);
  if (special) left -= c.eliteCost;
  const room = last ? c.maxEnemies - 2 : c.maxEnemies;
  while (enemies.length < room) {
    const fits = (leg.enemies as readonly EnemyKind[]).filter((k) => c.cost[k]! <= left + 1e-9);
    if (!fits.length) break;
    const k = pick(rng, fits);
    enemies.push(k);
    left -= c.cost[k]!;
  }
  if (last) enemies.push(leg.boss as EnemyKind);
  if (!enemies.length) enemies.push(leg.enemies[0] as EnemyKind);
  return { label: last ? L`${leg.name}의 대장` : special ? L('정예 등장!') : leg.name, enemies, map, ...(special ? { elite: true } : {}) };
}

/** 사냥터를 스테이지 데이터 모양으로 (나머지 게임 규칙은 스테이지와 똑같이 돈다) */
export function huntStage(rng: Rng, c: Cfg = CONFIG.hunt): StageData {
  const order = huntOrder(rng, c);
  return { id: HUNT_ID, name: L('끝없는 사냥터'), map: c.legs[order[0]].map, topics: [], power: c.power, hp: c.hp, damage: c.damage, review: c.review, tone: c.tone, related: true, waves: Array.from({ length: c.maxWaves }, (_, i) => huntWave(i, rng, order, c)) };
}

/** 결과 화면의 지나온 길: 들른 마당 이름들과, 용의 둥지까지 아직 못 간 곳의 수 (둥지에 닿았으면 0) */
export function huntTrail(waves: readonly WaveData[], index: number, c: Cfg = CONFIG.hunt): { been: string[]; left: number } {
  const been: string[] = [];
  for (let i = 0; i <= index && i < waves.length; i += c.every) been.push(c.legs.find((l) => l.map === waves[i].map)?.name ?? '');
  return { been: been.slice(-c.legs.length), left: Math.max(0, c.legs.length - been.length) };
}

/** 그 칸이 걸을 수 없는 칸이면 바닥으로 바꾼 새 줄들 (마당을 바꿔 끼울 때 플레이어가 갇히지 않게) */
export function openCell(rows: string[], at: Cell): string[] {
  if (WALK_TILES.includes(rows[at.r][at.c])) return rows;
  return rows.map((row, r) => (r === at.r ? row.slice(0, at.c) + '.' + row.slice(at.c + 1) : row));
}

/** 사냥터에서 나오는 재료: 지금 가장 적게 가진 것 */
export const huntMaterial = (materials: readonly Material[], have: Record<string, number>): Material | undefined =>
  materials.reduce<Material | undefined>((a, m) => (!a || (have[m.id] ?? 0) < (have[a.id] ?? 0) ? m : a), undefined);
