/** 도전 배지 그림 (stage-design.md 7절). 얻으면 금색, 아직이면 흐린 윤곽 */
const ICON: Record<string, string> = {
  streak: 'M13 2 5 14h6l-1 8 9-13h-6z',
  treasure: 'M4 10V8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2h-7V9h-2v1zm0 2h7v2h2v-2h7v8H4z',
  swift: 'M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm1 4v5l4 2-1 2-5-3V8zM9 1h6v2H9z',
  crown: 'M3 18h18v3H3zM2 7l5 4 5-8 5 8 5-4-2 9H4z',
  nohit: 'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5zm-1 14-4-4 1.500-1.500L11 13l5-5 1.500 1.500z',
};

export function badgeIcon(id: string, on: boolean): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = 'rbadge' + (on ? ' on' : '');
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[id] ?? ''}"/></svg>`;
  return s;
}
