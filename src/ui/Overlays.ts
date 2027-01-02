import { LEARN, L } from '../core/Lang';
import { hasVoice, speak } from '../audio/Voice';
import { shouldRest } from '../core/Progress';
import { el } from './dom';
import { badgeIcon } from './badges';
import { starRow } from './stars';

export interface EndSummary {
  win: boolean;
  badges: { id: string; name: string; got: boolean; fresh: boolean; have: boolean }[]; // 도전 배지
  material: string; // 이번 판에 모은 재료 (없으면 '')
  stageName: string;
  stars: number; // 이번 판의 별 (0 = 짐)
  starHint: string; // 다음 별을 받는 조건 한 줄 (다 받았으면 '')
  tip: string; // 쓰러졌을 때만: 마을에서 할 수 있는 것 한 줄. 있으면 "마을" 버튼이 깜빡임
  hasNext: boolean; // 이겼고 다음 스테이지가 있음 → 큰 버튼이 "다음 스테이지"
  isLast: boolean;
  week: { days: number; prize: string } | null; // 이번 주의 대장: 다음 대장까지 남은 날
  hunt: { wave: number; best: number; fresh: boolean; been: string[]; left: number; goal: string } | null; // 끝없는 사냥터: 이번에 간 웨이브, 지금까지 최고, 지나온 마당, 마지막 마당(goal)까지 남은 수
  /** 마지막 스테이지를 깼을 때: 지금까지의 전체 기록 */
  ending: { title: string; sub: string; totalSeconds: number; collected: number; totalWords: number; accuracy: number; kills: number } | null;
  correct: number;
  total: number;
  kills: number;
  level: number;
  seconds: number;
  wrongWords: Map<string, string>; // 베트남어 → 뜻
  /** 되찾기: 틀린 단어마다 뜻 보기 두 개. 맞히면 gold (한 번씩만) */
  recall: { gold: string; choices: Map<string, [string, string]>; onAnswer: (vi: string, ok: boolean) => void };
  mixedUp: Map<string, { vi: string; ko: string }>; // 성조 문제를 틀린 단어 → 헷갈린 다른 말
  learnedWords: Map<string, string>; // 이번 판에 처음 맞혀서 도감에 들어간 단어
  /** 새로 배운 단어 옆에 붙는 마을 재건 소식 (예: "분수 광장까지 2개"). 마을을 보기 전이면 '' */
  rebuildNote: string;
  /** 이겼을 때 남은 HP (다음 스테이지로 이어짐, 마을에서 회복). 보여 줄 필요 없으면 null */
  hp: { now: number; max: number } | null;
}

/** "↔ có 있다": 성조만 다른 말을 나란히 보여 주는 작은 줄 */
export function pairNote(words: readonly { vi: string; ko: string }[]): HTMLElement {
  const n = document.createElement('small');
  n.className = 'pair';
  for (const w of words) {
    const b = document.createElement('b');
    b.lang = LEARN;
    b.textContent = w.vi;
    const one = document.createElement('span');
    one.append('↔ ', b, ' ' + w.ko);
    n.append(one);
  }
  return n;
}

/** 단어 목록(베트남어 → 뜻)을 <ul>에 채운다. 비어 있으면 숨긴다 */
function fillWords(id: string, words: Map<string, string>, pairs?: EndSummary['mixedUp'], recall?: EndSummary['recall']): void {
  const ul = el(id);
  ul.replaceChildren();
  words.forEach((ko, vi) => {
    const li = document.createElement('li');
    const a = document.createElement('b');
    a.lang = LEARN;
    a.textContent = vi;
    const span = document.createElement('span');
    span.textContent = ko;
    li.append(a, span);
    const pair = pairs?.get(vi);
    const choices = recall?.choices.get(vi);
    if (recall && choices) {
      // 뜻을 가리고 먼저 떠올려 보게. 고르면 보통 줄(뜻·헷갈린 짝)로 바뀐다
      li.classList.add('recall');
      const row = document.createElement('div');
      row.className = 'picks';
      for (const c of choices) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = c;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const ok = c === ko;
          li.classList.remove('recall');
          li.classList.add(ok ? 'back' : 'miss');
          span.textContent = ok ? `${ko} · +${recall.gold}` : ko;
          row.replaceWith(span, ...(pair ? [pairNote([pair])] : []));
          recall.onAnswer(vi, ok);
        });
        row.append(b);
      }
      span.replaceWith(row);
    } else if (pair) li.append(pairNote([pair]));
    if (hasVoice()) {
      // 도감처럼, 누르면 들려준다
      li.classList.add('speak');
      li.addEventListener('click', () => speak(vi, ...(pair ? [pair.vi] : [])));
    }
    ul.appendChild(li);
  });
  ul.hidden = !words.size; // 0개면 제목만으로 충분하다
}

