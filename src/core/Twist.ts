import { L } from './Lang';
import { syllables } from './PhrasePieces';
import type { StageData, StageRecords } from './Stages';

/**
 * 오늘의 변형 (순수 로직, stage-design.md 7절): 날마다 이미 깬 스테이지 하나가 다른 규칙으로 바뀐다.
 * 처음 깨는 길에는 절대 나오지 않는다. 날짜로 정하므로 같은 날에는 다시 해도 같다.
 */
export type TwistId = 'fog' | 'mirror' | 'golden' | 'tone' | 'pieces';

export const TWISTS: Record<TwistId, { name: string }> = {
  fog: { name: L('안개 낀 날') },
  mirror: { name: L('거꾸로 길') },
  golden: { name: L('황금 고블린의 날') },
  tone: { name: L('성조의 날') },
  pieces: { name: L('말 조각의 날') },
};

/** 이 스테이지가 이미 가진 규칙은 변형이 되지 않는다. tonePairs: 거기까지 배운 단어 중 성조 짝이 있는 단어 수 */
export function twistsFor(st: StageData, o: { foggy: boolean; tonePairs: number; words: readonly { vi: string }[] }): TwistId[] {
  const out: TwistId[] = ['mirror', 'golden'];
  if (!o.foggy && !st.boss) out.push('fog'); // 보스는 큰 기술을 멀리서 봐야 한다
  if (!st.tone && o.tonePairs >= 4) out.push('tone');
  if (!st.pieces && o.words.filter((w) => syllables(w.vi).length >= 2).length >= 4) out.push('pieces');
  return out;
}

/** 날짜 글자 → 고르게 퍼진 0 이상의 정수 (같은 글자면 늘 같은 수) */
export function dayHash(day: string): number {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** 오늘 바뀌는 스테이지와 변형. 깬 스테이지가 없으면 null */
export function twistOf(day: string, stages: readonly StageData[], records: StageRecords, options: (index: number) => TwistId[]): { index: number; id: TwistId } | null {
  const cleared = stages.map((s, i) => (records[s.id]?.clears ? i : -1)).filter((i) => i >= 0);
  if (!cleared.length) return null;
  const h = dayHash(day);
  const index = cleared[h % cleared.length];
  const ids = options(index);
  return ids.length ? { index, id: ids[Math.floor(h / 64) % ids.length] } : null;
}

/** 변형을 적용한 스테이지 데이터 (원본은 그대로). 안개·거울·황금 고블린은 게임이 twist를 보고 처리한다 */
export function twistStage(st: StageData, id: TwistId, toneChance: number): StageData {
  return { ...st, twist: id, ...(id === 'tone' ? { tone: toneChance } : {}), ...(id === 'pieces' ? { pieces: true } : {}) };
}
