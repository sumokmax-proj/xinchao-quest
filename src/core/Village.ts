import { L } from './Lang';
import type { Cell } from '../world/Grid';
import type { CafeData } from './Cafe';
import type { Errand } from './Errand';
import { pick, type Rng } from './random';
import { josa } from './korean';

/**
 * 마을 허브 (순수 로직). 마을은 **도감에 모은 단어 수**만큼 다시 지어진다 (Rumble Heroes의 마을 키우기를 학습으로).
 * 데이터: src/data/village.json
 */
export interface Building {
  id: string;
  tile: string; // 맵에서 이 건물이 차지하는 글자 (없으면 장식만)
  name: string;
  need: number; // 복구에 필요한 도감 단어 수
  rebuilt?: string; // 복구됐을 때 서술어 (없으면 "다시 지어졌어요"). 축제처럼 건물이 아닌 것은 "다시 열렸어요"
}

export type NpcRole = 'lord' | 'food' | 'gear' | 'book' | 'question' | 'decor';

export interface Npc {
  id: string;
  name: string;
  at: Cell;
  building: string; // 이 건물이 복구돼야 나타난다
  role: NpcRole;
  look: string;
}

export interface VillageQuestion {
  q: string;
  ko: string;
  right: string;
  rightKo: string;
  wrong: string;
  wrongKo: string;
  about?: string; // 이 꾸미기 물건을 샀을 때만 묻는다 (상점 id)
  who?: string; // 이 사람만 묻는다 (물건 곁에 있는 사람)
  status?: string;
}

export interface VillageData {
  name: string;
  theme?: string;
  rows: string[];
  start: Cell;
  /** 길 듣고 찾기 심부름의 출발 화살표 (위쪽을 봄) */
  arrow: Cell;
  spawnArea: { minC: number; maxC: number; minR: number; maxR: number };
  buildings: Building[];
  npcs: Npc[];
  /** 꾸미기 물건이 놓이는 칸 (상점 id) */
  decor: { id: string; at: Cell[]; say?: string }[];
  questions: VillageQuestion[];
  cafe: CafeData;
  errands: Errand[];
}

/** 복구된 건물 id들 */
export function builtSet(buildings: readonly Building[], collected: number): Set<string> {
  return new Set(buildings.filter((b) => collected >= b.need).map((b) => b.id));
}

/** 다음에 복구될 건물 (다 지었으면 null) */
export function nextBuilding(buildings: readonly Building[], collected: number): Building | null {
  return buildings.filter((b) => collected < b.need).sort((a, b) => a.need - b.need)[0] ?? null;
}

/** 마을 질문 해설: 질문 한 줄 + 정답 한 줄 (베트남어와 뜻). 정답 줄은 굵게 */
export interface TalkLine {
  vi: string;
  ko: string;
  strong?: boolean;
  picked?: boolean; // 잘못 고른 말 (빨간 줄)
}
/** wrong: 틀렸으면 내가 고른 말의 뜻도 함께 */
export function answerLines(q: VillageQuestion, wrong = false): TalkLine[] {
  return [
    { vi: q.q, ko: q.ko },
    { vi: q.right, ko: q.rightKo, strong: true },
    ...(wrong ? [{ vi: q.wrong, ko: q.wrongKo, picked: true }] : []),
  ];
}

/** 마을 도착 배너: "대장간 · 현자의 서고가 다시 지어졌어요!" — 서술어가 같은 것끼리 묶어 한 문장씩 */
export function rebuiltSentence(built: readonly Building[]): string {
  const groups = new Map<string, string[]>();
  for (const b of built) {
    const verb = b.rebuilt ?? L('다시 지어졌어요');
    groups.set(verb, [...(groups.get(verb) ?? []), b.name]);
  }
  return [...groups].map(([verb, names]) => `${josa(names.join(' · '), '이', '가')} ${verb}!`).join(' ');
}

