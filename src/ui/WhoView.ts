import { CONFIG } from '../config';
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
      li.append(b, abc);
      ul.append(li);
    }
    box.append(ul);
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
