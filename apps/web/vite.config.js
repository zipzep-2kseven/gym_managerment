import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
// https://vitejs.dev/config/
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var env = loadEnv(mode, process.cwd(), '');
    return {
        plugins: [react()],
        server: {
            port: 3000,
            proxy: {
                '/api': {
                    target: env.API_PROXY_TARGET || 'http://localhost:4000',
                    // Preserve browser Origin; the API's explicit allow-list still gates writes.
                    changeOrigin: false,
                },
            },
        },
    };
});
