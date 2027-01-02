import { CONFIG } from '../config';
import { jamoOf } from '../core/korean';
import { chosenCourse, course, saveCourse, type Course } from '../core/Lang';
import type { SaveData } from '../core/Save';
import { el } from './dom';
import { whoArt } from './whoArt';

/** 처음 켰을 때 누구로 할지 물어볼까? 이미 하던 사람은 붙잡지 않는다 */
export const askWho = (open: boolean, chosen: Course | null, runs: number): boolean => open && chosen === null && runs === 0;

/** 한글 표: 자음 한 줄, 모음 한 줄. 늘 떠 있고 손가락을 막지 않는다 */
export function drawHangulTable(table: string[][][] | null): void {
  const box = el('jamo');
  box.hidden = !table;
  for (const col of table ?? []) {
    const ul = document.createElement('ul');
    for (const [jamo, abc] of col) {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = jamo;
      b.lang = 'ko';
      li.dataset.j = jamo;
      li.append(b, abc);
      ul.append(li);
    }
    box.append(ul);
  }
}

/** 답한 말을 이루는 낱자를 표에서 차례로 반짝인다: 나무 = ㄴ ㅏ ㅁ ㅜ (설명 대신 눈으로) */
export function lightJamo(text: string): void {
  const box = el('jamo');
  if (box.hidden) return;
  const parts = jamoOf(text);
  for (const li of box.querySelectorAll<HTMLElement>('li')) {
    const i = parts.indexOf(li.dataset.j!);
    const b = li.querySelector('b')!;
    for (const e of [li, b]) e.getAnimations().forEach((a) => a.cancel());
    if (i < 0) continue;
    const time = { duration: 1600, delay: Math.min(i, 8) * 120 };
    const ink = '#1f2a27';
    li.animate([{ background: '#f2b84b', color: ink }, { background: '#f2b84b', color: ink, offset: 0.75 }, { background: 'transparent' }], time);
    b.animate([{ color: ink }, { color: ink, offset: 0.75 }, {}], time);
  }
}

/** 캐릭터 고르기와 한글 질문. 고르면 그 캐릭터의 저장·언어로 페이지를 새로 연다 */
export function bindWho(save: () => SaveData, setHangul: (reads: boolean) => void): void {
  // 다 만들 때까지는 주소에 ?who를 붙인 사람에게만 보인다 (CONFIG.course.open)
  const open = CONFIG.course.open || new URLSearchParams(location.search).has('who');
  const change = el('btnWho');
  change.hidden = !open && course === 'vi';
  change.innerHTML = whoArt(course);
  for (const b of el('whoOv').querySelectorAll<HTMLElement>('[data-course]')) {
    const c = b.dataset.course as Course;
    b.querySelector('.face')!.innerHTML = whoArt(c);
    b.classList.toggle('on', c === course);
    b.addEventListener('click', () => {
      saveCourse(c);
      if (c !== course) location.reload();
      else el('whoOv').hidden = true;
    });
  }
  change.addEventListener('click', () => (el('whoOv').hidden = false));
  el('whoOv').hidden = !askWho(open, chosenCourse(), save().profile.runs);

  const ask = el('hangulOv');
  ask.hidden = course !== 'ko' || save().readsHangul !== null;
  for (const [id, reads] of [['btnHangulYes', true], ['btnHangulNo', false]] as const) {
    el(id).addEventListener('click', () => {
      setHangul(reads);
      ask.hidden = true;
      if (!reads) location.reload(); // 자음·모음 스테이지와 한글 표를 넣어서 다시 연다
    });
  }
}
