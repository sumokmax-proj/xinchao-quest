/**
 * 상점 (순수 로직). 골드는 퀴즈를 맞혀 적을 처치해야만 얻으므로, 사는 것도 학습 보상이다 (결정 #15: 과금 없음).
 * - 음식(consumable): 사는 순간 **가방**에 들어간다. 가방은 3칸(도시락통을 차면 +1). 판 중에 칸을 눌러 먹는다 (결정 #30)
 * - 장비(gear): 한 번 사면 계속. 무기·갑옷은 단계형(높은 단계가 낮은 단계를 대신함),
 *   장신구(모래시계·행운 부적·도시락통)는 **하나만 착용**하고 대장간에서 바꿔 낀다
 */
import { CONFIG } from '../config';
import type { WeaponStyle } from '../combat/Weapon';

export type GearSlot = 'weapon' | 'armor' | 'trinket' | 'style';

export interface ShopItem {
  id: string;
  shop: 'food' | 'gear' | 'decor'; // 반미 가게 / 대장간 / 꽃 파는 할머니 (마을 꾸미기, 효과 없음)
  vi: string; // 베트남어 이름 (상점에서도 단어를 본다)
  ko: string;
  desc: string;
  kind: 'consumable' | 'gear' | 'decor';
  price: number;
  slot?: GearSlot; // 장비 칸
  // 음식 효과 (core/Food.ts)
  heal?: number; // 즉시 회복 (최대 HP 대비 비율)
  regen?: number; // 천천히 회복하는 총량 (최대 HP 대비 비율)
  regenTime?: number; // 천천히 회복하는 시간(초)
  waveAtk?: number; // 이번 웨이브 끝까지 공격력 +비율
  quizBoost?: number; // 다음 퀴즈 몇 개의 제한시간 +초
  quizBoostCount?: number; // 그 퀴즈 수
  // 장비 효과
  quizTime?: number; // 퀴즈 제한시간 +초
  charms?: number; // 판마다 오답 보호 횟수
  attack?: number; // 공격력 +
  guard?: number; // 받는 피해 감소 비율
  bagSlots?: number; // 가방 +칸
  style?: WeaponStyle; // 무기 종류 (싸우는 방법, combat/Weapon.ts)
  requires?: string; // 먼저 가지고 있어야 하는 장비
}

export interface Inventory {
  bag: string[]; // 가방에 든 음식 id (칸 순서대로)
  gear: string[]; // 산 장비와 마을 꾸미기 물건 id
  trinket: string | null; // 착용 중인 장신구 id
  style?: string; // 들고 있는 창·망치 id. 없으면 검
}

export const emptyInventory = (): Inventory => ({ bag: [], gear: [], trinket: null });

const copyInv = (inv: Inventory): Inventory => ({ bag: inv.bag.slice(), gear: inv.gear.slice(), trinket: inv.trinket, ...(inv.style && { style: inv.style }) });

export type BuyCheck = 'ok' | 'gold' | 'full' | 'owned' | 'requires';

export interface GearEffects {
  attack: number;
  guard: number;
  quizTime: number;
  charms: number;
  bagSlots: number;
}

/**
 * 장비 효과 합계. 무기·갑옷은 가장 높은 단계만 (황금 검을 사면 강철 검 효과는 겹치지 않음),
 * 장신구는 착용 중인 하나만
 */
export function gearEffects(items: readonly ShopItem[], inv: Inventory): GearEffects {
  const fx: GearEffects = { attack: 0, guard: 0, quizTime: 0, charms: 0, bagSlots: 0 };
  for (const id of inv.gear) {
    const it = items.find((x) => x.id === id);
    if (!it) continue;
    if (it.slot === 'trinket' && inv.trinket !== id) continue;
    fx.attack = Math.max(fx.attack, it.attack ?? 0);
    fx.guard = Math.max(fx.guard, it.guard ?? 0);
    fx.quizTime = Math.max(fx.quizTime, it.quizTime ?? 0);
    fx.charms = Math.max(fx.charms, it.charms ?? 0);
    fx.bagSlots = Math.max(fx.bagSlots, it.bagSlots ?? 0);
  }
  return fx;
}

/** 가방 칸 수 (기본 3 + 도시락통) */
export const bagSize = (items: readonly ShopItem[], inv: Inventory): number => CONFIG.food.bagSlots + gearEffects(items, inv).bagSlots;

