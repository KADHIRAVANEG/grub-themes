const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { launch, repo } = require('../tools/browser.cjs');
(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.clock.install({time: new Date('2026-12-05T12:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
    await page.goto(pathToFileURL(path.join(repo, 'index.html')).href);
    await page.waitForFunction(() => state.themes.length > 0);
    const titles = await page.evaluate(() => state.themes.map(t => t.title));
    const initial = await page.locator('.featured-name').textContent();
    await page.clock.fastForward(9999);
    assert.equal(await page.locator('.featured-name').textContent(), initial);
    const seen = new Set([initial]);
    for (let i = 0; i < titles.length; i++) {
      await page.clock.fastForward(i === 0 ? 1 : 10000);
      const title = await page.locator('.featured-name').textContent();
      seen.add(title);
      assert.ok((await page.locator('#hero-theme-preview img').getAttribute('alt')).includes(title));
    }
    assert.equal(await page.locator('.featured-name').textContent(), initial, 'wraps to starting theme');
    assert.deepEqual([...seen].sort(), [...titles].sort(), 'visits every theme');
    await page.getByRole('button', {name:'Pause slideshow'}).click();
    await page.clock.fastForward(30000);
    assert.equal(await page.locator('.featured-name').textContent(), initial);
    await page.getByRole('button', {name:'Resume slideshow'}).click();
    await page.clock.fastForward(10000);
    assert.notEqual(await page.locator('.featured-name').textContent(), initial);
    const current = await page.locator('.featured-name').textContent();
    await page.locator('#hero-theme-preview').click();
    assert.equal(await page.locator('#theme-modal-title').textContent(), `${current} Available`);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'sim-viewport');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => simulatorState.selected), 1);
    await page.getByRole('button', {name:'Close',exact:true}).click();
    await page.locator('#hero-theme-preview').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('dialog').count(), 1);
    assert.equal(await page.locator('#theme-modal-title').textContent(), `${current} Available`);
    console.log('PASS: featured monitor opens the current theme with mouse and keyboard; arrow navigation works immediately.');
    console.log(`PASS: all ${titles.length} themes rotate every 10 seconds, wrap, pause, and resume.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
