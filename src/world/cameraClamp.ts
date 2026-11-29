/**
 * 맵 끝에서 카메라 멈추기 (순수 함수, three 없음).
 * 카메라 중심이 center일 때 화면에 "쓸 수 있게" 보이는 땅은 [center + lo, center + hi].
 * 그 범위가 맵 [mapLo, mapHi] 밖으로 나가려 하면 중심을 맵 안쪽으로 당긴다.
 * 보이는 범위가 맵보다 넓으면 맵 가운데에 맞춘다.
 */
export function clampSpan(center: number, lo: number, hi: number, mapLo: number, mapHi: number): number {
  if (hi - lo >= mapHi - mapLo) return (mapLo + mapHi) / 2 - (lo + hi) / 2;
  return Math.min(Math.max(center, mapLo - lo), mapHi - hi);
}

/**
 * 화면 세로 위치(카메라 평면, 위가 +) → 땅에서 앞뒤(z) 거리 비율.
 * 위에서 비스듬히 내려다보므로 화면 1칸이 땅에서는 |offset| / offset.y 칸만큼 길다. 화면 위쪽 = z가 작은 쪽(먼 쪽)
 */
export function groundPerScreen(offsetY: number, offsetZ: number): number {
  return Math.hypot(offsetY, offsetZ) / offsetY;
}

/**
 * 카메라 중심 기준으로, 가려지지 않은 화면이 보는 땅의 z 범위 [lo, hi].
 * viewH: 화면 세로가 담는 카메라 평면 길이. coverTop/coverBottom: HUD·D-pad가 가리는 화면 비율 (그 뒤로는 맵 밖이 보여도 됨)
 */
export function visibleZSpan(viewH: number, coverTop: number, coverBottom: number, k: number): { lo: number; hi: number } {
  const vTop = viewH / 2 - coverTop * viewH;
  const vBottom = -viewH / 2 + coverBottom * viewH;
  return { lo: -vTop * k, hi: -vBottom * k };
}
