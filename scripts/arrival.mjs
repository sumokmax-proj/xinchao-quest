/**
 * 그 스테이지에 처음 도착한 사람의 보통 상태 (sim --campaign 6번으로 잼, 2027-01-01 v0.49).
 * 스테이지 하나만 떼어 점검할 때 쓴다. 장비 없이 시작하면 실제보다 훨씬 어렵게 나온다 (8스테이지 17% ↔ 50%).
 * 가방의 반미 2개까지 넣어야 캠페인과 비슷해진다 (5스테이지 56% → 81%).
 * 밸런스를 크게 바꾸면 다시 재서 고친다. forge: [무기, 갑옷] 강화 단계
 */
const ROWS = [
  { level: 1, gear: [], forge: [0, 0] },
  { level: 4, gear: [], forge: [0, 1] },
  { level: 5, gear: [], forge: [1, 1] },
  { level: 7, gear: ['armor1'], forge: [1, 1] },
  { level: 9, gear: ['armor1', 'sword1'], forge: [1, 2] },
  { level: 11, gear: ['armor1', 'sword1'], forge: [2, 3] },
  { level: 13, gear: ['armor1', 'sword1', 'armor2'], forge: [3, 3] },
  { level: 14, gear: ['armor1', 'sword1', 'armor2', 'sword2'], forge: [3, 3] },
  { level: 16, gear: ['armor1', 'sword1', 'armor2', 'sword2'], forge: [4, 4] },
  { level: 17, gear: ['armor1', 'sword1', 'armor2', 'sword2'], forge: [4, 5] },
];
export const ARRIVAL = ROWS.map((r, i) => ({ ...r, bag: i ? ['banhmi', 'banhmi'] : [] }));
