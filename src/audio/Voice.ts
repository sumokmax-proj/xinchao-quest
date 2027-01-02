import { LEARN } from '../core/Lang';

/** 배우는 말의 발음: 브라우저에 내장된 음성(TTS, 베트남어 또는 한국어). 없으면 조용히 넘어간다. */
let voice: SpeechSynthesisVoice | null = null;
let enabled = true;

function loadVoices(): void {
  try {
    voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === LEARN) ?? null;
  } catch {
    voice = null;
  }
}

export function initVoice(onChange?: () => void): void {
  if (!('speechSynthesis' in window)) return;
  loadVoices();
  try {
    speechSynthesis.onvoiceschanged = () => {
      loadVoices();
      onChange?.();
    };
  } catch {
    /* 무시 */
  }
}

export const hasVoice = (): boolean => voice !== null;

/** 지금 소리를 낼 수 있나 (베트남어 음성이 있고 소리가 켜져 있음) */
export const canSpeak = (): boolean => voice !== null && enabled;

export function setVoiceEnabled(on: boolean): void {
  enabled = on;
}

let awake = false;
/** 처음 내는 소리는 1초쯤 늦다 → 게임을 시작할 때(누른 순간) 소리 없이 한 번 말하게 해 둔다 */
export function wakeVoice(): void {
  if (awake || !voice || !enabled) return;
  awake = true;
  try {
    const u = new SpeechSynthesisUtterance('a');
    u.voice = voice;
    u.lang = voice.lang;
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch {
    /* 무시 */
  }
}

/** 발음을 들려준다. 여러 개면 차례로 (성조만 다른 짝을 이어 들어야 차이가 들린다) */
export function speak(...texts: string[]): void {
  if (!voice || !enabled) return;
  try {
    speechSynthesis.cancel();
    for (const text of texts) {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.85;
      speechSynthesis.speak(u);
    }
  } catch {
    /* 무시 */
  }
}
