import type { WrongNote } from '../combat/QuizSystem';
import { course, type Course } from './Lang';
import { sanitizeFxOff, type FxId } from './Fx';
import { freshDaily, sanitizeDaily, type DailyState } from './Daily';
import { freshErrand, sanitizeErrand, type ErrandState } from './Errand';
import { sanitizeReview, type ReviewState } from './Review';
import { freshProfile, sanitizeDex, sanitizeProfile, type Dex, type Profile } from './Progress';
import { sanitizeStageRecords, type StageRecords } from './Stages';
import { freshForge, sanitizeForge, type ForgeState } from './Forge';
import { emptyInventory, sanitizeInventory, type Inventory } from './Shop';

/** 기기(브라우저)에 저장하는 것. 프로토타입과 같은 키를 쓴다. */
export interface SaveData {
  wrong: WrongNote;
  sound: boolean;
  music: boolean; // 배경음 (소리가 꺼져 있으면 같이 꺼짐)
  pixel: boolean;
  answeredQuiz: boolean; // 퀴즈에 ←/→로 직접 답해 본 적 있나 (없으면 답 버튼을 깜빡여 알려줌)
  profile: Profile; // 레벨·EXP·골드·누적 기록 (판이 끝나도 남음)
  dex: Dex; // 단어 도감 (단어별 맞힘·틀림 기록)
  stages: StageRecords; // 스테이지별 클리어 기록 (해금 판단)
  inventory: Inventory; // 상점에서 산 소모품·장비
  forge: ForgeState; // 재료와 무기·갑옷 강화 단계
  seen: string[]; // 이미 본 스토리 컷 (intro, village, king, ending)
  villageBuilt: number; // 마지막으로 마을에서 본 복구된 건물 수 (새로 지어지면 알려주기용)
  cafe: string; // 카페 일을 마지막으로 도운 날 (하루 한 번)
  talks: string[]; // 맞게 대답해 본 마을 질문 (도감의 대화 탭)
  daily: DailyState; // 오늘의 목표와 연속 출석
  errand: ErrandState; // 오늘의 심부름이 어디까지 됐나
  review: ReviewState; // 틀린 단어의 부활(간격 복습) 일정
  fxOff: FxId[]; // 꺼 둔 타격 연출 (core/Fx.ts)
  readsHangul: boolean | null; // 한국어 배우기: 한글을 읽을 수 있나 (null = 아직 묻지 않음)
  devOpen: boolean; // 개발용 "연출 스위치"를 열어 봤나 (설정의 버전 글자를 5번 누르면)
}

/** 캐릭터마다 따로 저장한다 (결정 #54). 예전부터 있던 저장은 베트남어를 배우는 한국인 캐릭터의 것 */
export const saveKey = (c: Course): string => (c === 'ko' ? 'xinchao-3d-ko1' : 'xinchao-3d-v1');

export const defaultSave = (): SaveData => ({ wrong: {}, sound: true, music: true, pixel: true, answeredQuiz: false, profile: freshProfile(), dex: {}, stages: {}, inventory: emptyInventory(), forge: freshForge(), seen: [], villageBuilt: 0, cafe: '', talks: [], fxOff: [], readsHangul: null, devOpen: false, daily: freshDaily(), errand: freshErrand(), review: {} });

/** 저장된 글자(JSON)를 SaveData로. 내용이 깨져 있거나 예전 형식이어도 빠진 곳은 기본값으로 채운다 */
export function parseSave(raw: string | null): SaveData {
  const save = defaultSave();
  if (!raw) return save;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed && typeof parsed === 'object') {
      if (parsed.wrong && typeof parsed.wrong === 'object') save.wrong = parsed.wrong;
      if (typeof parsed.sound === 'boolean') save.sound = parsed.sound;
      if (typeof parsed.pixel === 'boolean') save.pixel = parsed.pixel;
      if (typeof parsed.music === 'boolean') save.music = parsed.music;
      if (typeof parsed.answeredQuiz === 'boolean') save.answeredQuiz = parsed.answeredQuiz;
      save.profile = sanitizeProfile(parsed.profile);
      save.dex = sanitizeDex(parsed.dex);
      save.fxOff = sanitizeFxOff(parsed.fxOff);
      save.daily = sanitizeDaily(parsed.daily);
      save.errand = sanitizeErrand(parsed.errand);
      save.review = sanitizeReview(parsed.review);
      if (typeof parsed.devOpen === 'boolean') save.devOpen = parsed.devOpen;
      if (typeof parsed.readsHangul === 'boolean') save.readsHangul = parsed.readsHangul;
      save.stages = sanitizeStageRecords(parsed.stages);
      save.inventory = sanitizeInventory(parsed.inventory);
      save.forge = sanitizeForge(parsed.forge);
      if (Array.isArray(parsed.seen)) save.seen = parsed.seen.filter((x): x is string => typeof x === 'string');
      if (typeof parsed.cafe === 'string') save.cafe = parsed.cafe;
      if (Array.isArray(parsed.talks)) save.talks = [...new Set(parsed.talks.filter((x): x is string => typeof x === 'string'))];
      if (typeof parsed.villageBuilt === 'number' && parsed.villageBuilt >= 0) save.villageBuilt = Math.floor(parsed.villageBuilt);
    }
  } catch {
    /* 깨진 JSON이면 기본값 */
  }
  return save;
}

/** 두 번째 캐릭터를 처음 만들 때: 소리·화면 설정만 이어받고 진행은 새로 시작한다 */
export const withSettings = (fresh: SaveData, from: SaveData): SaveData => ({ ...fresh, sound: from.sound, music: from.music, pixel: from.pixel, fxOff: from.fxOff });

/** 저장소가 막혀 있거나(사생활 보호 모드 등) 내용이 깨져 있어도 기본값으로 시작한다 */
export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(saveKey(course));
    return raw === null && course === 'ko' ? withSettings(defaultSave(), parseSave(localStorage.getItem(saveKey('vi')))) : parseSave(raw);
  } catch {
    return defaultSave();
  }
}

export function persist(save: SaveData): void {
  try {
    localStorage.setItem(saveKey(course), JSON.stringify(save));
  } catch {
    /* 저장 실패는 게임을 멈추지 않는다 */
  }
}

/** 진행 초기화 (설정은 남긴다) */
export function clearProgress(save: SaveData): SaveData {
  return { ...save, wrong: {}, profile: freshProfile(), dex: {}, stages: {}, inventory: emptyInventory(), forge: freshForge(), seen: [], villageBuilt: 0, cafe: '', talks: [], answeredQuiz: false, daily: freshDaily(), errand: freshErrand(), review: {} };
}
