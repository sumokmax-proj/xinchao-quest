import * as THREE from 'three';
import { CONFIG, type EnemyKind, type EnemyStats } from '../config';
import { faceAngle } from '../combat/BumpAttack';
import { attackCells, canPounce, canShoot, escapeSteps, fairAttack, advanceTelegraph, sealsPlayer, telegraphDone, trimAtOccupied, telegraphHits, telegraphProgress, telegraphTime, type AttackPattern, type TelegraphState } from '../combat/Telegraph';
import { easeInOut, easeOut, lerpAngle } from '../core/math';
import { rand, type Rng } from '../core/random';
import { makeTelegraphMesh } from '../render/Effects';
import { disposeObject, type GoblinModel } from '../render/models';
import { makeMonster } from '../render/monsters';
import { sfx } from '../audio/Sfx';
import { HpLabel } from '../ui/Labels';
import type { Cell, Grid, Step } from '../world/Grid';
import { chooseFleeStep, chooseGoblinStep, isAdjacent } from './goblinBrain';
import { firstStepTo, holdDistanceStep } from './monsterBrain';
import { lineUpStep, retreatStep, shieldBlocks, stepToward, warriorDecision } from './skeletonBrain';
import { chargeEnd, ogreChoice, regenHit, regenTick, type RegenState } from './bruteBrain';
import { breathCells, chooseDragonAttack, dragonOrder, gustCells, meteorCells, newestMove, tailCells } from './dragonBrain';
import { loadRigged, type RiggedModel } from '../render/Rigged';
import { manhattan } from '../world/Grid';

export type GoblinState = 'idle' | 'dazed' | 'dead';

export interface GoblinContext {
  running: boolean;
  player: Cell;
  playerHp: number;
  isFree: (c: number, r: number, self: Goblin) => boolean;
  onHitPlayer: (damage: number) => void;
  /** 예고가 끝나 공격이 떨어진 순간 (빗나가도). 쇼크웨이브 같은 연출용 */
  onStrike: (self: Goblin, pattern: AttackPattern, cells: Cell[]) => void;
  /** 예고가 시작될 때 빨간 칸에 있던 플레이어가 피했을 때 (판 보너스 "날쌘 발") */
  onDodge?: () => void;
  /** 늑대 무리: 이 늑대가 맡은 포위 자리 (없으면 null) */
  packSlot?: (self: Goblin) => Cell | null;
  /** 우두머리 늑대가 울부짖음을 마친 순간 */
  onHowl?: (self: Goblin) => void;
  /** 용의 날개 바람에 맞음: 바람 방향으로 n칸 밀려남 */
  onPush?: (dir: Step, n: number) => void;
  /** 트롤이 재생한 순간 (초록 숫자) */
  onRegen?: (self: Goblin, healed: number) => void;
  /** 지금 이미 빨간 칸들 (함정 + self가 아닌 다른 몬스터). 이것까지 합쳐 피할 칸이 남을 때만 공격한다 */
  otherRed?: (self: Goblin) => readonly Cell[];
  /** 퀴즈 중: 플레이어가 움직일 수 없으니 공격은 떨어지지 않고 기다린다 */
  quizzing?: boolean;
  nowMs: number;
}

