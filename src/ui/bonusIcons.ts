/**
 * 판 보너스의 작은 그림 (위쪽 상태판·상태 화면). 바닥에 놓인 물건(render/pickups.ts)과 같은 모양이라
 * "아까 주운 그것"인 줄 바로 안다. currentColor = 보너스 색. 20×20 칸에 그린다.
 */
const DARK = '#5a3a24';
const PAPER = '#f6ecd0';
const ART: Record<string, string> = {
  // 날개 달린 장화
  swift: `<path d="M8 3h5v8l4 2q1 1 1 3H8z" fill="currentColor"/><path d="M7.5 16H18v2H7.5z" fill="${DARK}"/><path d="M7 4 1 5l3 1-2.5 1.500L5 8l-1.5 2L7 10z" fill="#fff"/>`,
  // 불꽃
  momentum: `<path d="M10 1q1 4 4 6 3 3 3 6a7 6 0 0 1-14 0q0-3 2-5 1 2 2 2 2-4 3-9z" fill="currentColor"/><path d="M10 9q3 3 3 5.500a3 3 0 0 1-6 0Q7 12 10 9z" fill="#ffe07a"/>`,
  // 깃털
  feather: `<path d="M17 2Q7 2 5 9q-1 3 0 6 7 0 10-5 2-4 2-8z" fill="currentColor"/><path d="M3 18 14 5" stroke="#8a6a4a" stroke-width="1.6" fill="none"/>`,
  // 금화 주머니
  purse: `<path d="M7 2h6l-1.5 4Q17 9 17 14q0 4-7 4t-7-4q0-5 5.5-8z" fill="#a8703a"/><path d="M7.5 5.200h5v1.800h-5z" fill="${DARK}"/><circle cx="10" cy="12.5" r="3.3" fill="currentColor"/>`,
  // 종
  bell: `<path d="M10 2q5 1 5 7 0 4 2 6H3q2-2 2-6 0-6 5-7z" fill="currentColor"/><circle cx="10" cy="16.8" r="2" fill="#f5c542"/>`,
  // 두루마리
  scroll: `<path d="M4 4h12v12H4z" fill="${PAPER}"/><path d="M2 2h16v3.500H2zM2 14.500h16V18H2z" fill="currentColor"/><path d="M6 8h8M6 11.500h8" stroke="#7a6a5a" stroke-width="1.4"/>`,
  // 되돌아오는 화살표
  counter: `<path d="M4 14a6.5 6.5 0 1 1 11-1" stroke="currentColor" stroke-width="3.4" fill="none"/><path d="M10.5 11.5 19 12l-5 6.500z" fill="#ffe3ef"/>`,
  // 단검
  opener: `<path d="M18 2 17 7l-7 6-3-3 6-7z" fill="#e8eef4"/><path d="M5 8.5 11.5 15l-1.7 1.7-6.5-6.500z" fill="currentColor"/><path d="m5.5 12.5 2 2L4 18l-2-2z" fill="${DARK}"/>`,
  // 북
  drum: `<path d="M3 8v6q0 4 7 4t7-4V8z" fill="#c23b2e"/><ellipse cx="10" cy="8" rx="7" ry="3" fill="${PAPER}" stroke="currentColor" stroke-width="1.6"/><path d="M3 14q0 4 7 4t7-4" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="m9 7-6-5M11 7l6-5" stroke="#d9a866" stroke-width="1.6"/>`,
};
export const BONUS_ICONS = Object.keys(ART);

/** 모르는 id면 색 점 */
export const bonusIcon = (id: string): string =>
  `<svg class="bicon" viewBox="0 0 20 20" aria-hidden="true">${ART[id] ?? '<circle cx="10" cy="10" r="6" fill="currentColor"/>'}</svg>`;
