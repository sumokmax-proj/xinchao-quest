import { course, L } from '../core/Lang';
import { codeOwner, decodeSave, encodeSave, saveLine } from '../core/SaveCode';
import type { SaveData } from '../core/Save';
import { el } from './dom';

/** 진행 옮기기 화면 (설정 안). 코드를 복사해 다른 폰·홈 화면 앱의 같은 화면에 붙여 넣는다 */
export function bindMove(now: () => SaveData, words: readonly { vi: string }[], load: (s: SaveData) => void, onClose: () => void): { open: () => void } {
  const box = el<HTMLTextAreaElement>('moveIn');
  const copy = el<HTMLButtonElement>('btnMoveCopy');
  const take = el<HTMLButtonElement>('btnMoveLoad');
  const note = el('moveNote');
  let found: SaveData | null = null;
  let armed = false;
  let turn = 0;

  const reset = () => {
    box.value = '';
    found = null;
    armed = false;
    note.textContent = '';
    copy.textContent = L('내 진행 코드 복사');
    take.hidden = true;
  };

  copy.addEventListener('click', async () => {
    const code = await encodeSave(now());
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = L('복사했어요 ✓');
      note.textContent = L('다른 폰이나 홈 화면 앱의 이 화면에 붙여 넣으세요.');
    } catch {
      // 복사를 막아 둔 브라우저: 칸에 넣고 골라 준다
      box.value = code;
      box.select();
      note.textContent = L('위 글자를 모두 복사하세요.');
    }
  });

  box.addEventListener('input', async () => {
    const mine = ++turn;
    armed = false;
    const s = box.value.trim() ? await decodeSave(box.value) : null;
    if (mine !== turn) return; // 그사이 또 고쳤다
    found = s;
    take.hidden = !s;
    take.classList.remove('armed');
    take.textContent = L('이 진행으로 바꾸기');
    note.textContent = s ? saveLine(s, words) : codeOwner(box.value) !== null && codeOwner(box.value) !== course ? L('다른 캐릭터의 코드예요. 캐릭터를 바꾼 뒤에 붙여 넣어 주세요.') : box.value.trim() ? L('코드가 온전하지 않아요. 처음부터 끝까지 붙여 넣어 주세요.') : '';
  });

  take.addEventListener('click', () => {
    if (!found) return;
    if (armed) return load(found);
    // 되돌릴 수 없으므로 한 번 더 눌러야 바뀐다
    armed = true;
    take.classList.add('armed');
    take.textContent = L('한 번 더 누르면 바뀌어요');
    note.textContent = L`지금 ${saveLine(now(), words)} → ${saveLine(found, words)}`;
  });

  el('btnMoveClose').addEventListener('click', () => {
    el('moveOv').hidden = true;
    onClose();
  });
  return {
    open: () => {
      reset();
      el('moveOv').hidden = false;
    },
  };
}
