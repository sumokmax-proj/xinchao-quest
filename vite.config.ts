// @ts-expect-error node 타입 패키지를 따로 깔지 않아서
import { readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages 주소가 https://<계정>.github.io/xinchao-quest/ 이므로 base를 저장소 이름에 맞춘다.
export default defineConfig({
  base: '/xinchao-quest/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // 오프라인용으로 미리 담아 둘 모델 이름 (src/pwa.ts)
    __MODELS__: JSON.stringify(readdirSync('public/models').filter((f: string) => f.endsWith('.glb'))),
  },
  build: {
    chunkSizeWarningLimit: 800, // three가 커서 기본 경고(500kB)를 넘음. 압축하면 약 150kB
    rolldownOptions: {
      output: {
        // three(3D 라이브러리)는 따로 묶는다: 게임을 업데이트해도 폰이 three를 다시 받지 않게
        codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
