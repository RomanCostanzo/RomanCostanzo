// Run: npx playwright test -c qa/playwright.config.js        (SITE_ROOT=. tests the source instead of dist)
const { defineConfig, devices } = require('playwright/test');
const only = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',');
const root = process.env.SITE_ROOT || 'dist', port = +(process.env.PORT || 8123);
module.exports = defineConfig({
  testDir: 'tests', outputDir: 'test-results', timeout: 45000, fullyParallel: true, workers: +(process.env.WORKERS || 3), retries: 0,
  reporter: [['list'], ['json', { outputFile: `test-results/${only.join('-')}.json` }]],
  use: { baseURL: `http://127.0.0.1:${port}/`, trace: 'off' },
  webServer: { command: `node ${__dirname}/tools/serve.js ${root} ${port}`, cwd: require('path').join(__dirname, '..'), url: `http://127.0.0.1:${port}/`, reuseExistingServer: true },
  projects: ['chromium', 'firefox', 'webkit'].filter(b => only.includes(b)).map(b => ({ name: b, use: { browserName: b, viewport: { width: 1440, height: 900 } } })),
});
