import { LEARN } from '../core/Lang';
import * as THREE from 'three';
import { el } from './dom';

const v = new THREE.Vector3();

/** 3D 좌표 → 화면 좌표(px). HTML 라벨을 3D 물체 위에 붙일 때 쓴다 */
export function toScreen(camera: THREE.Camera, x: number, y: number, z: number): { x: number; y: number } {
  const game = el('game');
  v.set(x, y, z).project(camera);
  return { x: ((v.x + 1) / 2) * game.clientWidth, y: ((1 - v.y) / 2) * game.clientHeight };
}

/** 떠오르는 숫자 (데미지, 회복, 보상) */
export function floatText(camera: THREE.Camera, x: number, y: number, z: number, text: string, cls = '', color = ''): void {
  const p = toScreen(camera, x, y, z);
  const s = document.createElement('div');
  s.className = 'float ' + cls;
  s.textContent = text;
  if (color) s.style.setProperty('--c', color);
  s.style.left = p.x + 'px';
  s.style.top = p.y + 'px';
  el('labels').appendChild(s);
  setTimeout(() => s.remove(), cls === 'praise' ? 1750 : 950);
}

/** 막타 글자 크기(px): 짧은 말은 크게, 문장은 화면 폭에 들어가게 */
export const burstSize = (text: string, screenW: number): number => Math.round(Math.min(46, (screenW - 32) / Math.max(1, [...text].reduce((n, ch) => n + (/[가-힣ㄱ-ㅣ]/.test(ch) ? 1 : ch === ' ' ? 0.32 : 0.62), 0))));

/** 말로 끝낸 순간: 맞힌 말이 몬스터 자리에서 크게 터져 나온다. 화면 밖으로 나가지 않게 */
export function burstWord(camera: THREE.Camera, x: number, y: number, z: number, text: string, big: boolean): void {
  const p = toScreen(camera, x, y, z);
  const box = el('labels');
  const s = document.createElement('div');
  s.className = 'float word' + (big ? ' big' : '');
  s.lang = LEARN;
  s.textContent = text;
  s.style.fontSize = burstSize(text, box.clientWidth) + 'px';
  box.appendChild(s);
  const half = s.offsetWidth / 2 + 10;
  s.style.left = Math.min(box.clientWidth - half, Math.max(half, p.x)) + 'px';
  s.style.top = Math.max(150, p.y) + 'px';
  setTimeout(() => s.remove(), big ? 1900 : 1300);
}

/** 고블린 머리 위 HP 바 */
export class HpLabel {
  readonly root: HTMLDivElement;
  private fill: HTMLElement;

  constructor(boss: boolean) {
    this.root = document.createElement('div');
    this.root.className = 'ghp' + (boss ? ' boss' : '');
    this.fill = document.createElement('i');
    this.root.appendChild(this.fill);
    el('labels').appendChild(this.root);
  }

  update(visible: boolean, x: number, y: number, ratio: number): void {
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    this.root.style.transform = `translate(${x}px,${y}px)`;
    this.fill.style.width = ratio * 100 + '%';
  }

  remove(): void {
    this.root.remove();
  }
}
