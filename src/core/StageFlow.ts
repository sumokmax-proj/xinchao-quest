/**
 * 구역이 있는 스테이지의 진행 (순수 로직). 웨이브마다 "어느 구역(zone)"인지, "어느 줄을 지나면(at)" 나오는지가 있다.
 * - 같은 구역의 다음 웨이브: 남은 적이 0이 되면 잠깐 뒤 바로 (next)
 * - 다음 구역의 웨이브, at이 있는 매복 웨이브: 문이 열리고(open), 플레이어가 그곳까지 걸어가면 시작 (start)
 * - 마지막 웨이브의 적이 0이 되면 클리어 (clear)
 * zone·at이 없는 웨이브만 있으면 예전의 "웨이브를 다 잡으면 다음 웨이브"와 똑같다.
 */
export interface FlowWave {
  /** 구역 번호 (0 = 시작 구역). 없으면 0 */
  zone?: number;
  /** 플레이어가 이 줄(맵 위쪽일수록 작은 수)까지 올라오면 시작하는 매복 웨이브 */
  at?: number;
}

export type FlowEvent =
  | { kind: 'next'; index: number } // 같은 구역의 다음 웨이브: 잠깐 뒤 내보내고 advance()
  | { kind: 'open'; index: number; zoneDone: boolean } // 걸어가면 다음 웨이브. zoneDone이면 이 구역의 문을 연다
  | { kind: 'start'; index: number } // 걸어 들어왔다: 지금 내보낸다
  | { kind: 'clear' };

const zoneOf = (w: FlowWave): number => w.zone ?? 0;

export class StageFlow {
  index = 0;
  private phase: 'fight' | 'delay' | 'walk' | 'done' = 'fight';

  constructor(private readonly waves: readonly FlowWave[]) {
    if (!waves.length) throw new Error('웨이브가 하나도 없음');
  }

  get total(): number {
    return this.waves.length;
  }

  /** 지금 웨이브의 구역 */
  get zone(): number {
    return zoneOf(this.waves[this.index]);
  }

  /** 걸어가야 다음 일이 일어나는 중인가 (길 안내 화살표) */
  get walking(): boolean {
    return this.phase === 'walk';
  }

  /** 마지막 웨이브까지 이겼나 (결과 화면이 뜨기 전의 짧은 틈 포함) */
  get won(): boolean {
    return this.phase === 'done';
  }

  /** 다음 웨이브가 걸어가서 시작하는 것이면 그 웨이브 (구역이 바뀌거나 at이 있음) */
  private get walkNext(): FlowWave | null {
    const next = this.waves[this.index + 1];
    if (!next) return null;
    return zoneOf(next) !== this.zone || next.at !== undefined ? next : null;
  }

  /** 걸어가야 할 곳: 구역 번호와 줄(at, 없으면 그 구역에 들어서기만 하면 됨). 없으면 null */
  get goal(): { zone: number; at: number | null } | null {
    const n = this.walkNext;
    return n && this.phase !== 'done' ? { zone: zoneOf(n), at: n.at ?? null } : null;
  }

  /** enemiesLeft: 지금 구역에 남은 적 (도망 다니는 황금 고블린 제외) */
  update(enemiesLeft: number, playerZone: number, playerRow: number): FlowEvent | null {
    if (this.phase === 'done' || this.phase === 'delay') return null;
    const next = this.walkNext;
    // 적을 남겨 두고 걸어가도 다음 웨이브는 시작한다 (탐험 구역은 지나칠 수 있음)
    if (next && playerZone >= zoneOf(next) && (next.at === undefined || playerRow <= next.at)) {
      this.index++;
      this.phase = 'fight';
      return { kind: 'start', index: this.index };
    }
    if (this.phase === 'walk' || enemiesLeft > 0) return null;
    if (this.index + 1 >= this.waves.length) {
      this.phase = 'done';
      return { kind: 'clear' };
    }
    if (next) {
      this.phase = 'walk';
      return { kind: 'open', index: this.index + 1, zoneDone: zoneOf(next) !== this.zone };
    }
    this.phase = 'delay';
    return { kind: 'next', index: this.index + 1 };
  }

  /** next로 알려 준 웨이브를 실제로 내보냈을 때 */
  advance(): void {
    this.index++;
    this.phase = 'fight';
  }
}
