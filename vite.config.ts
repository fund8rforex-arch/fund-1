import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFileSync } from 'fs';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'create-redirects',
      closeBundle() {
        // Create _redirects file for Render SPA routing
        const redirectsPath = resolve(__dirname, 'dist', '_redirects');
        writeFileSync(redirectsPath, '/*    /index.html   200\n');
        console.log('✅ Created _redirects file for SPA routing');
      },
    },
  ],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  server: {},
});