/** 살 수 있나. 안 되면 이유. items는 가방 칸을 셀 때 쓰는 전체 상품 목록 (도시락통) */
export function canBuy(item: ShopItem, inv: Inventory, gold: number, items: readonly ShopItem[] = [item]): BuyCheck {
  if (item.kind !== 'consumable' && inv.gear.includes(item.id)) return 'owned';
  if (item.requires && !inv.gear.includes(item.requires)) return 'requires';
  if (item.kind === 'consumable' && inv.bag.length >= bagSize(items, inv)) return 'full';
  if (gold < item.price) return 'gold';
  return 'ok';
}

/** 사기. 음식은 가방 끝 칸에, 장신구는 착용 중인 게 없으면 바로 착용. 살 수 없으면 그대로 (원본은 건드리지 않음) */
export function buy(item: ShopItem, inv: Inventory, gold: number, items: readonly ShopItem[] = [item]): { inv: Inventory; gold: number; ok: boolean } {
  if (canBuy(item, inv, gold, items) !== 'ok') return { inv, gold, ok: false };
  const next = copyInv(inv);
  if (item.kind === 'consumable') next.bag.push(item.id);
  else {
    next.gear.push(item.id);
    if (item.slot === 'trinket' && !next.trinket) next.trinket = item.id;
    if (item.slot === 'style') next.style = item.id; // 새 무기는 바로 들어 본다
  }
  return { inv: next, gold: gold - item.price, ok: true };
}

/** 가진 장신구·무기로 바꿔 끼기. 들고 있는 창·망치를 다시 고르면 검으로. 없는 것이면 그대로 */
export function equip(items: readonly ShopItem[], inv: Inventory, id: string): Inventory {
  const it = items.find((x) => x.id === id);
  if (!it || !inv.gear.includes(id)) return inv;
  if (it.slot === 'style') {
    const next = copyInv(inv);
    if (inv.style === id) delete next.style;
    else next.style = id;
    return next;
  }
  if (it.slot !== 'trinket') return inv;
  return { ...copyInv(inv), trinket: id };
}

/** 가방 index번 칸의 음식을 꺼낸다. 비어 있으면 ok: false */
export function takeFromBag(inv: Inventory, index: number): { inv: Inventory; id: string | null; ok: boolean } {
  const id = inv.bag[index];
  if (!id) return { inv, id: null, ok: false };
  const next = copyInv(inv);
  next.bag.splice(index, 1);
  return { inv: next, id, ok: true };
}

/** 갑옷을 입었을 때 받는 피해 (최소 1) */
export const guardedDamage = (damage: number, guard: number): number => Math.max(1, Math.round(damage * (1 - guard)));

/** 가방이 가장 커질 때 (기본 + 도시락통 여유) — 저장값 검사용 */
const MAX_BAG = 6;
const LEGACY_FOOD_ORDER = ['pho', 'bunCha', 'banhmi', 'caPheTrung'];
const LEGACY_TRINKETS = ['charm', 'hourglass'];

export function sanitizeInventory(raw: unknown): Inventory {
  const inv = emptyInventory();
  if (!raw || typeof raw !== 'object') return inv;
  const r = raw as Record<string, unknown>;
  if (Array.isArray(r.gear)) inv.gear = r.gear.filter((x): x is string => typeof x === 'string');
  if (Array.isArray(r.bag)) inv.bag = r.bag.filter((x): x is string => typeof x === 'string').slice(0, MAX_BAG);
  else if (r.items && typeof r.items === 'object') {
    // 예전 저장(v0.16까지): 음식 개수 → 쓸모가 큰 순서로 가방 기본 칸만큼
    const counts = r.items as Record<string, unknown>;
    for (const id of LEGACY_FOOD_ORDER) {
      const v = counts[id];
      const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
      for (let i = 0; i < n && inv.bag.length < CONFIG.food.bagSlots; i++) inv.bag.push(id);
    }
  }
  if (typeof r.style === 'string' && inv.gear.includes(r.style)) inv.style = r.style;
  // 예전 저장: 장신구를 여러 개 가졌으면 하나만 착용 (부적 → 모래시계 순)
  if (typeof r.trinket === 'string' && inv.gear.includes(r.trinket)) inv.trinket = r.trinket;
  else inv.trinket = LEGACY_TRINKETS.find((id) => inv.gear.includes(id)) ?? null;
  return inv;
}

/** 쓰러졌을 때 권할 장비 순서: 덜 맞는 것(갑옷)부터 */
const HELP_ORDER = ['armor1', 'sword1', 'armor2', 'sword2'];

/** 지금 골드로 살 수 있고 도움이 될 장비 하나. 없으면 null */
export function suggestPurchase(items: readonly ShopItem[], inv: Inventory, gold: number): ShopItem | null {
  for (const id of HELP_ORDER) {
    const item = items.find((x) => x.id === id);
    if (item && canBuy(item, inv, gold) === 'ok') return item;
  }
  return null;
}
