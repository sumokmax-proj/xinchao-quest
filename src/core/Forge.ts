import { CONFIG } from '../config';
import type { Rng } from './random';

/**
 * 재료 파밍과 대장간 강화 (순수 로직, stage-design.md 6절).
 * 재료는 퀴즈를 맞혀 처치했을 때만 나온다 (결정 #15). 연속 정답이 이어질수록 잘 나오고 많이 나온다.
 */
export interface Material {
  id: string;
  vi: string;
  ko: string;
  color: string;
  stages: string[]; // 이 재료가 나오는 스테이지 id
}

export type ForgeSlot = 'weapon' | 'armor';

export interface ForgeState {
  mats: Record<string, number>;
  weapon: number; // 무기 강화 단계
  armor: number;
  dry: number; // 재료가 연속으로 안 나온 횟수 (불운 보정, 판이 바뀌어도 이어짐)
}

export const freshForge = (): ForgeState => ({ mats: {}, weapon: 0, armor: 0, dry: 0 });

export const materialOf = (all: readonly Material[], stageId: string): Material | null => all.find((m) => m.stages.includes(stageId)) ?? null;

/** 처치 하나에서 나오는 재료 수. streak: 이번 정답까지 포함한 연속 정답. sure: 대장·부활 단어 (반드시 하나 더) */
export function rollDrop(o: { streak: number; sure: boolean; dry: number }, rng: Rng, c = CONFIG.forge): { n: number; dry: number } {
  const chance = Math.min(c.dropMax, c.dropBase + c.dropPerStreak * Math.max(0, o.streak - 1));
  const hit = rng() < chance || o.dry >= c.pity || o.sure;
  if (!hit) return { n: 0, dry: o.dry + 1 };
  return { n: 1 + (o.streak >= c.doubleStreak ? 1 : 0) + (o.sure ? 1 : 0), dry: 0 };
}

export const addMaterial = (s: ForgeState, id: string, n: number): ForgeState => ({ ...s, mats: { ...s.mats, [id]: (s.mats[id] ?? 0) + n } });

export interface UpgradeView {
  level: number; // 지금 단계
  max: boolean;
  parts: { mat: Material; need: number; have: number }[]; // 다음 단계에 드는 재료 (단련은 여러 가지)
  gold: number;
  ok: boolean;
}

/** 다음 단계에 드는 것. 재료 순서 = 단계 순서, 단련은 kinds에 적힌 여러 재료 */
export function nextUpgrade(all: readonly Material[], s: ForgeState, slot: ForgeSlot, gold: number, c = CONFIG.forge): UpgradeView {
  const level = s[slot];
  const step = c.cost[level];
  if (!step) return { level, max: true, parts: [], gold: 0, ok: false };
  const parts = (step.kinds ?? [level]).map((k) => ({ mat: all[k], need: step.mats, have: s.mats[all[k].id] ?? 0 }));
  return { level, max: false, parts, gold: step.gold, ok: gold >= step.gold && parts.every((p) => p.have >= p.need) };
}

/** 강화하기. 모자라면 그대로 */
export function upgrade(all: readonly Material[], s: ForgeState, slot: ForgeSlot, gold: number): { state: ForgeState; gold: number; ok: boolean } {
  const u = nextUpgrade(all, s, slot, gold);
  if (!u.ok) return { state: s, gold, ok: false };
  const paid = u.parts.reduce((st, p) => addMaterial(st, p.mat.id, -p.need), s);
  return { state: { ...paid, [slot]: s[slot] + 1 }, gold: gold - u.gold, ok: true };
}

/** 강화 효과를 장비 효과에 더한다. 방어는 겹쳐도 100%가 되지 않게 남은 피해에 곱한다 */
export function withForge<T extends { attack: number; guard: number }>(fx: T, s: ForgeState, c = CONFIG.forge): T {
  return { ...fx, attack: fx.attack + s.weapon * c.attackPerLevel, guard: 1 - (1 - fx.guard) * (1 - s.armor * c.guardPerLevel) };
}

/** 무기 강화 단계에 따른 베기 궤적의 색과 크기 (보이는 것만) */
export function swingLook(weapon: number, c = CONFIG.forge): { color: string; scale: number } {
  const last = c.swingColors.length - 1;
  return { color: c.swingColors[Math.max(0, Math.min(last, weapon))], scale: 1 + Math.max(0, weapon - last + 1) * c.swingGrow };
}

/** 갑옷 강화 단계에 따른 방패 모양·색·크기 (보이는 것만). 강화 전이면 null */
export function shieldLook(armor: number, c = CONFIG.forge): { part: string; color: string; scale: number } | null {
  const s = [...c.shields].reverse().find((x) => armor >= x.from);
  if (!s) return null;
  const look = swingLook(armor, c);
  return { part: s.part, color: look.color, scale: 1 + (look.scale - 1) / 2 };
}

/** 저장소 값 검사 */
export function sanitizeForge(raw: unknown, c = CONFIG.forge): ForgeState {
  const out = freshForge();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
  out.weapon = n(r.weapon, c.cost.length);
  out.armor = n(r.armor, c.cost.length);
  out.dry = n(r.dry, c.pity);
  if (r.mats && typeof r.mats === 'object') for (const [id, v] of Object.entries(r.mats as Record<string, unknown>)) if (n(v, 9999)) out.mats[id] = n(v, 9999);
  return out;
}
