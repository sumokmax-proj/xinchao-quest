import { dayHash } from './Twist';
import type { VillageQuestion } from './Village';

/**
 * 마을 심부름 (순수 로직, stage-design.md 7절). 하루에 하나.
 *   0 부탁받기: from에게 말을 걸면 베트남어로 부탁한다
 *   1 전하기:   to에게 가서 그 말을 골라 한다 (보기에 한국어 뜻이 없다 → 부탁을 알아듣고 기억해야 함)
 *   2 돌아오기: from에게 돌아와 대답한다 → 보상
 *   3 끝 (내일 새 부탁)
 * 틀려도 잃는 것은 없고 다시 말을 걸면 된다.
 */
export interface ErrandLine {
  vi: string;
  ko: string;
}
export interface Errand {
  id: string;
  from: string; // NPC id
  to: string;
  ask: ErrandLine;
  /** to에게 할 말 고르기. q는 to가 건네는 첫마디 */
  tell: VillageQuestion;
  reply: ErrandLine; // 제대로 전했을 때 to의 대답
  /** from에게 돌아왔을 때. q는 from의 말 */
  back: VillageQuestion;
  status?: string;
}

export interface ErrandState {
  day: string;
  id: string;
  step: number; // 0~3
}
export const ERRAND_DONE = 3;
export const freshErrand = (): ErrandState => ({ day: '', id: '', step: 0 });

/** 오늘의 심부름. 두 사람이 모두 마을에 있는 것 중에서. 이미 정해졌으면 그대로. 없으면 null */
export function errandOf(list: readonly Errand[], state: ErrandState, today: string, npcs: readonly string[]): { errand: Errand; state: ErrandState } | null {
  const can = list.filter((e) => npcs.includes(e.from) && npcs.includes(e.to));
  const kept = state.day === today ? can.find((e) => e.id === state.id) : undefined;
  if (kept) return { errand: kept, state };
  // 바로 전에 한 것은 빼고 (고를 것이 하나뿐이면 그대로)
  const fresh = can.filter((e) => e.id !== state.id);
  const from = fresh.length ? fresh : can;
  if (!from.length) return null;
  const errand = from[dayHash(today + ':errand') % from.length];
  return { errand, state: { day: today, id: errand.id, step: 0 } };
}

/** 지금 말을 걸어야 할 사람 (끝났으면 null) */
export const errandTarget = (e: Errand, step: number): string | null => (step >= ERRAND_DONE ? null : step === 1 ? e.to : e.from);

export function sanitizeErrand(raw: unknown): ErrandState {
  const d = freshErrand();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  if (typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day) || typeof r.id !== 'string') return d;
  return { day: r.day, id: r.id, step: typeof r.step === 'number' && r.step >= 0 && r.step <= ERRAND_DONE ? Math.floor(r.step) : 0 };
}
