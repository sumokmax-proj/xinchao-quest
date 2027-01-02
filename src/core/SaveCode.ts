import { course, L, type Course } from './Lang';
import { dexProgress } from './Progress';
import { parseSave, type SaveData } from './Save';

/**
 * 진행 옮기기: 저장 전체를 글자 코드 하나로 만들고 되돌린다 (다른 폰, 아이폰의 홈 화면 앱).
 * 한국어 배우기 캐릭터의 코드는 XK로 시작한다 (다른 캐릭터에 붙여 넣으면 단어가 뒤섞이므로 받지 않는다)
 * 모양: XQ1.<검사 글자>.<내용>  — 내용은 저장 JSON을 줄여서(deflate) base64url로.
 * 줄이기를 못 하는 옛 브라우저는 XQ0 (줄이지 않음). 읽기는 둘 다 된다.
 */
const toText = (b: Uint8Array): string => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const toBytes = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** 글자를 빠뜨리거나 잘못 붙여 넣은 것을 알아내는 짧은 검사 글자 */
export function checkMark(t: string): string {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

const through = async (b: Uint8Array<ArrayBuffer>, stream: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>)).arrayBuffer());

const MARK: Record<Course, string> = { vi: 'XQ', ko: 'XK' };

/** 누구의 코드인가 */
export const codeOwner = (code: string): Course | null => (/^\s*XQ[01]\./.test(code) ? 'vi' : /^\s*XK[01]\./.test(code) ? 'ko' : null);

export async function encodeSave(save: SaveData, who: Course = course): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(save));
  const small = typeof CompressionStream === 'function';
  const body = toText(small ? await through(raw, new CompressionStream('deflate-raw')) : raw);
  return `${MARK[who]}${small ? 1 : 0}.${checkMark(body)}.${body}`;
}

/** 코드 → 저장. 모양이 다르거나 글자가 빠졌으면 null. 내용은 불러올 때와 똑같이 검사한다(parseSave) */
export async function decodeSave(code: string, who: Course = course): Promise<SaveData | null> {
  if (codeOwner(code) !== who) return null;
  const m = /^X[QK]([01])\.([0-9a-z]+)\.([\w-]+)$/.exec(code.replace(/\s+/g, ''));
  if (!m || checkMark(m[3]) !== m[2]) return null;
  try {
    const b = toBytes(m[3]);
    const text = new TextDecoder().decode(m[1] === '1' ? await through(b, new DecompressionStream('deflate-raw')) : b);
    return typeof (JSON.parse(text) as { profile?: unknown }).profile === 'object' ? parseSave(text) : null;
  } catch {
    return null;
  }
}

/** 바꾸기 전에 보여 줄 한 줄: 누구의 진행인지 알아볼 만큼만 */
export const saveLine = (s: SaveData, words: readonly { vi: string }[]): string =>
  L`Lv ${s.profile.level} · 단어 ${dexProgress(s.dex, words).collected}개 · 스테이지 ${Object.values(s.stages).filter((x) => x.clears > 0).length}개`;
