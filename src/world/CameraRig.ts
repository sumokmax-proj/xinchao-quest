import * as THREE from 'three';
import { CONFIG } from '../config';
import { rand, defaultRng } from '../core/random';
import { clampSpan, groundPerScreen, visibleZSpan } from './cameraClamp';

/** 직교 카메라. 회전 없이 플레이어를 부드럽게 따라가고, 맞거나 때리면 흔들린다. 맵 끝에서는 멈춘다 (맵 밖 빈 바닥이 안 보이게) */
export class CameraRig {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private readonly offset = new THREE.Vector3(CONFIG.camera.offset.x, CONFIG.camera.offset.y, CONFIG.camera.offset.z);
  private readonly target = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private shakeAmount = 0;
  private zoomTarget = 1;
  private zoomLeft = 0;
  private viewW = CONFIG.camera.viewWidth;
  private viewH = CONFIG.camera.viewWidth * 2;
  /** 맵 범위 (월드 좌표). null이면 멈추지 않음 */
  private bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;

  /** 맵을 불러올 때: 카메라가 넘어가지 않을 맵 가장자리 */
  setBounds(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  /** 플레이어 위치 → 카메라가 볼 곳 (앞을 조금 더 비추고, 맵 끝에서는 멈춤) */
  private aim(x: number, z: number): THREE.Vector3 {
    const cam = CONFIG.camera;
    let tz = z - cam.lookAhead;
    let tx = x;
    const b = this.bounds;
    if (b && cam.clampToMap) {
      tx = clampSpan(tx, -this.viewW / 2, this.viewW / 2, b.minX, b.maxX);
      const span = visibleZSpan(this.viewH, cam.coverTop, cam.coverBottom, groundPerScreen(cam.offset.y, cam.offset.z));
      tz = clampSpan(tz, span.lo, span.hi, b.minZ, b.maxZ);
    }
    return this.tmp.set(tx, 0, tz);
  }

  /** 잠깐 확대했다가 돌아온다 (마무리 일격) */
  punch(zoom: number, seconds: number): void {
    this.zoomTarget = zoom;
    this.zoomLeft = seconds;
  }

  /** 새 판: 남은 흔들림·확대를 지운다 */
  resetFx(): void {
    this.shakeAmount = 0;
    this.zoomLeft = 0;
    this.setZoom(1);
  }

  private setZoom(zoom: number): void {
    if (this.camera.zoom === zoom) return;
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }

  snapTo(x: number, z: number): void {
    this.target.copy(this.aim(x, z));
  }

  shake(amount: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  update(dt: number, follow: { x: number; z: number } | null): void {
    const cam = CONFIG.camera;
    if (follow) this.target.lerp(this.aim(follow.x, follow.z), Math.min(1, dt * cam.followSpeed));
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * cam.shakeDecay);
    const want = this.zoomLeft > 0 ? this.zoomTarget : 1;
    this.zoomLeft -= dt;
    const zoom = this.camera.zoom + (want - this.camera.zoom) * Math.min(1, dt * 12);
    this.setZoom(Math.abs(zoom - want) < 0.001 ? want : zoom);
    this.camera.position.copy(this.target).add(this.offset);
    if (this.shakeAmount > 0) {
      this.camera.position.add(this.tmp.set(rand(defaultRng, -1, 1) * this.shakeAmount, 0, rand(defaultRng, -1, 1) * this.shakeAmount));
    }
    this.camera.lookAt(this.camera.position.x - this.offset.x, 0, this.camera.position.z - this.offset.z);
  }

  /** 화면 가로에 7.6칸이 보이도록 */
  resize(width: number, height: number): void {
    const viewW = CONFIG.camera.viewWidth;
    const viewH = (viewW * height) / width;
    this.viewW = viewW;
    this.viewH = viewH;
    Object.assign(this.camera, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 });
    this.camera.updateProjectionMatrix();
  }
}
