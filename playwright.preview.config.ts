import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./tests/browser',
  testMatch:['listings-map.spec.ts','listing-votes.spec.ts'],
  workers:1,
  timeout:60_000,
  expect:{timeout:15_000},
  outputDir:'test-results/preview',
  reporter:'list',
  use:{baseURL:'http://127.0.0.1:3001',browserName:'chromium',channel:process.env.PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':'chromium'),headless:true},
  webServer:{command:'npm run preview:map',url:'http://127.0.0.1:3001',reuseExistingServer:true,timeout:120_000},
});
