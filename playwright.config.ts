import { defineConfig } from '@playwright/test';
const executablePath=process.env.CHROMIUM_PATH;
export default defineConfig({
  testDir:'./e2e',timeout:120_000,fullyParallel:false,workers:1,
  use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',headless:true,launchOptions:executablePath?{executablePath}:{}},
  webServer:{command:'npm run dev -- --host 0.0.0.0 --port 4173',url:'http://127.0.0.1:4173',reuseExistingServer:true,timeout:120_000},
});
