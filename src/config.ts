/**
 * 밸런스 수치는 전부 여기에 모은다.
 * 값은 프로토타입(prototype/action-3d.html)과 CLAUDE.md의 "손맛 기준값"과 같다.
 * 바꾸면 오너에게 "이전 값 → 새 값"을 표로 알린다.
 * 시간 단위는 모두 초(second).
 */
import { L } from './core/Lang';
import type { AttackPattern } from './combat/Telegraph';

export const CONFIG = {
  player: {
    moveDuration: 0.15, // 한 칸 이동에 걸리는 시간
    attackCooldown: 0.36, // 범프 공격 사이 간격
    wallBumpCooldown: 0.18, // 벽·나무에 부딪힌 뒤 공격 못 하는 시간
    maxHp: 100,
    attack: 10,
    critChance: 0.18, // 크리티컬 확률 18%
    critMultiplier: 1.6,
    damageSpreadMin: 0.9, // 데미지 흔들림 (공격력 × 0.9 ~ 1.1)
    damageSpreadMax: 1.1,
    swingDuration: 0.26, // 검 휘두르는 모션 길이
    restBelow: 0.7, // 이긴 뒤 남은 HP가 이보다 적으면 결과 화면의 '마을' 버튼이 깜빡인다 (HP는 다음 스테이지로 이어지므로)
    answerHeal: 0.02, // 퀴즈를 맞혀 처치하면 최대 HP의 2% 회복 (학습 = 체력 관리, 결정 #30)
  },

  /** 돈의 흐름 (결정 #30): 다 사고도 남지 않게, 무엇을 살지 고르게 */
  economy: {
    killGold: 0.35, // 처치 골드 배율 (몬스터별 gold × 스테이지 배율 × 이 값, 500₫ 단위)
  },

  /** 웨이브가 지날 때마다 몬스터 HP +비율. 판 안에서 레벨이 오르는 만큼 따라가서, 뒤 웨이브가 두 대 만에 끝나지 않게 (첫 웨이브는 그대로) */
  waveHpRamp: 0.12,

  /** 같은 스테이지에서 거듭 지면 받는 피해를 줄여 준다 (심화는 제외). 막혀서 억지로 반복하지 않게 */
  mercy: {
    after: 1, // 이만큼 연속으로 진 뒤부터
    perLoss: 0.6, // 처음 지면 바로 크게 (첫 도전은 맵게, 재도전은 쉽게. 결정 #59)
    max: 0.7,
  },

  /** 반복 플레이 (core/Replay.ts, 결정 #40) */
  replay: {
    streakGoal: 10, // 배지: 연속 정답
    swiftSeconds: 180, // 배지: 이 시간 안에 클리어
    badgeMats: 6, // 학습 배지를 처음 얻으면 재료
    /** 처음부터 이어서 했을 때 스테이지마다의 도착 레벨 (모의 플레이로 잼). 마지막 값 = 엔딩 때 레벨 */
    arrival: [1, 4, 5, 7, 9, 11, 13, 14, 16, 17, 19],
    hardHp: 1.3, // 심화: HP
    hardDamage: 1.26, // 심화: 피해 (본편 뒤쪽 스테이지 피해에 곱한다. 본편을 올리면 이 값을 낮춰 균형을 맞춤)
    hardOver: 1.02, // 심화 피해는 적어도 그 스테이지 본편의 이 배수
    perLevelOver: 0.05, // 엔딩 레벨을 넘긴 만큼 더 세게
    hardDrop: 2, // 심화: 재료 배율
    twistDrop: 2, // 오늘의 변형: 재료 배율
    twistFog: 3, // 안개 낀 날: 보이는 거리(칸)
    twistTone: 0.6, // 성조의 날: 성조 문제 비율
    hardTone: 0.8, // 심화: 성조 문제 확률
    hardTrapPace: 0.75, // 심화의 함정 간격 (예고 시간은 그대로)
    eliteHp: 1.7, // 심화 정예 몬스터 (웨이브마다 하나): HP
    eliteScale: 1.25, // 정예 크기
    eliteReward: 2, // 정예 EXP·골드
    ghosts: 3, // 약점 단어 유령: 한 판에 최대
  },

  /** 끝없는 사냥터 (core/Endless.ts). 세기는 고정, 웨이브마다 조금씩 세진다 */
  hunt: {
    maxWaves: 99,
    every: 3, // 이만큼마다 배경이 바뀌고, 그 마지막 웨이브에 대장
    power: 7, // HP·보상 배율
    hp: 1.3,
    damage: 3.2,
    hpPerWave: 0.08, // 웨이브마다 HP +
    damagePerWave: 0.2, // 웨이브마다 피해 +
    budget: 3, // 첫 웨이브의 강함 점수 (아래 cost의 합)
    budgetPerWave: 0.25,
    maxEnemies: 5,
    eliteCost: 1, // 정예가 나오는 웨이브도 이만큼 덜
    bossCost: 2, // 대장이 나오는 웨이브는 부하를 이만큼 덜
    review: 0.6, // 오답노트 단어가 나올 확률
    tone: 0.15,
    cost: { goblin: 1, monkey: 1, wolf: 1, dog: 1.5, frog: 1.5, bat: 1.5, skelArcher: 1.5, goat: 2, skelWarrior: 2, crab: 2, buffalo: 2, brawler: 2, troll: 2.5 } as Partial<Record<string, number>>,
    legs: [
      { name: L('풀밭'), map: 'hunt-meadow', enemies: ['goblin', 'monkey', 'brawler'], boss: 'boss' },
      { name: L('대나무 숲'), map: 'hunt-bamboo', enemies: ['wolf', 'monkey', 'goblin'], boss: 'alphaWolf' },
      { name: L('논두렁'), map: 'hunt-paddy', enemies: ['frog', 'dog', 'buffalo'], boss: 'boss' },
      { name: L('안개 고개'), map: 'hunt-sapa', enemies: ['goat', 'wolf', 'troll'], boss: 'ogre' },
      { name: L('동굴'), map: 'hunt-cave', enemies: ['bat', 'skelWarrior', 'skelArcher'], boss: 'troll' },
      { name: L('바닷가'), map: 'hunt-bay', enemies: ['crab', 'bat', 'frog'], boss: 'ogre' },
      { name: L('용의 둥지'), map: 'hunt-nest', enemies: ['skelWarrior', 'goat', 'bat', 'skelArcher'], boss: 'king' },
    ],
  },

  /** 이번 주의 대장 (core/Week.ts, 결정 #56). 세기는 레벨에 맞는 스테이지의 배율 */
  week: {
    opens: 'market', // 이 스테이지를 깨면 열린다
    bossHp: 130, // 거대 몬스터의 HP (× 스테이지 배율). 고블린 왕은 120
    scale: 1.6, // 몸 크기
    telegraph: 1.15, // 예고 시간 배율 (넓게 때리는 만큼 길게)
    quizCount: 3, // 마지막에 필요한 연속 정답
    phases: [2 / 3, 1 / 3], // HP가 여기 내려올 때마다 퀴즈 + 부하를 부름
    call: 2, // 부르는 부하 수
    review: 0.6, // 오답노트 단어가 나올 확률
    reward: 3, // EXP·골드 배율
    mats: 8, // 그 주에 처음 잡으면 재료
    gold: 50000, // 그 주에 처음 잡으면 골드
    bosses: [
      { kind: 'monkey', from: 'bamboo', map: 'hunt-bamboo', helper: 'monkey' },
      { kind: 'buffalo', from: 'river', map: 'hunt-paddy', helper: 'goblin' },
      { kind: 'dog', from: 'market', map: 'hunt-meadow', helper: 'dog' },
      { kind: 'frog', from: 'paddy', map: 'hunt-paddy', helper: 'frog' },
      { kind: 'skelWarrior', from: 'fort', map: 'hunt-nest', helper: 'skelArcher' },
      { kind: 'goat', from: 'sapa', map: 'hunt-sapa', helper: 'goat' },
      { kind: 'bat', from: 'cave', map: 'hunt-cave', helper: 'bat' },
      { kind: 'crab', from: 'bay', map: 'hunt-bay', helper: 'crab' },
    ],
  },

  /** 재료 파밍과 대장간 강화 (core/Forge.ts, 결정 #39). 재료는 퀴즈 정답으로 처치했을 때만 */
  forge: {
    dropBase: 0.35, // 연속 정답 1일 때 나올 확률
    dropPerStreak: 0.07, // 연속 정답 하나마다 +
    dropMax: 0.75,
    doubleStreak: 6, // 연속 정답이 이만큼이면 2개씩
    chest: 3, // 보물상자 퀴즈를 맞히면 (다시 푼 만큼 줄어듦)
    pity: 3, // 이만큼 연속으로 안 나오면 다음은 반드시
    attackPerLevel: 3, // 무기 강화 한 단계
    /** 베기 궤적 색: 무기 강화 단계 0~6. 7부터(단련)는 마지막 색. 빨강은 위험 예고의 색이라 안 씀 */
    swingColors: ['#ffffff', '#b6f06a', '#7fd4ff', '#dfe9f5', '#c9a2ff', '#ffd9f0', '#ffb347', '#ffd84a'],
    shields: [
      { from: 1, part: 'Round_Shield' },
      { from: 3, part: 'Badge_Shield' },
      { from: 5, part: 'Rectangle_Shield' },
      { from: 7, part: 'Spike_Shield' },
    ], // 갑옷 단계마다 드는 방패 (hero.glb 안의 부품 이름)
    swingGrow: 0.07, // 단련 한 단계마다 궤적이 커지는 비율 (보이는 것만, 공격 거리는 그대로)
    guardPerLevel: 0.03, // 갑옷 강화 한 단계 (남은 피해에 곱함)
    /** 단계별 비용. 재료 종류는 data/materials.json 순서로 하나씩. kinds가 있으면 그 번호의 재료들을 각각 mats개 (단련, 용을 만난 뒤의 목표) */
    cost: [
      { mats: 12, gold: 40000 },
      { mats: 13, gold: 80000 },
      { mats: 14, gold: 130000 },
      { mats: 15, gold: 200000 },
      { mats: 16, gold: 300000 },
      { mats: 16, gold: 400000 },
      { mats: 40, gold: 500000, kinds: [0, 1] },
      { mats: 40, gold: 600000, kinds: [2, 3] },
      { mats: 40, gold: 700000, kinds: [4, 5] },
      { mats: 30, gold: 900000, kinds: [0, 1, 2, 3, 4, 5] },
    ] as { mats: number; gold: number; kinds?: number[] }[],
  },

  /** 음식 가방 (core/Food.ts, 결정 #30). HP는 스테이지가 끝나도 이어지고 마을에서만 가득 찬다 */
  food: {
    bagSlots: 3, // 가방 기본 칸 (도시락통 +1)
    regenHurtKeep: 0.5, // 쌀국수로 천천히 회복하는 중에 맞으면 남은 회복이 이 비율로 줄어듦
  },

  level: {
    expBase: 30, // Lv1 → Lv2에 필요한 EXP
    expPerLevel: 50, // 레벨마다 필요 EXP 증가량
    attackPerLevel: 3,
    maxHpPerLevel: 10,
    healOnLevelUp: 25,
  },

  enemies: {
    goblin: {
      hp: 30,
      damage: 8,
      telegraph: 0.78, // 빨간 예고 후 공격까지
      attackRecover: 1.15, // 공격 후 다음 예고까지 쉬는 시간
      moveDuration: 0.26,
      chaseStepDelay: 0.55, // 추격할 때 걸음 간격 (+ 0 ~ chaseStepJitter)
      quizCount: 1, // 마무리에 필요한 연속 정답 수
      exp: 12,
      gold: 3000,
      scale: 1,
      pattern: 'single', // 공격 모양 (combat/Telegraph.ts)
      range: 1,
      name: L('고블린'),
      phases: [], // 지역 보스만: HP가 이 비율 아래로 내려갈 때마다 퀴즈
    },
    boss: {
      hp: 70,
      damage: 14,
      telegraph: 0.62,
      attackRecover: 0.9,
      moveDuration: 0.3,
      chaseStepDelay: 0.45,
      quizCount: 2,
      exp: 40,
      gold: 20000,
      scale: 1.35,
      pattern: 'single',
      range: 1,
      name: L('대장 고블린'),
      phases: [],
    },
    /** 마을 앞 풀밭: 느리고 오래 버틴다. 앞 세 칸을 넓게 후려침 → 뒤로 물러서서 피한다 */
    brawler: {
      hp: 62,
      damage: 10,
      telegraph: 1.1,
      attackRecover: 1.5,
      moveDuration: 0.38,
      chaseStepDelay: 0.8,
      quizCount: 1,
      exp: 24,
      gold: 6000,
      scale: 1.15,
      pattern: 'wide',
      range: 1,
      name: L('덩치 고블린'),
      phases: [],
    },
    /** 대나무 숲: 빠르고 약함. 예고가 짧다 */
    monkey: {
      hp: 20,
      damage: 6,
      telegraph: 0.6,
      attackRecover: 0.9,
      moveDuration: 0.16,
      chaseStepDelay: 0.28,
      quizCount: 1,
      exp: 10,
      gold: 2500,
      scale: 0.9,
      pattern: 'single',
      range: 1,
      name: L('원숭이'),
      phases: [],
    },
    /** 홍강 둑길: 느리고 단단함. 앞으로 2칸 들이받기 */
    buffalo: {
      hp: 56,
      damage: 13,
      telegraph: 1.0,
      attackRecover: 1.5,
      moveDuration: 0.4,
      chaseStepDelay: 0.85,
      quizCount: 1,
      exp: 20,
      gold: 5000,
      scale: 1.1,
      pattern: 'line2',
      range: 1,
      name: L('물소'),
      phases: [],
    },
    /** 시장 골목: 앞 칸과 좌우까지 물어뜯기 */
    dog: {
      hp: 34,
      damage: 10,
      telegraph: 0.72,
      attackRecover: 1.1,
      moveDuration: 0.2,
      chaseStepDelay: 0.42,
      quizCount: 1,
      exp: 15,
      gold: 4000,
      scale: 0.95,
      pattern: 'wide',
      range: 1,
      name: L('들개'),
      phases: [],
    },
    /** 논두렁: 떨어진 곳에서 일직선으로 물총 */
    frog: {
      hp: 24,
      damage: 9,
      telegraph: 0.9,
      attackRecover: 1.7,
      moveDuration: 0.3,
      chaseStepDelay: 0.75,
      quizCount: 1,
      exp: 15,
      gold: 4000,
      scale: 0.9,
      pattern: 'ranged',
      range: 4,
      name: L('개구리'),
      phases: [],
    },
    /** 고블린 요새의 지역 보스: 3칸 휘두르기와 주변 8칸 내려찍기를 번갈아 */
    king: {
      hp: 120,
      damage: 16,
      telegraph: 0.9,
      attackRecover: 1.0,
      moveDuration: 0.34,
      chaseStepDelay: 0.6,
      quizCount: 3,
      exp: 150,
      gold: 100000,
      scale: 1.7,
      pattern: 'slam',
      range: 1,
      name: L('고블린 왕'),
      phases: [2 / 3, 1 / 3],
    },
    /** 로그라이트: 가끔 나타나 도망 다니는 황금 고블린. 공격하지 않고, 잡아서 퀴즈를 맞히면 골드를 많이 준다 */
    golden: {
      hp: 24,
      damage: 0,
      telegraph: 1,
      attackRecover: 1,
      moveDuration: 0.2,
      chaseStepDelay: 0.24, // 도망칠 때 걸음 간격 (플레이어 한 칸 0.15초보다 느려서 쫓아가면 잡힌다)
      quizCount: 1,
      exp: 12,
      gold: 15000,
      scale: 0.85,
      pattern: 'single',
      range: 1,
      name: L('황금 고블린'),
      phases: [],
      flee: true,
    },
    /** M6 RPG 몬스터: 대나무 숲의 늑대 무리. 플레이어의 옆·뒤 칸을 나눠 맡아 둘러싸고, 두 칸 거리에서 뛰어든다 */
    wolf: {
      hp: 22,
      damage: 7,
      telegraph: 0.62, // 물기 (뛰어들기는 이것의 pounceTelegraph배)
      attackRecover: 1.0,
      moveDuration: 0.16,
      chaseStepDelay: 0.34,
      quizCount: 1,
      exp: 12,
      gold: 3000,
      scale: 0.95,
      pattern: 'single',
      range: 1,
      name: L('늑대'),
      phases: [],
      ai: 'pack',
      leapCooldown: 3.5, // 뛰어들기 사이 간격
    },
    /** 우두머리 늑대: 무리와 함께 둘러싸고, 가끔 울부짖어 무리를 잠깐 빠르게 한다 */
    alphaWolf: {
      hp: 44,
      damage: 10,
      telegraph: 0.66,
      attackRecover: 1.0,
      moveDuration: 0.18,
      chaseStepDelay: 0.4,
      quizCount: 1,
      exp: 22,
      gold: 6000,
      scale: 1.25,
      pattern: 'single',
      range: 1,
      name: L('우두머리 늑대'),
      phases: [],
      ai: 'pack',
      leapCooldown: 4.5,
      howlEvery: 7, // 울부짖기 간격
    },
    /** 스켈레톤 전사: 앞을 큰 방패로 막는다 → 옆·뒤로 돌아가 때린다. 돌아서는 데 turnTime이 걸림 */
    skelWarrior: {
      hp: 40,
      damage: 10,
      telegraph: 0.85,
      attackRecover: 1.3,
      moveDuration: 0.3,
      chaseStepDelay: 0.62,
      quizCount: 1,
      exp: 22,
      gold: 6000,
      scale: 1,
      pattern: 'single',
      range: 1,
      name: L('스켈레톤 전사'),
      phases: [],
      ai: 'shield',
      rig: 'skel-warrior.glb',
    },
    /** 스켈레톤 궁수: 멀리서 일직선 화살(긴 예고 줄), 가까이 오면 물러남 (플레이어보다 느려서 구석으로 몰면 잡힘) */
    skelArcher: {
      hp: 26,
      damage: 9,
      telegraph: 1.0,
      attackRecover: 1.8,
      moveDuration: 0.3,
      chaseStepDelay: 0.5,
      quizCount: 1,
      exp: 16,
      gold: 4500,
      scale: 1,
      pattern: 'ranged',
      range: 6,
      name: L('스켈레톤 궁수'),
      phases: [],
      ai: 'archer',
      rig: 'skel-archer.glb',
    },
    /** 트롤 (홍강 둑길, 다리 밑): 단단하고 가로 3칸 휘두르기. 잠깐 안 맞으면 HP가 차오른다(초록 숫자) → 몰아쳐서 잡기 */
    troll: {
      hp: 60,
      damage: 11,
      telegraph: 0.9,
      attackRecover: 1.4,
      moveDuration: 0.36,
      chaseStepDelay: 0.75,
      quizCount: 1,
      exp: 24,
      gold: 6500,
      scale: 1.35,
      pattern: 'wide',
      range: 1,
      name: L('트롤'),
      phases: [],
      ai: 'regen',
    },
    /** 오우거 (시장 골목·논두렁): 느리고 매우 셈. 3×3 내려찍기(긴 예고) 뒤 몽둥이가 박혀 멈춤, 가끔 일직선 돌진 */
    ogre: {
      hp: 80,
      damage: 16,
      telegraph: 1.2,
      attackRecover: 0.6, // 멈춤(stuckTime) 뒤에 더해짐
      moveDuration: 0.45,
      chaseStepDelay: 0.95,
      quizCount: 1,
      exp: 32,
      gold: 9000,
      scale: 1.45,
      pattern: 'smash3',
      range: 5, // 돌진 거리
      name: L('오우거'),
      phases: [],
      ai: 'ogre',
    },
    /** 산염소 (사파 안개 고개): 같은 줄이면 멀리서 들이받고, 맞으면 두 칸 밀려난다 */
    goat: {
      hp: 42,
      damage: 9,
      telegraph: 0.9,
      attackRecover: 1.5,
      moveDuration: 0.26,
      chaseStepDelay: 0.55,
      quizCount: 1,
      exp: 18,
      gold: 5000,
      scale: 1.05,
      pattern: 'single',
      range: 4, // 들이받기 거리
      name: L('산염소'),
      phases: [],
      ai: 'ram',
      push: 2, // 맞으면 밀려나는 칸
      leapCooldown: 3.5, // 들이받기 사이 간격
    },
    /** 박쥐 (짱안 동굴): 날아다니다 십자로 급강하. 대각선으로 피하면 바닥에 내려앉아 쉰다 = 때릴 기회 */
    bat: {
      hp: 24,
      damage: 9,
      telegraph: 0.95,
      attackRecover: 1.4,
      moveDuration: 0.18,
      chaseStepDelay: 0.34,
      quizCount: 1,
      exp: 15,
      gold: 4500,
      scale: 1,
      pattern: 'cross',
      range: 3,
      name: L('동굴 박쥐'),
      phases: [],
      ai: 'bat',
    },
    /** 게 (하롱베이): 양옆 두 칸을 집는다. 위아래에서 때리면 안전 → 옆걸음으로 줄을 맞추려 한다 */
    crab: {
      hp: 50,
      damage: 12,
      telegraph: 0.8,
      attackRecover: 1.2,
      moveDuration: 0.2,
      chaseStepDelay: 0.5,
      quizCount: 1,
      exp: 20,
      gold: 5500,
      scale: 1.1,
      pattern: 'sides',
      range: 2,
      name: L('집게 게'),
      phases: [],
      ai: 'crab',
    },
    /** 마지막 스테이지 탕롱 성채의 최종 보스. HP 70%·40%마다 단계 퀴즈, 단계마다 공격이 늘어남, 마지막은 3문제 연속 */
    dragon: {
      hp: 520,
      damage: 20,
      telegraph: 1.1, // 불 숨결 (다른 공격은 dragon.*)
      attackRecover: 0.85,
      moveDuration: 0.5,
      chaseStepDelay: 1.0,
      quizCount: 3,
      exp: 300,
      gold: 200000,
      scale: 1.6, // 2에서 줄임: 날개가 옆칸의 플레이어를 가렸음
      pattern: 'breath',
      range: 1,
      name: L('용'),
      phases: [0.7, 0.4], // 불덩이 비 단계(마지막)가 HP 40%만큼 이어지게
      ai: 'dragon',
    },
  },

  /** 용 (entities/dragonBrain.ts). 예고 시간(초)과 피해 배율 */
  dragon: {
    reach: 4, // 플레이어가 이 거리 안이면 공격
    tail: 0.9, // 꼬리 휘두르기 예고
    gust: 1.0, // 날개 바람 예고
    meteor: 1.5, // 불덩이 비 예고 (날아오름)
    meteorRadius: 3,
    meteorDensity: 0.5, // 반경 안 칸 중 불덩이 비율 (피할 칸은 늘 남김)
    push: 2, // 날개 바람에 맞으면 밀려나는 칸 수
    damageMul: { breath: 1, tail: 0.8, gust: 0.5, meteor: 0.7 } as Record<string, number>,
    talk: ['Bạn tên là gì?', 'Bạn khỏe không?', 'Chúc ngủ ngon'], // 마지막 세 문제: 이름을 묻고, 안부를 묻고, 잠든다 (대답 고르기)
  },

  /** 트롤·오우거 (entities/bruteBrain.ts) */
  brute: {
    regenDelay: 2.5, // 트롤: 이 시간 동안 안 맞으면 재생 시작
    regenRate: 0.05, // 트롤: 초당 최대 HP의 5%
    stuckTime: 1.6, // 오우거: 내려찍은 뒤 몽둥이가 박혀 멈추는 시간 (때릴 기회)
    chargeCooldown: 6, // 오우거: 돌진 사이 간격
    batRest: 1.1, // 박쥐: 급강하 뒤 바닥에서 쉬는 시간 (때릴 기회)
    chargeMove: 0.06, // 오우거 돌진: 한 칸 지나가는 시간 (보이는 속도)
  },

  /** 스켈레톤 (entities/skeletonBrain.ts) */
  skeleton: {
    turnTime: 0.8, // 전사가 옆·뒤의 플레이어 쪽으로 돌아서는 시간 (이 동안 공격 못 함 = 때릴 기회)
    afterTurn: 0.35, // 다 돈 뒤 첫 공격 예고까지 (돌자마자 내리치지 않게)
    blockRatio: 0.15, // 방패에 막히면 피해가 이 비율로 (크리티컬 없음)
    keepDistance: 3, // 궁수: 플레이어가 이보다 가까우면 물러남
    rigHeight: 1.3, // glb 모델의 키 (칸 = 1)
  },

  /** 늑대 무리 (entities/monsterBrain.ts) */
  pack: {
    holdDistance: 2, // 자리를 못 받은 늑대가 기다리는 거리
    pounceTelegraph: 1.15, // 뛰어들기 예고 = 물기 예고 × 이 값 (두 칸을 보고 옆으로 피할 시간)
    howlTime: 0.7, // 울부짖는 동작 (이 동안은 공격하지 않음)
    howlRange: 6, // 플레이어가 이 거리 안에 있을 때만 울부짖음
    hasteTime: 3, // 울부짖은 뒤 무리가 빨라지는 시간
    hasteSpeed: 1.6, // 그동안 걸음·공격 간격이 이만큼 빨라짐 (빨간 예고 시간은 그대로)
  },

  goblinAi: {
    chaseRange: 7, // 이 거리(칸, 가로+세로) 안이면 플레이어를 쫓아옴
    chaseStepJitter: 0.3,
    pathSearchDepth: 14, // 쫓아올 때 나무·바위를 돌아가는 길을 최대 몇 걸음까지 찾을지
    wanderMin: 1, // 멀리 있을 때 어슬렁거리는 간격 (고블린마다 1~2초 중 하나)
    wanderMax: 2,
    wanderJitter: 0.6,
    firstMoveMin: 0.4, // 등장 후 첫 걸음까지
    firstMoveMax: 1.2,
    firstAttackDelay: 0.6, // 등장 후 첫 공격 예고까지
    resumeMoveDelay: 0.7, // 오답으로 다시 움직이기 시작할 때
    resumeAttackDelay: 0.9,
    spawnMinDistance: 5, // 플레이어와 최소 이 거리 밖에서 등장
    spawnMaxTries: 200,
  },

  quiz: {
    timeLimit: 5, // 퀴즈 제한시간
    inputGuard: 0.28, // 퀴즈가 뜬 직후 이 시간 동안은 입력 무시 (누르고 있던 버튼으로 실수 방지)
    healRatio: 0.15, // 오답·시간 초과 시 최대 HP의 15%로 회복
    othersSpeed: 0.25, // 퀴즈 중 다른 고블린 속도 배율
    strikeGrace: 0.55, // 퀴즈 중 다른 몬스터의 예고는 끝나기 이만큼 전에서 기다림 (퀴즈가 끝난 뒤 알아채고 두 칸 걸을 시간)
    recallGold: 1000, // 결과 화면에서 틀린 말을 다시 맞히면 하나에
    recentSkip: 4, // 최근에 나온 단어 이만큼은 다시 고르지 않음 (주제가 작은 스테이지에서 같은 문제가 잇달아 나오지 않게)
    reviewChance: 0.4, // 오답노트 단어가 나올 확률
    olderChance: 0.3, // 앞 스테이지 주제 단어까지 섞어서 낼 확률 (복습)
    similarChance: 0.7, // 회화 표현: 오답 보기로 비슷한 상황의 짝 문장이 나올 확률 (나머지는 같은 주제의 다른 문장)
    blankChance: 0.4, // 회화 문장: 뜻 고르기 대신 빈칸 문제가 나올 확률
    hearChance: 0.35, // 이미 배운 말의 뜻 고르기가 듣기 문제로 바뀔 확률 (베트남어 음성이 있는 기기에서만)
    kingTalk: ['Quả này ngọt không?', 'Cá này tươi không?', 'xin lỗi'], // 고블린 왕의 마지막 세 문제: 배고픈 왕이 먹을 것을 묻다가 사과한다 (용은 dragon.talk)
    replyChance: 0.35, // 이미 맞혀 본 회화 문장이 대답 고르기 문제로 바뀔 확률
    hearReveal: 1.4, // 듣기 문제: 이만큼(+ 음절마다 hearPerSyllable) 지나면 글자가 나타나고, 퀴즈 시간은 그때부터 줄어든다(초)
    hearPerSyllable: 0.2, // 실제 음성을 재 보니 한 음절 1.4초, 다섯 음절 2.1초쯤에 끝남
    toneChance: 0.4, // 성조만 다른 짝이 있는 단어일 때 성조 구별 문제가 나올 확률
    reviewClearAt: 3, // 오답노트 점수가 이 값이 되면 오답노트에서 빠짐 (틀리면 1, 맞힐 때마다 +1)
    meet: { hearReveal: 1.2, hearPerSyllable: 0.15 }, // 처음 만난 말을 틀렸을 때 "말 = 뜻"을 보여 주는 시간(초): 기본 + 음절마다. 그 뒤 바로 다시 묻는다
    nextQuestionDelay: 0.5, // 대장: 정답 후 다음 문제까지
    finishDelay: 0.35, // 정답 후 처치 연출까지
    recoverDelay: 0.5, // 오답 후 고블린이 회복하기까지
    phaseBonus: 0.12, // 지역 보스 단계 퀴즈를 맞히면 최대 HP의 12% 추가 피해
  },

  /** 말의 파동: 연속 정답으로 처치하면 둘레의 몬스터가 다친다 (HP 1까지만) */
  chant: {
    need: 4, // 연속 정답 수
    radius: 3, // 닿는 거리(칸)
    hurt: 0.35, // 최대 HP의 35%
    bossHurt: 0.1, // 대장은 10%
    stagger: 0.8, // 맞은 몬스터가 공격을 멈추는 시간(초)
  },

  village: {
    answerGold: 2000, // 마을 사람 질문에 맞게 대답하면 받는 골드
    firstTalkGold: 5000, // 그 질문을 처음 맞혔을 때는 이만큼
    errandGold: 15000, // 심부름을 끝내면 받는 골드
    cafeOrders: 3, // 카페 일손 돕기: 주문 수
    cafeGold: 5000, // 주문 하나를 맞게 건넬 때마다 받는 골드
    errandMats: 3, // 심부름을 끝내면 받는 재료 (깬 스테이지의 재료 중 가장 적게 가진 것)
  },

  daily: {
    goal: 10, // 오늘의 목표: 하루 정답 수
    reward: 20000, // 채우면 받는 골드
    streakBonus: 5000, // 연속으로 채운 날마다 더하는 골드
    maxBonusDays: 6, // 보너스는 이 날수까지 (7일째부터는 같은 금액)
  },

  review: {
    intervals: [1, 3, 7], // 틀린 단어가 부활하는 간격(일)
    dueChance: 0.5, // 부활한 단어가 있으면 이 확률로 그 단어를 먼저 낸다 (한 판에 같은 부활 단어는 한 번 맞히면 끝)
    bonusGold: 1000, // 부활 단어를 맞히면 받는 골드
  },

  stars: { two: 0.8, three: 0.95 }, // 스테이지 별: 클리어 ★, 퀴즈 정답률이 이 이상이면 ★★ · ★★★

  wave: {
    nextDelay: 1.1, // 웨이브를 다 잡고 다음 웨이브까지
    clearDelay: 1.2, // 마지막 웨이브 후 클리어 화면까지
  },

  /** 맵 장치 (world/devices.ts, combat/Hazards.ts). 함정의 박자는 Hazards.ts의 HAZARD */
  device: {
    jarHealChance: 0.35, // 항아리에서 음식 부스러기가 나올 확률 (골드·재료는 안 나옴: 결정 #15)
    jarHeal: 0.04, // 부스러기: 최대 HP의 4%
    bambooHits: 2, // 대나무를 베는 횟수
    chestGold: 12000, // 보물상자 골드 × 스테이지 배율의 제곱근
    chestRetry: 0.5, // 상자 퀴즈를 틀릴 때마다 보상이 이 비율로 (최소 1/4)
    fallHurt: 0.05, // 물에 빠지면 최대 HP의 5% (이것으로는 쓰러지지 않음)
    riverStep: 0.85, // 통나무가 한 칸 흐르는 시간
    enemyHurt: 0.35, // 함정에 맞은 몬스터는 최대 HP의 35% (1까지만, 마무리는 퀴즈)
    bossHurt: 0.12, // 대장
  },

  /** 로그라이트: 판마다 바뀌는 것 (core/WaveRoll.ts, core/RunBonus.ts) */
  /** 말 조각 줍기 (core/PhrasePieces.ts) */
  pieces: {
    gold: 3000, // 완성하면 받는 골드 (× 스테이지 배율)
    maxSyllables: 4,
    maxDist: 5, // 플레이어에게서 몇 걸음 안에 놓나
    gap: 3, // 조각 사이 간격 (칸)
  },
  run: {
    // 웨이브 구성 섞기: 몬스터별 강함 점수. 여기에 없는 몬스터(대장·보스)는 섞지 않고 그대로 나온다
    // M6 몬스터(늑대·스켈레톤·트롤·오우거)는 섞지 않는다: 그 몬스터를 처음 보여 주는 웨이브보다 먼저 나오지 않게, 늑대는 무리로
    enemyCost: { goblin: 1, monkey: 1, dog: 1.5, frog: 1.5, buffalo: 2 } as Partial<Record<string, number>>,
    waveMaxExtra: 1, // 섞은 뒤 몬스터 수는 원래보다 최대 이만큼만 많아짐
    // 판 보너스 (src/data/bonuses.json): 웨이브를 깨면 바닥에 2개, 하나를 주우면 그 판 동안만
    pickupDelay: 0.6, // 마지막 몬스터를 잡고 물건이 떨어지기까지
    struggleWrongRate: 0.25, // 이번 판 오답 비율이 이 이상이면 학습 보조 물건(고요의 종·복습 두루마리)을 꼭 하나
    momentumMax: 0.25, // 기세: 정답마다 쌓이는 공격력의 최대
    reviewChanceBoost: 0.8, // 복습 두루마리: 오답노트 단어가 나올 확률 (평소 quiz.reviewChance)
    // 황금 고블린 (CONFIG.enemies.golden)
    goldenChance: 0.3, // 판마다 나올 확률 (1스테이지를 처음 깬 뒤부터)
    goldenDelay: 1.8, // 웨이브가 시작되고 나타나기까지
    goldenTime: 12, // 이 시간 안에 못 잡으면 도망감
  },

  /** 캐릭터(배우는 말) 고르기를 모두에게 보일까. false면 주소에 ?who를 붙인 사람에게만 */
  course: { open: true as boolean },
  /** 스토리 표시 (결정 #36): 카툰 컷은 꺼 둔다. 그림·대사(ui/cartoonArt.ts, data/story.json)는 그대로 있어서 true로 바꾸면 다시 나온다 */
  story: {
    cartoons: false as boolean,
  },

  camera: {
    viewWidth: 7.6, // 화면 가로에 보이는 칸 수
    offset: { x: 0, y: 12, z: 6.5 },
    lookAhead: 1.7, // 플레이어보다 이만큼 위쪽(앞)을 비춤 (작을수록 플레이어 아래가 D-pad에 덜 가림)
    clampToMap: true, // 맵 끝에 가면 카메라가 멈춤 (맵 밖 빈 바닥이 안 보이게)
    coverTop: 0.2, // 위쪽 HUD가 가리는 화면 비율 → 이 뒤로는 맵 밖이 보여도 됨
    coverBottom: 0.28, // 아래쪽 D-pad가 가리는 화면 비율 → 맨 아래 줄에 서도 플레이어가 D-pad 뒤로 숨지 않음
    followSpeed: 6,
    shakeDecay: 1.4,
  },

  // 무기 종류 (결정 #53). power: 공격력 배수, cooldown: 공격 간격(초), pierce: 바로 뒤의 적에게 가는 피해 비율, breaks: 방패를 뚫나
  weapon: {
    sword: { power: 1, cooldown: 0.36, pierce: 0, breaks: false },
    spear: { power: 0.92, cooldown: 0.36, pierce: 1, breaks: false },
    hammer: { power: 1.65, cooldown: 0.62, pierce: 0, breaks: true },
  },
  feel: {
    knockback: 0.22, // 맞은 고블린이 밀려나는 거리
    hitFlash: 0.12,
    shakeHit: 0, // 일반 타격은 흔들지 않는다 → 흔들림이 "센 한 방" 신호가 되게
    shakeCrit: 0.16,
    shakeHurt: 0.22,
    shakeKill: 0.18,
    shakeBossKill: 0.35,
    shakeBossAttack: 0.2, // 고블린 왕의 공격이 떨어질 때 (빗나가도)
    gameOverDelay: 0.8,
    hitStop: 0.045, // 때린 순간 화면이 아주 잠깐 멈춤 (몬스터·동작만. 플레이어 이동·공격 간격은 그대로)
    hitStopCrit: 0.08,
    hitStopKill: 0.1,
    hitSparks: 6, // 때릴 때 튀는 불꽃 수 (크리티컬은 2배)
    sfxPitchVary: 0.05, // 전투 효과음 높낮이를 칠 때마다 ±5% 바꿈
    // 정답 마무리 일격: 몬스터·동작이 잠깐 느려짐 (플레이어 이동·공격 간격·퀴즈 시간은 그대로)
    slowMoScale: 0.25,
    slowMoTime: 0.45, // 실제 시간 기준
    slowMoBossTime: 0.75, // 대장·고블린 왕
    finisherZoom: 1.14, // 마무리 일격 동안 카메라 확대 배율
    // 쇼크웨이브: 바닥으로 퍼지는 원 띠 (반지름은 칸 수)
    shockwaveTime: 0.5,
    shockwaveBossKill: 2.8,
    shockwaveKingKill: 4.2,
    shockwaveSlam: 2.4, // 고블린 왕 내려찍기
    // 진동(ms). 지원하는 기기만. [진동, 쉼, 진동] 형식
    vibrateHurt: [40],
    vibrateKill: [20],
    vibrateBossKill: [40, 50, 90],
  },

  touch: {
    padDead: 14, // D-pad 한가운데 이 거리(px) 안은 방향 없음
    padSticky: 12, // 대각선에서 손가락이 이만큼(px) 더 넘어가야 방향이 바뀜
    swipeMin: 24, // 이보다 짧게(px) 움직이면 스와이프가 아님
  },

  render: {
    pixelBaseWidth: 200, // 도트 모드: 화면 가로를 약 200픽셀로 그린 뒤 확대
    maxPixelRatio: 2,
  },
} as const;

