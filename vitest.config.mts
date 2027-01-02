import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // Some tests drive the robot for a simulated minute or try every pair of parts, which is slow on an old laptop.
    testTimeout: 60_000, include: ['tests/**/*.test.ts', 'src/lib/v2/__tests__/*.test.ts'], environment: 'node' },
});
