import { describe, expect, it } from 'vitest';
import words from '../src/data/words.json';
import { defaultSave, parseSave } from '../src/core/Save';
import { checkMark, decodeSave, encodeSave, saveLine } from '../src/core/SaveCode';

const full = () =>
  parseSave(
    JSON.stringify({
      ...defaultSave(),
      profile: { ...defaultSave().profile, level: 18, gold: 523000, runs: 40 },
      dex: Object.fromEntries(words.map((w, i) => [w.vi, { right: (i % 7) + 1, wrong: i % 3, first: 1767000000000 + i * 54321 }])),
      stages: { meadow: { clears: 2, best: 88, stars: 3 }, bamboo: { clears: 1, best: 90, stars: 2 } },
      wrong: { mẹ: 1, 'cảm ơn': 2 },
      talks: ['Ăn cơm chưa?'],
      cafe: '2027-01-02',
    }),
  );

describe('진행 옮기기 코드', () => {
  it('코드로 만들었다가 되돌리면 똑같다 (베트남어 글자 포함)', async () => {
    const s = full();
    expect(await decodeSave(await encodeSave(s))).toEqual(s);
  });
  it('줄바꿈·빈칸이 섞여도 읽는다 (메신저가 줄을 나눠도)', async () => {
    const code = await encodeSave(full());
    expect(await decodeSave('\n ' + code.replace(/(.{60})/g, '$1\n') + ' ')).toEqual(full());
  });
  it('단어를 다 모은 저장도 메신저로 보낼 만큼 짧다', async () => {
    expect((await encodeSave(full())).length).toBeLessThan(5000);
  });
  it('한 글자라도 빠지거나 바뀌면, 엉뚱한 글이면 null', async () => {
    const code = await encodeSave(full());
    expect(await decodeSave(code.slice(0, -1))).toBeNull();
    expect(await decodeSave(code.slice(0, 40) + (code[40] === 'a' ? 'b' : 'a') + code.slice(41))).toBeNull();
    for (const x of ['', '안녕하세요', 'XQ1..', 'XQ0.abc.def']) expect(await decodeSave(x), x).toBeNull();
  });
  it('검사 글자가 맞아도 저장이 아니면 null, 이상한 값은 걸러 낸다', async () => {
    const plain = (x: unknown) => {
      const body = btoa(JSON.stringify(x)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      return `XQ0.${checkMark(body)}.${body}`;
    };
    expect(await decodeSave(plain([1, 2]))).toBeNull();
    expect((await decodeSave(plain({ profile: { level: -5, gold: 'x' } })))?.profile).toEqual(defaultSave().profile);
  });
  it('바꾸기 전에 보여 줄 한 줄', () => expect(saveLine(full(), words)).toBe(`Lv 18 · 단어 ${words.length}개 · 스테이지 2개`));
});
