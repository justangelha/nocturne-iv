import {defineConfig,devices} from '@playwright/test';
const url='http://127.0.0.1:'+(process.env.NOCTURNE_PORT||4173)+'/nocturne-iv/';
export default defineConfig({
  testDir:'./tests',
  testMatch:'**/*.spec.mjs',
  timeout:60000,
  expect:{timeout:12000},
  workers:2,
  outputDir:process.env.NOCTURNE_TEST_RESULTS||'test-results',
  use:{baseURL:url,trace:'retain-on-failure'},
  webServer:{
    command:'node scripts/serve.mjs',
    url,
    reuseExistingServer:!process.env.CI
  },
  projects:[
    {name:'chromium',use:{...devices['Desktop Chrome']}},
    {name:'webkit',use:{...devices['Desktop Safari']}},
    {name:'firefox',use:{...devices['Desktop Firefox']}},
    {name:'iphone-emulation',use:{...devices['iPhone 13']}},
    {name:'android-emulation',use:{...devices['Pixel 7']}}
  ]
});
