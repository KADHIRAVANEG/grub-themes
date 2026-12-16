const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const { launch, repo } = require('./browser.cjs');
(async () => {
  const slug = process.argv[2];
  const resolution = process.argv[3] || '1920x1080';
  const themes = JSON.parse(fs.readFileSync(path.join(repo, 'themes.json'), 'utf8'));
  if (!themes.some(t => t.slug === slug) || !/^(2560x1440|1920x1080|1366x768|1280x720|1024x768)$/.test(resolution)) throw Error('Usage: snapshot <theme> [2560x1440|1920x1080|1366x768|1280x720|1024x768]');
  const browser = await launch();
  try {
    const [width, height] = resolution.split('x').map(Number);
    const page = await browser.newPage({ viewport: { width: width + 100, height: height + 300 }, reducedMotion: 'reduce' });
    await page.goto(pathToFileURL(path.join(repo, 'index.html')).href);
    await page.waitForFunction(() => state.themes.length > 0);
    await page.evaluate(({slug, resolution}) => { state.resolution = resolution; openModal(slug); stopSimulatorTimer(); }, {slug, resolution});
    await page.addStyleTag({content: `.modal{max-width:none;width:${width + 80}px;max-height:none}.modal-preview{padding:0}#sim-screen-container{width:${width}px}#sim-screen-container .actual-screen{width:${width}px;height:${height}px;aspect-ratio:auto} .sim-entry-controls{display:none}`});
    await page.evaluate(async () => {
      await document.querySelector('#sim-screen-container img').decode();
      const paths = Array.from(document.querySelectorAll('#sim-screen-container svg image')).map(i => i.getAttribute('href'));
      await Promise.all(paths.map(src => new Promise((resolve, reject) => {
        const image = new Image(); image.onload = resolve; image.onerror = () => reject(Error(`Missing preview asset: ${src}`)); image.src = src;
      })));
      await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 5000))]);
    });
    const failed = await page.locator('#sim-screen-container img').evaluateAll(images => images.filter(i => !i.naturalWidth).length);
    if (failed) throw Error('Preview background failed to load');
    const output = path.join(repo, 'artifacts/snapshots', `${slug}-${resolution}.png`);
    fs.mkdirSync(path.dirname(output), {recursive:true});
    await page.evaluate(({width,height}) => {
      const screen = document.querySelector('#sim-screen-container .actual-screen').cloneNode(true);
      screen.style.width = `${width}px`; screen.style.height = `${height}px`;
      screen.style.aspectRatio = 'auto';
      document.body.replaceChildren(screen);
      document.body.style.margin = '0';
      window.scrollTo(0, 0);
    }, {width,height});
    await page.screenshot({path: output, clip: {x:0,y:0,width,height}});
    console.log(output);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