/** 다음 재건 목표: 건물 이름, 필요한 수, 남은 수 (다 지었으면 null) */
export interface RebuildGoal {
  name: string;
  need: number;
  left: number;
}
export function rebuildGoal(buildings: readonly Building[], collected: number): RebuildGoal | null {
  const next = nextBuilding(buildings, collected);
  return next ? { name: next.name, need: next.need, left: next.need - collected } : null;
}

/** 한 판 동안 도감이 before → after로 늘었을 때: 이번에 새로 지어진 건물들 (필요한 수가 적은 순) */
export function newlyBuilt(buildings: readonly Building[], before: number, after: number): Building[] {
  return buildings.filter((b) => b.need > before && b.need <= after).sort((a, b) => a.need - b.need);
}

/** 지금 마을에 나와 있는 NPC */
export function activeNpcs(v: VillageData, collected: number): Npc[] {
  const built = builtSet(v.buildings, collected);
  return v.npcs.filter((n) => built.has(n.building));
}

/** 부딪힌 칸에 무엇이 있나: NPC / 성문 / 건물 / 없음 */
export type Touch = { kind: 'npc'; npc: Npc } | { kind: 'gate' } | { kind: 'building'; building: Building } | { kind: 'decor'; id: string; say: string } | { kind: 'none' };

export function touchAt(v: VillageData, npcs: readonly Npc[], c: number, r: number, owned: readonly string[] = []): Touch {
  const d = v.decor.find((x) => owned.includes(x.id) && x.at.some((a) => a.c === c && a.r === r));
  if (d) return { kind: 'decor', id: d.id, say: d.say ?? '' };
  const npc = npcs.find((n) => n.at.c === c && n.at.r === r);
  if (npc) return { kind: 'npc', npc };
  const ch = v.rows[r]?.[c];
  if (ch === 'G') return { kind: 'gate' };
  const b = v.buildings.find((x) => x.tile && x.tile === ch);
  if (b) return { kind: 'building', building: b };
  return { kind: 'none' };
}

/** 이 사람이 지금 물을 수 있는 질문: 꾸미기 물건 질문은 산 뒤에, 그 곁의 사람만 */
export const questionsFor = (v: VillageData, npc: string, owned: readonly string[]): VillageQuestion[] =>
  v.questions.filter((q) => (!q.about || owned.includes(q.about)) && (!q.who || q.who === npc));

/** 방금 산 물건 이야기를 아직 안 꺼냈으면 그 질문. 없으면 null */
export const freshQuestion = (v: VillageData, npc: string, bought: ReadonlySet<string>): VillageQuestion | null =>
  v.questions.find((q) => q.about && bought.has(q.about) && q.who === npc) ?? null;

/** 물을 차례인 질문들: 아직 안 물은 것 중 수첩에 없는 것이 먼저, 그다음 이미 모은 것. 다 물었으면 전부 */
export function nextQuestions(pool: readonly VillageQuestion[], asked: ReadonlySet<string>, talks: readonly string[]): VillageQuestion[] {
  const left = pool.filter((q) => !asked.has(q.q));
  const fresh = left.filter((q) => !talks.includes(q.q));
  return fresh.length ? fresh : left.length ? left : pool.slice();
}

/** 마을 사람 질문: 이번 방문에 아직 안 물은 것 중에서. 다 물었으면 아무거나 */
export function pickVillageQuestion(questions: readonly VillageQuestion[], asked: ReadonlySet<string>, rng: Rng): VillageQuestion {
  const left = questions.filter((q) => !asked.has(q.q));
  return pick(rng, left.length ? left : questions);
}

/** 2지선다 보기 순서: rng < 0.5면 정답이 왼쪽 */
export function questionOptions(q: VillageQuestion, rng: Rng): { options: [string, string]; answer: 0 | 1 } {
  return rng() < 0.5 ? { options: [q.right, q.wrong], answer: 0 } : { options: [q.wrong, q.right], answer: 1 };
}
