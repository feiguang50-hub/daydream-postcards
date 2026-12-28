// Capture only the local preview. No account, host UI or personal screenshots.
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const sharp = require('sharp');
const { launch, settle, themes } = require('../tests/browser.cjs');
const dir = path.resolve(__dirname, '../docs/images');
async function capture() {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await launch();
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 1440, height: 965 },
      deviceScaleFactor: 1,
    });
    const url = pathToFileURL(path.resolve(__dirname, '../dist/index.html'));
    await page.goto(url.href);
    const click = async (id) => {
      await page.locator('.toolbar [data-action="' + id + '"]').click();
      await settle(page);
    };
    const save = async (file, bytes) =>
      sharp(await bytes)
        .webp({ quality: 91, smartSubsample: true })
        .toFile(path.join(dir, file + '.webp'));
    for (const key of themes) {
      await click(key);
      for (const view of ['home', 'chat']) {
        await click(view);
        await save(key + '-' + view, page.locator('.app').screenshot());
        if (view === 'home') {
          const box = await page.locator('main').boundingBox();
          await save(
            key + '-detail',
            page.screenshot({ clip: { ...box, height: key === 'rain' ? 530 : 390 } }),
          );
        }
      }
    }
    await page.setViewportSize({ width: 1980, height: 886 });
    await click('rain');
    await click('home');
    const banner = await page.locator('main').boundingBox();
    await save('panorama', page.screenshot({ clip: { ...banner, height: 570 } }));
  } finally {
    await browser.close();
  }
}
capture().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
