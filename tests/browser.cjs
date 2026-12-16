const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { launch, repo } = require('../tools/browser.cjs');
(async () => {
 const browser = await launch();
 try {
  const errors = [];
  const page = await browser.newPage({viewport:{width:1440,height:1000}, reducedMotion:'reduce'});
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.PREVIEW_URL || pathToFileURL(path.join(repo,'index.html')).href);
  await page.waitForFunction(() => state.themes.length > 0);
  const count = await page.locator('.card').count();
  assert.equal(count, JSON.parse(fs.readFileSync(path.join(repo,'themes.json'))).length);
  await page.getByLabel('Find a theme').fill('no-such-theme');
  assert.equal(await page.locator('.card').count(), 0);
  await page.getByRole('button',{name:'Clear filters'}).click();
  assert.equal(await page.locator('.card').count(), count);
  await page.getByLabel('Bootloader',{exact:true}).selectOption('refind');
  assert.equal(await page.locator('.card').count(), 4);
  await page.getByLabel('Bootloader',{exact:true}).selectOption('all');
  await page.locator('.card[data-slug="nimbus"]').click();
  assert.equal(await page.getByRole('dialog',{name:/Nimbus/}).count(), 1);
  await page.evaluate(() => stopSimulatorTimer());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sim-viewport', 'preview receives focus immediately');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => simulatorState.selected), 1);
  await page.locator('#btn-copy-cmd').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => simulatorState.isBooted), false);
  for (const resolution of ['1024x768', '1366x768', '1920x1080', '2560x1440']) {
   await page.getByLabel('GRUB preview resolution').selectOption(resolution);
   assert.equal(await page.locator('#sim-screen-container svg').getAttribute('viewBox'), `0 0 ${resolution.replace('x', ' ')}`);
  }
  await page.getByRole('group',{name:'Preview boot entries'}).getByRole('button').nth(2).click();
  assert.equal(await page.getByRole('group',{name:'Preview boot entries'}).getByRole('button').nth(2).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button',{name:'rEFInd Dock'}).click();
  assert.match(await page.locator('[data-field="cmd"]').textContent(), /-r nimbus/);
  await page.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await page.evaluate(() => simulatorState.timerInterval), null);
  // Every theme must render without script errors, missing backgrounds, or selection failures.
  const slugs = await page.evaluate(() => state.themes.map(t => t.slug));
  for (const slug of slugs) {
   await page.evaluate(slug => { openModal(slug); stopSimulatorTimer(); }, slug);
   await page.evaluate(async () => { const image = document.querySelector('#sim-screen-container img'); await image.decode(); });
   assert.ok(await page.locator('#sim-screen-container svg text').count(), slug);
   const expected = await page.evaluate(() => (simulatorState.selected + 1) % simulatorState.theme.menu.entries.length);
   await page.locator('#sim-viewport').focus();
   await page.keyboard.press('ArrowDown');
   assert.equal(await page.evaluate(() => simulatorState.selected), expected, slug);
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
  const overlaysBehindText = await page.evaluate(() => state.themes
    .filter(t => t.images.some(image => image.file === 'overlay.png'))
    .every(t => {
      const html = actualPreviewHtml(t);
      return html.indexOf('overlay.png') < html.indexOf('<text');
    }));
  assert.ok(overlaysBehindText, 'decorative overlays must not cover live text');
  const iconsAndOverflow = await page.evaluate(() => {
    const theme = structuredClone(state.themes.find(t => t.slug === 'miku'));
    theme.menu.entries = ['FIRST-HIDDEN', ...Array.from({length:13}, (_, i) => `Linux entry ${i + 1}`), 'Recovery tools', 'Ubuntu', 'Windows Boot Manager', 'UEFI Firmware', 'Linux rescue', 'LAST-VISIBLE'];
    const html = actualPreviewHtml(theme, false, theme.menu.entries.length - 1, 0.5, 'sim');
    return {
      hidesFirst: !html.includes('FIRST-HIDDEN'),
      showsLast: html.includes('LAST-VISIBLE'),
      linuxIcon: html.includes('/icons/gnu-linux.png'),
      recoveryIcon: html.includes('/icons/recovery.png'),
      firmwareIcon: html.includes('/icons/firmware.png')
    };
  });
  assert.deepEqual(iconsAndOverflow, {hidesFirst:true, showsLast:true, linuxIcon:true, recoveryIcon:true, firmwareIcon:true});
  const rendering = await page.evaluate(() => {
    const theme = structuredClone(state.themes[0]);
    theme.themeText = 'desktop-image: "background.png"\n+ label {\n text = "Before menu"\n}\n+ boot_menu {\n width = 50%\n height = 50%\n item_font = "Mono Regular 16"\n selected_item_font = "Selected Regular 30"\n}\n+ label {\n text = "After menu"\n}';
    hydrateThemeConfig(theme);
    const html = actualPreviewHtml(theme);
    const box = styledBoxHtml({slug:'example',boxMetrics:{'box/sel_*.png':{left:13,right:9,top:7,bottom:5}}},'box/sel_*.png',0,0,100,50);
    return { ordered: html.indexOf('After menu') < html.indexOf(theme.menu.entries[0]) && html.indexOf(theme.menu.entries[0]) < html.indexOf('Before menu'), selectedFont: html.includes('font-family="Selected, monospace" font-size="30"'), measuredCorner: box.includes('width="13" height="7"') };
  });
  assert.deepEqual(rendering, {ordered:true, selectedFont:true, measuredCorner:true});
  fs.mkdirSync(path.join(repo,'artifacts/browser'),{recursive:true});
  await page.evaluate(() => { window.scrollTo(0,0); document.activeElement.blur(); });
  await page.screenshot({path:path.join(repo,'artifacts/browser/desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'mobile overflow');
  await page.screenshot({path:path.join(repo,'artifacts/browser/mobile.png'),fullPage:true});
  await page.locator('.card').first().click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'modal overflow');
  await page.locator('#theme-modal').screenshot({path:path.join(repo,'artifacts/browser/mobile-modal.png')});
  assert.deepEqual(errors, []);
  console.log(`PASS: ${count} themes; search, filters, dialog, keyboard, selection, engines, resolutions, mobile, offline catalog.`);
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
