import type { EnemyKind } from '../config';
import type { FlowWave } from './StageFlow';

/** 웨이브 하나 (src/data/stages.json). zone·at은 어디서 시작하는지 (StageFlow.ts) */
export interface WaveData extends FlowWave {
  label: string;
  enemies: EnemyKind[];
  /** 사냥터: 이 웨이브의 마당 맵 */
  map?: string;
  /** 이 웨이브에서 낼 단어 주제 (없으면 스테이지 전체) */
  topics?: string[];
  /** 첫 몬스터가 정예로 나온다 (단단하고 보상이 큼) */
  elite?: boolean;
  /** 마지막 몬스터가 거대하다 (이번 주의 대장, core/Week.ts) */
  giant?: boolean;
}
