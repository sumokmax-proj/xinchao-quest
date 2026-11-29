# 에셋 출처와 라이선스

| 파일 | 원본 | 만든 사람 | 라이선스 | 고친 것 |
| --- | --- | --- | --- | --- |
| hero.glb | KayKit Adventurers Character Pack 1.0 — Knight | Kay Lousberg (www.kaylousberg.com) | CC0 1.0 | 애니메이션 7개만 남김(Idle, Walking_A, 1H_Melee_Attack_Slice_Horizontal, 1H_Melee_Attack_Chop, Hit_A, Death_A, Cheer), 양자화 |
| npc-barbarian.glb | 같은 팩 — Barbarian (대장장이) | Kay Lousberg | CC0 1.0 | 애니메이션 3개(Idle, Interact, Cheer), 양자화 |
| npc-mage.glb | 같은 팩 — Mage (훈장님) | Kay Lousberg | CC0 1.0 | 같음 |
| npc-rogue.glb | 같은 팩 — Rogue_Hooded (성문 경비병) | Kay Lousberg | CC0 1.0 | 같음 |

- 원본: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 (LICENSE.txt: "Creative Commons Zero, CC0", 출처 표기는 선택이지만 여기 남긴다)
- 줄이는 방법: `node scripts/optimize-models.mjs <원본 폴더>` (원본 3.6MB → 게임용 0.3~0.46MB)

| 파일 | 원본 | 만든 사람 | 라이선스 | 고친 것 |
| --- | --- | --- | --- | --- |
| nature.glb | KayKit Medieval Hexagon Pack 1.0 — decoration/nature: tree_single_A, tree_single_B, rock_single_A, rock_single_B, rock_single_C | Kay Lousberg | CC0 1.0 | 5개를 한 파일로 합치고 양자화 (30KB) |

- 원본: https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0 (LICENSE.txt: CC0)
- 합치는 방법: `node scripts/optimize-models.mjs <캐릭터 원본 폴더> <지형 소품 원본 폴더>`

| 파일 | 원본 | 만든 사람 | 라이선스 | 고친 것 |
| --- | --- | --- | --- | --- |
| skel-warrior.glb | KayKit Character Pack: Skeletons 1.0 — Skeleton_Warrior + Skeleton_Shield_Large_A(왼손) + Skeleton_Blade(오른손) | Kay Lousberg | CC0 1.0 | 애니메이션 7개만 남김(Idle_Combat, Walking_D_Skeletons, 1H_Melee_Attack_Chop, Block_Hit, Blocking, Hit_A, Spawn_Ground_Skeletons), 무기를 손 뼈에 붙여 한 파일로, 양자화 |
| skel-archer.glb | 같은 팩 — Skeleton_Rogue + Skeleton_Crossbow(오른손) | Kay Lousberg | CC0 1.0 | 애니메이션 7개(Idle_Combat, Walking_D_Skeletons, Walking_Backwards, 2H_Ranged_Aiming, 2H_Ranged_Shoot, Hit_A, Spawn_Ground_Skeletons), 같은 방법 |

- 원본: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 (LICENSE.txt: "Creative Commons Zero, CC0", 출처 표기는 선택이지만 여기 남긴다)
- 줄이는 방법: `node scripts/optimize-skeletons.mjs <원본 폴더>` (원본 4.8MB → 게임용 약 0.57MB)
- 늑대·트롤·오우거·용은 맞는 CC0 모델의 출처를 확인할 수 없어서(다른 사람이 변환해 올린 모음집뿐) 기존 몬스터처럼 도형을 조합해 만든다
