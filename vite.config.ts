import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://himeshahuja.github.io/
export default defineConfig({
  plugins: [react()],
  // three.js loads in its own lazy chunk, after the page's words.
  build: { chunkSizeWarningLimit: 700 },
});
