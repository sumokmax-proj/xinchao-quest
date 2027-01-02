import { L } from './core/Lang';
import './style.css';
import { CONFIG } from './config';
import { Game } from './core/Game';
import { bindInput } from './core/Input';
import { createRenderer } from './render/scene';
import { canVibrate } from './audio/Haptics';
import { fxOn } from './core/Fx';
import { renderFxMenu } from './ui/FxMenu';
import { el } from './ui/dom';
import { Hud } from './ui/Hud';
import { isOverlayOpen, showError } from './ui/Overlays';
import { loadProps } from './render/props';
import { bindWho, drawHangulTable } from './ui/WhoView';
import { bindMove } from './ui/MoveView';
import { hangulTable, words } from './core/CourseData';
import { course, localizePage } from './core/Lang';
import { startPwa } from './pwa';
import type * as THREE from 'three';

async function boot(): Promise<void> {
  const gameEl = el('game');
  localizePage(document.body);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = createRenderer();
  } catch {
    showError();
    return;
  }
  gameEl.insertBefore(renderer.domElement, gameEl.firstChild);

  await loadProps(); // 나무·바위 (30KB). 못 받아도 도형으로 그린다
  const game = new Game();
  // 개발 서버에서만: 자동 플레이 점검용으로 콘솔에서 게임 상태를 볼 수 있게 (배포 빌드에는 안 들어감)
  if (import.meta.env.DEV) {
    const dev = window as unknown as { __game: Game; __renderInfo: () => { calls: number; triangles: number; geometries: number } };
    dev.__game = game;
    // 한 프레임의 그리기 횟수(드로우콜)·삼각형 수, 살아 있는 도형 수 (계속 늘면 정리가 새는 것)
    dev.__renderInfo = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries });
  }

  /** 화면 크기·도트 모드에 맞춰 캔버스 크기 조정. 도트 모드는 가로 약 200px로 그려서 늘린다 */
  function resize(): void {
    const w = gameEl.clientWidth;
    const h = gameEl.clientHeight;
    const pixel = game.settings.pixel;
    game.cam.resize(w, h);
    const scale = pixel ? Math.max(1, w / CONFIG.render.pixelBaseWidth) : 1;
    renderer.setPixelRatio(pixel ? 1 : Math.min(window.devicePixelRatio || 1, CONFIG.render.maxPixelRatio));
    renderer.setSize(Math.round(w / scale), Math.round(h / scale), false);
    renderer.domElement.classList.toggle('pixel', pixel);
    Hud.setToggles(pixel, game.settings.sound, game.settings.music);
  }
  window.addEventListener('resize', resize);
  // 위쪽 상태판은 보너스를 주우면 길어진다 → 알림·말 조각 표시가 늘 그 아래에 오게 실제 높이를 잰다
  const hud = document.querySelector<HTMLElement>('.hud')!;
  new ResizeObserver(() => gameEl.style.setProperty('--under', hud.offsetHeight + 8 + 'px')).observe(hud);
  // 알림·말 조각 목표가 있으면 그 아래로 차례차례 (앞으로 가라는 화살표가 가려지지 않게)
  for (const [id, name] of [['phraseGoal', '--goal'], ['toasts', '--toasts']] as const) {
    const box = el(id);
    new ResizeObserver(() => gameEl.style.setProperty(name, (box.offsetHeight ? box.offsetHeight + 6 : 0) + 'px')).observe(box);
  }
  // 폰을 가로로 돌리면 (화면 높이가 낮은 가로) "세로로 돌려 주세요"를 띄우고 게임을 멈춘다
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  const onRotate = () => {
    if (landscape.matches) {
      game.paused = true;
      game.releaseAll();
    } else if (el('setOv').hidden && el('fxOv').hidden && el('moveOv').hidden && el('statusOv').hidden) game.paused = false;
  };
  landscape.addEventListener('change', onRotate);
  onRotate();

  bindInput(renderer.domElement, el('dpad'), {
    press: (d) => game.press(d),
    release: (d) => game.release(d),
    releaseAll: () => game.releaseAll(),
    item: (slot) => game.eat(slot),
    blocked: isOverlayOpen,
    answering: () => game.answering,
    walking: () => game.walking,
  });
  drawHangulTable(hangulTable);
  // 한글을 익힌 뒤에는 설정에서 표를 끌 수 있다 (자음·모음 스테이지도 함께 사라짐)
  el('btnJamo').hidden = course !== 'ko';
  el('btnJamo').innerHTML = L`한글 표 <b>${hangulTable ? L('켬') : L('끔')}</b>`;
  el('btnJamo').addEventListener('click', () => {
    game.setHangul(!!hangulTable);
    location.reload();
  });
  bindWho(() => game.settings, (reads) => game.setHangul(reads));
  el('btnStart').addEventListener('click', () => game.start());
  el('btnRetry').addEventListener('click', () => game.retry());
  el('btnBook').addEventListener('click', () => game.openBook());
  el('btnBook2').addEventListener('click', () => game.openBook());
  el('btnMenu').addEventListener('click', () => game.toMenu());
  // 가방 칸 버튼 (칸은 HUD가 다시 그리므로 상자에서 한 번에 받는다)
  el('bag').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.bagslot[data-slot]');
    if (b) game.eat(Number(b.dataset.slot));
  });
  // 설정: 톱니바퀴 → 소리·도트·진행 초기화. 열려 있는 동안 게임은 멈춘다
  el('setVersion').textContent = 'v' + __APP_VERSION__;
  let resetArmed = 0;
  const closeSettings = () => {
    el('setOv').hidden = true;
    game.paused = false;
    resetArmed = 0;
    el('btnReset').classList.remove('armed');
    el('resetNote').textContent = '';
  };
  /** 설정 창의 진동 버튼(지원 기기만)과 개발용 버튼(열었을 때만) */
  const syncSettings = () => {
    el('btnVibrate').hidden = !canVibrate();
    el('btnVibrate').innerHTML = L`진동 <b>${fxOn(game.settings.fxOff, 'vibrate') ? L('켬') : L('끔')}</b>`;
    el('btnFxMenu').hidden = !game.settings.devOpen;
  };
  const drawFxMenu = () =>
    renderFxMenu(game.settings.fxOff, (id) => {
      game.toggleEffect(id);
      drawFxMenu();
    });
  el('btnVibrate').addEventListener('click', () => {
    game.toggleEffect('vibrate');
    syncSettings();
  });
  // 버전 글자를 3초 안에 5번 누르면 개발용 "연출 스위치"가 열린다 (일반 플레이어에게는 안 보임)
  let versionTaps: number[] = [];
  el('setVersion').addEventListener('click', () => {
    const now = performance.now();
    versionTaps = [...versionTaps.filter((t) => now - t < 3000), now];
    if (versionTaps.length >= 5) {
      game.openDevMenu();
      syncSettings();
    }
  });
  el('btnFxMenu').addEventListener('click', () => {
    el('setOv').hidden = true;
    el('fxOv').hidden = false;
    drawFxMenu();
  });
  el('btnFxAll').addEventListener('click', () => {
    game.setAllEffects(true);
    drawFxMenu();
  });
  el('btnFxNone').addEventListener('click', () => {
    game.setAllEffects(false);
    drawFxMenu();
  });
  el('btnFxClose').addEventListener('click', () => {
    el('fxOv').hidden = true;
    game.paused = false;
  });
  // 상태창: HUD의 Lv·HP 패널을 누르면 (퀴즈·대화 중에는 안 열림). 열려 있는 동안 게임이 멈춘다
  const openStatus = () => {
    if (!game.canOpenStatus) return;
    game.openStatus();
    game.paused = true;
    game.releaseAll();
  };
  el('hudMe').addEventListener('click', openStatus);
  el('hudMe').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openStatus();
  });
  game.status.onClose = () => {
    if (el('setOv').hidden && el('fxOv').hidden) game.paused = false;
  };
  game.status.onBook = () => {
    game.status.close();
    game.openBook('dex');
  };
  el('btnSettings').addEventListener('click', () => {
    syncSettings();
    el('setOv').hidden = false;
    game.paused = true;
    game.releaseAll();
  });
  el('btnSetClose').addEventListener('click', closeSettings);
  const move = bindMove(
    () => game.settings,
    words,
    (s) => {
      game.replaceSave(s);
      location.reload();
    },
    () => (el('setOv').hidden = false),
  );
  el('btnMove').addEventListener('click', () => {
    el('setOv').hidden = true;
    move.open();
  });
  el('btnReset').addEventListener('click', () => {
    // 실수로 지우지 않게 3초 안에 한 번 더 눌러야 지워진다 (브라우저 확인창은 쓰지 않음)
    if (performance.now() - resetArmed < 3000) {
      game.resetProgress();
      location.reload();
      return;
    }
    resetArmed = performance.now();
    el('btnReset').classList.add('armed');
    el('resetNote').textContent = L('레벨·골드·도감·스테이지가 모두 지워져요. 한 번 더 누르면 지워져요.');
  });
  el('btnMusic').addEventListener('click', () => {
    game.toggleMusic();
    resize();
  });
  el('btnPixel').addEventListener('click', () => {
    game.togglePixel();
    resize();
  });
  el('btnSound').addEventListener('click', () => {
    game.toggleSound();
    resize();
  });

  resize();

  let last = performance.now();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    if (import.meta.env.DEV && (window as unknown as { __halt?: boolean }).__halt) return; // 빠른 모의 플레이 중에는 그리지 않음
    const dt = Math.min(0.05, (now - last) / 1000); // 탭을 오래 비웠다 와도 한 프레임 최대 0.05초
    last = now;
    game.update(dt, now);
    renderer.render(game.scene, game.cam.camera);
    game.updateLabels(gameEl.clientWidth);
  }
  requestAnimationFrame(frame);
}

void boot();
startPwa(__APP_VERSION__);
