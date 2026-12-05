const path = require('node:path');
function playwright() {
  // An explicit module path supports an existing local Playwright installation.
  return require(process.env.PLAYWRIGHT_MODULE || 'playwright');
}
async function launch() {
  const { chromium } = playwright();
  return chromium.launch({ headless: true,
    ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
    args: process.env.BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : [] });
}
const repo = path.resolve(__dirname, '..');
module.exports = { launch, repo };
