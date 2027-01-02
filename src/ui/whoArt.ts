import type { Course } from '../core/Lang';

/** 캐릭터 고르기 그림: 모자만 다르고 나머지는 같은 두 사람 */
export function whoArt(course: Course): string {
  const cloth = course === 'vi' ? '#3b6fd8' : '#c0392b';
  const strap = course === 'vi' ? '#1b1b24' : '#b0476b';
  const hat =
    course === 'vi'
      ? '<path d="M40 40l4-30h32l4 30z" fill="#1b1b24"/><path d="M39 34h42l1 7H38z" fill="#c0392b"/><ellipse cx="60" cy="43" rx="52" ry="8" fill="#2b2b36" stroke="#565669" stroke-width="2"/>'
      : '<path d="M60 6L112 48Q60 60 8 48z" fill="#ecd596" stroke="#b98d45" stroke-width="2"/><path d="M42 21Q60 26 78 21M25 35Q60 44 95 35" fill="none" stroke="#b98d45" stroke-width="1.5"/>';
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M22 120q2-28 38-28t38 28z" fill="${cloth}"/><circle cx="60" cy="66" r="30" fill="#f2c9a0"/><path d="M31 60q4-18 29-18t29 18q-10-8-29-8t-29 8z" fill="#3a2418"/><circle cx="49" cy="69" r="3.5" fill="#1c1c1c"/><circle cx="71" cy="69" r="3.5" fill="#1c1c1c"/><path d="M52 80q8 7 16 0" fill="none" stroke="#a04a3a" stroke-width="3" stroke-linecap="round"/><path d="M32 54q2 34 28 44q26-10 28-44" fill="none" stroke="${strap}" stroke-width="2"/>${hat}</svg>`;
}
