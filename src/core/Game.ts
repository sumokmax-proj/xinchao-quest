import { bonuses as bonusesData, materials as materialsData, shop as shopData, stages as stagesData, story as storyData, village as villageData, words as wordsData } from './CourseData';
import { course, LEARN, L } from './Lang';
import koreanTalk from '../data/korean-talk.json';
import { CONFIG, type EnemyKind } from '../config';
import { decideBump, faceAngle } from '../combat/BumpAttack';
import { finisher, recallChoices, bossLine, paired, isCorrect, makeQuestion, makeToneQuestion, resolveQuiz, hearWait, lesson, toHearing, toReply, particlePair, secondChance, tonePair, updateWrongNote, type Question, type Word } from '../combat/QuizSystem';
import { applyDamage, gainExp, recoverHp, rollDamage } from '../combat/rules';
import { crossedPhase, phaseBonusHp } from '../combat/BossPhases';
import { assignPackSlots } from '../entities/monsterBrain';
import { pushedTo } from '../entities/dragonBrain';
import { hearing, sfx, setPitchVary, setSoundEnabled, unlockAudio } from '../audio/Sfx';
import { vibrate } from '../audio/Haptics';
import { fxOn, setAllFx, toggleFx, type FxId } from './Fx';
import { TimeFx } from './TimeFx';
import { PlayClock } from './PlayClock';
import { dueWords, isDue, recordReview } from './Review';
import { dailyReward, dailyView, dayKey, recordCorrect } from './Daily';
import { drawDaily } from '../ui/DailyView';
import { canSpeak, initVoice, setVoiceEnabled, speak, wakeVoice } from '../audio/Voice';
import { musicState, playMusic, setMusicEnabled } from '../audio/Music';
import { Goblin } from '../entities/Goblin';
import { Player } from '../entities/Player';
import { makeHero } from '../render/models';
import { Particles, Shockwaves } from '../render/Effects';
import type { AttackPattern } from '../combat/Telegraph';
import { applyTheme, buildMap, createScene, disposeMap, followSun } from '../render/scene';
import { getTheme } from '../render/themes';
import { MONSTER_COLOR } from '../render/monsters';
import { el, esc, fmtDong } from '../ui/dom';
import { Hud } from '../ui/Hud';
import { lightJamo } from '../ui/WhoView';
import { burstWord, floatText, toScreen } from '../ui/Labels';
import { chantHp, chantReaches, nextChant, PRAISE } from './Chant';
import { hideEnd, hideStart, setStartNote, setStartProfile, showEnd, showStart, type EndSummary } from '../ui/Overlays';
import { StageSelect } from '../ui/StageSelect';
import { WordBook } from '../ui/WordBook';
import { quizResultLine, type QuizResultInput } from '../combat/quizResult';
import { huntGrow, huntMaterial, huntStage, huntTrail, openCell } from './Endless';
import { addCup, makeOrders, orderKo, orderVi, sameOrder, type Order } from './Cafe';
import { errandFind, errandOf, pathEnd, errandTarget, type Errand } from './Errand';
import { StatusView } from '../ui/StatusView';
import { equipped, statusSummary } from './Status';
import { addMaterial, materialOf, nextUpgrade, rollDrop, shieldLook, swingLook, upgrade, withForge, type ForgeSlot, type ForgeState, type Material } from './Forge';
import { ShopView, type ForgeRow } from '../ui/ShopView';
import { Cartoon, type Panel } from '../ui/Cartoon';
import { Dialog, type DialogLink } from '../ui/Dialog';
import { josa } from './korean';
import { buildVillageProps, makeNpc } from '../render/village';
import { mergeByMaterial } from '../render/merge';
import { loadRigged, preloadModel, type RiggedModel } from '../render/Rigged';
import { QuizBubble } from '../ui/QuizBubble';
import { banner, toast } from '../ui/Toasts';
import { CameraRig } from '../world/CameraRig';
import { DIRS, Grid, findSpawnCell, isCellFree, type Cell, type Dir, type MapData, type Step } from '../world/Grid';
import { getMap } from '../world/maps';
import { mirrorMap } from '../world/mirror';
import type * as THREE from 'three';
import { defaultRng, pick } from './random';
import { countFail, mercyGuard, dexProgress, heroStatsFor, isCollected, recordAnswer, startHp } from './Progress';
import { answerHeal, canEat, foodUse, hurtRegen, tickRegen, type Regen } from './Food';
import { clearProgress, loadSave, persist, type SaveData } from './Save';
import { Timers } from './Timers';
import type { WaveData } from './Waves';
import { StageFlow } from './StageFlow';
import { HAZARD, Hazards, type HazardEvent } from '../combat/Hazards';
import { escapeSteps, hasEscape } from '../combat/Telegraph';
import { cellsIn, DEVICE_TILES, River, SWITCHED_TILES, zoneAt, zonesOf, type DeviceKind, type ZoneDef } from '../world/devices';
import { DeviceView } from '../render/devices';
import { rollWave, stageMix } from './WaveRoll';
import { burst, isStruggling, nextMomentum, noEffects, offerBonuses, pickupCells, runEffects, type BonusDef, type RunEffects } from './RunBonus';
import { TWISTS, twistOf, twistStage, twistsFor, type TwistId } from './Twist';
import { pickPhrase, pieceCells, stepOnPiece, syllables } from './PhrasePieces';
import { makeDecor } from '../render/decor';
import { makeStands, removeStands, showCups, type Stand } from '../render/cafeStands';
import { animatePickup, disposeGroundArrow, disposePickup, makeGroundArrow, makePickup, type GroundArrow, type PickupModel } from '../render/pickups';
import { activeNpcs, answerLines, builtSet, newlyBuilt, rebuiltSentence, pickVillageQuestion, freshQuestion, nextQuestions, questionsFor, rebuildGoal, questionOptions, touchAt, type Npc, type VillageData, type VillageQuestion } from './Village';
import { pierceHp, styleOf, weaponFeel } from '../combat/Weapon';
import { bagSize, buy, equip, gearEffects, guardedDamage, suggestPurchase, takeFromBag, type GearEffects, type ShopItem } from './Shop';
import { BADGES, badgesFor, ghostWords, hardStage, recordBadges, type BadgeId } from './Replay';
import { daysLeft, giant, giantName, weekBoss, weekKey, weekStage } from './Week';
import { finaleText, hasBegun, isUnlocked, lastUnlocked, pickPool, recordClear, starsFor, scaleEnemy, waveHp, stageWords, waveWords, type StageData } from './Stages';

