/** 처음 켰을 때 나오는 캐릭터 고르기를 건너뛴다: 고른 적이 없으면 한국인 캐릭터로 */
export async function skipWho(page) {
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('xinchao-course')) localStorage.setItem('xinchao-course', 'vi');
    } catch {}
  });
  return page;
}