/** 발밑 고리: 보통 몬스터와 다르다는 표시. 빨간 예고와 헷갈리지 않는 색으로 */
function makeAura(look: 'ghost' | 'elite'): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.5, 24),
    new THREE.MeshBasicMaterial({ color: look === 'ghost' ? '#8fe8ff' : '#ffd45e', transparent: true, opacity: 0.85, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  return ring;
}

export class Goblin {
  readonly boss: boolean;
  readonly stats: EnemyStats;
  readonly model: GoblinModel;
  readonly hpLabel: HpLabel;
  x: number;
  z: number;
  private fromX: number;
  private fromZ: number;
  private moveT = 1;
  hp: number;
  readonly maxHp: number;
  /** 처치까지 남은 퀴즈 수 */
  need: number;
  /** 지역 보스: 지나간 HP 단계 수 */
  phasesDone = 0;
  state: GoblinState = 'idle';
  moveCooldown: number;
  attackCooldown: number;
  private tele: { pattern: AttackPattern; state: TelegraphState; meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[]; aimed: boolean } | null = null;
  private slamNext = false; // 고블린 왕: 휘두르기와 내려찍기를 번갈아
  private leapCd = 0; // 늑대: 다음 뛰어들기까지
  private howlCd = 0; // 우두머리 늑대: 다음 울부짖기까지
  private howlT = 0; // 울부짖는 중 (남은 시간)
  /** 울부짖음으로 빨라진 남은 시간 */
  hasteT = 0;
  /** 바라보는 방향 (스켈레톤 전사의 방패 방향) */
  facing: Step = { dc: 0, dr: 1 };
  private turnT = 0; // 전사: 돌아서는 중 (남은 시간)
  private blockT = 0; // 방패에 막은 직후 (보여 주기·점검용)
  private retreatT = 0; // 궁수: 물러나는 중
  private rig: RiggedModel | null = null;
  private rigLock = 0; // 한 번만 재생하는 동작(맞음·막음·등장)이 끝날 때까지
  private shieldArc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
  private regen: RegenState = { sinceHit: 0, acc: 0 }; // 트롤
  private regenShowT = 0; // 트롤: 방금 재생함 (보여 주기·점검용)
  private stuckT = 0; // 오우거: 몽둥이가 박혀 멈춤
  private diveAt: Cell | null = null; // 박쥐: 급강하로 내려앉을 칸
  private chargeCd = 2; // 오우거: 다음 돌진까지
  private dashMove = 0; // 돌진 중에는 한 칸 이동 시간이 짧다
  private dragonTurn = 0; // 용: 몇 번째 공격인지 (공격을 돌아가며 고름)
  private dragonShown = 0; // 용: 새 공격을 이미 보여 준 단계
  private ctx: GoblinContext | null = null; // 이번 프레임의 상황 (예고를 시작할 때 "피할 칸" 검사용)
  private flashT = 0;
  private knockX = 0;
  private knockZ = 0;
  private lungeT = 1;
  private squashT = 0; // 맞았을 때 찌그러짐
  private deathT = 0;
  private spawnT = 0;
  private face: number | undefined;
  private readonly wanderDelay: number;
  gone = false;

  constructor(
    readonly kind: EnemyKind,
    public c: number,
    public r: number,
    private grid: Grid,
    private scene: THREE.Scene,
    private rng: Rng,
    stats: EnemyStats = CONFIG.enemies[kind],
    /** ghost: 약점 단어 유령 (푸른빛) / elite: 심화의 정예 (금색 고리) */
    readonly look: 'ghost' | 'elite' | null = null,
  ) {
    this.stats = stats;
    this.boss = stats.quizCount > 1;
    this.hp = this.maxHp = this.stats.hp;
    this.need = this.stats.quizCount;
    const ai = CONFIG.goblinAi;
    this.moveCooldown = rand(rng, ai.firstMoveMin, ai.firstMoveMax);
    this.attackCooldown = ai.firstAttackDelay;
    this.wanderDelay = rand(rng, ai.wanderMin, ai.wanderMax);
    this.leapCd = this.stats.leapCooldown ? rand(rng, 1, this.stats.leapCooldown) : 0;
    this.howlCd = this.stats.howlEvery ? this.stats.howlEvery * 0.5 : 0;
    this.x = this.fromX = grid.worldX(c);
    this.z = this.fromZ = grid.worldZ(r);
    this.model = makeMonster(kind);
    this.model.group.position.set(this.x, 0, this.z);
    this.model.group.scale.setScalar(0.01);
    scene.add(this.model.group);
    if (look === 'ghost') for (const m of this.model.mats) m.color.lerp(new THREE.Color('#9fe8ff'), 0.75);
    if (look) this.model.group.add(makeAura(look));
    this.hpLabel = new HpLabel(this.boss);
    // 방패 전사: 앞쪽 바닥에 파란 반원 = "이쪽은 막힌다" (몸과 함께 돈다)
    if (this.stats.ai === 'shield') {
      const arc = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.5, 16, 1, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
      );
      arc.rotation.x = Math.PI / 2; // 반원이 앞(+z)으로
      arc.position.set(0, 0.04, 0.12);
      this.shieldArc = arc;
      this.model.group.add(arc);
    }
    if (this.stats.rig) {
      void loadRigged(this.stats.rig, { height: CONFIG.skeleton.rigHeight }).then((rig) => {
        if (rig && !this.gone) this.attachRig(rig);
      });
    }
  }

  /** glb 모델이 오면 도형 모양 대신 쓴다 (맞으면 번쩍이는 재질도 넘겨받음) */
  private attachRig(rig: RiggedModel): void {
    this.rig = rig;
    for (const child of this.model.group.children) if (child !== this.model.stars && child !== this.shieldArc) child.visible = false;
    this.model.group.add(rig.root);
    this.model.mats.push(...rig.mats);
    if (this.spawnT < 1 && rig.has('Spawn_Ground_Skeletons')) {
      rig.play('Spawn_Ground_Skeletons', { once: true, seconds: 0.9, fade: 0 });
      this.rigLock = 0.9;
    } else rig.play('Idle_Combat', { fade: 0 });
  }

  /** 스켈레톤 전사: 이 칸에서 때리면 방패에 막히나 */
  blocks(attacker: Cell): boolean {
    return this.stats.ai === 'shield' && this.state === 'idle' && shieldBlocks({ c: this.c, r: this.r }, this.facing, attacker);
  }

  /** 방패에 막힘: 방패를 들어 올리는 동작 */
  blocked(): void {
    this.blockT = 0.4;
    this.squashT = 0;
    if (this.rig?.has('Block_Hit')) {
      this.rig.play('Block_Hit', { once: true, seconds: 0.4, fade: 0.04, restart: true });
      this.rigLock = 0.4;
    }
  }

  /** 빨간 예고 중인 칸들 (없으면 빈 배열). 자동 플레이 점검용 */
  get telegraphCells(): Cell[] {
    return this.tele ? this.tele.state.cells.map((c) => ({ ...c })) : [];
  }

  /** 지금 하고 있는 특별한 행동 (자동 플레이 점검용): 울부짖기, 빨라짐 ... 없으면 null */
  get act(): string | null {
    if (this.state !== 'idle') return null;
    if (this.stats.ai === 'dragon' && this.tele) return this.tele.pattern; // 용: 지금 쓰는 공격
    if (this.blockT > 0) return 'block';
    if (this.stuckT > 0) return 'stuck';
    if (this.regenShowT > 0) return 'regen';
    if (this.turnT > 0) return 'turn';
    if (this.retreatT > 0) return 'retreat';
    if (this.howlT > 0) return 'howl';
    if (this.hasteT > 0) return 'fast';
    return null;
  }

  get dazed(): boolean {
    return this.state === 'dazed';
  }
  get alive(): boolean {
    return this.state !== 'dead';
  }

  /** 맞았을 때: 하얗게 번쩍, 맞은 방향으로 살짝 밀림, 찌그러짐 (연출 스위치로 하나씩 끌 수 있음) */
  takeHit(dir: Step, fx = { flash: true, knockback: true, squash: true }): void {
    if (fx.flash) this.flashT = CONFIG.feel.hitFlash;
    this.regen = regenHit(this.regen);
    if (this.rig?.has('Hit_A') && this.blockT <= 0) {
      this.rig.play('Hit_A', { once: true, seconds: 0.3, fade: 0.04, restart: true });
      this.rigLock = 0.3;
    }
    if (fx.squash) this.squashT = 0.18;
    const knock = fx.knockback ? CONFIG.feel.knockback : 0;
    this.knockX = dir.dc * knock;
    this.knockZ = dir.dr * knock;
  }

  /** 말의 파동에 맞음: 준비하던 공격이 끊기고 잠깐 멈칫 (대장은 끊기지 않음) */
  stagger(seconds: number): void {
    if (this.boss || this.state !== 'idle') return;
    this.clearTelegraph();
    this.attackCooldown = Math.max(this.attackCooldown, seconds);
  }

  /** 우두머리의 울부짖음: 잠깐 빨라짐 (빨간 예고 시간은 그대로) */
  haste(seconds: number): void {
    this.hasteT = Math.max(this.hasteT, seconds);
  }

  /** HP 0 → 빈사 (퀴즈 시작) */
  daze(): void {
    this.state = 'dazed';
    this.howlT = 0;
    this.hasteT = 0;
    this.stuckT = 0;
    this.clearTelegraph();
  }

  /** 오답 → HP 회복 후 다시 움직임 */
  recover(hp: number, need: number): void {
    this.hp = hp;
    this.need = need;
    this.state = 'idle';
    this.moveCooldown = CONFIG.goblinAi.resumeMoveDelay;
    this.attackCooldown = CONFIG.goblinAi.resumeAttackDelay;
  }

  kill(): void {
    this.state = 'dead';
    this.deathT = 0;
  }

  clearTelegraph(): void {
    if (!this.tele) return;
    for (const m of this.tele.meshes) {
      this.scene.remove(m);
      m.material.dispose();
    }
    this.tele = null;
  }

  dispose(): void {
    this.clearTelegraph();
    this.scene.remove(this.model.group);
    disposeObject(this.model.group);
    this.hpLabel.remove();
  }

  /**
   * dt: 몬스터의 판단·빨간 예고에 쓰는 시간 (슬로 모션 때만 느려짐).
   * animDt: 보이는 동작에 쓰는 시간 (히트스톱 동안 거의 멈춤 → 예고 시간은 늘지 않는다). core/TimeFx.ts
   */
  update(dt: number, animDt: number, ctx: GoblinContext): void {
    this.ctx = ctx;
    const grp = this.model.group;
    const baseScale = this.stats.scale;
    if (this.rig) {
      this.rig.update(animDt);
      this.pickRigAnim(animDt);
    }
    if (this.blockT > 0) this.blockT -= animDt;
    if (this.shieldArc) {
      this.shieldArc.visible = this.state === 'idle';
      this.shieldArc.material.opacity = this.blockT > 0 ? 1 : this.turnT > 0 ? 0.35 + Math.sin(ctx.nowMs / 50) * 0.2 : 0.6;
    }
    if (this.retreatT > 0) this.retreatT -= animDt;
    if (this.regenShowT > 0) this.regenShowT -= animDt;
    if (this.spawnT < 1) this.spawnT = Math.min(1, this.spawnT + animDt * 3);
    if (this.state === 'dead') {
      // 쓰러짐: 앞의 절반은 뒤로 벌러덩, 뒤의 절반은 작아지며 사라짐
      this.deathT += animDt * 1.8;
      const fall = Math.min(1, this.deathT * 2);
      grp.rotation.x = -easeOut(fall) * 1.4;
      grp.position.y = Math.sin(fall * Math.PI) * 0.25;
      grp.scale.setScalar(Math.max(0.001, baseScale * (this.deathT < 0.5 ? 1 : 1 - (this.deathT - 0.5) * 2)));
      if (this.deathT >= 1) {
        this.dispose();
        this.gone = true;
      }
      return;
    }
    if (this.flashT > 0) {
      this.flashT -= animDt;
      const k = Math.max(0, this.flashT) * 6;
      this.model.mats.forEach((m) => m.emissive.setRGB(k, k, k));
    } else this.model.mats.forEach((m) => m.emissive.setRGB(0, 0, 0));
    this.knockX *= Math.pow(0.0005, animDt);
    this.knockZ *= Math.pow(0.0005, animDt);

    if (this.moveT < 1) this.moveT = Math.min(1, this.moveT + animDt / (this.dashMove || this.stats.moveDuration));
    if (this.moveT >= 1) this.dashMove = 0;
    const e = easeInOut(this.moveT);
    this.x = this.fromX + (this.grid.worldX(this.c) - this.fromX) * e;
    this.z = this.fromZ + (this.grid.worldZ(this.r) - this.fromZ) * e;
    let lx = 0;
    let lz = 0;
    if (this.lungeT < 1 && this.face !== undefined) {
      this.lungeT += animDt * 4;
      const s = Math.sin(Math.min(1, this.lungeT) * Math.PI) * 0.3;
      lx = Math.sin(this.face) * s;
      lz = Math.cos(this.face) * s;
    }
    // 공격 준비 동작: 빨간 예고가 차오르는 만큼 몸을 뒤로 젖히고 무기를 치켜든다 (예고와 같은 박자)
    const windup = this.tele ? easeInOut(Math.min(1, telegraphProgress(this.tele.state))) : 0;
    if (windup > 0 && this.face !== undefined) {
      lx -= Math.sin(this.face) * 0.12 * windup;
      lz -= Math.cos(this.face) * 0.12 * windup;
    }
    // 용: 불덩이 비를 부를 때 날아오름
    const fly = this.tele?.pattern === 'meteor' ? Math.sin(Math.min(1, telegraphProgress(this.tele.state)) * Math.PI) * 1.4 : 0;
    grp.position.set(this.x + this.knockX + lx, (this.moveT < 1 ? Math.sin(this.moveT * Math.PI) * 0.07 : 0) + fly, this.z + this.knockZ + lz);
    // 큰 몬스터(고블린 왕·오우거·용)가 뒤(위쪽 화면)의 플레이어를 가리면 반투명 → 플레이어와 빨간 칸이 늘 보이게
    if (baseScale >= 1.4) {
      const behind = ctx.player.r < this.r && this.r - ctx.player.r <= 2 && Math.abs(ctx.player.c - this.c) <= 1;
      const want = behind || fly > 0.3 ? 0.4 : 1;
      if (this.model.mats[0] && Math.abs(this.model.mats[0].opacity - want) > 0.01) {
        const k = Math.min(1, animDt * 10);
        for (const m of this.model.mats) {
          m.transparent = true;
          m.opacity += (want - m.opacity) * k;
          m.depthWrite = m.opacity > 0.95;
          if (want === 1 && m.opacity > 0.99) {
            m.opacity = 1;
            m.transparent = false; // 다 돌아오면 불투명 그리기로 (투명 순서 문제 방지)
          }
        }
      }
    }
    if (this.model.glow) {
      // 불 숨결 준비: 예고가 차오르는 만큼 입 불빛이 커짐 (빨간 칸을 가리지 않게 입 안에만)
      const charging = this.tele && (this.tele.pattern === 'breath' || this.tele.pattern === 'meteor');
      this.model.glow.visible = !!charging;
      if (charging) this.model.glow.scale.setScalar(0.4 + windup * 1.4 + Math.sin(ctx.nowMs / 40) * 0.08);
    }
    if (this.model.wings) {
      const flap = Math.sin(ctx.nowMs / (fly > 0 ? 70 : 240)) * (fly > 0 ? 0.6 : 0.18);
      const [l, r] = this.model.wings.children;
      if (l) l.rotation.z = flap;
      if (r) r.rotation.z = -flap;
    }
    if (this.face !== undefined) grp.rotation.y = lerpAngle(grp.rotation.y, this.face, Math.min(1, animDt * 14));
    // 울부짖기: 머리(club)를 하늘로 치켜듦
    if (this.howlT > 0) this.model.club.rotation.x = -0.9;
    else if (this.stuckT > 0) this.model.club.rotation.x = 2.1 + Math.sin(ctx.nowMs / 40) * 0.05; // 땅에 박힌 몽둥이를 빼려고 낑낑
    else this.model.club.rotation.x = this.lungeT < 1 ? 0.5 + Math.sin(Math.min(1, this.lungeT) * Math.PI) * 1.6 : 0.5 - 1.3 * windup;
    // 크기: 등장 → 숨쉬기 / 맞으면 찌그러짐 / 준비 동작 때 웅크림
    if (this.squashT > 0) this.squashT -= animDt;
    const sq = Math.max(0, this.squashT) / 0.18;
    const breathe = this.moveT >= 1 ? Math.sin(ctx.nowMs / 260 + this.c) * 0.025 : 0;
    const s0 = baseScale * easeOut(this.spawnT);
    grp.scale.set(s0 * (1 + 0.15 * sq), s0 * (1 - 0.22 * sq + breathe - 0.08 * windup), s0 * (1 + 0.15 * sq));

    if (this.state === 'dazed') {
      grp.rotation.z = Math.sin(ctx.nowMs / 120) * 0.14;
      this.model.stars.visible = true;
      this.model.stars.rotation.y += animDt * 5;
      return;
    }
    // 걸을 때 뒤뚱뒤뚱
    grp.rotation.z = this.moveT < 1 ? Math.sin(this.moveT * Math.PI * 2) * 0.12 : 0;
    this.model.stars.visible = false;
    if (this.model.eyes) this.model.eyes.color.set(this.hasteT > 0 ? '#ff3b2f' : this.model.eyeColor ?? '#ffe06b');
    if (!ctx.running) return;

    // 울부짖음으로 빨라지면 걸음·공격 간격만 빨라진다 (예고 시간은 아래에서 dt 그대로)
    const ai = CONFIG.pack;
    const fast = this.hasteT > 0 ? dt * ai.hasteSpeed : dt;
    if (this.hasteT > 0) this.hasteT -= dt;
    this.moveCooldown -= fast;
    this.attackCooldown -= fast;
    if (this.leapCd > 0) this.leapCd -= fast;
    if (this.chargeCd > 0) this.chargeCd -= dt;
    // 트롤: 잠깐 안 맞으면 HP가 차오름
    if (this.stats.ai === 'regen') {
      const b = CONFIG.brute;
      const r = regenTick(this.hp, this.maxHp, this.regen, dt, b.regenDelay, b.regenRate);
      this.regen = r.state;
      if (r.healed > 0) {
        this.hp = r.hp;
        this.regenShowT = 0.5;
        ctx.onRegen?.(this, r.healed);
      }
    }
    // 오우거: 몽둥이가 박혀 멈춤
    if (this.stuckT > 0) {
      this.stuckT -= dt;
      return;
    }

    // 빨간 예고 진행 중
    if (this.tele) {
      const t = this.tele.state;
      t.elapsed = advanceTelegraph(t.elapsed, dt, t.duration, !!ctx.quizzing, CONFIG.quiz.strikeGrace);
      const op = 0.18 + 0.5 * telegraphProgress(t) + Math.sin(t.elapsed * 30) * 0.08;
      for (const m of this.tele.meshes) m.material.opacity = op;
      if (telegraphDone(t)) {
        this.lungeT = 0;
        const pattern = this.tele.pattern;
        const mul = this.stats.ai === 'dragon' ? (CONFIG.dragon.damageMul[pattern] ?? 1) : 1;
        if (telegraphHits(t, ctx.player, ctx.playerHp)) {
          ctx.onHitPlayer(Math.round(this.stats.damage * mul));
          if (pattern === 'gust') ctx.onPush?.(this.facing, CONFIG.dragon.push);
          if (this.stats.push) ctx.onPush?.({ dc: Math.sign(t.cells[0].c - this.c), dr: Math.sign(t.cells[0].r - this.r) }, this.stats.push);
        } else if (this.tele.aimed && ctx.playerHp > 0) ctx.onDodge?.();
        ctx.onStrike(this, pattern, t.cells);
        // 뛰어들기 착지 칸 = 늑대와 노린 칸 사이 (빨간 칸 목록의 순서에 기대지 않음)
        const landing = pattern === 'cross' ? this.diveAt : pattern === 'pounce' && t.cells.length ? { c: this.c + Math.sign(t.cells[t.cells.length - 1].c - this.c), r: this.r + Math.sign(t.cells[t.cells.length - 1].r - this.r) } : null;
        if (pattern === 'smash3') this.stuckT = CONFIG.brute.stuckTime;
        if (pattern === 'cross') this.stuckT = CONFIG.brute.batRest;
        if (pattern === 'charge') {
          const dir = { dc: Math.sign(t.cells[0].c - this.c), dr: Math.sign(t.cells[0].r - this.r) };
          const end = chargeEnd({ c: this.c, r: this.r }, dir, this.stats.range, (c, r) => ctx.isFree(c, r, this));
          const n = Math.abs(end.c - this.c) + Math.abs(end.r - this.r);
          if (n > 0) {
            this.walk({ dc: end.c - this.c, dr: end.r - this.r });
            this.facing = dir;
            this.face = faceAngle(dir.dc, dir.dr);
            this.dashMove = CONFIG.brute.chargeMove * n;
          }
        }
        if (this.rig && this.stats.ai === 'archer') {
          this.rig.play('2H_Ranged_Shoot', { once: true, seconds: 0.35, fade: 0.04, restart: true });
          this.rigLock = 0.35;
        }
        this.clearTelegraph();
        this.attackCooldown = this.stats.attackRecover;
        // 뛰어들기: 사이 칸으로 착지 (그 칸에 플레이어가 들어왔으면 제자리)
        if (landing && ctx.isFree(landing.c, landing.r, this)) {
          this.tryWalk({ dc: landing.c - this.c, dr: landing.r - this.r }, ctx);
          this.moveT = 0.35;
        }
      }
      return;
    }
    // 우두머리 늑대: 울부짖는 중
    if (this.howlT > 0) {
      this.howlT -= dt;
      if (this.howlT <= 0) ctx.onHowl?.(this);
      return;
    }
    if (this.moveT < 1) return;

    const me = { c: this.c, r: this.r };
    if (this.stats.ai === 'dragon') {
      this.dragonThink(me, ctx);
      return;
    }
    // 황금 고블린: 공격하지 않고 도망친다
    if (this.stats.flee) {
      if (this.moveCooldown > 0) return;
      const { step, cooldown } = chooseFleeStep(me, ctx.player, this.stats.chaseStepDelay, (c, r) => ctx.isFree(c, r, this), this.rng);
      this.moveCooldown = cooldown;
      if (step) this.tryWalk(step, ctx);
      return;
    }
    if (this.stats.howlEvery && ctx.playerHp > 0) {
      this.howlCd -= fast;
      if (this.howlCd <= 0 && manhattan(me, ctx.player) <= ai.howlRange) {
        this.howlCd = this.stats.howlEvery;
        this.howlT = ai.howlTime;
        sfx.howl();
        return;
      }
    }
    // 스켈레톤 전사: 플레이어를 보고 있을 때만 공격. 옆·뒤에 있으면 turnTime 동안 돌아섬 (그동안 방패는 원래 방향)
    if (this.stats.ai === 'shield') {
      const dec = warriorDecision(this.facing, me, ctx.player);
      if (dec === 'turn') {
        if (this.turnT <= 0) this.turnT = CONFIG.skeleton.turnTime;
        this.turnT -= dt;
        if (this.turnT <= 0) {
          this.turnT = 0;
          this.facing = stepToward(me, ctx.player) ?? this.facing;
          this.face = faceAngle(this.facing.dc, this.facing.dr);
          this.attackCooldown = Math.max(this.attackCooldown, CONFIG.skeleton.afterTurn);
        }
        return;
      }
      this.turnT = 0;
    }
    // 스켈레톤 궁수: 가까우면 물러난다 (플레이어보다 느림)
    if (this.stats.ai === 'archer' && this.moveCooldown <= 0) {
      const free = (c: number, r: number) => ctx.isFree(c, r, this);
      const back = retreatStep(me, ctx.player, CONFIG.skeleton.keepDistance, free);
      if (back) {
        const face = this.face;
        this.tryWalk(back, ctx);
        this.face = face; // 뒷걸음질: 플레이어를 본 채로
        this.retreatT = this.stats.moveDuration + 0.1;
        this.moveCooldown = this.stats.chaseStepDelay + rand(this.rng, 0, CONFIG.goblinAi.chaseStepJitter);
        return;
      }
    }
    if (this.stats.pattern === 'ranged' && canShoot(me, ctx.player, this.stats.range, (c, r) => this.grid.isBlocked(c, r))) {
      this.face = faceAngle(Math.sign(ctx.player.c - this.c), Math.sign(ctx.player.r - this.r));
      if (this.attackCooldown <= 0 && ctx.playerHp > 0) this.startTelegraph(ctx.player);
      return;
    }
    // 궁수: 사거리 근처면 같은 줄로 비켜 선다
    if (this.stats.ai === 'archer' && this.moveCooldown <= 0 && manhattan(me, ctx.player) <= this.stats.range + 1) {
      const side = lineUpStep(me, ctx.player, (c, r) => ctx.isFree(c, r, this));
      if (side) {
        this.tryWalk(side, ctx);
        this.moveCooldown = this.stats.chaseStepDelay + rand(this.rng, 0, CONFIG.goblinAi.chaseStepJitter);
        return;
      }
    }
    // 박쥐: 가까우면 십자로 급강하, 아니면 두 칸 거리를 맴돈다
    if (this.stats.ai === 'bat') {
      const free = (c: number, r: number) => ctx.isFree(c, r, this);
      const dist = manhattan(me, ctx.player);
      if (this.attackCooldown <= 0 && ctx.playerHp > 0 && dist <= this.stats.range) {
        this.diveAt = { ...ctx.player };
        this.startTelegraph(ctx.player);
        return;
      }
      if (dist <= CONFIG.goblinAi.chaseRange) {
        if (this.moveCooldown > 0) return;
        const step = holdDistanceStep(me, ctx.player, 2, free);
        this.moveCooldown = this.stats.chaseStepDelay + rand(this.rng, 0, CONFIG.goblinAi.chaseStepJitter);
        if (step) this.tryWalk(step, ctx);
        return;
      }
    }
    // 게: 같은 줄이면 양옆을 집고, 위아래에 있으면 옆걸음으로 비킨다
    if (this.stats.ai === 'crab' && ctx.playerHp > 0) {
      const dc = Math.abs(me.c - ctx.player.c);
      if (me.r === ctx.player.r && dc <= this.stats.range) {
        if (this.attackCooldown <= 0) this.startTelegraph(ctx.player);
        return;
      }
      if (isAdjacent(me, ctx.player)) {
        if (this.moveCooldown > 0) return;
        const sides = [-1, 1].filter((s) => ctx.isFree(me.c + s, me.r, this));
        this.moveCooldown = this.stats.chaseStepDelay * 2;
        if (sides.length) this.tryWalk({ dc: sides[Math.floor(this.rng() * sides.length)], dr: 0 }, ctx);
        return;
      }
    }
    if ((this.stats.ai === 'ogre' || this.stats.ai === 'ram') && ctx.playerHp > 0 && this.attackCooldown <= 0) {
      const choice = ogreChoice(me, ctx.player, this.chargeCd <= 0, this.stats.range, (c, r) => ctx.isFree(c, r, this));
      if (choice === 'charge') {
        if (this.startTelegraph(ctx.player, 'charge')) {
          this.chargeCd = this.stats.leapCooldown ?? CONFIG.brute.chargeCooldown;
          return;
        }
      }
    }
    if (isAdjacent(me, ctx.player)) {
      this.face = faceAngle(ctx.player.c - this.c, ctx.player.r - this.r);
      if (this.attackCooldown <= 0 && ctx.playerHp > 0) this.startTelegraph(ctx.player);
      return;
    }
    if (this.stats.ai === 'pack') {
      const free = (c: number, r: number) => ctx.isFree(c, r, this);
      // 두 칸 떨어진 일직선이면 뛰어들기 (사이 칸 + 플레이어 칸 예고)
      if (this.leapCd <= 0 && this.attackCooldown <= 0 && ctx.playerHp > 0 && canPounce(me, ctx.player, free)) {
        if (this.startTelegraph(ctx.player, 'pounce')) {
          this.leapCd = this.stats.leapCooldown ?? 4;
          return;
        }
      }
      if (this.moveCooldown > 0) return;
      const near = manhattan(me, ctx.player) <= CONFIG.goblinAi.chaseRange;
      if (near) {
        const slot = ctx.packSlot?.(this) ?? null;
        const step = slot ? firstStepTo(me, slot, CONFIG.goblinAi.pathSearchDepth, free) : holdDistanceStep(me, ctx.player, ai.holdDistance, free);
        this.moveCooldown = this.stats.chaseStepDelay + rand(this.rng, 0, CONFIG.goblinAi.chaseStepJitter * 0.5);
        if (step) this.tryWalk(step, ctx);
        return;
      }
    }
    if (this.moveCooldown > 0) return;
    const { step, cooldown } = chooseGoblinStep(me, ctx.player, this.kind, this.wanderDelay, (c, r) => ctx.isFree(c, r, this), this.rng);
    this.moveCooldown = cooldown;
    if (step) this.tryWalk(step, ctx);
  }

  /** 한 걸음. 빨간 칸 안의 플레이어가 나갈 마지막 길이면 걷지 않고 기다린다 */
  private tryWalk(step: Step, ctx: GoblinContext): void {
    const open = (c: number, r: number) => (c === ctx.player.c && r === ctx.player.r) || ctx.isFree(c, r, this);
    const red = [...(ctx.otherRed?.(this) ?? []), ...this.telegraphCells];
    if (!sealsPlayer({ c: this.c + step.dc, r: this.r + step.dr }, red, ctx.player, open)) this.walk(step);
  }

  private walk(step: Step): void {
    this.fromX = this.x;
    this.fromZ = this.z;
    this.c += step.dc;
    this.r += step.dr;
    this.moveT = 0;
    this.face = faceAngle(step.dc, step.dr);
    this.facing = { dc: step.dc, dr: step.dr };
  }

  /** glb 모델의 동작 고르기: 등장·맞음·막음 → 예고(공격 준비) → 걷기(뒷걸음) → 대기 */
  private pickRigAnim(animDt: number): void {
    const rig = this.rig!;
    if (this.rigLock > 0) {
      this.rigLock -= animDt;
      return;
    }
    if (this.state === 'dead') return;
    if (this.state === 'dazed') return rig.play('Idle_Combat', { speed: 0.3 });
    if (this.tele) {
      const left = this.tele.state.duration - this.tele.state.elapsed;
      if (this.stats.ai === 'archer') return rig.play('2H_Ranged_Aiming', { fade: 0.1 });
      // 칼을 내리치는 순간이 예고가 끝나는 순간과 맞도록
      return rig.play('1H_Melee_Attack_Chop', { once: true, seconds: Math.max(0.3, left + 0.15), fade: 0.08 });
    }
    if (this.moveT < 1) return rig.play(this.retreatT > 0 && rig.has('Walking_Backwards') ? 'Walking_Backwards' : 'Walking_D_Skeletons', { speed: 1.6 });
    if (this.stats.ai === 'shield' && rig.has('Blocking')) return rig.play('Blocking', { fade: 0.2 });
    rig.play('Idle_Combat', { fade: 0.2 });
  }

  /**
   * 용: 단계(phasesDone)마다 공격이 늘어난다. 불 숨결·날개 바람은 플레이어 쪽으로 돌아서 쏘고,
   * 등 뒤에 있으면 꼬리, 마지막 단계는 날아올라 불덩이 비 (피할 칸은 dragonBrain이 늘 남김)
   */
  private dragonThink(me: Cell, ctx: GoblinContext): void {
    const d = CONFIG.dragon;
    const free = (c: number, r: number) => ctx.isFree(c, r, this);
    const dist = manhattan(me, ctx.player);
    if (this.attackCooldown <= 0 && ctx.playerHp > 0 && dist <= d.reach) {
      const first = chooseDragonAttack(this.phasesDone, this.facing, me, ctx.player, this.dragonTurn);
      // 순서: 단계가 막 올랐으면 새 공격부터, 아니면 이번 차례부터 돌아가며. 플레이어에게 닿는 첫 공격을 쓴다
      const order = dragonOrder(this.phasesDone, this.dragonShown, first);
      const blocked = (c: number, r: number) => this.grid.isBlocked(c, r);
      for (const atk of order) {
        let cells: Cell[];
        let time: number;
        let dir = this.facing;
        if (atk === 'tail') {
          cells = tailCells(me, this.facing, blocked);
          time = d.tail;
        } else if (atk === 'meteor') {
          time = d.meteor;
          const pl = ctx.player;
          const walkable = (c: number, r: number) => (c === pl.c && r === pl.r) || free(c, r);
          cells = meteorCells(pl, d.meteorRadius, d.meteorDensity, escapeSteps(time, CONFIG.player.moveDuration), walkable, this.rng);
        } else {
          const dc = ctx.player.c - me.c;
          const dr = ctx.player.r - me.r;
          dir = Math.abs(dc) >= Math.abs(dr) ? { dc: Math.sign(dc), dr: 0 } : { dc: 0, dr: Math.sign(dr) };
          cells = atk === 'breath' ? breathCells(me, dir, blocked) : gustCells(me, dir, blocked);
          time = atk === 'breath' ? this.stats.telegraph : d.gust;
        }
        if (!cells.some((c) => c.c === ctx.player.c && c.r === ctx.player.r)) continue;
        this.dragonTurn++;
        if (atk === newestMove(this.phasesDone)) this.dragonShown = this.phasesDone;
        this.facing = dir;
        this.face = faceAngle(dir.dc, dir.dr);
        this.startTelegraph(ctx.player, atk, { cells, duration: time });
        return;
      }
    }
    if (this.moveCooldown > 0 || dist <= 1) return;
    const { step, cooldown } = chooseGoblinStep(me, ctx.player, this.kind, this.wanderDelay, free, this.rng);
    this.moveCooldown = cooldown;
    if (step) this.tryWalk(step, ctx);
  }

  /** 빨간 예고 시작. 피할 칸이 없으면 시작하지 않고 false (잠깐 뒤 다시 판단) */
  private startTelegraph(target: Cell, force?: AttackPattern, preset?: { cells: Cell[]; duration: number }): boolean {
    let pattern: AttackPattern = force ?? this.stats.pattern;
    if (pattern === 'slam') {
      // 고블린 왕: 3칸 휘두르기 → 주변 8칸 내려찍기 → 휘두르기 ...
      pattern = this.slamNext ? 'slam' : 'wide';
      this.slamNext = !this.slamNext;
    }
    let cells = preset ? preset.cells : attackCells(pattern, { c: this.c, r: this.r }, target, (c, r) => this.grid.isBlocked(c, r), this.stats.range);
    const duration = preset ? preset.duration : telegraphTime(pattern, this.stats.telegraph);
    const ctx = this.ctx;
    if (ctx) {
      const isPlayer = (c: number, r: number) => c === ctx.player.c && r === ctx.player.r;
      // 오우거 돌진: 다른 몬스터·물건 앞에서 멈추므로 예고 줄도 거기서 끊는다 (닿지 않는 칸을 빨갛게 하지 않음)
      if (pattern === 'charge') cells = trimAtOccupied(cells, ctx.player, (c, r) => ctx.isFree(c, r, this));
      // 핵심 규칙: 피할 칸이 없는 공격은 시작하지 않는다 (예: 세 옆칸이 막힌 플레이어에게 남은 한 칸으로 뛰어들기)
      // (isFree는 내 자리를 빈 칸으로 치므로 따로 뺀다. 플레이어는 나를 지나갈 수 없다)
      const open = (c: number, r: number) => isPlayer(c, r) || (!(c === this.c && r === this.r) && ctx.isFree(c, r, this));
      const steps = escapeSteps(duration, CONFIG.player.moveDuration);
      if (!fairAttack(cells, ctx.otherRed?.(this) ?? [], ctx.player, open, steps)) {
        this.attackCooldown = Math.max(this.attackCooldown, 0.3);
        return false;
      }
    }
    const meshes = cells.map((cell) => {
      const mesh = makeTelegraphMesh(this.grid.worldX(cell.c), this.grid.worldZ(cell.r));
      this.scene.add(mesh);
      return mesh;
    });
    // 시작할 때 플레이어가 빨간 칸 안에 있었나 (끝날 때 밖이면 "피함")
    const aimed = cells.some((c) => c.c === target.c && c.r === target.r);
    this.tele = { pattern, state: { cells, elapsed: 0, duration }, meshes, aimed };
    // 작은 경고음: 큰 몬스터일수록 낮은 소리
    sfx.warn(1 / Math.max(0.8, this.stats.scale));
    this.face = faceAngle(Math.sign(target.c - this.c), Math.sign(target.r - this.r));
    return true;
  }
}
