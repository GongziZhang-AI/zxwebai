import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.PLACEHOLDER_API_KEY': JSON.stringify(env.PLACEHOLDER_API_KEY),
        'process.env.PLACEHOLDER_API_URL': JSON.stringify(env.PLACEHOLDER_API_URL),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.PLACEHOLDER_API_KEY) // 为了兼容性，也将GEMINI_API_KEY设置为PLACEHOLDER_API_KEY的值
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false, // 生产环境不生成 source map
        minify: 'terser', // 使用 terser 压缩，更好地处理大型项目
        rollupOptions: {
          output: {
            manualChunks: {
              vendor: ['react', 'react-dom'],
            }
          }
        }
      }
    };
});