/**
 * 홈 화면 앱·오프라인 (public/sw.js). 배포된 페이지에서만 켠다:
 * 개발 서버에서 켜면 고친 코드가 안 보일 수 있다.
 */
export function startPwa(version: string): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js?v=${version}`)
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // 게임이 다 켜진 뒤에: 서비스 워커보다 먼저 받은 글꼴과, 아직 안 만난 몬스터·마을 사람 모델까지 담아 둔다
        setTimeout(() => {
          const keep = [...performance.getEntriesByType('resource').map((r) => r.name), ...__MODELS__.map((f) => `models/${f}`)];
          reg.active?.postMessage({ keep });
        }, 4000);
      })
      .catch(() => {
        /* 못 켜도 게임은 그대로 된다 */
      });
  });
}
