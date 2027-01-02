import type { Cell } from '../world/Grid';
import { pick, shuffle, type Rng } from './random';

/**
 * 말 조각 줍기 (순수 로직): 구역을 비우면 바닥에 말이 음절로 흩어진다. 순서대로 밟으면 말이 완성된다.
 * 안 주워도, 순서를 틀려도 손해는 없다.
 */
export interface PhraseWord {
  vi: string;
  ko: string;
}

/** "Bạn khỏe không?" → ["Bạn", "khỏe", "không"]. 한국어는 "한국 사람"이면 낱말로, 한 낱말이면 글자로: "감사해요" → ["감", "사", "해", "요"] */
export function syllables(vi: string): string[] {
  const parts = vi
    .split(/\s+/)
    .map((s) => s.replace(/[?!.,]/g, ''))
    .filter(Boolean);
  return parts.length === 1 && /^[가-힣]+$/.test(parts[0]) ? [...parts[0]] : parts;
}

/** 조각으로 낼 말 하나: 음절 2~max개, 같은 음절이 두 번 나오지 않는 것 (순서가 하나로 정해지게). 없으면 null */
export function pickPhrase<W extends PhraseWord>(words: readonly W[], used: readonly string[], max: number, rng: Rng): W | null {
  const ok = words.filter((w) => {
    const s = syllables(w.vi);
    return s.length >= 2 && s.length <= max && new Set(s.map((x) => x.toLowerCase())).size === s.length && !used.includes(w.vi);
  });
  return ok.length ? pick(rng, ok) : null;
}

const VIEW = { side: 3, down: 1 };

/**
 * 조각을 놓을 칸: 플레이어가 걸어서 2~maxDist걸음 안에 갈 수 있는 칸 중에서, 서로 gap칸 이상 떨어지게.
 * 화면에 다 보이게: 옆으로 VIEW.side칸, 아래로 VIEW.down칸까지만 (더 아래는 방향 버튼에 가린다).
 * 자리가 모자라면 간격을 줄이고, 그래도 모자라면 null.
 */
export function pieceCells(player: Cell, isFree: (c: number, r: number) => boolean, count: number, maxDist: number, gap: number, rng: Rng): Cell[] | null {
  const seen = new Set([player.c + ',' + player.r]);
  const reach: Cell[] = [];
  let layer: Cell[] = [player];
  for (let d = 1; d <= maxDist; d++) {
    const next: Cell[] = [];
    for (const m of layer) {
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const n = { c: m.c + dc, r: m.r + dr };
        const key = n.c + ',' + n.r;
        if (seen.has(key) || !isFree(n.c, n.r)) continue;
        seen.add(key);
        next.push(n);
        if (d >= 2 && Math.abs(n.c - player.c) <= VIEW.side && n.r - player.r <= VIEW.down) reach.push(n);
      }
    }
    layer = next;
  }
  const order = shuffle(rng, reach);
  for (let g = gap; g >= 2; g--) {
    const out: Cell[] = [];
    for (const x of order) {
      if (out.length >= count) break;
      if (out.every((o) => Math.abs(o.c - x.c) + Math.abs(o.r - x.r) >= g)) out.push(x);
    }
    if (out.length >= count) return out;
  }
  return null;
}

/** i번째 조각을 밟았다. got: 지금까지 맞게 주운 수 */
export function stepOnPiece(i: number, got: number, total: number): 'wrong' | 'next' | 'done' {
  if (i !== got) return 'wrong';
  return got + 1 >= total ? 'done' : 'next';
}