export const isOverlayOpen = (): boolean =>
  !el('whoOv').hidden || !el('hangulOv').hidden || !el('startOv').hidden || !el('endOv').hidden || !el('bookOv').hidden || !el('stageOv').hidden || !el('shopOv').hidden || !el('setOv').hidden || !el('fxOv').hidden || !el('moveOv').hidden;

export function showStart(): void {
  el('startOv').hidden = false;
}

/** 시작 화면: 저장된 진행 (처음 하는 사람에게는 안 보임) */
export function setStartProfile(p: { level: number; gold: number; runs: number }, collected: number, total: number, wrongCount: number, goldText: string): void {
  const box = el('startProfile');
  box.hidden = p.runs === 0;
  // 처음 하는 사람에게는 단어 도감을 보여주지 않는다 (한 판이라도 해 본 뒤에 의미가 생김)
  el('btnBook').hidden = p.runs === 0;
  box.innerHTML = `<b>Lv ${p.level}</b> · <span class="g"></span>`;
  (box.querySelector('.g') as HTMLElement).textContent = goldText;
  el('bookCount').textContent = `${collected} / ${total}`;
  const badge = el('bookBadge');
  badge.hidden = wrongCount === 0;
  badge.textContent = String(wrongCount);
}

export function setStartNote(text: string): void {
  el('startNote').textContent = text;
}

export function hideStart(): void {
  el('startOv').hidden = true;
}

export function hideEnd(): void {
  el('endOv').hidden = true;
}

export function showError(): void {
  el('err').hidden = false;
}

/** 사냥터의 지나온 길: 들른 마당 → 쓰러진 곳(빨강) → 못 간 곳은 빈 점 → 흐린 '용의 둥지' */
function drawTrail(h: EndSummary['hunt']): void {
  const box = el('endTrail');
  box.hidden = !h;
  if (!h) return;
  const part = (cls: string, text = '') => {
    const x = document.createElement('span');
    x.className = cls;
    x.textContent = text;
    return x;
  };
  box.replaceChildren(
    ...h.been.map((n, i) => part(i === h.been.length - 1 ? 'here' : 'been', n)),
    ...Array.from({ length: Math.max(0, h.left - 1) }, () => part('dot')),
    ...(h.left ? [part('goal', h.goal)] : []),
  );
}

