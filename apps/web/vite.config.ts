import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://localhost:4000',
          // Forward the browser's Host header unchanged (changeOrigin only rewrites Host; the
          // Origin header is passed through either way and the API's allow-list gates writes).
          changeOrigin: false,
        },
      },
    },
  };
});
