import bonusesJson from '../data/bonuses.json';
import fixes from '../data/korean-fixes.json';
import hangulJson from '../data/hangul.json';
import materialsJson from '../data/materials.json';
import shopJson from '../data/shop.json';
import stagesJson from '../data/stages.json';
import storyJson from '../data/story.json';
import villageJson from '../data/village.json';
import wordsKoJson from '../data/words-ko.json';
import wordsJson from '../data/words.json';
import type { Word } from '../combat/QuizSystem';
import { course, L } from './Lang';
import { loadSave } from './Save';

/**
 * 배우는 말에 맞춘 데이터 (결정 #54). 데이터 파일은 하나이고, 한국어 배우기에서는 읽어 올 때 방향을 바꾼다.
 * 코드 안에서 vi = **배우는 말**, ko = **아는 말(뜻)**. 마을 대화는 q·right·wrong이 배우는 말, ko·rightKo·wrongKo가 뜻.
 */
type Json = null | string | number | boolean | Json[] | { [k: string]: Json };
type Dict = Record<string, string>;

/** 서로 자리를 바꿀 칸 */
const SWAP: [string, string][] = [['vi', 'ko'], ['q', 'ko'], ['right', 'rightKo'], ['wrong', 'wrongKo']];
/** 한국어만 있어서 번역할 칸 */
const LABELS = ['name', 'label', 'short', 'desc', 'text', 'rebuilt', 'topic'];

/** 데이터 하나의 방향을 바꾼다. 원본은 건드리지 않는다 */
export function toKorean<T>(data: T, tr: (ko: string) => string, say: Dict = fixes.say, mean: Dict = fixes.mean): T {
  const walk = (x: Json, key = ''): Json => {
    if (Array.isArray(x)) return x.map((y) => (typeof y === 'string' && key === 'topics' ? tr(y) : walk(y)));
    if (!x || typeof x !== 'object') return x;
    const out: { [k: string]: Json } = {};
    for (const [k, v] of Object.entries(x)) out[k] = typeof v === 'string' && LABELS.includes(k) && /[가-힣]/.test(v) ? tr(v) : walk(v, k);
    for (const [learn, known] of SWAP) {
      const a = x[learn];
      const b = x[known];
      if (typeof a !== 'string' || typeof b !== 'string') continue;
      out[learn] = say[b] ?? b;
      out[known] = mean[a] ?? a;
    }
    return out;
  };
  return walk(data as Json) as T;
}

const pick = <T>(data: T): T => (course === 'ko' ? toKorean(data, L) : data);

/** 한글을 못 읽는 베트남인 캐릭터: 맨 앞에 자음·모음 스테이지, 화면 구석에 한글 표 (결정 #54). 답을 바꾸면 페이지를 새로 연다 */
const beginner = course === 'ko' && loadSave().readsHangul === false;
export const hangulTable: string[][][] | null = beginner ? hangulJson.table : null;
/**
 * 한국어 배우기의 단어 (data/words-ko.json). 베트남어 단어를 뒤집은 것이 아니라 따로 쓴 교재:
 * 동사는 해요체로, 형·오빠처럼 부르는 사람에 따라 다른 말은 뜻에 적어서. 주제 이름은 같아서 스테이지를 함께 쓴다
 */
export const koreanWords = (tr: (ko: string) => string): Word[] => (wordsKoJson as Word[]).map((w) => ({ ...w, topic: w.topic && tr(w.topic) }));

/** 자음·모음 단어. vi = 한글, ko = 알파벳. 뜻이 아니라 읽는 법을 묻는다(read) */
export const jamoWords = (tr: (ko: string) => string): Word[] => hangulJson.words.map((w) => ({ ...w, topic: tr(w.topic), read: true }));

export const stages = beginner ? [toKorean(hangulJson.stage, L), ...pick(stagesJson)] : pick(stagesJson);
export const bonuses = pick(bonusesJson);
export const materials = pick(materialsJson);
export const shop = pick(shopJson);
export const story = pick(storyJson);
export const village = pick(villageJson);
export const words: Word[] = course === 'ko' ? [...(beginner ? jamoWords(L) : []), ...koreanWords(L)] : (wordsJson as Word[]);