/** 클리어 / 쓰러짐 화면 */
export function showEnd(s: EndSummary): void {
  el('endTitle').textContent = s.win ? L('스테이지 클리어') : L('쓰러졌어요');
  el('endSub').textContent = s.win ? L`${s.stageName} 정화 완료` : L`${s.stageName} · 틀린 단어는 다음 판에 더 자주 나와요`;
  el('btnRetry').textContent = s.hasNext ? L('다음 스테이지 ▶') : L('다시 하기');
  el('endOv').classList.toggle('ending', !!s.ending);
  if (s.ending) {
    el('endTitle').textContent = s.ending.title;
    el('endSub').textContent = s.ending.sub;
  }
  if (s.hunt) {
    el('endTitle').textContent = L`웨이브 ${s.hunt.wave}까지!`;
    el('endSub').textContent = s.hunt.fresh ? L('새 최고 기록') : L`최고 기록은 웨이브 ${s.hunt.best}`;
    el('btnRetry').textContent = L('한 번 더');
  }
  if (s.week && s.win) {
    el('endTitle').textContent = L('대장을 물리쳤어요!');
    el('endSub').textContent = (s.week.prize ? `+${s.week.prize} · ` : '') + L`다음 대장까지 ${s.week.days}일`;
  }
  el('endOv').classList.toggle('record', !!s.hunt?.fresh);
  drawTrail(s.hunt);
  el('endTip').hidden = !s.tip;
  el('endTip').textContent = s.tip;
  el('btnMenu').classList.toggle('urge', !!s.tip || shouldRest(s.hp));
  const box = el('endStars');
  box.hidden = !s.stars;
  const hint = document.createElement('small');
  hint.textContent = s.starHint;
  box.replaceChildren(starRow(s.stars), hint);
  // 도전 배지: 얻은 것은 금색, 이번에 처음 얻은 것은 튀어나온다. 못 얻은 것은 이름이 곧 조건
  const bb = el('endBadges');
  bb.hidden = !s.badges.length;
  bb.replaceChildren(
    ...s.badges.map((b) => {
      const d = document.createElement('span');
      d.className = 'ebadge' + (b.have ? ' on' : '') + (b.fresh ? ' fresh' : '');
      const t = document.createElement('small');
      t.textContent = b.name;
      d.append(badgeIcon(b.id, b.have), t);
      return d;
    }),
  );
  const acc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
  const time = (sec: number) => Math.floor(sec / 60) + L('분 ') + (sec % 60) + L('초');
  const rows: [string, string][] = s.ending
    ? [
        [L('모은 단어'), `${s.ending.collected} / ${s.ending.totalWords}`],
        [L('전체 정답률'), s.ending.accuracy + '%'],
        [L('물리친 몬스터'), s.ending.kills + L('마리')],
        [L('총 플레이 시간'), time(s.ending.totalSeconds)],
      ]
    : [
        [L('퀴즈 정답률'), `${acc}% (${s.correct}/${s.total})`],
        [L('처치한 몬스터'), s.kills + L('마리')],
        [L('레벨'), 'Lv ' + s.level],
        [L('걸린 시간'), time(s.seconds)],
        ...(s.material ? ([[L('모은 재료'), s.material]] as [string, string][]) : []),
        ...(s.hp ? ([[L('남은 HP'), L`${s.hp.now} / ${s.hp.max} · 마을에서 회복`]] as [string, string][]) : []),
      ];
  const dl = el('endStats');
  dl.replaceChildren();
  for (const [k, v] of rows) {
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    div.append(dt, dd);
    dl.appendChild(div);
  }
  if (s.hp) {
    // 남은 HP는 막대로: 다음 스테이지로 그대로 이어진다
    const bar = document.createElement('i');
    bar.className = 'endhp' + (shouldRest(s.hp) ? ' low' : '');
    bar.style.setProperty('--hp', Math.round((s.hp.now / s.hp.max) * 100) + '%');
    dl.lastElementChild!.append(bar);
  }
  el('endLearnedHead').textContent = L`새로 배운 단어 ${s.learnedWords.size}개` + (s.rebuildNote ? ` · ${s.rebuildNote}` : '');
  fillWords('endLearned', s.learnedWords);
  el('endWrongsHead').textContent = L`틀린 단어 ${s.wrongWords.size}개` + (s.wrongWords.size ? L` · 되찾으면 +${s.recall.gold}` : '');
  fillWords('endWrongs', s.wrongWords, s.mixedUp, s.recall);
  el('endOv').hidden = false;
  // 목록이 길어 잘리면 아래쪽을 흐리게 → "더 있으니 밀어 보라"는 표시. 끝까지 밀면 사라진다
  const list = el('endWords');
  const mark = () => list.classList.toggle('more', list.scrollTop + list.clientHeight < list.scrollHeight - 2);
  list.scrollTop = 0;
  list.onscroll = mark;
  mark();
}
