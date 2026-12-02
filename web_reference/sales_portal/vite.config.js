import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port:         3774,
    host:         '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor':    ['react', 'react-dom', 'react-router-dom'],
          'query-vendor':    ['@tanstack/react-query'],
          'recharts-vendor': ['recharts'],
          'date-vendor':     ['date-fns'],
          'leaflet-vendor':  ['leaflet'],
        },
      },
    },
  },
});
