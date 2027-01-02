import { describe, expect, it } from 'vitest';
import { clearProgress, defaultSave, parseSave, saveKey, withSettings } from '../src/core/Save';
import { codeOwner, decodeSave, encodeSave } from '../src/core/SaveCode';
import { askWho } from '../src/ui/WhoView';

describe('두 캐릭터 (결정 #54)', () => {
  it('저장은 캐릭터마다 따로. 예전 저장은 한국인 캐릭터의 것', () => {
    expect(saveKey('vi')).toBe('xinchao-3d-v1');
    expect(saveKey('ko')).not.toBe(saveKey('vi'));
  });
  it('처음 켠 사람에게만 묻는다. 하던 사람은 붙잡지 않는다', () => {
    expect(askWho(true, null, 0)).toBe(true);
    expect(askWho(true, null, 3)).toBe(false);
    expect(askWho(true, 'vi', 0)).toBe(false);
    expect(askWho(false, null, 0)).toBe(false);
  });
  it('두 번째 캐릭터는 소리·화면 설정만 이어받는다', () => {
    const old = { ...defaultSave(), sound: false, pixel: false, villageBuilt: 4, seen: ['village'] };
    expect(withSettings(defaultSave(), old)).toEqual({ ...defaultSave(), sound: false, pixel: false });
  });
  it('한글을 읽는지는 저장되고, 이상한 값이면 다시 묻고, 진행을 지워도 남는다', () => {
    expect(defaultSave().readsHangul).toBeNull();
    expect(parseSave('{"readsHangul":false}').readsHangul).toBe(false);
    expect(parseSave('{"readsHangul":"x"}').readsHangul).toBeNull();
    expect(clearProgress({ ...defaultSave(), readsHangul: true }).readsHangul).toBe(true);
  });
  it('다른 캐릭터의 옮기기 코드는 받지 않는다', async () => {
    const code = await encodeSave(defaultSave(), 'ko');
    expect(codeOwner(code)).toBe('ko');
    expect(await decodeSave(code, 'vi')).toBeNull();
    expect(await decodeSave(code, 'ko')).toEqual(defaultSave());
  });
});
