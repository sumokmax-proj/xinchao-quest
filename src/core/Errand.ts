import { dayHash } from './Twist';
import type { Cell } from '../world/Grid';
import type { VillageQuestion } from './Village';

/**
 * 마을 심부름 (순수 로직, stage-design.md 7절). 하루에 하나.
 *   0 부탁받기: from에게 말을 걸면 베트남어로 부탁한다
 *   1 전하기:   to에게 가서 그 말을 골라 한다 (보기에 한국어 뜻이 없다 → 부탁을 알아듣고 기억해야 함)
 *   2 돌아오기: from에게 돌아와 대답한다 → 보상
 *   3 끝 (내일 새 부탁)
 * 찾아 오기(find)는 1이 다르다: 부탁에 나온 곳의 스테이지로 가서, 구역을 비우면 떨어지는 물건 둘 중 맞는 것을 줍는다.
 * 길 듣고 찾기(path)도 1이 다르다: 마을 화살표에서 들은 대로 걸어가, 반짝이는 곳 셋 중 맞는 곳을 밟는다.
 * 틀려도 잃는 것은 없고 다시 말을 걸면 된다.
 */
export interface ErrandLine {
  vi: string;
  ko: string;
}
export interface Errand {
  id: string;
  from: string; // NPC id
  to?: string;
  ask: ErrandLine;
  /** to에게 할 말 고르기. q는 to가 건네는 첫마디 */
  tell?: VillageQuestion;
  reply?: ErrandLine; // 제대로 전했을 때 to의 대답
  /** 찾아 오기: 어느 스테이지에, 무엇을 (decoy는 함께 떨어지는 다른 물건) */
  find?: { stage: string; item: ErrandLine; decoy: ErrandLine };
  /** 길 듣고 찾기: 화살표에서 go걸음, turn으로 꺾어 then걸음. decoys는 다른 반짝이는 곳 */
  path?: { go: number; turn: 'left' | 'right'; then: number; decoys: Cell[]; item: ErrandLine };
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

/** 오늘의 심부름. 필요한 사람이 모두 마을에 있고, 찾으러 갈 곳은 깬 스테이지인 것 중에서. 정해졌거나 하던 중이면 그대로. 없으면 null */
export function errandOf(list: readonly Errand[], state: ErrandState, today: string, npcs: readonly string[], cleared: (stage: string) => boolean = () => true): { errand: Errand; state: ErrandState } | null {
  const can = list.filter((e) => npcs.includes(e.from) && (e.to === undefined || npcs.includes(e.to)) && (!e.find || cleared(e.find.stage)));
  const busy = state.step > 0 && state.step < ERRAND_DONE; // 부탁을 들어주던 중이면 날이 바뀌어도 이어서
  const kept = state.day === today || busy ? can.find((e) => e.id === state.id) : undefined;
  if (kept) return { errand: kept, state };
  // 바로 전에 한 것은 빼고 (고를 것이 하나뿐이면 그대로)
  const fresh = can.filter((e) => e.id !== state.id);
  const from = fresh.length ? fresh : can;
  if (!from.length) return null;
  const errand = from[dayHash(today + ':errand') % from.length];
  return { errand, state: { day: today, id: errand.id, step: 0 } };
}

/** 지금 말을 걸어야 할 사람 (끝났거나 들판에서 찾는 중이면 null) */
export const errandTarget = (e: Errand, step: number): string | null => (step >= ERRAND_DONE ? null : step === 1 ? (e.to ?? null) : e.from);

/** 들은 길의 끝 칸 (화살표는 늘 화면 위쪽을 본다) */
export const pathEnd = (arrow: Cell, p: NonNullable<Errand['path']>): Cell => ({ c: arrow.c + (p.turn === 'left' ? -p.then : p.then), r: arrow.r - p.go });

/** 이 스테이지에서 찾을 물건이 있나 */
export const errandFind = (e: Errand | null, step: number, stage: string): Errand['find'] | null => (e?.find && step === 1 && e.find.stage === stage ? e.find : null);

export function sanitizeErrand(raw: unknown): ErrandState {
  const d = freshErrand();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  if (typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day) || typeof r.id !== 'string') return d;
  return { day: r.day, id: r.id, step: typeof r.step === 'number' && r.step >= 0 && r.step <= ERRAND_DONE ? Math.floor(r.step) : 0 };
}
