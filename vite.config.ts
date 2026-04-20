import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/helpers/setup.ts'],
    css: false,
    coverage: {
      include: ['src/domain/**', 'src/store/**', 'src/api/**'],
    },
  },
});
