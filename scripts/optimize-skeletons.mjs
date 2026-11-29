/**
 * KayKit Skeletons 팩(CC0)을 게임용 스켈레톤 모델로 줄인다 (Claude 자율 개발용 도구, M6).
 * - 쓰는 애니메이션만 남기고, 무기(방패·칼·석궁)를 손 뼈(handslot)에 붙여 한 파일로
 * - 결과: public/models/skel-warrior.glb, public/models/skel-archer.glb
 *
 * 사용: node scripts/optimize-skeletons.mjs <원본 폴더>
 *   원본 폴더에는 Skeleton_Warrior.glb, Skeleton_Rogue.glb와
 *   Assets/gltf의 Skeleton_Shield_Large_A·Skeleton_Blade·Skeleton_Crossbow(.gltf/.bin)와 skeleton_texture.png
 * 원본은 git에 넣지 않는다. 출처·라이선스는 public/models/CREDITS.md
 */
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample, quantize, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2];
if (!SRC) {
  console.error('사용: node scripts/optimize-skeletons.mjs <원본 폴더>');
  process.exit(1);
}

const COMMON = ['Idle_Combat', 'Walking_D_Skeletons', 'Hit_A', 'Spawn_Ground_Skeletons'];
const JOBS = [
  {
    src: 'Skeleton_Warrior.glb',
    out: 'skel-warrior.glb',
    keep: [...COMMON, '1H_Melee_Attack_Chop', 'Block_Hit', 'Blocking'],
    gear: [
      { file: 'Skeleton_Shield_Large_A.gltf', slot: 'handslot.l' },
      { file: 'Skeleton_Blade.gltf', slot: 'handslot.r' },
    ],
  },
  {
    src: 'Skeleton_Rogue.glb',
    out: 'skel-archer.glb',
    keep: [...COMMON, '2H_Ranged_Aiming', '2H_Ranged_Shoot', 'Walking_Backwards'],
    gear: [{ file: 'Skeleton_Crossbow.gltf', slot: 'handslot.r' }],
  },
];

const io = new NodeIO();
for (const job of JOBS) {
  const doc = await io.read(join(SRC, job.src));
  const root = doc.getRoot();
  for (const anim of root.listAnimations()) {
    if (job.keep.includes(anim.getName())) continue;
    anim.listChannels().forEach((c) => c.dispose());
    anim.listSamplers().forEach((s) => s.dispose());
    anim.dispose();
  }
  for (const g of job.gear) {
    const slot = root.listNodes().find((n) => n.getName() === g.slot);
    if (!slot) throw new Error(`${job.src}: ${g.slot} 없음`);
    const src = await io.read(join(SRC, g.file));
    const map = mergeDocuments(doc, src);
    for (const scene of src.getRoot().listScenes()) {
      const merged = map.get(scene);
      for (const child of merged.listChildren()) slot.addChild(child);
      merged.dispose();
    }
  }
  await doc.transform(unpartition(), dedup(), resample(), quantize(), prune());
  const out = join('public', 'models', job.out);
  await io.write(out, doc);
  const kept = doc.getRoot().listAnimations().map((a) => a.getName());
  console.log(`${job.out}: ${Math.round(statSync(out).size / 1024)}KB, 애니메이션 ${kept.join(', ')}`);
}