export type EnemyKind = keyof typeof CONFIG.enemies;

/** 적 한 종류의 능력치 (스테이지 배율을 곱한 뒤의 값도 이 모양) */
export interface EnemyStats {
  pattern: AttackPattern;
  range: number;
  name: string;
  phases: readonly number[];
  hp: number;
  damage: number;
  telegraph: number;
  attackRecover: number;
  moveDuration: number;
  chaseStepDelay: number;
  quizCount: number;
  exp: number;
  gold: number;
  scale: number;
  /** true면 공격하지 않고 도망친다 (황금 고블린) */
  flee?: boolean;
  /** 특별한 행동 (M6). pack: 늑대 무리, shield: 방패 전사, archer: 거리 두는 궁수 */
  ai?: 'pack' | 'shield' | 'archer' | 'regen' | 'ogre' | 'dragon' | 'ram' | 'bat' | 'crab';
  /** 맞은 플레이어가 밀려나는 칸 수 (산염소) */
  push?: number;
  /** 뼈대 애니메이션이 있는 glb 모델 (public/models). 받기 전에는 도형 모양 */
  rig?: string;
  /** 뛰어들기 사이 간격 (늑대), 들이받기 사이 간격 (산염소) */
  leapCooldown?: number;
  /** 울부짖기 간격 (우두머리 늑대) */
  howlEvery?: number;
}
