import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { clampSpan, groundPerScreen, visibleZSpan } from '../src/world/cameraClamp';

describe('맵 끝에서 카메라 멈추기', () => {
  it('맵 가운데에서는 그대로 따라감', () => {
    expect(clampSpan(1, -3.8, 3.8, -5.5, 5.5)).toBe(1);
  });
  it('왼쪽·오른쪽 끝에서 멈춤', () => {
    expect(clampSpan(-5, -3.8, 3.8, -5.5, 5.5)).toBeCloseTo(-1.7);
    expect(clampSpan(5, -3.8, 3.8, -5.5, 5.5)).toBeCloseTo(1.7);
  });
  it('보이는 범위가 맵보다 넓으면 맵 가운데', () => {
    expect(clampSpan(3, -6, 6, -5.5, 5.5)).toBe(0);
    // 가운데가 한쪽으로 치우친 범위면 맵 가운데에 범위 가운데를 맞춤
    expect(clampSpan(3, -8, 4, -5.5, 5.5)).toBe(2);
  });
  it('내려다보는 각도: 화면 1칸이 땅에서는 더 길다', () => {
    expect(groundPerScreen(12, 6.5)).toBeCloseTo(Math.hypot(12, 6.5) / 12);
    expect(groundPerScreen(12, 0)).toBe(1);
  });
  it('HUD·D-pad가 가리는 만큼 보이는 땅이 줄어듦, 화면 위쪽 = 먼 쪽(z 작음)', () => {
    const full = visibleZSpan(16, 0, 0, 1);
    expect(full).toEqual({ lo: -8, hi: 8 });
    const cut = visibleZSpan(16, 0.25, 0.25, 1);
    expect(cut.lo).toBeCloseTo(-4);
    expect(cut.hi).toBeCloseTo(4);
  });
  it('세로 폰(390×844)에서 11×17 맵: 맨 위·맨 아래에서 멈추고 가려지지 않은 화면은 맵 안', () => {
    const c = CONFIG.camera;
    const viewH = (c.viewWidth * 844) / 390;
    const s = visibleZSpan(viewH, c.coverTop, c.coverBottom, groundPerScreen(c.offset.y, c.offset.z));
    const top = clampSpan(-8 - c.lookAhead, s.lo, s.hi, -8.5, 8.5);
    expect(top + s.lo).toBeCloseTo(-8.5);
    const bottom = clampSpan(8 - c.lookAhead, s.lo, s.hi, -8.5, 8.5);
    expect(bottom + s.hi).toBeCloseTo(8.5);
  });
});