const STAGES = stagesData as StageData[];
/** 자음·모음 스테이지를 뺀 원래 순서 ("2스테이지를 깬 뒤부터" 같은 조건용) */
const CORE = STAGES.filter((s) => s.id !== 'hangul');
const WORDS = wordsData as Word[];
const SHOP = shopData as ShopItem[];
const MATERIALS = materialsData as Material[];
const VILLAGE = villageData as VillageData;
const STORY = storyData as Record<string, Panel[]>;
const BONUSES = bonusesData as BonusDef[];
const VILLAGE_MAP = '__village';
/** KayKit 캐릭터로 보여줄 NPC (look → 파일) */
const NPC_RIGS: Record<string, string> = { smith: 'npc-barbarian.glb', teacher: 'npc-mage.glb', guard: 'npc-rogue.glb' };
const NPC_HIDE = ['1H_Axe_Offhand', '2H_Axe', 'Barbarian_Round_Shield', 'Mug', '1H_Wand', '2H_Staff', 'Spellbook_open', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Knife_Offhand', 'Throwable'];

/** debugSnapshot()이 돌려주는 형식 */
export interface DebugSnapshot {
  running: boolean;
  result: 'win' | 'lose' | null;
  map: string[];
  player: { c: number; r: number; hp: number; maxHp: number; level: number; gold: number; ready: boolean };
  goblins: { kind: string; c: number; r: number; hp: number; maxHp: number; state: string; boss: boolean; look: 'ghost' | 'elite' | null; telegraph: Cell[]; act: string | null; shield: { dc: number; dr: number } | null }[];
  quiz: { revive: boolean; answerSide: 0 | 1; acceptsInput: boolean; locked: boolean; timeLeft: number; limit: number; prompt: string; kind: string; phase: boolean } | null;
  fx: { off: string[]; slowMo: boolean; shockwaves: number };
  daily: { count: number; goal: number; done: boolean; streak: number };
  wave: { index: number; total: number };
  stage: { index: number; id: string; total: number; unlocked: number };
  bag: string[];
  style: string;
  trinket: string | null;
  gear: string[];
  twist: string | null;
  hard: boolean;
  badges: string[];
  forge: ForgeState & { got: number; streak: number };
  /** 말의 파동: 찬 칸, 이번 판에 터진 횟수 */
  chant: { n: number; fired: number };
  ending: boolean;
  mode: 'field' | 'village';
  cutscene: boolean;
  dialog: { open: boolean; asking: boolean; answer: 0 | 1 | null };
  cafe: { ready: boolean; order: number[] | null; tray: number[]; stands: Cell[] };
  errand: { day: string; id: string; step: number; target: string | null } | null; // 오늘의 심부름과 지금 말을 걸 사람
  npcs: { id: string; c: number; r: number; role: string }[];
  overlay: string | null;
  /** 지금 구역, 걸어가야 할 줄 (없으면 null), 아직 남은 장치, 빨간 함정 칸, 강의 통나무, 물에 빠진 횟수, 함정에 맞은 횟수 */
  zone: number;
  goal: { row: number } | null;
  objects: { kind: DeviceKind; c: number; r: number; zone: number }[];
  hazards: Cell[];
  river: { cells: Cell[]; leaving: Cell[] } | null;
  device: { falls: number; trapHits: number; enemyTrapHits: number; jars: number; chests: number; chestTotal: number };
  music: { track: string | null; playing: boolean; steps: number };
  stats: { quiz: number; correct: number; kills: number; hurt: number; learned: number };
  /** 로그라이트: 이번 판의 웨이브 구성, 주운 보너스, 바닥에 떨어진 물건 */
  phrase: { vi: string; got: number; pieces: { text: string; c: number; r: number }[] } | null;
  run: { waves: string[][]; bonuses: string[]; pickups: { id: string; c: number; r: number }[]; golden: GoldenState };
  /** 저장된 누적 진행 (판이 끝나도 남음) */
  profile: { level: number; gold: number; kills: number; correct: number; answered: number; runs: number; clears: number; collected: number };
}

/** 황금 고블린: 이번 판에 안 나옴 / 나올 예정 / 나와 있음 / 잡음 / 도망감 */
type GoldenState = 'none' | 'planned' | 'out' | 'caught' | 'escaped';

interface QuizRun {
  goblin: Goblin | null; // 보물상자 퀴즈면 null
  chest: Cell | null;
  timeLeft: number;
  limit: number; // 제한시간 (모래시계가 있으면 +2초)
  phase: boolean; // 지역 보스의 HP 단계 퀴즈 (맞히면 추가 피해, 처치는 아님)
  hush: number; // 듣기 문제: 글자가 나타날 때까지 남은 시간(초). 그동안 퀴즈 시간은 줄지 않음
  armedAt: number; // 이 시각(ms) 전에는 답 입력 무시
  locked: boolean; // 답을 고른 뒤 결과 연출 중
  question: Question;
}

/** 게임 한 판의 진행을 묶는 곳. 계산은 combat/·world/의 순수 함수에 맡기고, 여기서는 순서만 정한다 */
export class Game {
  readonly scene = createScene();
  readonly cam = new CameraRig();
  grid!: Grid;
  private map!: MapData;
  private mapRoot: THREE.Group | null = null;
  private mapName = '';
  private stageIndex = 0;
  private pools: { main: Word[]; older: Word[] } = { main: WORDS, older: [] };
  private readonly rng = defaultRng;
  private readonly timers = new Timers();
  private readonly particles: Particles;
  private readonly player: Player;
  private flow = new StageFlow([{}]);
  // 구역·장치 (world/devices.ts, combat/Hazards.ts)
  private zones: ZoneDef[] = [];
  private zone = 0;
  private hazards = new Hazards([], [], defaultRng);
  private rivers: River[] = [];
  private view: DeviceView | null = null;
  private bambooHits = new Map<string, number>();
  private switched = new Set<string>(); // 켠 레버·등불
  private fogCleared = new Set<number>();
  private chestTries = new Map<string, number>();
  private ground: Cell = { c: 0, r: 0 }; // 마지막으로 밟은 단단한 땅 (물에 빠지면 여기로)
  private device = { falls: 0, trapHits: 0, enemyTrapHits: 0, jars: 0, chests: 0, chestTotal: 0 };
  private nowMs = 0; // 지금 시각(ms). update()가 받은 값 (빠른 모의 플레이에서는 가짜 시계)
  private runWaves: WaveData[] = []; // 이번 판의 웨이브 구성 (판마다 섞음)
  private bonusTaken: string[] = []; // 이번 판에 주운 보너스 id
  private bonus: RunEffects = noEffects();
  /** 바닥에 흩어진 말 조각. list는 말의 순서대로, got은 주운 수 */
  private phrase: { word: { vi: string; ko: string }; got: number; lost?: boolean; list: { text: string; c: number; r: number; model: PickupModel; label: HTMLDivElement; bornMs: number }[] } | null = null;
  private phrasesUsed: string[] = [];
  private arrow: GroundArrow | null = null; // 길 듣고 찾기의 출발 화살표
  private pickups: { def: BonusDef; c: number; r: number; model: PickupModel; label: HTMLDivElement; bornMs: number }[] = [];
  private afterPick: (() => void) | null = null; // 물건을 주우면 다음 웨이브
  private goldenWave = -1; // 황금 고블린이 나올 웨이브 (-1이면 이번 판에는 없음)
  private golden: GoldenState = 'none';
  private readonly bubble: QuizBubble;
  private readonly book = new WordBook();
  readonly status = new StatusView();
  private readonly shop = new ShopView((id) => this.buyItem(id), SHOP);
  private fx: GearEffects = { attack: 0, guard: 0, quizTime: 0, charms: 0, bagSlots: 0 };
  private charmsLeft = 0;
  private streak = 0; // 이번 판의 연속 정답
  private chant = 0; // 말의 파동까지 찬 칸 (연속 정답, 터지면 0)
  private chants = 0; // 이번 판에 터진 횟수
  private matsGot = 0; // 이번 판에 모은 재료
  private ending = false;
  // 음식 효과 (core/Food.ts)
  private regen: Regen | null = null; // 쌀국수: 천천히 회복
  private regenAcc = 0; // 천천히 회복의 소수점 모음 (HP는 정수)
  private waveAtk = 0; // 분짜: 이번 웨이브 공격력 +비율
  private quizBoost = { seconds: 0, count: 0 }; // 에그커피: 다음 퀴즈 몇 개 +초
  private counterReady = false; // 판 보너스 "반격": 빨간 칸을 피해서 다음 한 방이 세다
  private momentum = 0; // 판 보너스 "기세": 정답마다 쌓인 공격력 +비율
  private mode: 'field' | 'village' = 'field';
  private readonly cartoon = new Cartoon();
  private readonly dialog = new Dialog();
  /** 카페 일손 돕기: 하는 중이면 주문들과 지금까지 담은 것 */
  private cafe: { orders: Order[]; n: number; tray: Order; stands: Stand[] } | null = null;
  private npcs: { npc: Npc; group: THREE.Group; label: HTMLDivElement; rig: RiggedModel | null }[] = [];
  private askedQuestions = new Set<string>(); // 이미 나온 질문 (다 나올 때까지 겹치지 않게)
  private newDecor = new Set<string>(); // 방금 샀는데 아직 마을 사람이 말을 꺼내지 않은 꾸미기 물건
  private askedThisVisit = new Set<string>(); // 이번 방문에 질문을 한 NPC
  private talkAnswer: 0 | 1 | null = null; // 마을 사람 질문의 정답 쪽 (자동 플레이 점검용)
  private readonly select = new StageSelect((i, hard) => this.play(i, hard), MATERIALS);
  private save: SaveData = loadSave();
  private goblins: Goblin[] = [];
  private quiz: QuizRun | null = null;
  private running = false;
  private held: Dir[] = []; // 누르고 있는 방향 (마지막이 우선)
  private queued: Dir | null = null; // 한 번 톡 누른 방향 (이동 중이어도 다음 칸에서 실행)
  private hintHidden = false;
  private run = { quiz: 0, correct: 0, wrong: new Map<string, string>(), mixedUp: new Map<string, { vi: string; ko: string }>(), learned: new Map<string, string>(), kills: 0, seconds: 0 };
  private result: 'win' | 'lose' | null = null;
  private hurtCount = 0;
  private readonly timeFx = new TimeFx(); // 히트스톱·슬로 모션
  private readonly clock = new PlayClock(); // 실제로 논 시간 (설정 창·내려 둔 탭 제외)
  private started = false; // "모험 시작"을 누른 뒤부터 시간을 센다
  private readonly shockwaves: Shockwaves;

  constructor() {
    this.shop.forgeRows = () => this.forgeRows();
    this.shop.onUpgrade = (slot) => this.upgradeGear(slot);
    this.particles = new Particles(this.scene);
    this.shockwaves = new Shockwaves(this.scene);
    const hero = makeHero();
    this.scene.add(hero.group);
    this.stageIndex = lastUnlocked(STAGES, this.save.stages);
    this.loadStage(this.stageIndex);
    this.player = new Player(this.grid, hero);
    // KayKit 검사 모델 (CC0). 내려받는 동안은 임시 도형으로 보인다
    void loadRigged('hero.glb', {
      height: 1.35,
      hide: ['1H_Sword_Offhand', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', '2H_Sword', 'Badge_Shield'],
    }).then((rig) => {
      if (rig) this.player.attachRig(rig);
    });
    if (this.seen('village')) this.loadVillage();
    this.bubble = new QuizBubble((side) => this.answer(side), () => this.replayQuiz());
    setSoundEnabled(this.save.sound);
    setVoiceEnabled(this.save.sound);
    setMusicEnabled(this.save.sound && this.save.music);
    this.applyFx();
    initVoice(() => this.updateStartNote());
    this.updateStartNote();
    if (this.mode === 'field') this.reset();
    else this.placeInVillage();
  }

  private seen(id: string): boolean {
    return this.save.seen.includes(id);
  }

  private markSeen(id: string): void {
    if (!this.seen(id)) this.save.seen = [...this.save.seen, id];
    persist(this.save);
  }

  /** 스토리 컷: 처음 한 번만. 보는 동안 게임은 멈춘다 */
  private story(id: string, then: () => void): void {
    if (this.seen(id) || !STORY[id] || !CONFIG.story.cartoons) {
      // 컷을 꺼 두어도 "마을을 안다"는 기록은 남긴다 (결과 화면·마을 재건 안내가 이 기록을 본다)
      if (id === 'village') this.markSeen(id);
      then();
      return;
    }
    const wasRunning = this.running;
    this.running = false;
    this.held = [];
    this.queued = null;
    this.cartoon.play(STORY[id], () => {
      this.markSeen(id);
      this.running = wasRunning;
      then();
    });
  }

  get settings(): Readonly<SaveData> {
    return this.save;
  }

  /** 1스테이지를 한 번이라도 깼나. 로그라이트 요소(판 보너스, 황금 고블린)는 그 뒤부터 */
  private get veteran(): boolean {
    return hasBegun(this.save.stages);
  }

  private get stage(): StageData {
    return this.huntData ?? this.weekData ?? this.hardData ?? this.twistData ?? STAGES[this.stageIndex];
  }

  /** 끝없는 사냥터를 하는 중이면 그 데이터와 이번에 나올 재료 */
  private huntData: StageData | null = null;
  private huntMat: Material | undefined;
  /** 이번 주의 대장과 싸우는 중이면 그 데이터 */
  private weekData: StageData | null = null;

  /** 지금 스테이지에서 나오는 재료 */
  private get material(): Material | undefined {
    return this.huntData || this.weekData ? this.huntMat : (materialOf(MATERIALS, this.stage.id) ?? undefined);
  }

  /** 오늘의 변형으로 하는 중이면 그 스테이지 데이터 */
  private twistData: StageData | null = null;

  private get mirrored(): boolean {
    return (!!this.hardData || this.twistData?.twist === 'mirror') !== !!this.stage.mirror;
  }

  /** 오늘 바뀌는 스테이지 (깬 것 중에서) */
  private todayTwist(): { index: number; id: TwistId } | null {
    return twistOf(dayKey(new Date()), STAGES, this.save.stages, (i) => {
      const { main, older } = stageWords(WORDS, STAGES, i);
      return twistsFor(STAGES[i], { foggy: !!getMap(STAGES[i].map).zones?.some((z) => z.fog), tonePairs: paired([...main, ...older]).length, words: main });
    });
  }

  /** 심화 버전으로 하는 중이면 그 스테이지 데이터 */
  private hardData: StageData | null = null;
  /** 이번 판에 나올 약점 단어 유령 */
  private ghostQueue: Word[] = [];
  private ghostOf = new Map<Goblin, Word>();
  private maxStreak = 0;
  /** 최근에 나온 퀴즈 단어 (잇달아 같은 단어가 나오지 않게) */
  private recentWords: string[] = [];
  /** 거듭 져서 받는 도움 (받는 피해 감소 비율) */
  private mercy = 0;

  /* ---------- 판 시작·끝 ---------- */

  /** 스테이지의 맵·분위기·단어 묶음을 준비한다. 같은 맵이면 다시 만들지 않는다 */
  private loadStage(index: number): void {
    this.stageIndex = index;
    const st = this.stage;
    this.pools = this.huntData ? { main: WORDS.slice(), older: [] } : this.weekData ? { main: this.learnedPool(), older: [] } : stageWords(WORDS, STAGES, index);
    this.mode = 'field';
    this.clearNpcs();
    // 뼈대 모델(스켈레톤)을 쓰는 스테이지면 미리 내려받는다 (등장 순간 도형 모양이 보이지 않게)
    for (const w of st.waves) for (const k of w.enemies) {
      const rig = (CONFIG.enemies[k] as { rig?: string }).rig;
      if (rig) preloadModel(rig);
    }
    // 심화는 같은 맵을 좌우로 뒤집어서
    const mapName = st.map + (this.mirrored ? ':mirror' : '');
    if (mapName === this.mapName) return;
    if (this.mapRoot) disposeMap(this.scene, this.mapRoot);
    this.clearDevices();
    this.map = this.mirrored ? mirrorMap(getMap(st.map)) : getMap(st.map);
    this.mapName = mapName;
    this.grid = new Grid(this.map.rows);
    this.cam.setBounds(-this.grid.width / 2, this.grid.width / 2, -this.grid.height / 2, this.grid.height / 2);
    const theme = getTheme(this.map.theme);
    applyTheme(this.scene, theme);
    this.mapRoot = buildMap(this.scene, this.grid, theme);
    if (this.player) this.player.grid = this.grid;
  }

  private clearDevices(): void {
    this.view?.dispose();
    this.view = null;
    this.hazards.clear();
    this.rivers = [];
    this.zones = [];
    this.zone = 0;
    el('goArrow').hidden = true;
  }

  /** 판마다 문·항아리·상자·스위치를 처음 상태로 */
  private resetDevices(): void {
    this.clearDevices();
    this.grid = new Grid(this.map.rows);
    this.player.grid = this.grid;
    this.zones = zonesOf(this.map).map((z) => (this.stage.twist === 'fog' ? { ...z, fog: CONFIG.replay.twistFog } : z));
    this.rivers = (this.map.rivers ?? []).map((d) => new River(d, this.map.rows[d.r]));
    this.hazards = new Hazards(this.zones, this.map.lanes ?? [], this.rng, this.hardData ? CONFIG.replay.hardTrapPace : 1);
    this.view = new DeviceView(this.scene, this.grid, getTheme(this.map.theme), this.rivers);
    this.bambooHits.clear();
    this.switched.clear();
    this.fogCleared.clear();
    this.chestTries.clear();
    this.ground = { ...this.map.start };
    this.device = { falls: 0, trapHits: 0, enemyTrapHits: 0, jars: 0, chests: 0, chestTotal: this.map.rows.join('').split('C').length - 1 };
    this.enterZone(0);
  }

  private enterZone(z: number): void {
    this.zone = z;
    this.grid.flooded = false;
    this.hazards.setZone(z, this.grid.rows);
    const fog = this.zones[z].fog;
    this.view?.setFog(fog && !this.fogCleared.has(z) ? fog : null);
  }

  reset(): void {
    this.resetDevices();
    this.goblins.forEach((g) => g.dispose());
    this.goblins = [];
    this.particles.clear();
    this.shockwaves.clear();
    this.timeFx.reset();
    this.cam.resetFx();
    this.timers.clear();
    this.endQuiz(false); // 지난 판의 결과 알림은 버림
    const pr = this.save.profile;
    this.fx = this.equippedFx();
    this.showForge();
    this.mercy = this.hardData || this.huntData || this.weekData ? 0 : mercyGuard(this.save.profile, this.stageIndex);
    this.fx = { ...this.fx, guard: 1 - (1 - this.fx.guard) * (1 - this.mercy) };
    this.streak = 0;
    this.setChant(0);
    this.chants = 0;
    this.maxStreak = 0;
    this.ghostOf.clear();
    this.ghostQueue = ghostWords(this.pools.main, this.save.wrong);
    this.matsGot = 0;
    this.charmsLeft = this.fx.charms;
    const base = heroStatsFor(pr.level, pr.exp);
    // HP는 스테이지가 끝나도 이어진다 (마을에서만 가득, 결정 #30)
    this.player.reset(this.map.start, { ...base, hp: startHp(base.maxHp, pr.hpLost), attack: base.attack + this.fx.attack, gold: pr.gold });
    this.ending = false;
    this.regen = null;
    this.regenAcc = 0;
    this.waveAtk = 0;
    this.quizBoost = { seconds: 0, count: 0 };
    this.momentum = 0;
    this.counterReady = false;
    this.cam.snapTo(this.player.x, this.player.z);
    this.run = { quiz: 0, correct: 0, wrong: new Map(), mixedUp: new Map(), learned: new Map(), kills: 0, seconds: 0 };
    this.result = null;
    this.hurtCount = 0;
    this.flow = new StageFlow(this.stage.waves);
    this.runWaves = this.rollWaves();
    this.clearRunBonus();
    this.planGolden();
    // 첫 전투 힌트는 한 번도 해 보지 않은 사람에게만
    el('hint').hidden = pr.runs > 0;
    this.held = [];
    this.queued = null;
    this.spawnWave(0, true);
    this.updateHud();
    this.drawDailyBars();
  }

  /** 시작 화면의 "모험 시작": 처음이면 바로 1스테이지, 깬 스테이지가 있으면 스테이지 목록 */
  start(): void {
    unlockAudio();
    wakeVoice();
    if (!hasBegun(this.save.stages)) this.play(0);
    else this.enterVillage();
  }

  openSelect(): void {
    const today = this.todayTwist();
    // 찾아 오기를 부탁받았으면 그 말을 그대로 한 번 더 (어디인지는 알아들어야 함)
    const e = VILLAGE.errands.find((x) => x.id === this.save.errand.id);
    const note = el('stageNote');
    note.hidden = !(e?.find && this.save.errand.step === 1);
    if (e) note.innerHTML = `<small>${esc(VILLAGE.npcs.find((n) => n.id === e.from)?.name ?? '')}</small><span lang="${LEARN}">${esc(e.ask.vi)}</span>`;
    this.select.open(STAGES, this.save.stages, this.save.dex, WORDS, this.save.wrong, today && { index: today.index, name: TWISTS[today.id].name }, this.huntOpen ? { best: this.save.profile.hunt, material: huntMaterial(MATERIALS, this.save.forge.mats), pick: () => this.playHunt() } : null);
    const boss = this.weekBoss;
    const day = dayKey(new Date());
    this.select.showWeek(boss && { name: giantName(boss.kind as EnemyKind), done: this.save.profile.week === weekKey(day), days: daysLeft(day), prize: CONFIG.week.mats, material: huntMaterial(this.metMaterials(), this.save.forge.mats), pick: () => this.playWeek() });
  }

  private get weekBoss() {
    return weekBoss(dayKey(new Date()), this.save.stages);
  }

  /** 이번 주의 대장이 묻는 말: 깬 스테이지에서 나온 말 전부 */
  private learnedPool(): Word[] {
    const topics = new Set(STAGES.filter((s) => this.save.stages[s.id]?.clears).flatMap((s) => s.topics));
    return WORDS.filter((w) => w.topic !== undefined && topics.has(w.topic));
  }

  /** 깬 스테이지에서 나오는 재료 */
  private metMaterials(): Material[] {
    return MATERIALS.filter((m) => m.stages.some((id) => this.save.stages[id]?.clears));
  }

  /** 이번 주의 대장과 싸운다 */
  playWeek(): void {
    const boss = this.weekBoss;
    if (!boss) return;
    this.hardData = this.twistData = this.huntData = null;
    this.weekData = weekStage(boss, STAGES, this.save.profile.level);
    this.mapName = '';
    this.huntMat = huntMaterial(this.metMaterials(), this.save.forge.mats);
    unlockAudio();
    wakeVoice();
    hideStart();
    hideEnd();
    this.select.close();
    this.shop.close();
    this.loadStage(this.stageIndex);
    this.reset();
    this.beginRun();
    Hud.setPlace(null);
    playMusic('boss');
    banner(this.stage.name, giantName(boss.kind as EnemyKind));
  }

  /** 끝없는 사냥터는 마지막 스테이지를 깬 뒤에 열린다 */
  private get huntOpen(): boolean {
    return (this.save.stages[STAGES[STAGES.length - 1].id]?.clears ?? 0) > 0;
  }

  /** 끝없는 사냥터 시작 */
  playHunt(): void {
    if (!this.huntOpen) return;
    this.hardData = null;
    this.twistData = null;
    this.weekData = null;
    this.huntData = huntStage(this.rng);
    this.mapName = ''; // 지난 판에 칸을 비운 마당이 남지 않게 늘 새로 읽는다
    this.huntMat = huntMaterial(MATERIALS, this.save.forge.mats);
    unlockAudio();
    wakeVoice();
    hideStart();
    hideEnd();
    this.select.close();
    this.shop.close();
    this.loadStage(STAGES.length - 1);
    this.reset();
    this.beginRun();
    Hud.setPlace(null);
    playMusic('field');
    banner(this.stage.name, this.save.profile.hunt ? L`최고 기록 웨이브 ${this.save.profile.hunt}` : L('어디까지 버틸까'));
  }

  /** 사냥터의 다음 마당으로 바꿔 끼운다 (크기가 같아서 플레이어는 그 자리) */
  private changeMap(name: string): void {
    if (name === this.mapName) return;
    // 남아 있는 것은 도망 다니던 황금 고블린뿐. 함께 사라진다
    this.goblins.forEach((g) => g.dispose());
    this.goblins = [];
    if (this.mapRoot) disposeMap(this.scene, this.mapRoot);
    const map = getMap(name);
    this.map = { ...map, rows: openCell(map.rows, this.player.cell) };
    this.mapName = name;
    const before = this.device;
    this.resetDevices();
    this.device = { ...before, chestTotal: this.device.chestTotal };
    this.ground = { ...this.player.cell };
    const theme = getTheme(map.theme);
    applyTheme(this.scene, theme);
    this.mapRoot = buildMap(this.scene, this.grid, theme);
  }

  /** 결과 화면의 큰 버튼: 처음 1스테이지를 깼으면 마을로, 이겼고 다음 스테이지가 있으면 다음, 아니면 같은 스테이지 다시 */
  retry(): void {
    if (this.huntData) {
      this.playHunt();
      return;
    }
    // 졌으면 마을에서 쉬고 다시 (HP 가득). 마을을 알기 전(1스테이지 첫 도전)이면 그 자리에서 다시
    if (this.result === 'lose' && this.veteran) {
      this.enterVillage();
      return;
    }
    if (this.result === 'win' && (!this.seen('village') || this.ending || this.weekData)) {
      this.enterVillage();
      return;
    }
    const next = this.result === 'win' && isUnlocked(STAGES, this.save.stages, this.stageIndex + 1) ? this.stageIndex + 1 : this.stageIndex;
    if (this.hardData) this.play(this.stageIndex, true);
    else this.play(next);
  }

  /** 결과 화면 → 마을 (아직 마을을 모르면 시작 화면) */
  toMenu(): void {
    hideEnd();
    if (hasBegun(this.save.stages)) this.enterVillage();
    else {
      this.updateStartNote();
      showStart();
    }
  }

  /* ---------- 마을 ---------- */

  private clearNpcs(): void {
    this.npcs.forEach((n) => n.label.remove());
    this.npcs = [];
    this.closeCafe();
    this.dialog.reset();
  }

  /** 마을 맵·건물·NPC를 만든다 (복구 상태는 지금 도감 수 기준) */
  private loadVillage(collectedOverride?: number): void {
    this.showForge(); // 게임을 새로 켜서 마을에 있을 때도
    this.mode = 'village';
    this.clearNpcs();
    this.clearDevices();
    if (this.mapRoot) disposeMap(this.scene, this.mapRoot);
    this.map = VILLAGE;
    this.mapName = VILLAGE_MAP;
    this.grid = new Grid(VILLAGE.rows);
    this.cam.setBounds(-this.grid.width / 2, this.grid.width / 2, -this.grid.height / 2, this.grid.height / 2);
    const theme = getTheme(VILLAGE.theme);
    applyTheme(this.scene, theme);
    this.mapRoot = buildMap(this.scene, this.grid, theme);
    const collected = collectedOverride ?? dexProgress(this.save.dex, WORDS).collected;
    const buildings = buildVillageProps(this.grid, VILLAGE, builtSet(VILLAGE.buildings, collected));
    mergeByMaterial(buildings);
    this.mapRoot.add(buildings);
    this.save.inventory.gear.forEach((id) => this.placeDecor(id));
    for (const npc of activeNpcs(VILLAGE, collected)) {
      const m = makeNpc(npc.look);
      m.group.position.set(this.grid.worldX(npc.at.c), 0, this.grid.worldZ(npc.at.r));
      this.mapRoot.add(m.group);
      const label = document.createElement('div');
      label.className = 'npcname';
      label.textContent = npc.name;
      el('labels').appendChild(label);
      const entry = { npc, group: m.group, label, rig: null as RiggedModel | null };
      this.npcs.push(entry);
      // KayKit 캐릭터가 있는 NPC는 불러오면 임시 도형과 바꾼다
      const file = NPC_RIGS[npc.look];
      if (file)
        void loadRigged(file, { height: 1.25, hide: NPC_HIDE }).then((rig) => {
          if (!rig || !this.npcs.includes(entry)) return;
          entry.group.children.forEach((c) => (c.visible = false));
          entry.group.add(rig.root);
          rig.play('Idle', { fade: 0 });
          rig.mixer.setTime(npc.at.c * 0.37); // 다 같이 똑같이 움직이지 않게
          entry.rig = rig;
        });
    }
    if (this.player) this.player.grid = this.grid;
  }

  /** 산 꾸미기 물건을 마을에 놓는다 */
  private placeDecor(id: string): void {
    const d = VILLAGE.decor.find((x) => x.id === id);
    if (!d || this.mapName !== VILLAGE_MAP || !this.mapRoot) return;
    for (const at of d.at) {
      const m = makeDecor(id);
      m.position.set(this.grid.worldX(at.c), 0, this.grid.worldZ(at.r));
      this.mapRoot.add(m);
    }
  }

  /** 산 장비 + 대장간 강화 */
  private equippedFx(): GearEffects {
    return withForge(gearEffects(SHOP, this.save.inventory), this.save.forge);
  }

  private forgeRows(): ForgeRow[] {
    const eq = equipped(SHOP, this.save.inventory);
    const c = CONFIG.forge;
    const row = (slot: ForgeSlot, icon: string, effect: string): ForgeRow => ({ ...nextUpgrade(MATERIALS, this.save.forge, slot, this.save.profile.gold), slot, icon, effect });
    return [row('weapon', eq.weapon?.id ?? 'sword1', L`공격력 +${c.attackPerLevel}`), row('armor', eq.armor?.id ?? 'armor1', L`받는 피해 -${Math.round(c.guardPerLevel * 100)}%`)];
  }

  /** 강화 단계를 주인공에게 보이게: 무기는 베기 색, 갑옷은 방패 */
  private showForge(): void {
    this.player.setSwingLook(swingLook(this.save.forge.weapon));
    this.player.setWeapon(styleOf(SHOP, this.save.inventory));
    this.player.setShieldLook(shieldLook(this.save.forge.armor));
  }

  private upgradeGear(slot: ForgeSlot): void {
    const r = upgrade(MATERIALS, this.save.forge, slot, this.save.profile.gold);
    if (!r.ok) return;
    this.save.forge = r.state;
    this.showForge();
    this.save.profile = { ...this.save.profile, gold: r.gold };
    persist(this.save);
    sfx.coin();
    sfx.level();
    toast(`<b>${slot === 'weapon' ? L('무기') : L('갑옷')} +${r.state[slot]}</b>`, 'level');
    this.shop.render(this.save.inventory, r.gold);
    this.player.stats.gold = r.gold;
    this.updateHud();
  }

  /** 정답으로 처치 → 이 스테이지의 재료 (연속 정답이 길수록 잘, 많이) */
  private dropMaterial(g: Goblin, revived: boolean): void {
    const mat = this.material;
    if (!mat) return;
    const r = rollDrop({ streak: this.streak, sure: g.boss || revived || g.look !== null, dry: this.save.forge.dry }, this.rng);
    if (this.stage.hard) r.n *= CONFIG.replay.hardDrop;
    if (this.stage.twist) r.n *= CONFIG.replay.twistDrop;
    this.save.forge = { ...addMaterial(this.save.forge, mat.id, r.n), dry: r.dry };
    if (!r.n) return;
    this.matsGot += r.n;
    this.particles.burst(g.x, g.z, 8 * r.n, mat.color);
    floatText(this.cam.camera, g.x, 2.1, g.z, `${mat.vi} +${r.n}`, 'mat', mat.color);
  }

  private placeInVillage(): void {
    // 마을에 오면 HP 가득 (결정 #30)
    if (this.save.profile.hpLost) {
      this.save.profile = { ...this.save.profile, hpLost: 0 };
      persist(this.save);
    }
    const pr = this.save.profile;
    const base = heroStatsFor(pr.level, pr.exp);
    this.fx = this.equippedFx();
    this.player.reset(VILLAGE.start, { ...base, attack: base.attack + this.fx.attack, gold: pr.gold });
    this.cam.snapTo(this.player.x, this.player.z);
    this.goblins.forEach((g) => g.dispose());
    this.goblins = [];
    this.clearRunBonus();
    this.shockwaves.clear();
    this.timeFx.reset();
    this.cam.resetFx();
    this.timers.clear();
    this.endQuiz();
    this.result = null;
    this.held = [];
    this.queued = null;
    Hud.setPlace(L('씬짜오 마을'));
    this.drawDailyBars();
    el('hint').hidden = true;
    this.updateHud();
  }

  /** 마을로 돌아오기: 새로 지어진 건물이 있으면 알려준다. 처음 오면 도착 컷 */
  enterVillage(): void {
    this.started = true;
    unlockAudio();
    wakeVoice();
    hideStart();
    hideEnd();
    this.select.close();
    const rested = this.save.profile.hpLost > 0;
    this.loadVillage();
    this.placeInVillage();
    if (rested) this.timers.after(1.4, () => toast(L('푹 쉬었어요 · <b>HP 가득</b>'), 'good'));
    this.askedThisVisit.clear();
    this.refreshNpcLabels();
    this.hideThings();
    this.running = true;
    playMusic('village');
    const collected = dexProgress(this.save.dex, WORDS).collected;
    const built = VILLAGE.buildings.filter((b) => collected >= b.need);
    const fresh = this.seen('village') ? built.slice(this.save.villageBuilt) : [];
    this.save.villageBuilt = built.length;
    persist(this.save);
    this.story('village', () => {
      if (fresh.length) {
        banner(fresh.map((b) => b.name).join(' · '), rebuiltSentence(fresh));
        sfx.level();
      } else banner(L('씬짜오 마을'), L`모은 단어 ${collected}개`);
    });
  }

  /** 마을에서 부딪힌 곳. true면 처리함 (움직이지 않음) */
  private villageTouch(dir: Dir): boolean {
    const d = DIRS[dir];
    const c = this.player.c + d.dc;
    const r = this.player.r + d.dr;
    if (this.takeCup(dir, c, r)) return true;
    const t = touchAt(VILLAGE, this.npcs.map((n) => n.npc), c, r, this.save.inventory.gear);
    if (t.kind === 'none') return false;
    this.player.face = faceAngle(d.dc, d.dr);
    this.held = [];
    this.queued = null;
    if (t.kind === 'gate') {
      sfx.bump();
      this.openSelect();
    } else if (t.kind === 'decor') {
      // 꾸미기 물건에 부딪히면 이름을 들려준다
      const it = SHOP.find((x) => x.id === t.id);
      sfx.bump();
      if (it) {
        speak(it.vi);
        this.dialog.say(it.ko, it.vi, t.say);
      }
    } else if (t.kind === 'npc') this.talk(t.npc);
    else if (t.kind === 'building') {
      const collected = dexProgress(this.save.dex, WORDS).collected;
      if (collected < t.building.need) {
        this.dialog.say(
          t.building.name,
          L('…무너져 있다.'),
          L`도감에 단어 ${t.building.need}개를 모으면 되살아나요 (지금 ${collected}개)`,
          undefined,
          this.bookLink(collected),
        );
      } else {
        this.player.wallBump();
        sfx.bump();
      }
    }
    return true;
  }

  /** 오늘의 심부름 (2스테이지를 깬 뒤부터). 없으면 null */
  private errandNow(): Errand | null {
    if (!this.save.stages[CORE[1].id]?.clears) return null;
    const now = errandOf(VILLAGE.errands, this.save.errand, dayKey(new Date()), this.npcs.map((n) => n.npc.id), (id) => !!this.save.stages[id]?.clears);
    if (!now) return null;
    this.save.errand = now.state;
    return now.errand;
  }

  private errandStep(step: number): void {
    this.save.errand = { ...this.save.errand, step };
    persist(this.save);
    this.refreshNpcLabels();
  }

  /** 심부름 차례인 사람이면 그 대화를 하고 true */
  private talkErrand(npc: Npc): boolean {
    const e = this.errandNow();
    const step = this.save.errand.step;
    if ((e?.find || e?.path) && step === 1 && npc.id === e.from) {
      // 아직 못 찾았다: 부탁을 한 번 더 들려준다
      speak(e.ask.vi);
      this.dialog.say(npc.name, e.ask.vi, e.ask.ko);
      return true;
    }
    if (!e || errandTarget(e, step) !== npc.id) return false;
    if (step === 0) {
      speak(e.ask.vi);
      this.dialog.say(npc.name, e.ask.vi, e.ask.ko);
      this.errandStep(1);
      this.hideThings();
      return true;
    }
    const q = step === 1 ? e.tell : e.back;
    if (!q) return false;
    const { options, answer } = questionOptions(q, this.rng);
    this.talkAnswer = answer;
    speak(q.q);
    this.dialog.ask(npc.name, q.q, q.ko, options, (side) => {
      this.talkAnswer = null;
      this.dialog.mark(answer, side);
      speak(q.right);
      if (side !== answer) {
        // 틀리면 부탁받은 말을 다시 보여 준다. 다시 말을 걸면 또 해 볼 수 있다
        sfx.bad();
        setTimeout(() => this.dialog.say(npc.name, 'Không sao!', '', undefined, undefined, { titleKo: L('괜찮아요, 다시 해 봐요'), lines: step === 1 ? [e.ask, { vi: q.right, ko: q.rightKo, strong: true }] : answerLines(q) }), 700);
        return;
      }
      sfx.good();
      this.countCorrect();
      this.errandStep(step + 1);
      const reply = e.reply;
      if (step === 1) setTimeout(() => reply && this.dialog.say(npc.name, reply.vi, reply.ko), 700);
      else this.rewardErrand(npc, q);
      this.drawDailyBars();
    }, () => {
      this.talkAnswer = null;
    });
    return true;
  }

  private rewardErrand(npc: Npc, q: VillageQuestion): void {
    sfx.coin();
    const { errandGold: gold, errandMats } = CONFIG.village;
    const mat = huntMaterial(MATERIALS.filter((m) => m.stages.some((id) => this.save.stages[id]?.clears)), this.save.forge.mats);
    if (mat) this.save.forge = addMaterial(this.save.forge, mat.id, errandMats);
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold = this.save.profile.gold;
    persist(this.save);
    this.updateHud();
    setTimeout(() => this.dialog.say(npc.name, 'Giỏi quá!', '', undefined, undefined, { titleKo: L('잘했어요'), badge: '+' + fmtDong(gold) + (mat ? ` · ${mat.vi} +${errandMats}` : ''), lines: answerLines(q) }), 700);
  }

  /* ---------- 카페 일손 돕기 ---------- */

  /** 오늘 도울 수 있나: 숫자를 배웠고(3스테이지), 카페가 있고, 마을 바닥을 쓰는 심부름 중이 아닐 때 */
  private cafeReady(): boolean {
    return !this.cafe && !!this.save.stages[CORE[2].id]?.clears && this.save.cafe !== dayKey(new Date()) && !this.phrase && this.npcs.some((n) => n.npc.id === VILLAGE.cafe.host);
  }

  private closeCafe(): void {
    removeStands(this.cafe?.stands ?? []);
    this.cafe = null;
  }

  /** 음료 탁자에 부딪혔으면 한 잔 담고 true */
  private takeCup(dir: Dir, c: number, r: number): boolean {
    const cafe = this.cafe;
    const i = cafe ? cafe.stands.findIndex((x) => x.at.c === c && x.at.r === r) : -1;
    if (!cafe || i < 0) return false;
    this.player.face = faceAngle(DIRS[dir].dc, DIRS[dir].dr);
    this.player.wallBump();
    this.held = []; // 꾹 눌러도 한 번에 한 잔
    this.queued = null;
    cafe.tray = addCup(cafe.tray, i);
    const drink = VILLAGE.cafe.drinks[i];
    showCups(cafe.stands[i], cafe.tray[i], drink.vi);
    speak(drink.vi);
    sfx.bump();
    return true;
  }

  private sayOrder(npc: Npc): void {
    const cafe = this.cafe!;
    const vi = orderVi(cafe.orders[cafe.n], VILLAGE.cafe.drinks);
    speak(vi);
    this.dialog.say(npc.name, vi, '', undefined, undefined, { badge: `${cafe.n + 1} / ${cafe.orders.length}` });
  }

  private openCafe(npc: Npc): void {
    if (this.mode !== 'village' || !this.cafeReady()) return;
    const data = VILLAGE.cafe;
    this.cafe = {
      orders: makeOrders(data.drinks.length, CONFIG.village.cafeOrders, this.rng),
      n: 0,
      tray: data.drinks.map(() => 0),
      stands: makeStands(this.scene, this.grid, data.stands, data.drinks, el('labels')),
    };
    this.sayOrder(npc);
    this.refreshNpcLabels();
  }

  /** 카페 사장님: 도와달라고 하기 → 주문 부르기 → 건네받기. 처리했으면 true */
  private talkCafe(npc: Npc): boolean {
    const data = VILLAGE.cafe;
    if (npc.id !== data.host) return false;
    const cafe = this.cafe;
    if (!cafe) {
      if (!this.cafeReady()) return false;
      const { options, answer } = questionOptions(data.ask, this.rng);
      this.talkAnswer = answer;
      speak(data.ask.q);
      this.dialog.ask(npc.name, data.ask.q, data.ask.ko, options, (side) => {
        this.talkAnswer = null;
        if (side !== answer) {
          speak(data.ask.wrong);
          this.dialog.say(npc.name, 'Không sao!', L('괜찮아요, 다음에 도와주세요.'));
          return;
        }
        speak(data.ask.right);
        sfx.good();
        this.dialog.mark(answer, side);
        setTimeout(() => this.openCafe(npc), 800);
      }, () => {
        this.talkAnswer = null;
      });
      return true;
    }
    const order = cafe.orders[cafe.n];
    if (cafe.tray.every((n) => n === 0)) {
      this.sayOrder(npc); // 빈손이면 주문을 한 번 더
      return true;
    }
    const heard = { vi: orderVi(order, data.drinks), ko: orderKo(order, data.drinks) };
    const ok = sameOrder(cafe.tray, order);
    cafe.tray = data.drinks.map(() => 0);
    cafe.stands.forEach((x, i) => showCups(x, 0, data.drinks[i].vi));
    if (!ok) {
      sfx.bad();
      speak(heard.vi);
      this.dialog.say(npc.name, 'Không phải rồi!', '', undefined, undefined, { titleKo: L('이게 아니에요, 다시 해 봐요'), lines: [{ ...heard, strong: true }] });
      return true;
    }
    sfx.good();
    sfx.coin();
    const gold = CONFIG.village.cafeGold;
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold = this.save.profile.gold;
    this.countCorrect();
    cafe.n++;
    const done = cafe.n >= cafe.orders.length;
    if (done) {
      this.save.cafe = dayKey(new Date());
      this.closeCafe();
    }
    persist(this.save);
    this.updateHud();
    this.drawDailyBars();
    this.refreshNpcLabels();
    this.dialog.say(npc.name, done ? 'Cảm ơn bạn nhiều nhé!' : 'Đúng rồi!', '', done ? undefined : () => this.cafe && this.sayOrder(npc), undefined, {
      titleKo: done ? L('정말 고마워요') : L('맞아요'),
      badge: '+' + fmtDong(gold),
      lines: [{ ...heard, strong: true }],
    });
    return true;
  }

  private talk(npc: Npc): void {
    sfx.bump();
    const n = this.npcs.find((x) => x.npc === npc);
    if (n) {
      n.group.rotation.y = Math.atan2(this.player.x - n.group.position.x, this.player.z - n.group.position.z);
      if (n.rig) {
        n.rig.play('Interact', { once: true, fade: 0.1, restart: true });
        setTimeout(() => n.rig?.play('Idle', { fade: 0.3 }), 1200);
      }
    }
    if (this.talkErrand(npc) || this.talkCafe(npc)) return;
    const collected = dexProgress(this.save.dex, WORDS).collected;
    switch (npc.role) {
      case 'lord': {
        const goal = rebuildGoal(VILLAGE.buildings, collected);
        const stage = STAGES[lastUnlocked(STAGES, this.save.stages)];
        const sub = goal
          ? L`새 단어 ${goal.left}개만 더 익히면 ${josa(goal.name, '이', '가')} 되살아날 것이오. 다음 목적지: ${stage.name}`
          : L`마을이 완전히 살아났소! 다음 목적지: ${stage.name}`;
        this.dialog.say(npc.name, 'Chào dũng sĩ!', L`용사여, 반갑소. ${sub}`, undefined, goal ? this.bookLink(collected) : undefined);
        this.askedThisVisit.add(npc.id);
        break;
      }
      case 'food':
        this.shop.open(SHOP.filter((x) => x.shop === 'food'), this.save.inventory, this.save.profile.gold, L('반미 가게'), L('Bánh mì nóng đây! · 따끈한 반미 있어요!'));
        break;
      case 'gear':
        this.shop.open(SHOP.filter((x) => x.shop === 'gear'), this.save.inventory, this.save.profile.gold, L('대장간'), L('Kiếm tốt lắm đây! · 좋은 검 있어요!'));
        break;
      case 'decor':
        this.shop.open(SHOP.filter((x) => x.shop === 'decor'), this.save.inventory, this.save.profile.gold, L('마을 꾸미기'), L('Hoa đẹp lắm đây! · 예쁜 꽃 있어요!'));
        break;
      case 'book':
        this.openBook();
        break;
      case 'question':
        this.askVillager(npc);
        break;
    }
    this.refreshNpcLabels();
  }

  /** 마을 사람 질문: 베트남 사람이 외국인에게 자주 묻는 말. ←/→로 대답 */
  private askVillager(npc: Npc): void {
    const fresh = freshQuestion(VILLAGE, npc.id, this.newDecor);
    if (!fresh && this.askedThisVisit.has(npc.id)) {
      this.dialog.say(npc.name, 'Hẹn gặp lại!', L('또 봐요!'));
      return;
    }
    const pool = questionsFor(VILLAGE, npc.id, this.save.inventory.gear);
    if (pool.every((x) => this.askedQuestions.has(x.q))) pool.forEach((x) => this.askedQuestions.delete(x.q));
    const q = fresh ?? pickVillageQuestion(nextQuestions(pool, this.askedQuestions, this.save.talks), this.askedQuestions, this.rng);
    this.askedQuestions.add(q.q);
    const { options, answer } = questionOptions(q, this.rng);
    this.talkAnswer = answer;
    speak(q.q);
    this.dialog.ask(npc.name, q.q, q.ko, options, (side) => {
      this.askedThisVisit.add(npc.id);
      if (q.about) this.newDecor.delete(q.about);
      this.talkAnswer = null;
      this.dialog.mark(answer, side);
      const ok = side === answer;
      speak(q.right);
      if (ok) {
        sfx.good();
        sfx.coin();
        const first = !this.save.talks.includes(q.q); // 처음 맞힌 질문은 도감의 대화 탭에 남는다
        if (first) this.save.talks = [...this.save.talks, q.q];
        const gold = first ? CONFIG.village.firstTalkGold : CONFIG.village.answerGold;
        this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
        this.player.stats.gold = this.save.profile.gold;
        this.countCorrect();
        persist(this.save);
        this.updateHud();
        this.drawDailyBars();
        setTimeout(() => this.dialog.say(npc.name, 'Giỏi quá!', '', undefined, undefined, { titleKo: L('잘했어요'), badge: '+' + fmtDong(gold) + (first ? L` · 대화 ${this.save.talks.length} / ${VILLAGE.questions.length}` : ''), lines: answerLines(q) }), 700);
      } else {
        sfx.bad();
        setTimeout(() => this.dialog.say(npc.name, 'Không sao!', '', undefined, undefined, { titleKo: L('괜찮아요'), lines: answerLines(q, true) }), 700);
      }
      this.refreshNpcLabels();
    }, () => {
      // 대답 안 하고 떠남: 아무 일도 없음. "!"가 남아 다시 물어볼 수 있다
      this.talkAnswer = null;
    });
  }

  /** 아직 이야기할 게 있는 NPC 이름표에 "!" */
  private refreshNpcLabels(): void {
    const e = this.errandNow();
    const next = e ? errandTarget(e, this.save.errand.step) : null;
    for (const n of this.npcs) {
      n.label.classList.toggle('errand', n.npc.id === next);
      const waiting = !!(e?.find || e?.path) && this.save.errand.step === 1 && e.from === n.npc.id;
      const fresh = !waiting && (n.npc.role === 'question' || n.npc.role === 'lord') && (!this.askedThisVisit.has(n.npc.id) || !!freshQuestion(VILLAGE, n.npc.id, this.newDecor));
      const cafe = n.npc.id === VILLAGE.cafe.host && (!!this.cafe || this.cafeReady());
      n.label.classList.toggle('new', (fresh || cafe) && n.npc.id !== next);
    }
  }

  /** index번 스테이지를 처음부터 */
  play(index: number, hard = false, twist?: TwistId): void {
    if (!isUnlocked(STAGES, this.save.stages, index)) return;
    if (hard && !this.save.stages[STAGES[index].id]?.clears) return;
    this.huntData = null;
    this.weekData = null;
    this.hardData = hard ? hardStage(STAGES, index, this.save.profile.level) : null;
    const today = this.todayTwist();
    const id = twist ?? (today?.index === index ? today.id : undefined);
    this.twistData = !hard && id ? twistStage(STAGES[index], id, CONFIG.replay.twistTone) : null;
    unlockAudio();
    wakeVoice();
    hideStart();
    hideEnd();
    this.select.close();
    this.shop.close();
    this.loadStage(index);
    this.reset();
    this.beginRun();
    Hud.setPlace(null);
    playMusic(STAGES[index].boss ? 'boss' : 'field');
    banner(this.stage.name + (hard ? L(' · 심화') : this.stage.twist ? ' · ' + TWISTS[this.stage.twist].name : ''), L('웨이브 1 · ') + this.stage.waves[0].label);
    if (this.mercy) toast(L`<b>이번엔 덜 아파요</b> 받는 피해 -${Math.round(this.mercy * 100)}%`, 'good');
  }

  private beginRun(): void {
    this.started = true;
    this.running = true;
    this.save.profile = { ...this.save.profile, runs: this.save.profile.runs + 1 };
    persist(this.save);
  }

  private finish(win: boolean): void {
    this.running = false;
    playMusic(null);
    this.result = win ? 'win' : 'lose';
    const seconds = Math.round(this.run.seconds);
    const isLast = this.stageIndex === STAGES.length - 1;
    this.ending = win && isLast && !this.hardData && !this.weekData;
    const p = this.player.stats;
    this.save.profile = {
      ...this.save.profile,
      clears: this.save.profile.clears + (win ? 1 : 0),
      ended: this.save.profile.ended + (this.ending ? 1 : 0),
      // 이기면 남은 HP가 다음 스테이지로 이어진다. 지면 마을에서 깨어나므로 가득
      hpLost: win ? Math.max(0, p.maxHp - p.hp) : 0,
    };
    const wave = this.flow.index + 1;
    const freshHunt = !!this.huntData && wave > this.save.profile.hunt;
    if (freshHunt) this.save.profile = { ...this.save.profile, hunt: wave };
    if (!this.hardData && !this.huntData && !this.weekData) this.save.profile = countFail(this.save.profile, this.stageIndex, win);
    let prize = 0; // 이번 주의 대장을 처음 잡은 골드
    const stars = this.weekData ? 0 : starsFor(win, this.run.correct, this.run.quiz, CONFIG.stars);
    const got = badgesFor({ win, hurt: this.hurtCount, maxStreak: this.maxStreak, chests: this.device.chests, chestTotal: this.device.chestTotal, seconds });
    let fresh: BadgeId[] = [];
    if (win && this.weekData) {
      // 그 주에 처음 잡았을 때만 상 (마지막 문제를 연달아 맞혀야 잡으므로 학습 보상, 결정 #15)
      const week = weekKey(dayKey(new Date()));
      if (this.save.profile.week !== week) {
        this.save.profile = { ...this.save.profile, week, weeks: this.save.profile.weeks + 1, gold: this.save.profile.gold + CONFIG.week.gold };
        prize = CONFIG.week.gold;
        p.gold = this.save.profile.gold;
        if (this.huntMat) {
          this.save.forge = addMaterial(this.save.forge, this.huntMat.id, CONFIG.week.mats);
          this.matsGot += CONFIG.week.mats;
        }
      }
    } else if (win) {
      const rec = recordBadges(recordClear(this.save.stages, this.stage.id, seconds, stars), this.stage.id, got, !!this.hardData);
      this.save.stages = rec.records;
      fresh = rec.fresh;
      // 퀴즈로 얻는 배지만 재료를 준다 (결정 #15)
      const gift = this.material;
      const n = BADGES.filter((b) => b.learn && fresh.includes(b.id)).length * CONFIG.replay.badgeMats;
      if (gift && n) {
        this.save.forge = addMaterial(this.save.forge, gift.id, n);
        this.matsGot += n;
      }
    }
    persist(this.save);
    // 졌고, 마을을 알고, 살 수 있는 장비가 있으면: 그 자리에서만 한 줄로 알려준다
    const forge = !win && this.seen('village') ? this.forgeRows().find((r) => r.ok) : undefined;
    const help = !win && hasBegun(this.save.stages) ? suggestPurchase(SHOP, this.save.inventory, this.save.profile.gold) : null;
    const mat = this.material;
    const summary: EndSummary = {
      material: mat && this.matsGot ? L`${mat.vi} (${mat.ko}) ${this.matsGot}개` : '',
      tip: forge ? L`지금 강화할 수 있어요: ${forge.slot === 'weapon' ? L('무기') : L('갑옷')} (${forge.effect}) · 대장간` : help ? L`지금 살 수 있어요: ${help.ko} (${help.desc}) · 대장간 ${fmtDong(help.price)}` : '',
      win,
      stageName: this.stage.name + (this.hardData ? L(' 심화') : ''),
      week: this.weekData ? { days: daysLeft(dayKey(new Date())), prize: prize ? fmtDong(prize) : '' } : null,
      badges: win && !this.ending && !this.weekData ? BADGES.map((b) => ({ id: b.id, name: b.name, got: got.includes(b.id), fresh: fresh.includes(b.id), have: !!this.save.stages[this.stage.id]?.badges?.includes(b.id) })) : [],
      stars,
      starHint:
        stars === 1 ? L`퀴즈 정답률 ${CONFIG.stars.two * 100}%면 ★★` : stars === 2 ? L`퀴즈 정답률 ${CONFIG.stars.three * 100}%면 ★★★` : '',
      hasNext: win && !this.hardData && !this.weekData && this.stageIndex + 1 < STAGES.length,
      isLast,
      hunt: this.huntData ? { wave, best: this.save.profile.hunt, fresh: freshHunt, ...huntTrail(this.huntData.waves, this.flow.index), goal: CONFIG.hunt.legs.at(-1)!.name } : null,
      ending: this.ending
        ? {
            ...finaleText(STAGES, (k) => CONFIG.enemies[k as EnemyKind]?.name ?? k),
            totalSeconds: this.save.profile.seconds,
            collected: dexProgress(this.save.dex, WORDS).collected,
            totalWords: WORDS.length,
            accuracy: this.save.profile.answered ? Math.round((this.save.profile.correct / this.save.profile.answered) * 100) : 0,
            kills: this.save.profile.kills,
          }
        : null,
      correct: this.run.correct,
      total: this.run.quiz,
      kills: this.run.kills,
      level: this.player.stats.level,
      seconds,
      wrongWords: this.run.wrong,
      recall: {
        gold: fmtDong(CONFIG.quiz.recallGold),
        choices: new Map([...this.run.wrong.keys()].flatMap((vi) => {
          const w = WORDS.find((x) => x.vi === vi);
          return w ? [[vi, recallChoices(WORDS, w, this.run.mixedUp.get(vi), this.rng)] as const] : [];
        })),
        onAnswer: (vi, ok) => this.recall(vi, ok),
      },
      mixedUp: this.run.mixedUp,
      learnedWords: this.run.learned,
      rebuildNote: this.rebuildNote(),
      hp: win && !this.ending && this.seen('village') ? { now: p.hp, max: p.maxHp } : null,
    };
    const show = () => {
      this.drawDailyBars();
      showEnd(summary);
      if (win && !this.seen('village')) el('btnRetry').textContent = L('마을로 ▶');
      if (this.ending) el('btnRetry').textContent = L('마을로 돌아가기');
      const loseToVillage = !win && this.veteran && !this.huntData;
      if (loseToVillage) el('btnRetry').textContent = L('마을에서 쉬고 다시');
      el('btnMenu').textContent = hasBegun(this.save.stages) ? L('마을') : L('처음');
      // 큰 버튼이 이미 마을로 가면 "마을" 버튼을 또 보여주지 않는다
      if (win && this.weekData) el('btnRetry').textContent = L('마을로 ▶');
      const bigGoesToVillage = this.ending || (win && !!this.weekData) || (win && !this.seen('village')) || loseToVillage;
      el('btnMenu').hidden = bigGoesToVillage;
      el('btnMenu').parentElement!.classList.toggle('two', bigGoesToVillage);
    };
    if (this.ending) this.story('finale', show);
    else if (win && this.stage.waves.some((w) => w.enemies.includes('king'))) this.story('kingFall', show);
    else show();
  }

  /** 결과 화면에서 틀린 말을 다시 풀었다. 오답노트는 그대로 둔다 (다음 판에 전투에서 또 만나야 진짜 외운 것) */
  private recall(vi: string, ok: boolean): void {
    speak(vi);
    if (!ok) return sfx.bad();
    sfx.good();
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + CONFIG.quiz.recallGold };
    this.player.stats.gold = this.save.profile.gold;
    persist(this.save);
  }

  /* ---------- 설정 ---------- */

  togglePixel(): void {
    this.save.pixel = !this.save.pixel;
    persist(this.save);
  }

  toggleMusic(): void {
    this.save.music = !this.save.music;
    setMusicEnabled(this.save.sound && this.save.music);
    persist(this.save);
  }

  toggleSound(): void {
    this.save.sound = !this.save.sound;
    setSoundEnabled(this.save.sound);
    setVoiceEnabled(this.save.sound);
    setMusicEnabled(this.save.sound && this.save.music);
    persist(this.save);
    unlockAudio();
    wakeVoice();
  }

  private updateStartNote(): void {
    this.drawDailyBars();
    const wc = Object.keys(this.save.wrong).length;
    const due = dueWords(this.save.review, dayKey(new Date())).length;
    setStartNote(due ? L`오늘 부활한 단어 ${due}개 · 다시 맞히면 보너스` : wc ? L`지난번에 틀린 단어 ${wc}개가 더 자주 나와요.` : '');
    const { collected, total } = dexProgress(this.save.dex, WORDS);
    setStartProfile(this.save.profile, collected, total, wc, fmtDong(this.save.profile.gold));
  }

  /* ---------- 오늘의 목표 ---------- */

  private dailyNow() {
    return dailyView(this.save.daily, dayKey(new Date()), CONFIG.daily.goal);
  }

  /** 시작 화면·마을·결과 화면의 막대. 처음 하는 사람에게는 안 보여준다. 판 중에는 숨김 (전투에 집중) */
  private drawDailyBars(): void {
    const d = this.dailyNow();
    const known = this.save.profile.runs > 0;
    drawDaily('startDaily', d, known);
    drawDaily('endDaily', d, known);
    // 처음 1스테이지를 깨기 전에는 마을이 없으므로, 마을에 있을 때만
    drawDaily('hudDaily', d, this.mode === 'village');
  }

  /** 정답 하나를 오늘의 목표에 더한다. 막 채웠으면 골드를 준다 (퀴즈·마을 질문 공통) */
  private countCorrect(): void {
    const c = CONFIG.daily;
    const r = recordCorrect(this.save.daily, dayKey(new Date()), c.goal);
    this.save.daily = r.state;
    if (!r.justDone) return;
    const gold = dailyReward(r.state.streak, c.reward, c.streakBonus, c.maxBonusDays);
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold += gold;
    this.timers.after(0.9, () => {
      toast(L`<b>오늘의 목표 달성!</b> +${fmtDong(gold)}${r.state.streak > 1 ? L` · ${r.state.streak}일 연속` : ''}`, 'level');
      sfx.coin();
      this.updateHud();
    });
  }

  /** 틀리면 부활 일정에 넣고, 부활한 단어를 맞히면 보너스 골드 */
  private countReview(vi: string, ok: boolean): void {
    const r = recordReview(this.save.review, vi, ok, dayKey(new Date()), CONFIG.review.intervals);
    this.save.review = r.state;
    if (!r.revived) return;
    const gold = CONFIG.review.bonusGold;
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold += gold;
    this.timers.after(0.5, () => {
      toast(r.graduated ? L`<b>${esc(vi)}</b> 완전히 익혔어요! +${fmtDong(gold)}` : L`복습 성공 +${fmtDong(gold)}`, 'level');
      this.updateHud();
    });
  }

  /* ---------- 타격 연출 (연출 스위치) ---------- */

  private fxo(id: FxId): boolean {
    return fxOn(this.save.fxOff, id);
  }

  private applyFx(): void {
    setPitchVary(this.fxo('pitch') ? CONFIG.feel.sfxPitchVary : 0);
  }

  toggleEffect(id: FxId): void {
    this.save.fxOff = toggleFx(this.save.fxOff, id);
    this.applyFx();
    persist(this.save);
  }

  setAllEffects(on: boolean): void {
    this.save.fxOff = setAllFx(on);
    this.applyFx();
    persist(this.save);
  }

  openDevMenu(): void {
    this.save.devOpen = true;
    persist(this.save);
  }

  private shake(amount: number): void {
    if (this.fxo('shake') && amount > 0) this.cam.shake(amount);
  }

  private buzz(pattern: readonly number[]): void {
    if (this.fxo('vibrate')) vibrate(pattern);
  }

  private wave(x: number, z: number, radius: number, color: string): void {
    if (this.fxo('shockwave')) this.shockwaves.add(x, z, radius, CONFIG.feel.shockwaveTime, color);
  }

  /** 몬스터의 공격이 떨어진 순간: 고블린 왕은 빗나가도 땅이 울린다 */
  /** 용의 날개 바람: 플레이어가 바람 방향으로 밀려난다 (벽·몬스터 앞에서 멈춤) */
  private pushPlayer(dir: Step, n: number): void {
    const p = this.player;
    if (p.stats.hp <= 0) return;
    const occupied = this.goblins.filter((g) => g.alive).map((g) => ({ c: g.c, r: g.r }));
    const to = pushedTo(p.cell, dir, n, (c, r) => isCellFree(this.grid, c, r, occupied));
    if (to.c !== p.c || to.r !== p.r) {
      p.moveTo(to);
      this.collectAt(to);
    }
  }

  private onStrike(g: Goblin, pattern: AttackPattern, cells: Cell[] = []): void {
    if (g.kind === 'dragon') {
      if (pattern === 'tail') sfx.thud();
      else sfx.blaze();
      this.shake(CONFIG.feel.shakeBossAttack);
      if (this.fxo('sparks')) {
        const color = pattern === 'gust' ? '#e8f4ff' : pattern === 'tail' ? '#ffe2a8' : '#ff8a3a';
        for (const c of cells) this.particles.spark(this.grid.worldX(c.c), this.grid.worldZ(c.r), 4, color);
      }
      if (pattern === 'meteor') this.wave(g.x, g.z, 3.2, '#ffb040');
      return;
    }
    if (g.kind === 'ogre') {
      sfx.thud();
      this.shake(pattern === 'smash3' ? CONFIG.feel.shakeBossAttack : CONFIG.feel.shakeHit);
      if (pattern === 'smash3') this.wave(g.x, g.z, 2, '#ffe2a8');
      return;
    }
    if (g.kind !== 'king') return;
    sfx.thud();
    this.shake(CONFIG.feel.shakeBossAttack);
    if (pattern === 'slam') this.wave(g.x, g.z, CONFIG.feel.shockwaveSlam, '#ffe2a8');
  }

  /** 상태창을 열 수 있나: 퀴즈·대화·카툰 중에는 안 됨 (퀴즈 시간을 멈추는 데 쓰이지 않게) */
  get canOpenStatus(): boolean {
    return this.running && !this.quiz && !this.dialog.isOpen && !this.cartoon.isOpen && !this.status.isOpen;
  }

  /** 상태창 열기 (보기 전용): 능력치(기본 + 장비), 장비, 가방, 이번 판 보너스, 기록 */
  openStatus(): void {
    const pr = this.save.profile;
    const s = statusSummary(pr, this.save.inventory, SHOP, this.player.stats.hp, this.save.forge);
    const dex = dexProgress(this.save.dex, WORDS);
    const inVillage = this.mode === 'village';
    const min = Math.floor(pr.seconds / 60);
    this.status.open(s, {
      bonuses: inVillage ? [] : this.bonusTaken.map((id) => BONUSES.find((b) => b.id === id)).filter((b): b is BonusDef => !!b),
      records: [
        // 전투 중에는 도감으로 넘어가지 않는다 (멈춘 판 위에 다른 창이 겹치지 않게)
        { label: L('단어 도감'), value: `${dex.collected} / ${dex.total}`, book: inVillage },
        { label: L('정답률'), value: pr.answered ? `${Math.round((pr.correct / pr.answered) * 100)}%` : '-' },
        { label: L('처치한 몬스터'), value: L`${pr.kills}마리` },
        { label: L('연속 출석'), value: L`${this.dailyNow().streak}일` },
        { label: L('총 플레이 시간'), value: min >= 60 ? L`${Math.floor(min / 60)}시간 ${min % 60}분` : L`${min}분` },
      ],
    });
  }

  /** 단어 도감 열기. 마을을 본 뒤라면 도감 위에 "다음 재건까지 N개" 한 줄을 붙인다 */
  openBook(tab?: 'dex' | 'wrong'): void {
    const goal = this.seen('village') ? rebuildGoal(VILLAGE.buildings, dexProgress(this.save.dex, WORDS).collected) : null;
    const line = goal ? L`${goal.name}까지 ${goal.left}개 · 몬스터 퀴즈를 맞히면 채워져요` : '';
    this.book.open(WORDS, this.save.dex, this.save.wrong, tab, line, this.save.talks.length ? { all: VILLAGE.questions, got: this.save.talks } : undefined);
  }

  /** 결과 화면: 이번 판에 배운 단어로 마을이 어떻게 됐는지 한 마디 (마을을 보기 전이면 '') */
  private rebuildNote(): string {
    if (!this.seen('village')) return '';
    const after = dexProgress(this.save.dex, WORDS).collected;
    const done = newlyBuilt(VILLAGE.buildings, after - this.run.learned.size, after);
    if (done.length) return L`${done.map((b) => b.name).join(' · ')} 완성!`;
    const goal = rebuildGoal(VILLAGE.buildings, after);
    return goal ? L`${goal.name}까지 ${goal.left}개` : '';
  }

  /** 대화창 아래 "단어 도감 43 / 45 →" 버튼 (다음 재건 목표까지의 진행) */
  private bookLink(collected: number): DialogLink | undefined {
    const goal = rebuildGoal(VILLAGE.buildings, collected);
    if (!goal) return undefined;
    return { label: L`단어 도감 ${collected} / ${goal.need} →`, onClick: () => this.openBook('dex') };
  }

  /** 상점 열기. food: 반미 가게, gear: 대장간 */
  openShop(kind: 'food' | 'gear'): void {
    this.shop.open(SHOP.filter((x) => x.shop === kind), this.save.inventory, this.save.profile.gold, kind === 'food' ? L('반미 가게') : L('대장간'));
  }

  private buyItem(id: string): void {
    const item = SHOP.find((x) => x.id === id);
    if (!item) return;
    // 이미 가진 장신구·무기를 누르면 바꿔 끼기 (하나만, 결정 #30·#53)
    if ((item.slot === 'trinket' || item.slot === 'style') && this.save.inventory.gear.includes(id)) {
      this.save.inventory = equip(SHOP, this.save.inventory, id);
      persist(this.save);
      sfx.bump();
      const off = item.slot === 'style' && !this.save.inventory.style;
      toast(L`<b>${off ? L('검') : esc(item.ko)}</b> 착용`, 'good');
      this.showForge();
      this.shop.render(this.save.inventory, this.save.profile.gold);
      this.updateHud();
      return;
    }
    const r = buy(item, this.save.inventory, this.save.profile.gold, SHOP);
    if (!r.ok) return;
    this.save.inventory = r.inv;
    this.save.profile = { ...this.save.profile, gold: r.gold };
    // 처음 산 음식 이름은 단어 도감에 들어간다
    if (item.kind === 'consumable' && WORDS.some((w) => w.vi === item.vi)) {
      const rec = recordAnswer(this.save.dex, item.vi, true, Date.now());
      this.save.dex = rec.dex;
      if (rec.newlyLearned) toast(L`<b>도감에 새 단어!</b> ${esc(item.vi)} = ${esc(item.ko)}`, 'level');
    }
    if (item.kind === 'decor') {
      this.placeDecor(id);
      this.newDecor.add(id);
      this.refreshNpcLabels(); // 곁의 사람이 알아본다 (느낌표)
    }
    if (item.slot === 'style') this.showForge();
    persist(this.save);
    sfx.coin();
    speak(item.vi);
    this.shop.render(this.save.inventory, this.save.profile.gold);
    this.updateStartNote();
    this.player.stats.gold = r.gold;
    this.updateHud();
  }

  /** 가방 slot번 칸의 음식 먹기 (칸 버튼, 숫자 키 1~4, E·스페이스는 첫 칸). 판 중에만 (결정 #30) */
  eat(slot = 0): void {
    const p = this.player;
    if (!this.running || this.mode !== 'field' || p.stats.hp <= 0) return;
    const id = this.save.inventory.bag[slot];
    const item = id ? SHOP.find((x) => x.id === id) : undefined;
    if (!item) return;
    if (!canEat(item, p.stats.hp, p.stats.maxHp)) {
      toast(L('배불러요 · HP가 가득해요'), '');
      return;
    }
    this.save.inventory = takeFromBag(this.save.inventory, slot).inv;
    persist(this.save);
    const use = foodUse(item, p.stats.maxHp);
    if (use.heal) {
      p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + use.heal);
      floatText(this.cam.camera, p.x, 1.4, p.z, '+' + use.heal, 'heal');
    }
    if (use.regen) this.regen = this.regen ? { left: this.regen.left + use.regen.left, rate: Math.max(this.regen.rate, use.regen.rate) } : use.regen;
    if (use.waveAtk) this.waveAtk = Math.max(this.waveAtk, use.waveAtk);
    if (use.quizBoost) this.quizBoost = { ...use.quizBoost };
    toast(`<b>${esc(item.vi)}</b> ${esc(item.desc)}`, 'good');
    sfx.good();
    this.updateHud();
  }

  /** 판 보너스 "반격"·"날쌘 발": 빨간 칸에 있다가 피하면 다음 한 방이 세지고, 회복 */
  private dodged(): void {
    const p = this.player;
    if (this.bonus.counter > 0 && !this.counterReady) {
      this.counterReady = true;
      floatText(this.cam.camera, p.x, 1.9, p.z, L('반격!'), 'crit');
    }
    if (this.bonus.dodgeHeal <= 0 || p.stats.hp <= 0 || p.stats.hp >= p.stats.maxHp) return;
    const heal = Math.max(1, Math.round(p.stats.maxHp * this.bonus.dodgeHeal));
    p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + heal);
    floatText(this.cam.camera, p.x, 1.4, p.z, '+' + heal, 'heal');
    this.updateHud();
  }

  /* ---------- 입력 ---------- */

  /** 방향 입력이 지금은 "답"인가 (퀴즈, 마을 사람 질문) → 미끄러지는 터치는 답으로 치지 않는다 */
  get answering(): boolean {
    return !!this.quiz || this.dialog.asking;
  }

  press(dir: Dir): void {
    if (this.cartoon.isOpen) {
      this.cartoon.next();
      return;
    }
    if (this.dialog.isOpen) {
      this.dialog.key(dir);
      return;
    }
    if (this.quiz) {
      if (dir === 'left') this.answer(0);
      else if (dir === 'right') this.answer(1);
      return;
    }
    this.held = this.held.filter((d) => d !== dir);
    this.held.push(dir);
    this.queued = dir;
    this.hideHint();
  }

  release(dir: Dir): void {
    this.held = this.held.filter((d) => d !== dir);
  }

  get walking(): boolean {
    return this.held.length > 0;
  }

  releaseAll(): void {
    this.held = [];
  }

  private hideHint(): void {
    if (this.hintHidden) return;
    this.hintHidden = true;
    setTimeout(() => {
      el('hint').style.opacity = '0';
    }, 2500);
  }

  /* ---------- 웨이브 ---------- */

  /** 이번 판의 웨이브 구성: 대장·보스와 종류마다 한 마리는 그대로, 나머지는 같은 강함 점수로 섞는다 */
  private rollWaves(): WaveData[] {
    if (this.weekData) return this.weekData.waves;
    if (this.huntData) return this.huntData.waves; // 사냥터는 이미 무작위로 만든 것
    const cost = CONFIG.run.enemyCost;
    const mix = stageMix(this.stage.waves, cost);
    return this.stage.waves.map((w) => ({ ...w, enemies: rollWave(w.enemies, mix, cost, this.rng, CONFIG.run.waveMaxExtra) }));
  }

  private spawnWave(index: number, silent: boolean): void {
    const w = this.runWaves[index];
    let elite = !!this.stage.hard || !!w.elite;
    w.enemies.forEach((k, i) => {
      if (w.giant && i === w.enemies.length - 1) {
        this.spawnGoblin(k, 'elite', true);
        return;
      }
      const plain = CONFIG.enemies[k].quizCount === 1;
      const ghost = plain && index > 0 && !this.goblins.some((g) => g.alive && g.look === 'ghost') ? this.ghostQueue.shift() : undefined;
      const look = ghost ? 'ghost' : elite && plain ? 'elite' : null;
      if (look === 'elite') elite = false;
      const g = this.spawnGoblin(k, look);
      if (ghost) this.ghostOf.set(g, ghost);
    });
    // 황금 고블린의 날: 마지막 말고 웨이브마다
    const goldenDay = this.stage.twist === 'golden' && index < this.stage.waves.length - 1 && this.golden !== 'out';
    if (goldenDay) this.golden = 'planned';
    if (goldenDay || index === this.goldenWave) this.timers.after(CONFIG.run.goldenDelay, () => this.spawnGolden());
    if (w.map) this.changeMap(w.map);
    Hud.setWave(index, this.huntData ? 0 : this.stage.waves.length);
    if (!silent) banner(L('웨이브 ') + (index + 1), w.label);
  }

  /** 이번 주의 대장은 HP 단계를 지날 때마다 부하를 부른다 */
  private callHelpers(g: Goblin): void {
    const w = this.runWaves[this.flow.index];
    if (!w?.giant || !this.running) return;
    for (let i = 0; i < CONFIG.week.call; i++) this.spawnGoblin(w.enemies[0]);
    this.wave(g.x, g.z, 3, '#ff9aa8');
    sfx.howl();
  }

  private spawnGoblin(kind: EnemyKind, look: 'ghost' | 'elite' | null = null, big = false): Goblin {
    const occupied: Cell[] = [this.player.cell, ...this.goblins.filter((g) => g.alive).map((g) => ({ c: g.c, r: g.r })), ...this.pickups];
    const ai = CONFIG.goblinAi;
    const cell = findSpawnCell(this.grid, this.zones[this.runWaves[this.flow.index]?.zone ?? 0].spawn, occupied, this.player.cell, ai.spawnMinDistance, this.rng, ai.spawnMaxTries);
    const r = CONFIG.replay;
    const grow = huntGrow(this.flow.index);
    const base = this.huntData
      ? scaleEnemy(CONFIG.enemies[kind], this.stage.power, this.stage.damage * grow.damage, (this.stage.hp ?? 1) * grow.hp)
      : scaleEnemy(CONFIG.enemies[kind], this.stage.power, this.stage.damage, waveHp(this.stage.hp, this.flow.index, this.hardData ? 0 : CONFIG.waveHpRamp));
    const stats = big ? giant(kind, base, this.stage.power * (this.stage.hp ?? 1)) : look === 'elite' ? { ...base, hp: Math.round(base.hp * r.eliteHp), exp: base.exp * r.eliteReward, gold: base.gold * r.eliteReward, scale: base.scale * r.eliteScale } : base;
    const g = new Goblin(kind, cell.c, cell.r, this.grid, this.scene, this.rng, stats, look);
    this.goblins.push(g);
    return g;
  }

  /* ---------- 황금 고블린 (로그라이트) ---------- */

  /** 판마다 정한 확률로, 마지막이 아닌 웨이브 하나에 황금 고블린을 내보낸다 */
  private planGolden(): void {
    this.golden = 'none';
    this.goldenWave = -1;
    const n = this.huntData ? CONFIG.hunt.every * 3 : this.runWaves.length; // 사냥터는 앞쪽 웨이브에서만
    if (!this.veteran || this.weekData || n < 2 || this.rng() >= CONFIG.run.goldenChance) return;
    this.goldenWave = Math.floor(this.rng() * (n - 1));
    this.golden = 'planned';
  }

  private spawnGolden(): void {
    if (!this.running || this.mode !== 'field' || this.golden !== 'planned') return;
    const g = this.spawnGoblin('golden');
    this.golden = 'out';
    sfx.coin();
    this.particles.spark(g.x, g.z, 14, MONSTER_COLOR.golden);
    toast(L('<b>반짝!</b> 황금 고블린'), 'level');
    const escape = () => {
      if (g.gone || !g.alive || !this.running) return;
      // 퀴즈 중이면 끝날 때까지 기다린다
      if (g.dazed || this.quiz?.goblin === g) {
        this.timers.after(1, escape);
        return;
      }
      this.particles.burst(g.x, g.z, 12, MONSTER_COLOR.golden);
      g.dispose();
      g.gone = true;
      this.golden = 'escaped';
      sfx.bump();
      toast(L('황금 고블린이 도망갔다…'), '');
    };
    this.timers.after(CONFIG.run.goldenTime, escape);
  }

  /* ---------- 판 보너스 (로그라이트) ---------- */

  private clearPickups(): void {
    for (const pk of this.pickups) {
      disposePickup(this.scene, pk.model);
      pk.label.remove();
    }
    this.pickups = [];
  }

  /** 판이 새로 시작되거나 마을로 가면 보너스는 사라진다 */
  private clearRunBonus(): void {
    this.clearPickups();
    this.clearPhrase();
    this.phrasesUsed = [];
    this.afterPick = null;
    this.bonusTaken = [];
    this.bonus = noEffects();
    Hud.setBonuses([]);
    this.setChant(this.chant);
  }

  /** 웨이브를 깬 뒤 바닥에 물건을 떨어뜨린다. 놓을 곳이나 고를 게 없으면 false (바로 다음 웨이브) */
  private dropPickups(then: () => void): boolean {
    if (!this.running || this.mode !== 'field') return false;
    const p = this.player;
    const offer = offerBonuses(
      BONUSES,
      {
        taken: this.bonusTaken,
        struggling: isStruggling(this.run.correct, this.run.quiz, CONFIG.run.struggleWrongRate),
        hasReview: Object.keys(this.save.wrong).length > 0,
      },
      this.rng,
    );
    // 플레이어가 지금 가는 칸도 피한다 (이동 중이면 그 칸에 바로 놓이지 않게)
    const occupied: Cell[] = [p.cell, ...this.goblins.filter((g) => g.alive).map((g) => ({ c: g.c, r: g.r }))];
    const cells = pickupCells(p.cell, (c, r) => isCellFree(this.grid, c, r, occupied));
    const n = Math.min(offer.length, cells.length);
    if (n === 0) return false;
    const now = this.nowMs;
    for (let i = 0; i < n; i++) {
      const def = offer[i];
      const cell = cells[i];
      const model = makePickup(def.color, def.id);
      model.group.position.set(this.grid.worldX(cell.c), 0, this.grid.worldZ(cell.r));
      model.group.scale.setScalar(0.001);
      this.scene.add(model.group);
      const label = document.createElement('div');
      label.className = 'pickname';
      label.style.setProperty('--c', def.color);
      label.innerHTML = `<b>${esc(def.name)}</b>${esc(def.short)}`;
      el('labels').appendChild(label);
      this.pickups.push({ def, c: cell.c, r: cell.r, model, label, bornMs: now });
      this.particles.spark(model.group.position.x, model.group.position.z, 8, def.color);
    }
    this.afterPick = then;
    sfx.coin();
    // 처음 한 번만 한 줄로: 하나만 고를 수 있다는 것
    if (!this.seen('bonus')) banner(L('웨이브 클리어!'), n > 1 ? L('하나를 골라 주우세요') : L('주워 가세요'));
    return true;
  }

  /* ---------- 말 조각 ---------- */

  private clearPhrase(): void {
    for (const x of this.phrase?.list ?? []) {
      disposePickup(this.scene, x.model);
      x.label.remove();
    }
    this.phrase = null;
    if (this.arrow) disposeGroundArrow(this.scene, this.arrow);
    this.arrow = null;
    el('phraseGoal').hidden = true;
  }

  /** 길 듣고 찾기 심부름: 마을에 출발 화살표와 반짝이는 곳 셋 (첫째가 맞는 곳, 겉모습은 같다) */
  private hideThings(): void {
    const e = this.errandNow();
    if (this.mode !== 'village' || !e?.path || this.save.errand.step !== 1) return;
    this.clearPhrase();
    const cells = [pathEnd(VILLAGE.arrow, e.path), ...e.path.decoys];
    this.phrase = { word: e.path.item, got: 0, list: cells.map((at) => this.makePiece('?', at, '#ffd84a')), lost: true };
    this.arrow = makeGroundArrow(this.scene, this.grid.worldX(VILLAGE.arrow.c), this.grid.worldZ(VILLAGE.arrow.r));
  }

  private makePiece(text: string, { c, r }: Cell, color: string) {
    const model = makePickup(color);
    model.group.position.set(this.grid.worldX(c), 0, this.grid.worldZ(r));
    model.group.scale.setScalar(0.001);
    this.scene.add(model.group);
    const label = document.createElement('div');
    label.className = 'pickname piece';
    label.style.setProperty('--c', color);
    label.textContent = text;
    el('labels').appendChild(label);
    return { text, c, r, model, label, bornMs: this.nowMs };
  }

  /** 구역을 비웠다: 방금 비운 땅에 말 하나를 음절로 흩어 놓는다 */
  private dropPhrase(): void {
    // 심부름으로 찾는 물건이 이 스테이지에 있으면 그것부터: 맞는 것과 다른 것 하나씩, 베트남어 이름만
    const find = errandFind(VILLAGE.errands.find((x) => x.id === this.save.errand.id) ?? null, this.save.errand.step, this.stage.id);
    if ((!find && !this.stage.pieces) || !this.running || this.mode !== 'field' || !this.flow.walking) return;
    this.clearPhrase();
    const cfg = CONFIG.pieces;
    const word = find ? find.item : pickPhrase(this.pools.main, this.phrasesUsed, cfg.maxSyllables, this.rng);
    if (!word) return;
    const parts = find ? [find.item.vi, find.decoy.vi] : syllables(word.vi);
    const free = (c: number, r: number) => this.grid.tileAt(c, r) === '.' && zoneAt(this.zones, r) === this.zone && !this.goblinAt(c, r);
    const cells = pieceCells(this.player.cell, free, parts.length, cfg.maxDist, cfg.gap, this.rng);
    if (!cells) return;
    if (!find) this.phrasesUsed.push(word.vi);
    const color = find ? '#ffd84a' : '#8fd8ff';
    const list = parts.map((text, i) => this.makePiece(text, cells[i], color));
    this.phrase = { word, got: 0, list, lost: !!find };
    this.drawPhraseGoal();
    sfx.coin();
  }

  /** 위쪽 알림: 뜻 + 채워 가는 빈칸 */
  private drawPhraseGoal(): void {
    const ph = this.phrase;
    if (!ph || ph.lost) return; // 찾는 물건은 알려 주지 않는다 (부탁을 기억해서)
    el('phraseGoal').innerHTML = `<span>${esc(ph.word.ko)}</span>` + ph.list.map((x, i) => (i < ph.got ? `<b>${esc(x.text)}</b>` : '<i></i>')).join('');
    el('phraseGoal').hidden = false;
  }

  /** 조각이 있는 칸을 밟았다. 순서가 아니면 이름표만 도리도리 (손해 없음) */
  private stepPhrase(cell: Cell): void {
    const ph = this.phrase;
    if (!ph) return;
    const i = ph.list.findIndex((x, n) => n >= ph.got && x.c === cell.c && x.r === cell.r);
    if (i < 0) return;
    const piece = ph.list[i];
    const res = stepOnPiece(i, ph.got, ph.lost ? 1 : ph.list.length);
    if (res === 'wrong') {
      sfx.bump();
      piece.label.classList.remove('no');
      void piece.label.offsetWidth; // 흔들림을 처음부터 다시
      piece.label.classList.add('no');
      return;
    }
    ph.got++;
    this.particles.spark(piece.model.group.position.x, piece.model.group.position.z, 12, '#8fd8ff');
    piece.model.group.visible = false;
    piece.label.hidden = true;
    this.drawPhraseGoal();
    if (res === 'next') {
      sfx.coin();
      speak(piece.text);
      return;
    }
    if (ph.lost) {
      sfx.good();
      speak(ph.word.vi);
      toast(`<b>${esc(ph.word.vi)}</b> ${esc(ph.word.ko)}`, 'level');
      this.save.errand = { ...this.save.errand, step: 2 };
      persist(this.save);
      this.clearPhrase();
      if (this.mode === 'village') this.refreshNpcLabels();
      return;
    }
    const gold = Math.round((CONFIG.pieces.gold * this.stage.power) / 100) * 100;
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold += gold;
    sfx.good();
    speak(ph.word.vi);
    toast(`<b>${esc(ph.word.vi)}</b> ${esc(ph.word.ko)} +${fmtDong(gold)}`, 'level');
    this.updateHud();
    this.clearPhrase();
  }

  /** 물건이 있는 칸으로 걸어가면 줍는다. 나머지 물건은 사라지고 다음 웨이브 */
  private collectAt(cell: Cell): void {
    this.stepPhrase(cell);
    const pk = this.pickups.find((x) => x.c === cell.c && x.r === cell.r);
    if (!pk) return;
    const def = pk.def;
    this.bonusTaken.push(def.id);
    this.bonus = runEffects(BONUSES, this.bonusTaken);
    this.setChant(Math.min(this.chant, this.chantNeed)); // 북소리: 칸 수가 바로 준다
    for (const other of this.pickups) if (other !== pk) this.particles.burst(other.model.group.position.x, other.model.group.position.z, 6, '#cccccc');
    this.particles.spark(pk.model.group.position.x, pk.model.group.position.z, 14, def.color);
    this.clearPickups();
    sfx.level();
    toast(L`<b>${esc(def.name)}</b> ${esc(def.short)} · 이번 판`, 'level');
    Hud.setBonuses(this.bonusTaken.map((id) => BONUSES.find((b) => b.id === id)).filter((b): b is BonusDef => !!b));
    this.updateHud();
    this.markSeen('bonus');
    const then = this.afterPick;
    this.afterPick = null;
    then?.();
  }

  /** 복습 두루마리: 오답노트에 있던 단어를 맞히면 골드 */
  private reviewBonus(vi: string): void {
    const gold = this.bonus.review;
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    this.player.stats.gold += gold;
    this.timers.after(0.7, () => {
      toast(L`<b>${esc(vi)}</b> 복습 성공 +${fmtDong(gold)}`, 'level');
      this.updateHud();
    });
  }

  /* ---------- 점유 ---------- */

  private goblinAt(c: number, r: number): Goblin | undefined {
    return this.goblins.find((g) => g.alive && g.c === c && g.r === r);
  }

  /** 고블린 self가 (c, r)로 갈 수 있나: 막힘 없음 + 플레이어·다른 고블린 없음 */
  /** 늑대 무리의 포위 자리 (매 프레임 다시 나눔) */
  private packSlots = new Map<Goblin, Cell | null>();

  private updatePackSlots(): void {
    this.packSlots.clear();
    const pack = this.goblins.filter((g) => g.alive && !g.dazed && g.stats.ai === 'pack');
    if (!pack.length) return;
    const p = this.player.cell;
    // 옆칸이 "비어 있다" = 벽이 아니고, 늑대가 아닌 몬스터·물건이 없음 (늑대가 서 있는 칸은 그 늑대의 자리 후보)
    const others: Cell[] = [...this.pickups];
    // 빈사(퀴즈 중)인 늑대도 그 칸을 차지하고 있으므로 다른 늑대의 자리 후보에서 뺀다
    for (const g of this.goblins) if (g.alive && (g.stats.ai !== 'pack' || g.dazed)) others.push({ c: g.c, r: g.r });
    const open = (c: number, r: number) => !this.grid.isBlocked(c, r) && !others.some((o) => o.c === c && o.r === r);
    const slots = assignPackSlots(pack.map((g) => ({ c: g.c, r: g.r })), p, open);
    pack.forEach((g, i) => this.packSlots.set(g, slots[i]));
  }

  /** 우두머리 늑대가 울부짖음: 무리 전체가 잠깐 빨라지고(눈이 빨갛게), 파란 원이 퍼진다 (빨간 예고와 헷갈리지 않게) */
  private howl(alpha: Goblin): void {
    for (const g of this.goblins) if (g.alive && !g.dazed && g.stats.ai === 'pack') g.haste(CONFIG.pack.hasteTime);
    this.wave(alpha.x, alpha.z, 3, '#9fd0ff');
  }

  private freeFor(c: number, r: number, self: Goblin): boolean {
    const occupied: Cell[] = [this.player.cell, ...this.pickups];
    for (const g of this.goblins) if (g !== self && g.alive) occupied.push({ c: g.c, r: g.r });
    return isCellFree(this.grid, c, r, occupied);
  }

  /* ---------- 플레이어 행동 ---------- */

  /** 입력 처리. false면 아직 못 함(공격 쿨다운) → 입력을 기억해 둔다 */
  private tryAct(dir: Dir): boolean {
    const p = this.player;
    const d = DIRS[dir];
    p.face = faceAngle(d.dc, d.dr);
    if (this.mode === 'village' && this.villageTouch(dir)) return true;
    const result = decideBump(p.cell, dir, { isBlocked: (c, r) => !this.canStep(c, r) }, (c, r) => this.goblinAt(c, r), p.attackCooldown <= 0);
    switch (result.kind) {
      case 'attack':
        this.attack(result.target, dir);
        return true;
      case 'wait':
        return false;
      case 'ignore':
      case 'still':
        return true;
      case 'wall':
        if (this.touchDevice(p.c + d.dc, p.r + d.dr)) return true;
        p.wallBump();
        sfx.bump();
        return true;
      case 'move':
        p.moveTo(result.to);
        this.collectAt(result.to);
        return true;
    }
  }

  /** 플레이어가 밟을 수 있는 칸: 바닥, 그리고 떠내려오는 통나무 위 */
  private canStep(c: number, r: number): boolean {
    return !this.grid.isBlocked(c, r) || this.rivers.some((v) => v.def.r === r && v.hasLog(c));
  }

  /* ---------- 맵 장치 ---------- */

  /** 막힌 칸에 부딪혔을 때 그게 장치면 처리하고 true */
  private touchDevice(c: number, r: number): boolean {
    if (this.mode !== 'field') return false;
    const p = this.player;
    const kind = DEVICE_TILES[this.grid.tileAt(c, r) ?? ''];
    const key = c + ',' + r;
    const x = this.grid.worldX(c);
    const z = this.grid.worldZ(r);
    const swing = () => {
      p.attackCooldown = CONFIG.player.attackCooldown;
      p.swing();
      sfx.swing();
      sfx.hit();
    };
    switch (kind) {
      case 'jar': {
        swing();
        this.device.jars++;
        this.grid.setTile(c, r, '.');
        this.view?.remove(c, r, 'now');
        this.particles.burst(x, z, 12, '#c9794a');
        const d = CONFIG.device;
        if (this.rng() < d.jarHealChance && p.stats.hp < p.stats.maxHp) {
          const heal = Math.max(1, Math.round(p.stats.maxHp * d.jarHeal));
          p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + heal);
          floatText(this.cam.camera, x, 1, z, '+' + heal, 'heal');
          this.updateHud();
        }
        return true;
      }
      case 'bamboo': {
        swing();
        const n = (this.bambooHits.get(key) ?? 0) + 1;
        this.bambooHits.set(key, n);
        this.particles.spark(x, z, 6, '#c8d65a');
        if (n < CONFIG.device.bambooHits) this.view?.nudge(c, r);
        else {
          this.grid.setTile(c, r, '.');
          this.view?.remove(c, r, 'fall');
          this.particles.burst(x, z, 10, '#8fa03a');
        }
        return true;
      }
      case 'switch':
      case 'lantern': {
        if (this.switched.has(key)) return false;
        p.wallBump();
        this.switched.add(key);
        this.view?.turnOn(c, r);
        this.particles.spark(x, z, 14, '#ffd45e');
        sfx.clang();
        this.checkSwitches(zoneAt(this.zones, r));
        return true;
      }
      case 'chest':
        p.wallBump();
        this.openQuiz(null, { c, r }, false);
        return true;
      default:
        return false;
    }
  }

  /** 구역의 레버·등불을 모두 켰으면 물이 빠지고, 쇠창살이 내려가고, 안개가 걷힌다 */
  private checkSwitches(zone: number): void {
    const z = this.zones[zone];
    if (cellsIn(this.grid.rows, z, 'Li').some((s) => !this.switched.has(s.c + ',' + s.r))) return;
    for (const s of cellsIn(this.grid.rows, z, SWITCHED_TILES)) {
      const how = this.grid.tileAt(s.c, s.r) === 'w' ? 'drain' : 'sink';
      this.grid.setTile(s.c, s.r, '.');
      this.view?.remove(s.c, s.r, how);
    }
    this.fogCleared.add(zone);
    this.view?.setFog(null);
    this.shake(CONFIG.feel.shakeKill);
    sfx.level();
  }

  /** 이 구역의 문을 연다 */
  private openGates(zone: number): void {
    const gates = cellsIn(this.grid.rows, this.zones[zone], '=');
    for (const g of gates) {
      this.grid.setTile(g.c, g.r, '.');
      this.view?.remove(g.c, g.r, 'sink');
      this.particles.spark(this.grid.worldX(g.c), this.grid.worldZ(g.r), 8, '#ffd45e');
    }
    if (gates.length) sfx.clang();
  }

  /** 함정·강·구역 이동. 퀴즈 중에는 멈춘다 (움직일 수 없는데 맞는 일이 없게) */
  private updateDevices(dt: number): void {
    const p = this.player;
    if (!this.running || this.quiz || p.stats.hp <= 0) return;
    for (const v of this.rivers) {
      if (!v.update(dt, CONFIG.device.riverStep) || p.r !== v.def.r) continue;
      const to = p.c + v.def.dir;
      if (to < v.minC || to > v.maxC) {
        sfx.splash();
        this.fall();
      }
      else p.moveTo({ c: to, r: p.r });
    }
    const z = zoneAt(this.zones, p.r);
    if (z !== this.zone) this.enterZone(z);
    if (this.grid.tileAt(p.c, p.r) === '.') this.ground = p.cell;
    const taken: Cell[] = this.goblins.filter((g) => g.alive).map((g) => ({ c: g.c, r: g.r }));
    const red = this.goblins.flatMap((g) => g.telegraphCells);
    const walkable = (c: number, r: number) => isCellFree(this.grid, c, r, taken);
    const canWarn = (cells: readonly Cell[], seconds: number) =>
      hasEscape([...cells, ...red, ...this.hazards.danger], p.cell, walkable, escapeSteps(seconds, CONFIG.player.moveDuration));
    for (const ev of this.hazards.update(dt, p.cell, walkable, CONFIG.player.moveDuration, canWarn)) this.onHazard(ev);
  }

  /** 이 칸들에서 난 소리가 플레이어에게 얼마나 크게 들리나 (0~1, 가장 가까운 칸 기준) */
  private loudness(cells: readonly Cell[]): number {
    const p = this.player.cell;
    return hearing(Math.min(...cells.map((c) => Math.max(Math.abs(c.c - p.c), Math.abs(c.r - p.r)))));
  }

  private onHazard(ev: HazardEvent): void {
    const p = this.player;
    if (ev.type === 'warn') {
      if (ev.kind !== 'spike') sfx.warn(0.7);
      return;
    }
    if (ev.type === 'flood' || ev.type === 'ebb') {
      this.grid.flooded = ev.type === 'flood';
      if (ev.type === 'flood') sfx.splash(this.loudness(ev.cells));
      return;
    }
    const hit = (c: Cell) => ev.cells.some((x) => x.c === c.c && x.r === c.r);
    if (ev.kind === 'spike') {
      this.view?.strikeSpikes(ev.cells);
      sfx.spike(this.loudness(ev.cells));
    }
    if (ev.kind === 'rock') {
      sfx.thud(this.loudness(ev.cells));
      this.shake(CONFIG.feel.shakeHit);
      for (const c of ev.cells) this.particles.burst(this.grid.worldX(c.c), this.grid.worldZ(c.r), 3, '#a8a29a');
    }
    for (const g of this.goblins) if (g.state === 'idle' && !g.stats.phases.length && hit({ c: g.c, r: g.r })) this.hurtByTrap(g);
    if (!hit(p.cell) || p.stats.hp <= 0) return;
    if (ev.kind === 'tide') {
      this.fall();
      return;
    }
    if (ev.roller) {
      if (ev.roller.hit) return;
      ev.roller.hit = true;
    }
    this.device.trapHits++;
    this.hurtPlayer(Math.round(HAZARD[ev.kind].damage * this.stage.damage));
  }

  /** 함정은 몬스터도 다치게 한다. HP 1까지만 (마무리는 늘 말로) */
  private hurtByTrap(g: Goblin): void {
    const d = CONFIG.device;
    const hp = Math.max(1, g.hp - Math.round(g.maxHp * (g.boss ? d.bossHurt : d.enemyHurt)));
    if (hp === g.hp) return;
    if (this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.3, g.z, String(g.hp - hp), 'crit');
    g.hp = hp;
    g.takeHit({ dc: 0, dr: 0 });
    sfx.hit();
    this.device.enemyTrapHits++;
  }

  /** 물에 빠짐: HP를 조금 잃고 마지막으로 밟은 땅으로. 이것으로는 쓰러지지 않는다 */
  private fall(): void {
    const p = this.player;
    this.device.falls++;
    this.particles.burst(p.x, p.z, 14, '#9fd8e8');
    const lost = Math.min(p.stats.hp - 1, Math.round(p.stats.maxHp * CONFIG.device.fallHurt));
    p.stats.hp -= lost;
    const taken = this.goblins.filter((g) => g.alive).map((g) => ({ c: g.c, r: g.r }));
    const near = [0, 1, 2, 3, 4].flatMap((n) => cellsIn(this.grid.rows, { minR: 0, maxR: this.grid.height - 1 }, '.').filter((c) => Math.abs(c.c - this.ground.c) + Math.abs(c.r - this.ground.r) === n));
    p.warp(near.find((c) => isCellFree(this.grid, c.c, c.r, taken)) ?? this.ground);
    p.hurt();
    if (lost > 0) floatText(this.cam.camera, p.x, 1.3, p.z, '-' + lost, 'hurtn');
    sfx.hurt();
    this.held = [];
    this.queued = null;
    this.updateHud();
  }

  /** 창: 맞은 적 바로 뒤에 선 적도 함께 찔린다 (쓰러뜨리지는 않음) */
  private pierce(front: Goblin, dir: Dir, damage: number): void {
    const d = DIRS[dir];
    const g = this.goblinAt(front.c + d.dc, front.r + d.dr);
    if (!g || g === front || g.dazed) return;
    const shielded = g.blocks(this.player.cell);
    const hp = pierceHp(g.hp, g.maxHp, Math.max(1, Math.round(damage * (shielded ? CONFIG.skeleton.blockRatio : 1))), g.stats.phases, g.phasesDone);
    const dealt = g.hp - hp;
    g.hp = hp;
    if (shielded) g.blocked();
    else g.takeHit(d, { flash: this.fxo('flash'), knockback: this.fxo('knockback'), squash: this.fxo('squash') });
    if (dealt && this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.3, g.z, String(dealt), shielded ? 'block' : '');
    if (this.fxo('sparks')) this.particles.spark(g.x, g.z, CONFIG.feel.hitSparks, '#ffffff');
  }

  private attack(g: Goblin, dir: Dir): void {
    const p = this.player;
    const style = styleOf(SHOP, this.save.inventory);
    const feel = weaponFeel(style);
    p.attackCooldown = feel.cooldown;
    p.swing();
    sfx.swing();
    const extra = burst(this.bonus, this.counterReady, g.hp >= g.maxHp);
    const rolled = rollDamage(Math.round(p.stats.attack * (1 + this.waveAtk + this.momentum + extra.add) * feel.power), this.rng, CONFIG.player, this.bonus.crit);
    // 스켈레톤 전사의 방패: 앞에서 때리면 "탱" 하고 피해가 크게 준다 (옆·뒤로 돌아가라는 신호)
    if (feel.pierce) this.pierce(g, dir, rolled.damage * feel.pierce);
    if (g.blocks(p.cell) && !feel.breaks) {
      const dmg = Math.max(1, Math.round(rolled.damage * CONFIG.skeleton.blockRatio));
      g.hp = applyDamage(g.hp, dmg);
      g.blocked();
      sfx.clang();
      if (this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.3, g.z, L('막힘 ') + dmg, 'block');
      if (this.fxo('sparks')) this.particles.spark(g.x, g.z, 8, '#9fd0ff');
      if (g.hp <= 0) this.startQuiz(g, false);
      return;
    }
    this.counterReady = false; // 방패에 막힌 한 방은 세지 않는다 (위에서 끝남)
    const { damage, crit } = rolled;
    const hpBefore = g.hp;
    g.hp = applyDamage(g.hp, damage);
    g.takeHit(DIRS[dir], { flash: this.fxo('flash'), knockback: this.fxo('knockback'), squash: this.fxo('squash') });
    if (this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.3, g.z, (extra.label || (crit ? L('크리티컬 ') : '')) + damage, crit || extra.label ? 'crit' : '');
    if (crit) sfx.crit();
    else sfx.hit();
    if (this.fxo('hitStop')) this.timeFx.hitStop(crit ? CONFIG.feel.hitStopCrit : CONFIG.feel.hitStop);
    if (this.fxo('sparks')) this.particles.spark(g.x, g.z, crit ? CONFIG.feel.hitSparks * 2 : CONFIG.feel.hitSparks, crit ? '#ffdf6b' : '#ffffff');
    this.shake(crit ? CONFIG.feel.shakeCrit : CONFIG.feel.shakeHit);
    if (style === 'hammer') this.wave(g.x, g.z, 0.9, '#ffe9b0'); // 묵직하게 쿵
    if (g.hp <= 0) this.startQuiz(g, false);
    else if (g.stats.phases.length) {
      const ph = crossedPhase(hpBefore, g.hp, g.maxHp, g.stats.phases, g.phasesDone);
      if (ph >= 0) {
        g.phasesDone = ph + 1;
        this.startQuiz(g, true);
      }
    }
  }

  private hurtPlayer(raw: number): void {
    if (this.flow.won) return; // 이긴 뒤의 짧은 틈에 함정을 밟아 지는 일은 없게
    const p = this.player;
    const damage = guardedDamage(raw, this.fx.guard);
    this.regen = hurtRegen(this.regen, CONFIG.food.regenHurtKeep); // 쌀국수는 맞으면 남은 회복이 줄어듦
    p.stats.hp = applyDamage(p.stats.hp, damage);
    if (p.stats.hp > 0) p.hurt();
    else p.die();
    this.hurtCount++;
    if (this.fxo('numbers')) floatText(this.cam.camera, p.x, 1.3, p.z, '-' + damage, 'hurtn');
    sfx.hurt();
    this.shake(CONFIG.feel.shakeHurt);
    this.buzz(CONFIG.feel.vibrateHurt);
    const h = el('hurt');
    h.classList.add('on');
    setTimeout(() => h.classList.remove('on'), 60);
    this.updateHud();
    if (p.stats.hp <= 0) {
      this.endQuiz();
      this.running = false;
      this.timers.after(CONFIG.feel.gameOverDelay, () => this.finish(false));
    }
  }

  /* ---------- 퀴즈 ---------- */

  private startQuiz(g: Goblin, phase: boolean): void {
    g.daze();
    this.openQuiz(g, null, phase);
  }

  /** 몬스터(g) 또는 보물상자(chest)의 문제를 띄운다 */
  private openQuiz(g: Goblin | null, chest: Cell | null, phase: boolean): void {
    this.timeFx.cancelSlowMo(); // 퀴즈 중 다른 몬스터 속도는 퀴즈 규칙(0.25배)만 적용
    this.held = [];
    this.queued = null;
    // 에그커피: 다음 퀴즈 몇 개만 +초
    const boost = this.quizBoost.count > 0 ? this.quizBoost.seconds : 0;
    if (boost) this.quizBoost.count--;
    const limit = CONFIG.quiz.timeLimit + this.fx.quizTime + boost;
    this.quiz = {
      goblin: g,
      chest,
      phase,
      limit,
      timeLeft: limit,
      hush: 0,
      armedAt: this.nowMs + CONFIG.quiz.inputGuard * 1000,
      locked: false,
      question: this.newQuestion(g, phase),
    };
    this.showQuestion();
    this.bubble.setTeach(!this.save.answeredQuiz);
    this.bubble.show();
    sfx.quiz();
  }

  /** 지역 보스의 마지막 문제는 어려운 문제 (성조 구별이 가능하면 성조 문제) */
  private newQuestion(g: Goblin | null, phase: boolean): Question {
    const ko = course === 'ko';
    const talk = g?.kind === 'dragon' ? (ko ? koreanTalk.dragon : CONFIG.dragon.talk) : g?.kind === 'king' ? (ko ? koreanTalk.king : CONFIG.quiz.kingTalk) : null;
    const line = g && talk && !phase ? bossLine(talk, g.need, WORDS, (vi) => isCollected(this.save.dex, vi)) : null;
    if (line) return toReply(makeQuestion(WORDS, {}, this.rng, 0, 0, line), true, this.rng, 1);
    const picked = this.pickQuestion(g, phase);
    const known = isCollected(this.save.dex, picked.word.vi) && !(picked.word.vi in this.save.wrong);
    const asked = toReply(picked, known, this.rng);
    const q = canSpeak() ? toHearing(asked, known, this.rng) : asked;
    const keep = CONFIG.quiz.recentSkip;
    this.recentWords = keep ? [...this.recentWords, q.word.vi].slice(-keep) : [];
    return q;
  }

  private pickQuestion(g: Goblin | null, phase: boolean): Question {
    const st = this.stage;
    let pool = pickPool(waveWords(this.pools, this.huntData ? undefined : this.runWaves[this.flow.index]?.topics), this.rng, CONFIG.quiz.olderChance);
    // 복습 스테이지(용): 지금까지 틀린 단어를 모두 섞는다
    if (st.review) pool = [...pool, ...WORDS.filter((w) => w.vi in this.save.wrong && !pool.includes(w))];
    const ghost = g && this.ghostOf.get(g);
    if (ghost) return makeQuestion(pool, this.save.wrong, this.rng, 0, CONFIG.quiz.toneChance, ghost, true);
    const hard = !phase && g !== null && g.stats.phases.length > 0 && g.need === 1;
    if (hard) return makeQuestion(st.phrases ? pool : WORDS, this.save.wrong, this.rng, CONFIG.quiz.reviewChance, 1, undefined, true, this.recentWords);
    // 부활한 복습 단어가 있으면 먼저. 맞히면 다음 부활 날짜로 넘어가서 목록에서 빠진다
    const due = dueWords(this.save.review, dayKey(new Date())).filter((vi) => !this.recentWords.includes(vi));
    const force = due.length && this.rng() < CONFIG.review.dueChance ? WORDS.find((w) => w.vi === pick(this.rng, due)) : undefined;
    if (!force && st.tone && this.rng() < st.tone) {
      const q = makeToneQuestion([...this.pools.main, ...this.pools.older], this.save.wrong, this.rng, this.recentWords);
      if (q) return q;
    }
    // 복습 두루마리 > 스테이지의 복습 비율(용의 둥지) > 기본
    const reviewChance = this.bonus.review > 0 ? CONFIG.run.reviewChanceBoost : (this.stage.review ?? CONFIG.quiz.reviewChance);
    return makeQuestion(pool, this.save.wrong, this.rng, reviewChance, st.hard ? CONFIG.replay.hardTone : CONFIG.quiz.toneChance, force, st.related || st.phrases, this.recentWords);
  }

  private showQuestion(): void {
    if (!this.quiz) return;
    const revive = isDue(this.save.review, this.quiz.question.word.vi, dayKey(new Date()));
    const talking = ['dragon', 'king'].includes(this.quiz.goblin?.kind ?? '') && !this.quiz.phase && this.quiz.question.kind === 'reply';
    this.bubble.setHead(this.quiz.phase ? 'phase' : talking ? (this.quiz.goblin?.kind === 'king' ? 'king' : 'talk') : revive ? 'revive' : null);
    this.bubble.setQuestion(this.quiz.question, this.quiz.phase ? 1 : (this.quiz.goblin?.need ?? 1), this.quiz.goblin?.boss ?? false);
    const hear = this.quiz.question.kind === 'hear';
    this.quiz.hush = hear ? hearWait(this.quiz.question.word.vi) : 0;
    if (hear || this.quiz.question.kind === 'reply') speak(this.quiz.question.word.vi); // 대답 고르기: 몬스터가 말을 거는 것처럼
  }

  /** 듣기 문제의 글자를 누르면 다시 들려준다 */
  private replayQuiz(): void {
    if (this.quiz && !this.quiz.locked && this.quiz.question.kind === 'hear') speak(this.quiz.question.word.vi);
  }

  private nextQuestion(): void {
    if (!this.quiz) return;
    this.quiz.question = this.newQuestion(this.quiz.goblin, this.quiz.phase);
    this.quiz.timeLeft = this.quiz.limit;
    this.quiz.locked = false;
    this.showQuestion();
  }

  answer(side: 0 | 1): void {
    if (!this.quiz || this.quiz.locked || this.nowMs < this.quiz.armedAt) return;
    this.resolve(side);
  }

  /** side: 0 왼쪽, 1 오른쪽, null 시간 초과 */
  private resolve(side: 0 | 1 | null): void {
    const quiz = this.quiz;
    if (!quiz) return;
    const q = quiz.question;
    const g = quiz.goblin;
    const ok = isCorrect(q, side);
    quiz.locked = true;
    this.bubble.markResult(q, side);
    if (!ok && !this.save.dex[q.word.vi]) return this.meetWord(quiz, side);
    this.run.quiz++;
    if (this.bonus.momentum > 0) this.momentum = nextMomentum(this.momentum, this.bonus.momentum, CONFIG.run.momentumMax, ok);
    const wasWrong = q.word.vi in this.save.wrong;
    this.save.wrong = updateWrongNote(this.save.wrong, q.word.vi, ok);
    if (ok && wasWrong && this.bonus.review > 0) this.reviewBonus(q.word.vi);
    const rec = recordAnswer(this.save.dex, q.word.vi, ok, Date.now());
    this.save.dex = rec.dex;
    if (rec.newlyLearned) this.run.learned.set(q.word.vi, q.word.ko);
    const pr = this.save.profile;
    this.save.profile = { ...pr, answered: pr.answered + 1, correct: pr.correct + (ok ? 1 : 0) };
    this.streak = ok ? this.streak + 1 : 0;
    this.setChant(nextChant(this.chant, ok, this.chantNeed));
    this.maxStreak = Math.max(this.maxStreak, this.streak);
    const revived = ok && isDue(this.save.review, q.word.vi, dayKey(new Date()));
    if (ok) this.countCorrect();
    this.countReview(q.word.vi, ok);
    if (side !== null) {
      // 시간 초과가 아니라 직접 답했으면, 답하는 법을 안 것으로 보고 다음부터 깜빡이지 않음
      this.save.answeredQuiz = true;
      this.bubble.setTeach(false);
    }
    persist(this.save);
    const said = lesson(q);
    speak(said.vi);
    lightJamo(said.vi);
    if (!g) {
      const at = quiz.chest!;
      const key = at.c + ',' + at.r;
      if (ok) {
        this.run.correct++;
        sfx.good();
        this.quizResult({ ...said, answer: q.answer, kind: 'chest' });
        this.timers.after(CONFIG.quiz.finishDelay, () => this.openChest(at));
      } else {
        // 틀리면 상자는 닫힌 채로 남는다. 다시 풀 수 있지만 보상은 줄어든다
        this.run.wrong.set(q.word.vi, q.word.ko);
        this.chestTries.set(key, (this.chestTries.get(key) ?? 0) + 1);
        sfx.bad();
        this.quizResult({ ...said, answer: q.kind === 'blank' ? q.word.vi : q.answer, timeout: side === null, kind: 'wrong', shown: q.viToKo ? q.word.vi : said.ko });
        this.comparePair(q);
        this.timers.after(CONFIG.quiz.recoverDelay, () => this.endQuiz());
      }
      return;
    }
    const outcome = resolveQuiz(g.need, ok, g.maxHp, g.stats.quizCount);
    const base = { ...said, answer: q.kind === 'blank' ? q.word.vi : q.answer, timeout: side === null };

    if (quiz.phase) {
      // 지역 보스 HP 단계 퀴즈: 맞히면 추가 피해, 틀리면 조금 회복. 어느 쪽이든 전투 재개
      if (ok) {
        this.run.correct++;
        sfx.good();
        this.quizResult({ ...base, kind: 'phase', bossName: g.stats.name }); // 고블린 왕·용
      } else {
        this.run.wrong.set(q.word.vi, q.word.ko);
        sfx.bad();
        this.quizResult({ ...base, kind: 'wrong' });
      }
      this.timers.after(CONFIG.quiz.recoverDelay, () => {
        const hp = ok ? phaseBonusHp(g.hp, g.maxHp, CONFIG.quiz.phaseBonus) : Math.min(g.maxHp, g.hp + recoverHp(g.maxHp));
        floatText(this.cam.camera, g.x, 1.5 * g.stats.scale, g.z, ok ? '-' + (g.hp - hp) : '+' + (hp - g.hp), ok ? 'crit' : 'heal');
        if (ok) this.shake(CONFIG.feel.shakeCrit);
        g.recover(hp, g.need);
        this.endQuiz();
        this.callHelpers(g);
      });
      return;
    }

    if (outcome.kind === 'recover' && this.charmsLeft > 0) {
      // 행운 부적: 틀려도 적이 회복하지 않고 바로 다음 문제 (오답노트에는 들어감)
      this.charmsLeft--;
      this.run.wrong.set(q.word.vi, q.word.ko);
      sfx.bad();
      this.quizResult({ ...base, kind: 'charm' });
      this.timers.after(CONFIG.quiz.nextQuestionDelay + 0.4, () => {
        if (this.quiz && this.quiz.goblin === g) this.nextQuestion();
      });
      return;
    }

    if (outcome.kind === 'next') {
      this.run.correct++;
      sfx.good();
      g.need = outcome.remaining;
      this.quizResult({ ...base, kind: 'next' });
      this.timers.after(CONFIG.quiz.nextQuestionDelay, () => {
        if (this.quiz && this.quiz.goblin === g) this.nextQuestion();
      });
    } else if (outcome.kind === 'kill') {
      this.run.correct++;
      sfx.good();
      this.quizResult({ ...base, kind: 'kill' });
      this.timers.after(CONFIG.quiz.finishDelay, () => this.killGoblin(g, revived));
    } else {
      this.run.wrong.set(q.word.vi, q.word.ko);
      sfx.bad();
      const shown = q.viToKo ? q.word.vi : said.ko;
      this.quizResult({ ...base, kind: 'wrong', shown });
      this.comparePair(q);
      this.timers.after(CONFIG.quiz.recoverDelay, () => {
        g.recover(outcome.hp, outcome.remaining);
        floatText(this.cam.camera, g.x, 1.4, g.z, '+' + outcome.hp, 'heal');
        this.endQuiz();
      });
    }
  }

  /**
   * 처음 만난 말을 틀렸다 (결정 #57): 몰라서 손해 보지 않게 몬스터는 회복하지 않고 연속 정답·정답률도 그대로.
   * 말과 뜻을 보여 준 뒤 바로 다시 묻는다. 두 번째부터는 보통 규칙.
   */
  private meetWord(quiz: NonNullable<Game['quiz']>, side: 0 | 1 | null): void {
    const w = quiz.question.word;
    this.save.wrong = updateWrongNote(this.save.wrong, w.vi, false); // 곧 다시 만나게
    this.save.dex = recordAnswer(this.save.dex, w.vi, false, Date.now()).dex;
    this.countReview(w.vi, false);
    if (side !== null) {
      this.save.answeredQuiz = true;
      this.bubble.setTeach(false);
    }
    persist(this.save);
    this.bubble.showPair(w.vi, w.ko);
    lightJamo(w.vi);
    sfx.bump();
    speak(w.vi);
    this.timers.after(hearWait(w.vi, CONFIG.quiz.meet), () => {
      if (this.quiz !== quiz) return;
      quiz.question = secondChance(quiz.question, WORDS, this.rng);
      quiz.timeLeft = quiz.limit;
      quiz.locked = false;
      this.showQuestion();
    });
  }

  /** 성조 문제를 틀리면: 헷갈린 두 말을 뜻과 함께 나란히 (퀴즈가 끝난 뒤 알림으로) */
  private comparePair(q: Question): void {
    const rule = particlePair(q);
    if (rule) this.pendingToasts.push([L`받침이 있으면 <b>${rule[0]}</b>, 없으면 <b>${rule[1]}</b>`, '']);
    const pair = tonePair(q, WORDS);
    if (!pair) return;
    this.run.mixedUp.set(pair[0].vi, pair[1]);
    speak(pair[0].vi, pair[1].vi); // 맞는 말 → 헷갈린 말
    this.pendingToasts.push([pair.map((w) => `<b lang="${LEARN}">${esc(w.vi)}</b> ${esc(w.ko)}`).join(' &nbsp;↔&nbsp; '), '']);
  }

  private openChest(at: Cell): void {
    this.endQuiz();
    const d = CONFIG.device;
    const x = this.grid.worldX(at.c);
    const z = this.grid.worldZ(at.r);
    const share = Math.max(0.25, Math.pow(d.chestRetry, this.chestTries.get(at.c + ',' + at.r) ?? 0));
    const gold = Math.round((d.chestGold * Math.sqrt(this.stage.power) * share) / 500) * 500;
    this.grid.setTile(at.c, at.r, '.');
    this.view?.remove(at.c, at.r, 'sink');
    this.device.chests++;
    this.particles.burst(x, z, 22, '#ffd45e');
    this.wave(x, z, 2, '#ffd45e');
    if (this.fxo('zoom')) this.cam.punch(CONFIG.feel.finisherZoom, CONFIG.feel.slowMoTime);
    sfx.coin();
    sfx.level();
    floatText(this.cam.camera, x, 1.2, z, '+' + fmtDong(gold), 'crit');
    const mat = materialOf(MATERIALS, this.stage.id);
    if (mat) {
      const n = Math.max(1, Math.round(CONFIG.forge.chest * share));
      this.save.forge = addMaterial(this.save.forge, mat.id, n);
      this.matsGot += n;
      floatText(this.cam.camera, x, 1.8, z, `${mat.vi} +${n}`, 'mat', mat.color);
    }
    this.player.stats.gold += gold;
    this.save.profile = { ...this.save.profile, gold: this.save.profile.gold + gold };
    persist(this.save);
    this.updateHud();
  }

  private setChant(n: number): void {
    this.chant = n;
    Hud.setChant(n, this.chantNeed);
  }

  /** 말의 파동에 필요한 연속 정답 (북소리를 주우면 하나 적게) */
  private get chantNeed(): number {
    return CONFIG.chant.need - this.bonus.chant;
  }

  /** 말의 파동: 연속 정답으로 처치한 순간, 플레이어 둘레의 몬스터가 다치고 준비하던 공격이 끊긴다 */
  private shout(): void {
    const p = this.player;
    const c = CONFIG.chant;
    this.setChant(0);
    this.chants++;
    const word = pick(this.rng, PRAISE);
    floatText(this.cam.camera, p.x, 3.1, p.z, `${word.vi} ${word.ko}`, 'praise');
    sfx.chant();
    this.wave(p.x, p.z, c.radius + 0.5, '#7fe3d6');
    this.shake(CONFIG.feel.shakeCrit);
    for (const g of this.goblins) {
      if (g.state !== 'idle' || g.stats.flee || g.stats.phases.length || !chantReaches(p.cell, g)) continue;
      const hp = chantHp(g.hp, g.maxHp, g.boss);
      if (hp < g.hp && this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.3, g.z, String(g.hp - hp), 'crit');
      g.hp = hp;
      g.takeHit({ dc: Math.sign(g.c - p.c), dr: Math.sign(g.r - p.r) }, { flash: this.fxo('flash'), knockback: this.fxo('knockback'), squash: this.fxo('squash') });
      g.stagger(c.stagger);
    }
  }

  private killGoblin(g: Goblin, revived: boolean): void {
    const said = this.quiz && finisher(this.quiz.question); // 막타가 된 말
    this.endQuiz(true, g.boss ? CONFIG.feel.slowMoBossTime : 0);
    this.player.swing();
    sfx.kill();
    g.kill();
    this.run.kills++;
    if (g.kind === 'golden') this.golden = 'caught';
    if (said && this.fxo('word')) burstWord(this.cam.camera, g.x, 1.9 * g.stats.scale, g.z, said, g.boss);
    if (this.fxo('debris')) this.particles.burst(g.x, g.z, g.boss ? 26 : 14, MONSTER_COLOR[g.kind]);
    this.shake(g.boss ? CONFIG.feel.shakeBossKill : CONFIG.feel.shakeKill);
    if (this.fxo('hitStop')) this.timeFx.hitStop(CONFIG.feel.hitStopKill);
    // 말로 끝낸 순간을 가장 크게: 느려지고, 가까이 보여 준다
    const slow = g.boss ? CONFIG.feel.slowMoBossTime : CONFIG.feel.slowMoTime;
    if (this.fxo('slowMo')) this.timeFx.slowMo(slow, CONFIG.feel.slowMoScale);
    if (this.fxo('zoom')) this.cam.punch(CONFIG.feel.finisherZoom, slow);
    if (g.boss) this.wave(g.x, g.z, g.kind === 'king' ? CONFIG.feel.shockwaveKingKill : CONFIG.feel.shockwaveBossKill, '#ffd45e');
    this.buzz(g.boss ? CONFIG.feel.vibrateBossKill : CONFIG.feel.vibrateKill);
    const { exp } = g.stats;
    const gold = Math.round((g.stats.gold * CONFIG.economy.killGold * (1 + this.bonus.gold)) / 500) * 500;
    const p = this.player;
    p.stats.gold += gold;
    const { stats, levelUps } = gainExp(p.stats, exp);
    p.stats = { ...stats, gold: p.stats.gold };
    // 퀴즈를 맞혀 처치하면 조금 회복 (학습 = 체력 관리, 결정 #30)
    if (p.stats.hp > 0 && p.stats.hp < p.stats.maxHp) {
      const heal = Math.min(p.stats.maxHp - p.stats.hp, answerHeal(p.stats.maxHp, CONFIG.player.answerHeal));
      p.stats.hp += heal;
      floatText(this.cam.camera, p.x, 1.4, p.z, '+' + heal, 'heal');
    }
    for (const u of levelUps) {
      toast(L`<b>레벨 업!</b> Lv ${u.level} · 공격력 ${u.attack}`, 'level');
      sfx.level();
    }
    this.dropMaterial(g, revived);
    if (this.chant >= this.chantNeed) this.shout();
    floatText(this.cam.camera, g.x, 1.6, g.z, `+${exp} EXP · +${fmtDong(gold)}`, '');
    this.save.profile = { ...this.save.profile, level: p.stats.level, exp: p.stats.exp, gold: p.stats.gold, kills: this.save.profile.kills + 1 };
    persist(this.save);
    this.updateHud();
  }

  /**
   * 퀴즈 결과: 말풍선 안에 바로 보여 주고, 알림(toast)은 말풍선이 사라진 뒤에 띄운다.
   * 말풍선은 금방(0.35초) 사라지고 알림은 2초쯤 남아 단어를 한 번 더 보게 해 준다 → 겹치지 않으면서 복습은 그대로
   */
  private pendingToasts: [string, string][] = [];
  private quizResult(input: QuizResultInput): void {
    const r = quizResultLine(input);
    this.bubble.showResult(r);
    const t = input.kind === 'next' ? quizResultLine({ ...input, kind: 'kill' }) : r; // 알림은 퀴즈가 끝난 뒤에 뜨므로 "한 문제 더"는 뺀다
    this.pendingToasts.push([`${esc(t.before)}<b>${esc(t.strong)}</b>${esc(t.after)}`, t.good ? 'good' : 'bad']);
  }

  /** flush=false: 판을 새로 시작할 때처럼 남은 결과 알림을 버린다. wait: 알림을 이만큼(초) 늦게 (쓰러지는 대장을 가리지 않게) */
  private endQuiz(flush = true, wait = 0): void {
    this.quiz = null;
    this.bubble.hide();
    const list = this.pendingToasts;
    this.pendingToasts = [];
    const show = () => list.forEach(([html, cls]) => toast(html, cls));
    if (flush && wait) this.timers.after(wait, show);
    else if (flush) show();
  }

  /* ---------- 매 프레임 ---------- */

  /** 설정 창이 떠 있으면 게임을 멈춘다 */
  paused = false;

  /** 진행 초기화 (설정은 남김). 부른 쪽에서 페이지를 새로 연다 */
  /** 다른 기기에서 가져온 진행으로 바꾼다 (부른 쪽에서 페이지를 새로 연다) */
  replaceSave(save: SaveData): void {
    this.save = save;
    persist(this.save);
  }

  setHangul(reads: boolean): void {
    this.save.readsHangul = reads;
    // 자음·모음 스테이지가 생기거나 없어지면 번호가 하나씩 밀리므로, 진 횟수는 새로 센다
    this.save.profile = { ...this.save.profile, fails: 0 };
    persist(this.save);
  }

  resetProgress(): void {
    this.save = clearProgress(this.save);
    persist(this.save);
  }

  /** 논 시간을 저장 기록에 더한다 (마을·컷·상점 포함, 처음 화면과 설정 창은 제외) */
  private countPlayTime(nowMs: number): void {
    const added = this.clock.tick(nowMs, this.started && !this.paused);
    if (this.running && this.mode === 'field') this.run.seconds += added;
    const whole = this.clock.takeWholeSeconds();
    if (!whole) return;
    this.save.profile = { ...this.save.profile, seconds: this.save.profile.seconds + whole };
    if (this.save.profile.seconds % 10 === 0) persist(this.save);
  }

  update(dt: number, nowMs: number): void {
    this.nowMs = nowMs;
    this.countPlayTime(nowMs);
    if (this.paused) return;
    this.timers.update(dt);
    const p = this.player;

    p.tick(dt);
    // 쌀국수: 천천히 회복 (실제 시간)
    if (this.regen && this.running && this.mode === 'field' && p.stats.hp > 0) {
      const t = tickRegen(this.regen, dt);
      this.regen = t.regen;
      this.regenAcc += t.healed;
      const whole = Math.floor(this.regenAcc);
      if (whole > 0) {
        this.regenAcc -= whole;
        p.stats.hp = Math.min(p.stats.maxHp, p.stats.hp + whole);
        this.updateHud();
      }
    }
    if (this.running && !this.quiz && !this.dialog.isOpen && p.ready && p.stats.hp > 0) {
      const dir = this.queued ?? this.held[this.held.length - 1];
      if (dir && this.tryAct(dir)) this.queued = null;
    }

    if (this.mode === 'field') this.updateDevices(dt);

    // 연출 시간: 히트스톱·슬로 모션은 몬스터와 보이는 동작에만. 위의 플레이어, 아래의 퀴즈 제한시간은 실제 시간
    const { world, anim } = this.timeFx.step(dt);
    const ctx = {
      running: this.running,
      player: p.cell,
      playerHp: p.stats.hp,
      isFree: (c: number, r: number, self: Goblin) => this.freeFor(c, r, self),
      onHitPlayer: (damage: number) => this.hurtPlayer(damage),
      onStrike: (g: Goblin, pattern: AttackPattern, cells: Cell[]) => this.onStrike(g, pattern, cells),
      onPush: (dir: Step, n: number) => this.pushPlayer(dir, n),
      onDodge: () => this.dodged(),
      packSlot: (g: Goblin) => this.packSlots.get(g) ?? null,
      onHowl: (g: Goblin) => this.howl(g),
      onRegen: (g: Goblin, healed: number) => {
        if (this.fxo('numbers')) floatText(this.cam.camera, g.x, 1.6 * g.stats.scale, g.z, '+' + healed, 'heal');
      },
      otherRed: (self: Goblin) => [...(this.mode === 'field' ? this.hazards.danger : []), ...this.goblins.filter((g) => g !== self).flatMap((g) => g.telegraphCells)],
      quizzing: !!this.quiz,
      nowMs,
    };
    this.updatePackSlots();
    for (const g of this.goblins) {
      // 퀴즈 중에는 퀴즈 대상이 아닌 고블린만 0.25배속
      const slow = this.quiz && this.quiz.goblin !== g ? (this.bonus.freeze ? 0 : CONFIG.quiz.othersSpeed) : 1;
      ctx.playerHp = p.stats.hp;
      ctx.running = this.running;
      g.update(world * slow, anim * slow, ctx);
    }
    this.goblins = this.goblins.filter((g) => !g.gone);

    if (this.quiz && !this.quiz.locked && this.running) {
      if (this.quiz.hush > 0) {
        this.quiz.hush -= dt;
        if (this.quiz.hush <= 0) this.bubble.reveal();
      } else this.quiz.timeLeft -= dt;
      if (this.quiz.timeLeft <= 0) this.resolve(null);
    }

    p.animate(anim, nowMs);

    if (this.running && this.mode === 'field') {
      // 도망 다니는 황금 고블린은 웨이브 진행에 세지 않는다 (못 잡아도 다음 웨이브로)
      const ev = this.flow.update(this.goblins.filter((g) => !g.stats.flee).length, this.zone, p.r);
      if (ev && ev.kind !== 'start') this.waveAtk = 0; // 분짜 효과는 그 웨이브까지
      if (ev?.kind === 'next') {
        const next = () =>
          this.timers.after(CONFIG.wave.nextDelay, () => {
            const go = () => {
              this.flow.advance();
              this.spawnWave(ev.index, false);
            };
            const hasKing = this.stage.waves[ev.index].enemies.includes('king');
            const hasDragon = this.stage.waves[ev.index].enemies.includes('dragon');
            if (this.stageIndex === 0 && ev.index === 1) this.story('intro', go);
            else if (hasKing) this.story('king', go);
            else if (hasDragon) this.story('dragon', go);
            else go();
          });
        // 판 보너스: 바닥에 물건 2개 → 하나를 주우면 다음 웨이브 (1스테이지를 처음 깨기 전에는 없음: 첫 판은 전투만 배운다)
        if (this.veteran) this.timers.after(CONFIG.run.pickupDelay, () => this.dropPickups(next) || next());
        else next();
      } else if (ev?.kind === 'open') {
        // 구역을 정리했다: 문이 열리고, 걸어 들어가면 다음 싸움이 시작된다
        const from = this.zone;
        const open = () => {
          if (!ev.zoneDone) return;
          this.openGates(from);
          this.dropPhrase();
        };
        if (this.veteran) this.timers.after(CONFIG.run.pickupDelay, () => this.dropPickups(open) || open());
        else this.timers.after(CONFIG.run.pickupDelay, open);
      } else if (ev?.kind === 'start') {
        this.clearPhrase();
        this.spawnWave(ev.index, false);
      }
      else if (ev?.kind === 'clear') {
        this.player.cheer();
        // 그 틈에 보물상자를 건드렸으면 다 풀고 보상을 받은 뒤에 끝낸다. 사냥터는 끝까지 가도 기록으로 끝난다
        const end = () => (this.quiz ? this.timers.after(CONFIG.wave.clearDelay, end) : this.finish(!this.huntData));
        this.timers.after(CONFIG.wave.clearDelay, end);
      }
    }

    for (const n of this.npcs) {
      if (n.rig) n.rig.update(dt);
      else n.group.position.y = Math.abs(Math.sin(nowMs / 400 + n.npc.at.c)) * 0.03;
    }
    this.pickups.forEach((pk, i) => animatePickup(pk.model, nowMs, (nowMs - pk.bornMs) / 350, i * 1.7));
    this.phrase?.list.forEach((x, i) => animatePickup(x.model, nowMs, (nowMs - x.bornMs) / 350, i * 1.7));
    this.particles.update(anim);
    this.shockwaves.update(anim);
    this.view?.update(dt, nowMs, this.hazards, p);
    el('goArrow').hidden = !(this.running && this.mode === 'field' && this.flow.walking && !this.pickups.length && !this.quiz);
    this.cam.update(dt, p);
    followSun(this.scene, p.z);
  }

  /** HTML 라벨(HP 바, 퀴즈 말풍선)을 3D 위치에 맞춘다. 렌더 후에 호출 */
  updateLabels(screenW: number): void {
    const camera = this.cam.camera;
    for (const n of this.npcs) {
      const p = n.group.position;
      const s = toScreen(camera, p.x, 1.45, p.z);
      n.label.style.left = s.x + 'px';
      n.label.style.top = s.y + 'px';
    }
    for (const x of this.cafe?.stands ?? []) {
      const s = toScreen(camera, x.group.position.x, 1.3, x.group.position.z);
      x.label.style.left = s.x + 'px';
      x.label.style.top = s.y + 'px';
    }
    for (const g of this.goblins) {
      const pos = g.model.group.position;
      const s = toScreen(camera, pos.x, 1.3 * g.stats.scale, pos.z);
      // 안개 속의 몬스터는 HP 막대도 안 보인다
      const fog = this.view?.foggy ? (this.zones[this.zone]?.fog ?? 99) : 99;
      const seen = Math.hypot(g.x - this.player.x, g.z - this.player.z) <= fog + 0.5;
      g.hpLabel.update(g.state === 'idle' && seen, s.x, s.y, g.hp / g.maxHp);
    }
    for (const pk of [...this.pickups, ...(this.phrase?.list ?? [])]) {
      const s = toScreen(camera, pk.model.group.position.x, pk.model.flat ? 1.35 : 1.05, pk.model.group.position.z);
      pk.label.style.left = s.x + 'px';
      pk.label.style.top = s.y + 'px';
    }
    if (this.quiz) {
      const g = this.quiz.goblin;
      const at = this.quiz.chest ?? { c: 0, r: 0 };
      const pos = g ? g.model.group.position : { x: this.grid.worldX(at.c), z: this.grid.worldZ(at.r) };
      const s = toScreen(camera, pos.x, g ? 1.45 * g.stats.scale : 0.9, pos.z);
      this.bubble.position(s.x, s.y, screenW);
      this.bubble.setTimeLeft(this.quiz.timeLeft / this.quiz.limit);
    }
  }

  /** 개발용: 다 지어진 마을을 위쪽(성)부터 보여준다 (npm run playtest -- --gallery) */
  debugVillage(row: number): void {
    hideStart();
    if (this.mapName !== VILLAGE_MAP) this.loadVillage(999);
    this.mode = 'village';
    this.placeInVillage();
    this.player.reset({ c: 5, r: row }, { ...this.player.stats });
    this.cam.snapTo(this.player.x, this.player.z);
  }

  /** 개발용: 모든 몬스터를 플레이어 앞에 줄 세워 멈춰 둔다 (모델 확인 스크린샷용, npm run playtest -- --gallery) */
  debugGallery(): void {
    hideStart();
    this.goblins.forEach((g) => g.dispose());
    this.goblins = [];
    const kinds = Object.keys(CONFIG.enemies) as EnemyKind[];
    const { c, r } = this.player.cell;
    const spots = [-2, -4, -6, -8].flatMap((dr) => [-3, -1, 1, 3].map((dc) => ({ c: c + dc, r: r + dr })));
    kinds.forEach((k, i) => {
      const s = spots[i % spots.length];
      const g = new Goblin(k, s.c, s.r, this.grid, this.scene, this.rng);
      g.hp = Math.ceil(g.maxHp / 2); // HP 막대가 보이고, 트롤은 재생하는 게 보이게
      this.goblins.push(g);
    });
  }

  /** 개발용: 이번 판의 다음 웨이브 대신 지금 바로 황금 고블린을 내보낸다 (npm run playtest -- --golden) */
  debugGolden(): void {
    if (this.mode !== 'field' || this.golden === 'out') return;
    this.golden = 'planned';
    this.goldenWave = -1;
    this.spawnGolden();
  }

  /** 개발용: 카메라를 확대해 둔다 (몬스터 모양 확인용) */
  debugZoom(zoom: number): void {
    this.cam.punch(zoom, 999);
  }

  /**
   * 지금 게임 상태를 평범한 객체로 돌려준다. 자동 플레이 점검(scripts/playtest.mjs)이 읽는 약속된 형식.
   * 게임 내부 구조가 바뀌어도 이 형식은 유지한다. 개발 서버에서만 window.__game으로 열린다.
   */
  debugSnapshot(): DebugSnapshot {
    const p = this.player;
    const q = this.quiz;
    const errand = this.mode === 'village' ? VILLAGE.errands.find((x) => x.id === this.save.errand.id) : undefined;
    return {
      running: this.running,
      result: this.result,
      // 걸을 수 있는 칸은 모두 '.'으로 (가시·드러난 모래톱·통나무 포함)
      map: this.mode === 'field' ? this.grid.rows.map((row, r) => [...row].map((ch, c) => (this.canStep(c, r) ? '.' : ch === '.' ? '#' : ch)).join('')) : this.grid.rows.map((row, r) => [...row].map((ch, c) => (this.cafe?.stands.some((x) => x.at.c === c && x.at.r === r) || VILLAGE.decor.some((d) => this.save.inventory.gear.includes(d.id) && d.at.some((a) => a.c === c && a.r === r)) ? 'd' : ch)).join('')),
      player: { c: p.c, r: p.r, hp: p.stats.hp, maxHp: p.stats.maxHp, level: p.stats.level, gold: p.stats.gold, ready: p.ready },
      goblins: this.goblins
        .filter((g) => g.alive)
        .map((g) => ({ kind: g.kind, c: g.c, r: g.r, hp: g.hp, maxHp: g.maxHp, state: g.state, boss: g.boss, look: g.look, telegraph: g.telegraphCells, act: g.act, shield: g.stats.ai === 'shield' ? { ...g.facing } : null })),
      quiz: q
        ? {
            revive: isDue(this.save.review, q.question.word.vi, dayKey(new Date())),
            answerSide: q.question.options.indexOf(q.question.answer) as 0 | 1,
            acceptsInput: !q.locked && this.nowMs >= q.armedAt,
            locked: q.locked,
            timeLeft: q.timeLeft,
            limit: q.limit,
            prompt: q.question.prompt,
            kind: q.question.kind,
            phase: q.phase,
          }
        : null,
      wave: { index: this.flow.index, total: this.stage.waves.length },
      stage: { index: this.stageIndex, id: this.stage.id, total: STAGES.length, unlocked: lastUnlocked(STAGES, this.save.stages) },
      mode: this.mode,
      cutscene: this.cartoon.isOpen,
      dialog: { open: this.dialog.isOpen, asking: this.dialog.asking, answer: this.talkAnswer },
      zone: this.zone,
      goal: this.mode === 'field' && this.flow.goal ? { row: this.flow.goal.at ?? this.zones[this.flow.goal.zone].maxR } : null,
      objects:
        this.mode === 'field'
          ? this.zones.flatMap((z, i) =>
              cellsIn(this.grid.rows, z, 'obCLi')
                .filter((o) => !this.switched.has(o.c + ',' + o.r))
                .map((o) => ({ kind: DEVICE_TILES[this.grid.tileAt(o.c, o.r)!], ...o, zone: i })),
            )
          : [],
      hazards: this.hazards.danger,
      river: this.rivers.length
        ? {
            cells: this.rivers.flatMap((v) => Array.from({ length: v.maxC - v.minC + 1 }, (_, i) => ({ c: v.minC + i, r: v.def.r }))),
            leaving: this.rivers.flatMap((v) => [0, 1].map((i) => ({ c: v.def.dir > 0 ? v.maxC - i : v.minC + i, r: v.def.r }))),
          }
        : null,
      device: { ...this.device },
      cafe: { ready: this.mode === 'village' && this.cafeReady(), order: this.cafe?.orders[this.cafe.n].slice() ?? null, tray: this.cafe?.tray.slice() ?? [], stands: this.cafe?.stands.map((x) => x.at) ?? [] },
      errand: !errand ? null : { ...this.save.errand, target: errandTarget(errand, this.save.errand.step) },
      npcs: this.npcs.map((n) => ({ id: n.npc.id, c: n.npc.at.c, r: n.npc.at.r, role: n.npc.role })),
      music: musicState(),
      daily: this.dailyNow(),
      fx: { off: [...this.save.fxOff], slowMo: this.timeFx.slowing, shockwaves: this.shockwaves.count },
      overlay: ['statusOv', 'shopOv', 'bookOv', 'stageOv', 'endOv', 'startOv'].find((id) => !el(id).hidden) ?? null,
      bag: this.save.inventory.bag.slice(),
      trinket: this.save.inventory.trinket,
      style: styleOf(SHOP, this.save.inventory),
      gear: this.save.inventory.gear.slice(),
      hard: !!this.hardData,
      twist: this.stage.twist ?? null,
      badges: this.save.stages[STAGES[this.stageIndex].id]?.badges?.slice() ?? [],
      forge: { ...this.save.forge, got: this.matsGot, streak: this.streak },
      chant: { n: this.chant, fired: this.chants },
      ending: this.ending,
      stats: { quiz: this.run.quiz, correct: this.run.correct, kills: this.run.kills, hurt: this.hurtCount, learned: this.run.learned.size },
      profile: { ...this.save.profile, collected: dexProgress(this.save.dex, WORDS).collected },
      run: {
        waves: this.runWaves.map((w) => w.enemies.slice()),
        bonuses: this.bonusTaken.slice(),
        pickups: this.pickups.map((pk) => ({ id: pk.def.id, c: pk.c, r: pk.r })),
        golden: this.golden,
      },
      phrase: this.phrase ? { vi: this.phrase.word.vi, got: this.phrase.got, pieces: this.phrase.list.map((x) => ({ text: x.text, c: x.c, r: x.r })) } : null,
    };
  }

  /** 개발용: 저장을 통째로 정하고 그 스테이지를 바로 시작한다 (빠른 모의 플레이, scripts/sim.mjs) */
  debugStart(stage: number, save: Partial<SaveData>, hard = false, twist?: TwistId): void {
    this.save = { ...clearProgress(this.save), ...save };
    this.play(stage, hard, twist);
  }

  /** 개발용: 저장을 통째로 정하고 끝없는 사냥터를 시작한다 */
  debugHunt(save: Partial<SaveData>): void {
    this.save = { ...clearProgress(this.save), ...save };
    this.playHunt();
  }

  /** 개발용: 저장을 통째로 정하고 이번 주의 대장을 시작한다 */
  debugWeek(save: Partial<SaveData>): void {
    this.save = { ...clearProgress(this.save), ...save };
    this.playWeek();
  }

  /** 개발용: 몬스터를 치우고 그 칸에 세운다 (구역 첫 화면 스크린샷, scripts/shots.mjs) */
  debugWarp(c: number, r: number): void {
    this.goblins.forEach((g) => g.dispose());
    this.goblins = [];
    this.player.warp({ c, r });
    this.cam.snapTo(this.player.x, this.player.z);
  }

  private updateHud(): void {
    Hud.update({ ...this.player.stats });
    Hud.setBag(this.save.inventory.bag, bagSize(SHOP, this.save.inventory), this.player.stats.hp / this.player.stats.maxHp);
  }
}
