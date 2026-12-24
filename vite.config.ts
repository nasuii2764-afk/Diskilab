import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { readFileSync } from 'node:fs';

// 프리뷰 패널 호스트는 세션마다 바뀌므로 DISKI_ALLOWED_HOSTS(쉼표 구분)로 지정한다.
// 로컬 개발은 localhost를 기본 허용한다.
const ALLOWED_HOSTS = [
  'localhost',
  '127.0.0.1',
  ...(process.env.DISKI_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean),
];

/**
 * onnxruntime-web 안의 wasm 주소 표현 때문에 Vite가 29MB짜리 wasm을 한 벌 더 만든다.
 * 앱은 항상 public/ort의 파일을 쓰므로(ort.env.wasm.wasmPaths) 이 사본은 지운다.
 */
function dropUnusedOrtWasm(): Plugin {
  return {
    name: 'diski-drop-unused-ort-wasm',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const key of Object.keys(bundle)) {
        if (/^assets\/ort-wasm-.*\.wasm$/.test(key)) delete bundle[key];
      }
    },
  };
}

/**
 * 서비스 워커 캐시 이름을 빌드마다 자동으로 바꾼다.
 * 버전·빌드 시각을 넣어, 모델·wasm 같은 해시 없는 파일이
 * 오래된 캐시에서 계속 나가는 일을 막는다.
 */
function injectSwCacheVersion(): Plugin {
  const pkg = JSON.parse(readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  const version = String(pkg.version ?? '0').replace(/[^0-9.]/g, '');
  const buildId = Date.now().toString(36);
  const cacheName = `diski-${version}-${buildId}`;
  return {
    name: 'diski-inject-sw-cache-version',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir ?? 'dist';
      const swPath = path.resolve(process.cwd(), outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const original = fs.readFileSync(swPath, 'utf8');
      const next = original.replace(/const CACHE = '[^']*';/, `const CACHE = '${cacheName}';`);
      fs.writeFileSync(swPath, next);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), dropUnusedOrtWasm(), injectSwCacheVersion()],
  server: { host: '0.0.0.0', port: 3000, strictPort: true, allowedHosts: ALLOWED_HOSTS },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: ALLOWED_HOSTS },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('onnxruntime')) return 'vendor-ort';
            if (id.includes('paddle')) return 'vendor-paddle';
            if (id.includes('tesseract')) return 'vendor-tesseract';
            if (id.includes('xlsx') || id.includes('jszip') || id.includes('html2canvas') || id.includes('jspdf')) return 'vendor-export';
            if (id.includes('chart') || id.includes('recharts')) return 'vendor-chart';
            return 'vendor';
          }
        },
      },
    },
  },
});
