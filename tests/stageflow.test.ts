import { describe, expect, it } from 'vitest';
import { StageFlow } from '../src/core/StageFlow';

describe('웨이브 진행 (구역이 없을 때)', () => {
  it('적이 남아 있으면 아무 일 없음', () => {
    expect(new StageFlow([{}, {}, {}]).update(2, 0, 9)).toBeNull();
  });
  it('다 잡으면 다음 웨이브를 딱 한 번만 알림', () => {
    const f = new StageFlow([{}, {}, {}]);
    expect(f.update(0, 0, 9)).toEqual({ kind: 'next', index: 1 });
    expect(f.update(0, 0, 9)).toBeNull();
    f.advance();
    expect(f.update(3, 0, 9)).toBeNull();
    expect(f.update(0, 0, 9)).toEqual({ kind: 'next', index: 2 });
  });
  it('마지막 웨이브를 다 잡으면 클리어를 한 번만', () => {
    const f = new StageFlow([{}]);
    expect(f.won).toBe(false);
    expect(f.update(0, 0, 9)).toEqual({ kind: 'clear' });
    expect(f.won).toBe(true); // 이때부터는 함정에 다치지 않는다
    expect(f.update(0, 0, 9)).toBeNull();
  });
  it('웨이브가 없으면 에러', () => {
    expect(() => new StageFlow([])).toThrow();
  });
});

describe('구역 진행', () => {
  const waves = [{ zone: 0 }, { zone: 1, at: 20 }, { zone: 1, at: 15 }, { zone: 2 }];
  it('구역을 정리하면 문을 열고, 그 줄까지 걸어가야 다음 웨이브', () => {
    const f = new StageFlow(waves);
    expect(f.goal).toEqual({ zone: 1, at: 20 });
    expect(f.update(0, 0, 30)).toEqual({ kind: 'open', index: 1, zoneDone: true });
    expect(f.walking).toBe(true);
    expect(f.update(0, 1, 24)).toBeNull(); // 구역엔 들어왔지만 줄에 못 미침
    expect(f.update(0, 1, 20)).toEqual({ kind: 'start', index: 1 });
    expect(f.walking).toBe(false);
  });
  it('같은 구역의 매복은 문을 열지 않는다', () => {
    const f = new StageFlow(waves);
    f.update(0, 0, 30);
    f.update(0, 1, 20);
    expect(f.update(0, 1, 19)).toEqual({ kind: 'open', index: 2, zoneDone: false });
    expect(f.update(0, 1, 15)).toEqual({ kind: 'start', index: 2 });
  });
  it('적을 남겨 두고 걸어가도 다음 웨이브가 시작되고, 클리어는 모두 잡아야', () => {
    const f = new StageFlow(waves);
    f.update(0, 0, 30);
    f.update(0, 1, 20);
    expect(f.update(2, 1, 15)).toEqual({ kind: 'start', index: 2 });
    expect(f.update(4, 2, 10)).toEqual({ kind: 'start', index: 3 });
    expect(f.update(1, 2, 10)).toBeNull();
    expect(f.update(0, 2, 10)).toEqual({ kind: 'clear' });
  });
});
