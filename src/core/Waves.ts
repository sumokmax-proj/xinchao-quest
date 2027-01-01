import type { EnemyKind } from '../config';
import type { FlowWave } from './StageFlow';

/** 웨이브 하나 (src/data/stages.json). zone·at은 어디서 시작하는지 (StageFlow.ts) */
export interface WaveData extends FlowWave {
  label: string;
  enemies: EnemyKind[];
}
