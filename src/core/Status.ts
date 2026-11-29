import { CONFIG } from '../config';
import { expToNext } from '../combat/rules';
import { heroStatsFor, type Profile } from './Progress';
import { gearEffects, type Inventory, type ShopItem } from './Shop';

/**
 * 상태창에 보여 줄 숫자와 문장 (순수 함수, DOM 없음).
 * 값은 "기본 + 장비"로 나눠서 돌려준다 → 장비를 사면 무엇이 얼마나 늘었는지 보인다.
 */
export type SlotName = 'weapon' | 'armor' | 'trinket';

export interface StatLine {
  label: string;
  value: string; // 합계 (예: "52", "-15%", "7초")
  base: string; // 기본 몫 설명 (예: "Lv 13")
  gear: string; // 장비 몫 (예: "강철 검 +6"). 없으면 ''
}

export interface SlotView {
  slot: SlotName;
  label: string; // 무기·갑옷·장신구
  item: { id: string; vi: string; ko: string; desc: string } | null;
}

export interface StatusSummary {
  level: number;
  exp: number;
  expNext: number;
  hp: number;
  maxHp: number;
  stats: StatLine[];
  slots: SlotView[];
  bag: { id: string; vi: string; ko: string }[];
  bagSlots: number;
}

const SLOT_LABEL: Record<SlotName, string> = { weapon: '무기', armor: '갑옷', trinket: '장신구' };

/** 칸마다 지금 효과를 내는 장비: 무기·갑옷은 가장 높은 단계(공격력·방어가 가장 큰 것), 장신구는 착용 중인 것 */
export function equipped(items: readonly ShopItem[], inv: Inventory): Record<SlotName, ShopItem | null> {
  const owned = inv.gear.map((id) => items.find((x) => x.id === id)).filter((x): x is ShopItem => !!x);
  const best = (slot: SlotName, score: (x: ShopItem) => number) =>
    owned.filter((x) => x.slot === slot).sort((a, b) => score(b) - score(a))[0] ?? null;
  return {
    weapon: best('weapon', (x) => x.attack ?? 0),
    armor: best('armor', (x) => x.guard ?? 0),
    trinket: owned.find((x) => x.slot === 'trinket' && x.id === inv.trinket) ?? null,
  };
}

const pct = (v: number) => Math.round(v * 100) + '%';

export function statusSummary(p: Profile, inv: Inventory, items: readonly ShopItem[], hp: number): StatusSummary {
  const base = heroStatsFor(p.level, p.exp);
  const fx = gearEffects(items, inv);
  const eq = equipped(items, inv);
  const pl = CONFIG.player;
  const quiz = CONFIG.quiz.timeLimit;
  const stats: StatLine[] = [
    {
      label: '공격력',
      value: String(base.attack + fx.attack),
      base: `Lv ${p.level} 기본 ${base.attack}`,
      gear: eq.weapon && fx.attack ? `${eq.weapon.ko} +${fx.attack}` : '',
    },
    {
      label: '받는 피해',
      value: fx.guard ? '-' + pct(fx.guard) : '0%',
      base: '기본 0%',
      gear: eq.armor && fx.guard ? `${eq.armor.ko} -${pct(fx.guard)}` : '',
    },
    {
      label: '퀴즈 시간',
      value: `${quiz + fx.quizTime}초`,
      base: `기본 ${quiz}초`,
      gear: eq.trinket && fx.quizTime ? `${eq.trinket.ko} +${fx.quizTime}초` : '',
    },
    {
      label: '크리티컬',
      value: `${pct(pl.critChance)} · ${pl.critMultiplier}배`,
      base: '기본',
      gear: '',
    },
  ];
  const bagSlots = CONFIG.food.bagSlots + fx.bagSlots;
  const bag = inv.bag
    .map((id) => items.find((x) => x.id === id))
    .filter((x): x is ShopItem => !!x)
    .map((x) => ({ id: x.id, vi: x.vi, ko: x.ko }));
  const slots: SlotView[] = (['weapon', 'armor', 'trinket'] as const).map((slot) => {
    const it = eq[slot];
    return { slot, label: SLOT_LABEL[slot], item: it ? { id: it.id, vi: it.vi, ko: it.ko, desc: it.desc } : null };
  });
  return {
    level: p.level,
    exp: p.exp,
    expNext: expToNext(p.level),
    hp: Math.max(0, Math.min(hp, base.maxHp)),
    maxHp: base.maxHp,
    stats,
    slots,
    bag,
    bagSlots,
  };
}
