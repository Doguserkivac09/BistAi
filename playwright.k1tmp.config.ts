import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  projects: (base.projects ?? []).map((p) =>
    p.name === 'k1-gorsel'
      ? { ...p, use: { ...p.use, launchOptions: { executablePath: '/opt/pw-browsers/chromium_headless_shell' } } }
      : p,
  ),
});
