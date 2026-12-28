const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const themes = ['doze', 'rain', 'flip'];

function launch() {
  return chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    args: ['--disable-background-networking', '--disable-lcd-text'],
  });
}

async function settle(page) {
  await page.evaluate(async () => {
    await Promise.all(
      Array.from(document.images)
        .filter((img) => img.hasAttribute('src'))
        .map((img) => img.decode()),
    );
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

// Only the preview's initial file navigation may leave the document.
async function runOffline(test, url) {
  const browser = await launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: 'reduce',
      deviceScaleFactor: 1,
    });
    const errors = [],
      requests = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text().slice(0, 300));
    });
    page.on('request', (request) => {
      if (!request.url().startsWith('data:')) requests.push(request.url());
    });
    if (url) {
      await page.goto(url);
      await settle(page);
      assert.equal(page.url(), url);
    }
    const summary = await test(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, url ? [url] : []);
    console.log(summary);
  } finally {
    await browser.close();
  }
}

module.exports = { launch, runOffline, settle, themes };
