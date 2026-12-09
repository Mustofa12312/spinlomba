import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const isFileBuild = process.env.BUILD_FILE === 'true';
const basePath = isFileBuild ? './' : '/';

function offlinePrecacheManifestPlugin() {
  return {
    name: 'offline-precache-manifest',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const prefix = isFileBuild ? './' : '/';
      const urls = [prefix];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(fullPath);
          } else {
            const rel = path.relative(distDir, fullPath).split(path.sep).join('/');
            if (rel === 'sw.js' || rel === 'sw-precache-manifest.json') continue;
            urls.push(encodeURI(`${prefix}${rel}`));
          }
        }
      };

      walk(distDir);
      fs.writeFileSync(
        path.join(distDir, 'sw-precache-manifest.json'),
        JSON.stringify(urls, null, 2)
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), offlinePrecacheManifestPlugin()],
  base: basePath,
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/xlsx')) return 'xlsx';
          if (id.includes('node_modules/framer-motion')) return 'motion';
          if (id.includes('node_modules/dexie')) return 'dexie';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
});
